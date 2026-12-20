import random,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from datetime import date,timedelta
from app.database import Base,engine,Session
from app.models import *
from app.config import DEMO_TODAY
from app.services.core import save_invoice,assess
from app.services.audit import install_guards,append
from app.services.money import quote,tax_amount
from app.services.repayment import collect
from app.services.profiles import MERCHANT_META,DISTRIBUTOR_META
from app.services.auth import seed_accounts
from app.services.growth import seed_growth

SEED_VERSION=3

def _confidence(**overrides):
    base={'invoice_number':.99,'invoice_date':.99,'due_date':.98,'distributor_name':.99,'distributor_gstin':.99,'merchant_name':.98,'merchant_gstin':.99,'line_items':.98,'subtotal':.99,'tax':.99,'grand_total':.99}
    base.update(overrides); return base

def _invoice_data(number,inv_date,due_date,dist_id,merchant_id,item_name,qty,unit_price,tax_pct=12,confidence=None,notes=None,total_override=None):
    mname,_,mgstin,_,_=MERCHANT_META[merchant_id]
    if dist_id is None:
        dname,dgstin='Unknown Supplier','27UNKNOWN0000Z1'
    else:
        dname,dgstin, _=DISTRIBUTOR_META[dist_id]
    amount=qty*unit_price
    tax=tax_amount(amount,tax_pct)
    total=total_override if total_override is not None else amount+tax
    return dict(invoice_number=number,invoice_date=inv_date,due_date=due_date,
        distributor_name=dname,distributor_gstin=dgstin,merchant_name=mname,merchant_gstin=mgstin,
        line_items=[dict(name=item_name,qty=qty,unit_price_paise=unit_price,amount_paise=amount,tax_pct=tax_pct,tax_paise=tax)],
        subtotal_paise=amount,tax_paise=tax,grand_total_paise=total,
        confidence=confidence or _confidence(),uncertainty_notes=notes or [])

def _item_name(category,n):
    names={'Pharmacy & wellness':['Pharmacy restock assortment','OTC medicines and essentials','Wellness and personal care'],
           'Grocery & kirana':['Grocery staples assortment','Packaged foods and beverages','Household essentials'],
           'Electronics & appliances':['Small appliance accessories','Electronics restock bundle'],
           'Stationery & books':['Stationery and office supplies','Books and school supplies'],
           'Health & nutrition':['Nutrition and supplements','Health foods restock'],
           'Medical supplies':['Diagnostic and medical supplies','Clinic consumables restock'],
           'Baby & personal care':['Baby care assortment','Personal care restock'],
           'Home & personal care':['Home care products','Personal care assortment']}
    options=names.get(category,['Retail restock order']); return options[n%len(options)]

def _clear_business(db):
    db.query(DemoAccount).update({DemoAccount.merchant_id:None,DemoAccount.distributor_id:None})
    for table in reversed(Base.metadata.sorted_tables):
        if table.name not in ('audit_events','demo_accounts','auth_sessions'): db.execute(table.delete())

def _seed_repayments(db,loan,offer,mode,paid_days):
    schedule_days=offer['tenure_days']
    outstanding=offer['total_paise']; carry=0; missed=0; collected_total=0
    if mode=='all_paid': days=list(range(1,schedule_days+1))
    elif mode=='paid_n': days=list(range(1,paid_days+1))
    elif mode=='frozen_a': days=list(range(1,6))
    elif mode=='frozen_b': days=list(range(1,6))
    else: days=[]
    for day in days:
        if mode=='frozen_a': available=10**12 if day<=2 else 0; authorized=10**12 if day<=2 else 0
        elif mode=='frozen_b':
            if day==1: available=authorized=10**12
            elif day==2: available=max(1,offer['daily_paise']//2); authorized=10**12
            else: available=authorized=0
        else: available=authorized=10**12
        result=collect(offer,day,outstanding,available,authorized,carry)
        db.add(Repayment(loan_id=loan.id,**result)); db.flush()
        outstanding-=result['collected_paise']; carry=result['shortfall_paise']; collected_total+=result['collected_paise']
        if result['status']=='missed': missed+=1
        append(db,'repayment.simulated',{'loan_id':loan.id,'invoice_id':loan.invoice_id,'merchant_id':loan.merchant_id,
            'day_index':result['day_index'],'collected_paise':result['collected_paise'],'shortfall_paise':result['shortfall_paise'],'status':result['status']})
    loan.outstanding_paise=outstanding; loan.next_day=days[-1]+1 if days else 1; loan.missed=missed
    if mode=='all_paid' or outstanding==0:
        loan.status='completed'; loan.next_day=schedule_days+1; append(db,'loan.completed',{'loan_id':loan.id,'invoice_id':loan.invoice_id,'merchant_id':loan.merchant_id})
    elif mode in ('frozen_a','frozen_b') or missed>=3:
        loan.status='defaulted_frozen'; append(db,'loan.frozen',{'loan_id':loan.id,'invoice_id':loan.invoice_id,'merchant_id':loan.merchant_id,'missed':missed})
    else:
        loan.status='active'
    return loan

def seed():
    Base.metadata.create_all(engine);install_guards(engine)
    with Session.begin() as db:
        version=db.query(AuditEvent).filter_by(type='seed.version').order_by(AuditEvent.id.desc()).first()
        current=bool(version and (version.payload or {}).get('version')==SEED_VERSION)
        if db.query(Merchant).count() and current:
            seed_accounts(db)
            seed_growth(db)
            return summary(db)
        if db.query(Merchant).count(): _clear_business(db)
        rng=random.Random(42)
        for i in range(1,21):
            name,location,gstin,_,_=MERCHANT_META[i]
            db.add(Merchant(id=i,name=name,location=location,gstin=gstin,obligations_paise=0))
        for i in range(1,6):
            name,gstin,_=DISTRIBUTOR_META[i]
            db.add(Distributor(id=i,name=name,gstin=gstin))
        db.flush()
        for i in range(1,21):
            values=[4133333+((j%10)-4)*20000-10000+(10 if j%30==29 else 0) for j in range(90)] if i in (1,3) else [100000 if i==2 else rng.randint(900000,5000000) for _ in range(90)]
            if i==4: values=[0 if j%3==0 else v for j,v in enumerate(values)]
            for j,value in enumerate(values):
                db.add(Settlement(merchant_id=i,date=(date.fromisoformat(DEMO_TODAY)-timedelta(days=90-j)).isoformat(),amount_paise=value))

        history=[
            (1,1,'MP-2026-0402','2026-10-12','2026-11-11',30,25000,12,30,'all_paid',30),
            (1,1,'MP-2026-0458','2026-10-20','2026-11-19',40,28000,12,45,'all_paid',45),
            (5,2,'AM-2026-0317','2026-12-02','2027-01-01',50,22000,12,30,'paid_n',10),
            (6,1,'MP-2026-0469','2026-12-05','2027-01-04',40,32000,12,45,'paid_n',20),
            (8,3,'SH-2026-0288','2026-12-08','2027-01-07',30,41000,12,30,'paid_n',5),
            (9,4,'WP-2026-0127','2026-12-10','2027-01-09',48,27500,12,30,'paid_n',3),
            (7,2,'AM-2026-0296','2026-11-18','2026-12-18',25,40000,12,30,'frozen_a',None),
            (12,5,'KM-2026-0204','2026-11-02','2026-12-02',28,35000,12,45,'frozen_b',None),
        ]
        used_numbers=set()
        for idx,(mid,dist_id,number,inv_date,due_date,qty,unit_price,tax_pct,tenure,mode,paid_days) in enumerate(history):
            used_numbers.add(number)
            item=_item_name(MERCHANT_META[mid][4],idx)
            data=_invoice_data(number,inv_date,due_date,dist_id,mid,item,qty,unit_price,tax_pct)
            invoice=save_invoice(db,data,mid,'synthetic_seed')
            assessment=assess(db,invoice,tenure)
            if assessment['decision']!='eligible':
                raise RuntimeError(f'Seeded history invoice {number} is not eligible: {assessment["decision"]} {assessment["reasons"]}')
            offer_data={**quote(data['grand_total_paise'],tenure),'partial':False,'copayment_paise':0}
            offer=CreditOffer(invoice_id=invoice.id,data=offer_data,expires_at=f'{inv_date}T10:30:00',status='accepted')
            db.add(offer); db.flush()
            db.add(Consent(offer_id=offer.id,language='en-IN',text_version='v1',accepted_at=f'{inv_date}T10:25:00',purposes=['invoice_financing','settlement_repayment'],data_categories=['invoice','settlements']))
            loan=Loan(merchant_id=mid,invoice_id=invoice.id,offer_id=offer.id,status='active',total_paise=offer_data['total_paise'],outstanding_paise=offer_data['total_paise'],data=offer_data,idempotency_key=f'seed-loan-{invoice.id}',next_day=1,missed=0)
            db.add(loan); db.flush()
            disbursement=Disbursement(loan_id=loan.id,distributor_id=dist_id,amount_paise=offer_data['principal_paise'],simulated=True,idempotency_key=f'seed-disbursement-{loan.id}')
            db.add(disbursement); db.flush()
            append(db,'offer.created',{'offer_id':offer.id,'invoice_id':invoice.id,'merchant_id':mid,**offer_data})
            append(db,'loan.accepted',{'loan_id':loan.id,'invoice_id':invoice.id,'merchant_id':mid,'status':'active','outstanding_paise':loan.outstanding_paise,'simulated':True})
            append(db,'distributor.paid',{'id':disbursement.id,'loan_id':loan.id,'invoice_id':invoice.id,'merchant_id':mid,'distributor_id':dist_id,'amount_paise':disbursement.amount_paise,'simulated':True})
            _seed_repayments(db,loan,offer_data,mode,paid_days)
            invoice.status='paid' if loan.status=='completed' else 'financed'

        counters={i:500 for i in range(1,6)}
        def next_number(dist_id):
            prefix=DISTRIBUTOR_META[dist_id][2]
            while True:
                n=counters[dist_id]; counters[dist_id]+=1
                number=f'{prefix}{n:04d}'
                if number not in used_numbers:
                    used_numbers.add(number); return number
        open_merchants=[1,3,10,11,13,14,15,16,17,18,19,20,5,6,9,12,7,2,4]
        dist_cycle=[1,1,2,1,3,1,4,1,5,1]
        qty_choices=[12,18,24,30,36,42,48,60]
        price_choices=[15000,18000,22000,25000,28000,32000]
        tax_choices=[12,12,5,12,18]
        for n in range(42):
            inv_day=date.fromisoformat(DEMO_TODAY)-timedelta(days=1+(n*5)%29)
            due_day=inv_day+timedelta(days=30)
            mid=open_merchants[n%len(open_merchants)]; dist_id=dist_cycle[n%10]
            confidence=_confidence(); notes=[]; total_override=None; skip_assessment=n in (6,14,22,30,36)
            if n==0:
                mid=5; dist_id=1; qty,qty_price=36,25000; tax_pct=12; total_override=36*25000+tax_amount(36*25000,12)+10000
                inv_day=date.fromisoformat(DEMO_TODAY)-timedelta(days=22); due_day=inv_day+timedelta(days=30)
            elif n==1:
                mid=9; dist_id=None; qty,qty_price=24,22000; tax_pct=12; inv_day=date.fromisoformat(DEMO_TODAY)-timedelta(days=20); due_day=inv_day+timedelta(days=30)
            elif n==2:
                mid=11; dist_id=1; qty,qty_price=30,28000; tax_pct=12; confidence=_confidence(invoice_number=.72)
                inv_day=date.fromisoformat(DEMO_TODAY)-timedelta(days=15); due_day=inv_day+timedelta(days=30)
            elif n==3:
                mid=1; dist_id=1; qty,qty_price=25,30000; tax_pct=12
                inv_day=date.fromisoformat(DEMO_TODAY)-timedelta(days=2); due_day=inv_day+timedelta(days=30)
            elif n==4:
                mid=13; dist_id=1; qty,qty_price=300,30000; tax_pct=12
                inv_day=date.fromisoformat(DEMO_TODAY)-timedelta(days=12); due_day=inv_day+timedelta(days=30)
            else:
                qty=qty_choices[(n*3)%len(qty_choices)]; qty_price=price_choices[(n*5)%len(price_choices)]; tax_pct=tax_choices[n%len(tax_choices)]
            number=next_number(dist_id or 1)
            item=_item_name(MERCHANT_META[mid][4],n)
            data=_invoice_data(number,inv_day.isoformat(),due_day.isoformat(),dist_id,mid,item,qty,qty_price,tax_pct,confidence,notes,total_override)
            invoice=save_invoice(db,data,mid,'synthetic_seed')
            if not skip_assessment:
                assess(db,invoice,30)
        seed_accounts(db)
        seed_growth(db)
        append(db,'seed.version',{'version':SEED_VERSION,'merchants':20,'distributors':5})
        db.flush();return summary(db)

def summary(db):return {'merchants':db.query(Merchant).count(),'distributors':db.query(Distributor).count(),'settlements':db.query(Settlement).count(),'invoices':db.query(Invoice).count()}
if __name__=='__main__':print(json.dumps(seed(),sort_keys=True))
