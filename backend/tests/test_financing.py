from auth_helpers import auth_headers,approve_application

CONSENT={'accepted':True,'language':'en-IN','text_version':'v1','purposes':['invoice_financing','settlement_repayment'],'data_categories':['invoice','settlements']}
def create_offer(c,scenario='A',tenure=30):
    invoice=c.post('/api/demo/load-sample-extraction',json={'scenario':scenario}).json()['invoice']
    return c.post('/api/credit/offer',json={'invoice_id':invoice['id'],'tenure_days':tenure})
def approve_offer(c,offer): return approve_application(c,offer)

def finance(c):
    offer=create_offer(c).json();approve_offer(c,offer);r=c.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':CONSENT},headers={**auth_headers(c,'merchant'),'Idempotency-Key':'accept-1'})
    assert r.status_code==200,r.text
    return r.json()['loan_id']
def test_consent(client):
    offer=create_offer(client).json()
    assert client.post('/api/credit/accept',json={'offer_id':offer['id']},headers={'Idempotency-Key':'a'}).status_code==422
    assert client.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':{**CONSENT,'accepted':False}},headers={'Idempotency-Key':'a'}).status_code==422

def test_idempotent_accept_and_payment(client):
    offer=create_offer(client).json();approve_offer(client,offer);body={'offer_id':offer['id'],'consent':CONSENT};headers={**auth_headers(client,'merchant'),'Idempotency-Key':'same'}
    a=client.post('/api/credit/accept',json=body,headers=headers)
    b=client.post('/api/credit/accept',json=body,headers=headers)
    assert a.status_code==200 and a.json()==b.json()
    loan=a.json()['loan_id'];body={'loan_id':loan};headers={'Idempotency-Key':'payment'}
    a=client.post('/api/disbursements/simulate',json=body,headers=headers)
    assert a.json()==client.post('/api/disbursements/simulate',json=body,headers=headers).json()
    assert a.json()['recipient']=='distributor'
    assert client.post('/api/disbursements/simulate',json=body,headers={'Idempotency-Key':'other'}).status_code==409

def test_active_rejection(client):
    finance(client)
    from app.services.core import sample_data
    d=sample_data();d['invoice_number']='NEW'
    invoice=client.post('/api/invoices/verify',json={'merchant_id':1,'data':d}).json()['invoice']
    result=client.post('/api/credit/evaluate',json={'invoice_id':invoice['id']}).json()
    assert 'ACTIVE_LOAN_EXISTS' in result['reasons']

def test_scenario_gates_and_partial(client):
    cases=[('C','INVALID_ARITHMETIC'),('D','UNVERIFIED_DISTRIBUTOR'),('E','UNAFFORDABLE_REPAYMENT')]
    for case,reason in cases:
        inv=client.post('/api/demo/load-sample-extraction',json={'scenario':case}).json()['invoice']
        result=client.post('/api/credit/evaluate',json={'invoice_id':inv['id']}).json()
        assert result['reasons'][0]==reason
    offer=create_offer(client,'F').json()
    assert offer['partial'] is True and offer['principal_paise']==1500000 and offer['copayment_paise']==1340000

def test_expired_offer(client):
    from app.database import Session
    from app.models import CreditOffer
    offer=create_offer(client).json();approve_offer(client,offer)
    with Session.begin() as db:db.get(CreditOffer,offer['id']).expires_at='2026-12-19T00:00:00'
    r=client.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':CONSENT},headers={**auth_headers(client,'merchant'),'Idempotency-Key':'expired'})
    assert r.status_code==409 and r.json()['code']=='OFFER_EXPIRED'
