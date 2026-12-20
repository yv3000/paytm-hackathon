def login(client,email):
    r=client.post('/api/auth/login',json={'email':email+'@restock.demo','password':'Restock@123'})
    assert r.status_code==200,r.text
    return {'Authorization':'Bearer '+r.json()['token']}

def test_peer_lending_flow(client):
    merchant=login(client,'merchant')
    borrower=login(client,'merchant2')
    lender=login(client,'lender')
    cap=client.get('/api/peer',headers=merchant).json()['capacity']['available_paise']
    assert cap>0
    payload={'borrower_id':2,'principal_paise':min(cap,100000),'annual_rate_bps':1200,'days':30}
    r=client.post('/api/peer/offers',headers=merchant,json=payload)
    assert r.status_code==200,r.text
    loan=r.json()['id']
    assert client.post(f'/api/peer/{loan}/decision',headers=merchant,json={'action':'accept'}).status_code==403
    assert client.post(f'/api/peer/{loan}/decision',headers=borrower,json={'action':'accept'}).json()['status']=='pending_review'
    assert client.post(f'/api/peer/{loan}/decision',headers=lender,json={'action':'approve'}).json()['status']=='funded'
    assert client.post(f'/api/peer/{loan}/decision',headers=lender,json={'action':'approve'}).status_code==403
    assert client.post(f'/api/peer/{loan}/decision',headers=borrower,json={'action':'repay'}).json()['status']=='repaid'

def test_services_and_capacity(client):
    merchant=login(client,'merchant')
    lender=login(client,'lender')
    assert client.get('/api/growth/services',headers=lender).status_code==403
    r=client.get('/api/growth/services',headers=merchant)
    assert r.status_code==200
    assert any(s['id']=='qr' for s in r.json()['services'])
    for _ in range(2):
        assert client.post('/api/growth/services/interest',headers=merchant,json={'service':'qr'}).status_code==200
    assert client.get('/api/growth/services',headers=merchant).json()['services'][0]['interested']
    assert client.post('/api/peer/offers',headers=merchant,json={'borrower_id':2,'principal_paise':100000000,'annual_rate_bps':1200,'days':30}).status_code==400

def test_shared_budget_and_plan_cancellation(client):
    h=login(client,'merchant')
    before=client.get('/api/peer',headers=h).json()['capacity']['available_paise']
    payload={'kind':'sip','amount_paise':100000,'months':12}
    headers={**h,'Idempotency-Key':'sip-plan-one'}
    first=client.post('/api/growth/plans',headers=headers,json=payload)
    assert first.status_code==200
    assert client.post('/api/growth/plans',headers=headers,json=payload).json()==first.json()
    view=client.get('/api/growth/services',headers=h).json()
    assert view['metrics']['available_paise']==before-100000
    assert len(view['plans'])==1
    assert view['plans'][0]['contributions_paise']==1200000
    assert client.post('/api/growth/plans',headers=h,json={**payload,'amount_paise':before}).status_code==400
    assert client.post('/api/growth/plans/'+str(first.json()['id'])+'/cancel',headers=login(client,'merchant2'),json={}).status_code==403
    assert client.post('/api/growth/plans/'+str(first.json()['id'])+'/cancel',headers=h,json={}).status_code==200
    assert client.get('/api/peer',headers=h).json()['capacity']['available_paise']==before

def test_inventory_forecast_order_and_receipt(client):
    h=login(client,'merchant')
    rows=client.get('/api/inventory',headers=h).json()['products']
    p=rows[0]
    assert p['recommended_units']>0 and p['daily_average']>0
    assert rows[-1]['status']=='insufficient_history'
    assert rows[-1]['recommended_units']==0
    other=login(client,'merchant2')
    assert client.post('/api/inventory/'+str(p['id'])+'/plan',headers=other,json={'units':1}).status_code==403
    initial=client.get('/api/peer',headers=h).json()['capacity']
    path='/api/inventory/'+str(p['id'])
    assert client.post(path+'/plan',headers=h,json={'units':10}).status_code==200
    assert client.post(path+'/plan',headers=h,json={'units':10}).status_code==200
    planned=client.get('/api/inventory',headers=h).json()
    assert planned['capacity']['available_paise']==initial['available_paise']-10*p['unit_cost_paise']
    assert client.post(path+'/receive',headers=h,json={}).status_code==200
    assert client.post(path+'/receive',headers=h,json={}).status_code==400
    after=client.get('/api/inventory',headers=h).json()
    assert after['products'][0]['stock']==p['stock']+10
    assert after['capacity']['cash_paise']==initial['cash_paise']-10*p['unit_cost_paise']
    assert client.post(path,headers=h,json={'stock':40,'lead_days':3,'daily_sales':[10]*14}).status_code==200
    updated=client.get('/api/inventory',headers=h).json()['products'][0]
    assert updated['daily_average']==10
    assert updated['days_left']==4
    assert updated['recommended_units']==80
    assert client.post(path,headers=h,json={'stock':40,'lead_days':3,'daily_sales':[-1]*14}).status_code==400

def test_peer_balances_idempotency_and_reservation(client):
    h=login(client,'merchant');b=login(client,'merchant2');review=login(client,'lender')
    def cash(headers):return client.get('/api/peer',headers=headers).json()['capacity']['cash_paise']
    source_cash=cash(h);borrower_cash=cash(b)
    body={'borrower_id':2,'principal_paise':100000,'annual_rate_bps':1200,'days':30}
    headers={**h,'Idempotency-Key':'peer-one'}
    r=client.post('/api/peer/offers',headers=headers,json=body)
    assert r.status_code==200
    assert client.post('/api/peer/offers',headers=headers,json=body).json()==r.json()
    assert len(client.get('/api/peer',headers=h).json()['loans'])==1
    path='/api/peer/'+str(r.json()['id'])+'/decision'
    assert client.post(path,headers=b,json={'action':'accept'}).status_code==200
    assert client.post(path,headers=review,json={'action':'approve'}).status_code==200
    assert cash(h)==source_cash-100000 and cash(b)==borrower_cash+100000
    assert client.post(path,headers=b,json={'action':'repay'}).status_code==200
    assert cash(h)==source_cash+r.json()['interest_paise']
    assert cash(b)==borrower_cash-r.json()['interest_paise']

def test_budget_cannot_release_committed_cash(client):
    h=login(client,'merchant')
    assert client.post('/api/growth/plans',headers=h,json={'kind':'gold','amount_paise':100000,'months':1}).status_code==200
    assert client.post('/api/growth/budget',headers=h,json={'cash_paise':1000000,'reserve_paise':1000000}).status_code==400
    assert client.get('/api/inventory',headers=login(client,'lender')).status_code==403
