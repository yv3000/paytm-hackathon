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
