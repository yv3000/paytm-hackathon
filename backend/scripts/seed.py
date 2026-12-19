import random,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from datetime import date,timedelta
from app.database import Base,engine,Session
from app.models import *
from app.config import DEMO_TODAY
from app.services.core import sample_data,save_invoice,assess
from app.services.audit import install_guards

def seed():
    Base.metadata.create_all(engine);install_guards(engine)
    with Session.begin() as db:
        if db.query(Merchant).count(): return summary(db)
        rng=random.Random(42)
        for i in range(1,21):
            db.add(Merchant(id=i,name='Shree Medical & General Store' if i==1 else f'Synthetic Merchant {i:02d}',location='Kandivali, Mumbai',gstin='27SHREE1234F1Z5' if i==1 else f'27DEMO{i:09d}',obligations_paise=0))
        for i in range(1,6):db.add(Distributor(id=i,name='Metro Pharma Distributors' if i==1 else f'Synthetic Distributor {i}',gstin='27ABCDE1234F1Z5' if i==1 else f'27DIST{i:09d}'))
        db.flush()
        for i in range(1,21):
            values=[4133333+((j%10)-4)*20000-10000+(10 if j%30==29 else 0) for j in range(90)] if i in (1,3) else [100000 if i==2 else rng.randint(900000,5000000) for _ in range(90)]
            if i==4:values=[0 if j%3==0 else v for j,v in enumerate(values)]
            for j,value in enumerate(values):db.add(Settlement(merchant_id=i,date=(date.fromisoformat(DEMO_TODAY)-timedelta(days=90-j)).isoformat(),amount_paise=value))
        for _ in range(2):db.add(Loan(merchant_id=1,status='completed',total_paise=1000000,outstanding_paise=0,data={'on_time':True},next_day=31,missed=0))
        db.add(Loan(merchant_id=4,status='defaulted_frozen',total_paise=100000,outstanding_paise=80000,data={},next_day=4,missed=3))
        for n in range(50):
            data=sample_data('C' if n==0 else 'D' if n==1 else 'A');data['invoice_number']=f'SEED-{n if n!=3 else 2:03d}'
            save_invoice(db,data,5+n%16,'synthetic_seed')
        db.flush();return summary(db)
def summary(db):return {'merchants':db.query(Merchant).count(),'distributors':db.query(Distributor).count(),'settlements':db.query(Settlement).count(),'invoices':db.query(Invoice).count()}
if __name__=='__main__':print(json.dumps(seed(),sort_keys=True))
