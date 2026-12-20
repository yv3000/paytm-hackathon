import hashlib,json
from contextvars import ContextVar
request_actor=ContextVar("request_actor",default="demo")
from sqlalchemy import text
from app.models import AuditEvent
from app.config import now

def canonical(data): return json.dumps(data,sort_keys=True,separators=(',',':'),ensure_ascii=False)
def append(db,kind,payload,actor='demo'):
    if actor=='demo':actor=request_actor.get()
    previous=db.query(AuditEvent).order_by(AuditEvent.id.desc()).first()
    prev=previous.hash if previous else '0'*64
    ts=now().isoformat()
    body={'ts':ts,'actor':actor,'type':kind,'payload':payload}
    entry=AuditEvent(**body,prev_hash=prev,hash=hashlib.sha256((prev+canonical(body)).encode()).hexdigest())
    db.add(entry); db.flush()
    return entry

def install_guards(engine):
    with engine.begin() as con:
        for verb in ('UPDATE','DELETE'):
            con.execute(text(f"CREATE TRIGGER IF NOT EXISTS audit_no_{verb.lower()} BEFORE {verb} ON audit_events BEGIN SELECT RAISE(ABORT, 'Audit events are append-only'); END"))
