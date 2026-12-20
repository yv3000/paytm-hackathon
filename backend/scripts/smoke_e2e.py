import os,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
os.environ['DATABASE_URL']='sqlite:///'+tempfile.mktemp(suffix='.db')
from scripts.seed import seed
seed()
from app.main import app
from fastapi.testclient import TestClient
with TestClient(app) as c:
    def login(email):
        r=c.post('/api/auth/login',json={'email':email,'password':'Restock@123'})
        assert r.status_code==200,r.text
        return {'Authorization':'Bearer '+r.json()['token']}
    merchant=login('merchant@restock.demo')
    distributor=login('distributor@restock.demo')
    lender=login('lender@restock.demo')

    i=c.post('/api/demo/load-sample-extraction',json={'scenario':'A'},headers=merchant).json()['invoice']
    a=c.post('/api/credit/evaluate',json={'invoice_id':i['id']},headers=merchant).json();assert a['decision']=='eligible'
    o=c.post('/api/credit/offer',json={'invoice_id':i['id']},headers=merchant).json()
    consent={'accepted':True,'language':'en-IN','text_version':'v1','purposes':['invoice_financing','settlement_repayment'],'data_categories':['invoice','settlements']}
    refused=c.post('/api/credit/accept',json={'offer_id':o['id'],'consent':consent},headers={**merchant,'Idempotency-Key':'smoke-accept-early'})
    assert refused.status_code==409 and refused.json()['code']=='APPROVAL_REQUIRED',refused.text
    app_row=c.post('/api/applications',json={'invoice_id':i['id'],'offer_id':o['id'],'purpose':'Restock inventory','note':'Smoke test request'},headers={**merchant,'Idempotency-Key':'smoke-request'})
    assert app_row.status_code==200,app_row.text
    app_id=app_row.json()['id']
    pending=c.post('/api/credit/accept',json={'offer_id':o['id'],'consent':consent},headers={**merchant,'Idempotency-Key':'smoke-accept-pending'})
    assert pending.status_code==409 and pending.json()['code']=='APPROVAL_PENDING',pending.text
    decided=c.post(f'/api/applications/{app_id}/decision',json={'decision':'approved','note':'Smoke approval'},headers=lender)
    assert decided.status_code==200 and decided.json()['status']=='approved',decided.text
    loan=c.post('/api/credit/accept',json={'offer_id':o['id'],'consent':consent},headers={**merchant,'Idempotency-Key':'smoke-accept'}).json()['loan_id']
    apps=c.get('/api/applications',headers=merchant).json();assert apps[0]['status']=='accepted'
    assert c.post('/api/disbursements/simulate',json={'loan_id':loan},headers={**merchant,'Idempotency-Key':'smoke-pay'}).status_code==200
    r=c.post('/api/settlements/simulate',json={'loan_id':loan,'days':7,'start_day':1},headers={**merchant,'Idempotency-Key':'smoke-repay'}).json();assert len(r['repayments'])==7
    i=c.post('/api/demo/load-sample-extraction',json={'scenario':'B'},headers=merchant).json()['invoice'];a=c.post('/api/credit/evaluate',json={'invoice_id':i['id']},headers=merchant).json();assert a['reasons'][0]=='DUPLICATE_INVOICE'
    c.post('/api/demo/reset',json={})
    dash=c.get('/api/distributor/1/dashboard',headers=distributor).json()
    update=c.post('/api/distributor/updates',json={'invoice_id':dash['invoices'][0]['id'],'update_type':'dispatch','note':'Smoke dispatch update'},headers=distributor)
    assert update.status_code==200 and update.json()['title']=='Dispatch update shared',update.text
    feed=c.get('/api/lender/activity',headers=lender).json();assert any(e['payload'].get('note')=='Smoke dispatch update' for e in feed)
    i=c.post('/api/demo/load-sample-extraction',json={'scenario':'E'},headers=merchant).json()['invoice'];a=c.post('/api/credit/evaluate',json={'invoice_id':i['id']},headers=merchant).json();assert a['reasons'][0]=='UNAFFORDABLE_REPAYMENT'
print('PASS: A request → lender approval → consent → distributor payment → 7 repayments; B duplicate blocked; E unaffordable blocked; distributor update reaches lender feed')
