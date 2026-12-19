from test_financing import finance
from app.services.repayment import collect
from app.services.money import quote

def setup(c):
    loan=finance(c)
    assert c.post('/api/disbursements/simulate',json={'loan_id':loan},headers={'Idempotency-Key':'pay'}).status_code==200
    return loan

def test_partial_freeze_duplicate(client):
    loan=setup(client);body={'loan_id':loan,'days':1,'start_day':1,'settlement_paise':100000,'authorized_paise':5000}
    first=client.post('/api/settlements/simulate',json=body,headers={'Idempotency-Key':'day1'})
    assert first.json()['repayments'][0]['collected_paise']==5000
    assert first.json()==client.post('/api/settlements/simulate',json=body,headers={'Idempotency-Key':'day1'}).json()
    assert client.post('/api/settlements/simulate',json=body,headers={'Idempotency-Key':'day1-other'}).status_code==409
    body.update(start_day=2,days=3,settlement_paise=0)
    result=client.post('/api/settlements/simulate',json=body,headers={'Idempotency-Key':'miss'}).json()
    assert result['status']=='defaulted_frozen'
    assert result['repayments'][-1]['shortfall_paise']>result['repayments'][0]['shortfall_paise']

def test_completion(client):
    loan=setup(client)
    r=client.post('/api/settlements/simulate',json={'loan_id':loan,'days':45,'start_day':1},headers={'Idempotency-Key':'all'}).json()
    assert r['status']=='completed' and r['outstanding_paise']==0
    assert sum(x['collected_paise'] for x in r['repayments'])==2882016
    assert len(r['repayments'])==30

def test_overpayment():
    q=quote(2840000,30)
    for available in [0,1,100000000]:
        for authorized in [0,1,100000000]:
            r=collect(q,30,10,available,authorized,100000)
            assert r['collected_paise']<=min(10,available,authorized)
