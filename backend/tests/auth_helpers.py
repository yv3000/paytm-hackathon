CREDS={'merchant':'merchant@restock.demo','distributor':'distributor@restock.demo','lender':'lender@restock.demo'}
PASSWORD='Restock@123'

def auth_headers(client,role):
    r=client.post('/api/auth/login',json={'email':CREDS[role],'password':PASSWORD})
    assert r.status_code==200,r.text
    return {'Authorization':'Bearer '+r.json()['token']}

def submit_application(client,offer,purpose='Restock inventory',note='Medicine stock for the week'):
    return client.post('/api/applications',json={'invoice_id':offer['invoice_id'],'offer_id':offer['id'],'purpose':purpose,'note':note},
                       headers={**auth_headers(client,'merchant'),'Idempotency-Key':f'application-{offer["id"]}'})

def approve_application(client,offer,note='Stock and repayment plan verified'):
    r=submit_application(client,offer)
    assert r.status_code==200,r.text
    app=r.json()
    d=client.post(f'/api/applications/{app["id"]}/decision',json={'decision':'approved','note':note},headers=auth_headers(client,'lender'))
    assert d.status_code==200,d.text
    return d.json()
