import os,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ['DATABASE_URL']='sqlite:///'+tempfile.mktemp(suffix='.db')
from scripts.seed import seed
seed()
from app.main import app
from fastapi.testclient import TestClient
with TestClient(app) as c:
    i=c.post('/api/demo/load-sample-extraction',json={'scenario':'A'}).json()['invoice']
    a=c.post('/api/credit/evaluate',json={'invoice_id':i['id']}).json();assert a['decision']=='eligible'
    o=c.post('/api/credit/offer',json={'invoice_id':i['id']}).json()
    consent={'accepted':True,'language':'en-IN','text_version':'v1','purposes':['invoice_financing','settlement_repayment'],'data_categories':['invoice','settlements']}
    loan=c.post('/api/credit/accept',json={'offer_id':o['id'],'consent':consent},headers={'Idempotency-Key':'smoke-accept'}).json()['loan_id']
    assert c.post('/api/disbursements/simulate',json={'loan_id':loan},headers={'Idempotency-Key':'smoke-pay'}).status_code==200
    r=c.post('/api/settlements/simulate',json={'loan_id':loan,'days':7,'start_day':1},headers={'Idempotency-Key':'smoke-repay'}).json();assert len(r['repayments'])==7
    i=c.post('/api/demo/load-sample-extraction',json={'scenario':'B'}).json()['invoice'];a=c.post('/api/credit/evaluate',json={'invoice_id':i['id']}).json();assert a['reasons'][0]=='DUPLICATE_INVOICE'
    c.post('/api/demo/reset',json={})
    i=c.post('/api/demo/load-sample-extraction',json={'scenario':'E'}).json()['invoice'];a=c.post('/api/credit/evaluate',json={'invoice_id':i['id']}).json();assert a['reasons'][0]=='UNAFFORDABLE_REPAYMENT'
print('PASS: A eligible → consent → distributor payment → 7 repayments; B duplicate blocked; E unaffordable blocked')
