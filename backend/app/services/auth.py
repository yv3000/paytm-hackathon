import hashlib,hmac,secrets
from datetime import timedelta
from app.models import DemoAccount,AuthSession
from app.config import now
from .core import fail

ITERATIONS=120_000

def hash_password(password,salt=None):
    salt=salt or secrets.token_hex(16)
    digest=hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),ITERATIONS).hex()
    return f'pbkdf2${ITERATIONS}${salt}${digest}'

def verify_password(password,encoded):
    try:
        scheme,iterations,salt,expected=encoded.split('$',3)
        if scheme!='pbkdf2': return False
        actual=hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),int(iterations)).hex()
        return hmac.compare_digest(actual,expected)
    except Exception:
        return False

def _token_hash(token): return hashlib.sha256(token.encode()).hexdigest()

def public_account(account):
    return {'id':account.id,'email':account.email,'role':account.role,'name':account.name,'org':account.org,
            'merchant_id':account.merchant_id,'distributor_id':account.distributor_id}

def create_session(db,account):
    token=secrets.token_urlsafe(32)
    db.add(AuthSession(token_hash=_token_hash(token),account_id=account.id,created_at=now().isoformat(),expires_at=(now()+timedelta(hours=12)).isoformat()))
    db.flush()
    return token

def authenticate(db,token):
    if not token: return None
    session=db.query(AuthSession).filter_by(token_hash=_token_hash(token)).first()
    if not session: return None
    from datetime import datetime
    try:
        if datetime.fromisoformat(session.expires_at)<now():
            db.delete(session); db.flush(); return None
    except Exception:
        return None
    return db.get(DemoAccount,session.account_id)

def login(db,email,password):
    account=db.query(DemoAccount).filter_by(email=email.strip().lower()).first()
    if not account or not verify_password(password,account.password_hash):
        fail('INVALID_CREDENTIALS','Demo email or password is incorrect.',401)
    token=create_session(db,account)
    return {'token':token,'account':public_account(account)}

def logout(db,token):
    if not token: return {'status':'signed_out'}
    session=db.query(AuthSession).filter_by(token_hash=_token_hash(token)).first()
    if session:
        db.delete(session); db.flush()
    return {'status':'signed_out'}

def resolve_token_role(token):
    from app.database import Session
    with Session() as db:
        account=authenticate(db,token)
        return account.role if account else None

def seed_accounts(db):
    from app.services.profiles import MERCHANT_META,DISTRIBUTOR_META
    m=MERCHANT_META[1]; d=DISTRIBUTOR_META[1]
    rows=[
        ('merchant@restock.demo','merchant',m[0],f'{m[3]} · {m[4]}',1,None),
        ('merchant2@restock.demo','merchant',MERCHANT_META[2][0],f'{MERCHANT_META[2][3]} · {MERCHANT_META[2][4]}',2,None),
        ('distributor@restock.demo','distributor',d[0],'Distributor operations',None,1),
        ('lender@restock.demo','lender','Arjun Mehta','Lending partner operations',None,None),
    ]
    changed=False
    for email,role,name,org,merchant_id,distributor_id in rows:
        account=db.query(DemoAccount).filter_by(email=email).first()
        if account:
            account.role=role; account.name=name; account.org=org; account.merchant_id=merchant_id; account.distributor_id=distributor_id
            changed=True
            continue
        db.add(DemoAccount(email=email,password_hash=hash_password('Restock@123'),role=role,name=name,org=org,merchant_id=merchant_id,distributor_id=distributor_id))
        changed=True
    if changed: db.flush()
