from auth_helpers import CREDS,PASSWORD,auth_headers,submit_application,approve_application
from test_financing import CONSENT,create_offer

def test_demo_login_me_logout_and_role_guards(client):
    for role,email in CREDS.items():
        bad=client.post('/api/auth/login',json={'email':email,'password':'wrong'})
        assert bad.status_code==401 and bad.json()['code']=='INVALID_CREDENTIALS'
        assert 'Demo email or password is incorrect' in bad.json()['message']
        r=client.post('/api/auth/login',json={'email':email,'password':PASSWORD})
        assert r.status_code==200 and r.json()['account']['role']==role
        token=r.json()['token'];h={'Authorization':f'Bearer {token}'}
        me=client.get('/api/auth/me',headers=h)
        assert me.status_code==200 and me.json()['email']==email and me.json()['role']==role
        assert client.get('/api/auth/me').status_code==401
        assert client.post('/api/auth/logout',headers=h).status_code==200
        assert client.get('/api/auth/me',headers=h).status_code==401
        assert client.post('/api/auth/login',json={'email':email,'password':'wrong'}).status_code==401

    assert client.get('/api/applications').status_code==401
    assert client.get('/api/lender/activity').status_code==401
    lender=auth_headers(client,'lender');merchant=auth_headers(client,'merchant');distributor=auth_headers(client,'distributor')
    assert client.get('/api/lender/activity',headers=merchant).status_code==403
    assert client.post('/api/applications',json={'invoice_id':1,'offer_id':1},headers={**lender,'Idempotency-Key':'x'}).status_code==403
    assert client.post('/api/distributor/updates',json={'invoice_id':1,'update_type':'dispatch','note':'x'},headers=merchant).status_code==403
    assert client.post('/api/applications/1/decision',json={'decision':'approved','note':''},headers=merchant).status_code==403
    assert client.get('/api/applications',headers=distributor).status_code==200

def test_financing_requires_lender_approval_and_tracks_activity(client):
    invoice=client.post('/api/demo/load-sample-extraction',json={'scenario':'A'},headers=auth_headers(client,'merchant')).json()['invoice']
    client.post('/api/credit/evaluate',json={'invoice_id':invoice['id']},headers=auth_headers(client,'merchant'))
    offer=client.post('/api/credit/offer',json={'invoice_id':invoice['id']},headers=auth_headers(client,'merchant')).json()
    early=client.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':CONSENT},headers={**auth_headers(client,'merchant'),'Idempotency-Key':'early'})
    assert early.status_code==409 and early.json()['code']=='APPROVAL_REQUIRED'

    h=auth_headers(client,'merchant');key=f'application-{offer["id"]}'
    body={'invoice_id':invoice['id'],'offer_id':offer['id'],'purpose':'Seasonal medicine stock','note':'Order for the next two weeks'}
    first=client.post('/api/applications',json=body,headers={**h,'Idempotency-Key':key})
    assert first.status_code==200,first.text
    app=first.json();assert app['status']=='pending_lender' and app['principal_paise']==2840000 and app['purpose']=='Seasonal medicine stock'
    second=client.post('/api/applications',json=body,headers={**h,'Idempotency-Key':key})
    assert second.status_code==200 and second.json()['id']==app['id']
    assert client.post('/api/applications',json=body,headers={**h,'Idempotency-Key':'other-key'}).status_code==409
    pending=client.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':CONSENT},headers={**h,'Idempotency-Key':'pending'})
    assert pending.status_code==409 and pending.json()['code']=='APPROVAL_PENDING'

    lender=auth_headers(client,'lender')
    feed=client.get('/api/lender/activity',headers=lender).json()
    assert feed[0]['type']=='application.submitted' and feed[0]['actor']=='merchant'
    assert 'Seasonal medicine stock' in feed[0]['detail'] and feed[0]['title']=='Financing request submitted'
    listed=client.get('/api/applications',headers=lender).json()
    assert any(x['id']==app['id'] and x['status']=='pending_lender' for x in listed)

    decided=client.post(f'/api/applications/{app["id"]}/decision',json={'decision':'approved','note':'Order and repayments checked'},headers=lender)
    assert decided.status_code==200 and decided.json()['status']=='approved' and decided.json()['decision_note']=='Order and repayments checked'
    again=client.post(f'/api/applications/{app["id"]}/decision',json={'decision':'approved','note':'Duplicate click'},headers=lender)
    assert again.status_code==200 and again.json()['status']=='approved'
    assert client.post(f'/api/applications/{app["id"]}/decision',json={'decision':'rejected','note':'Late change'},headers=lender).status_code==409
    feed=client.get('/api/lender/activity',headers=lender).json()
    assert feed[0]['type']=='application.approved' and feed[0]['actor_label']=='Lending partner'

    accepted=client.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':CONSENT},headers={**h,'Idempotency-Key':'approved'})
    assert accepted.status_code==200,accepted.text
    loan=accepted.json()['loan_id']
    mine=client.get('/api/applications',headers=h).json()
    assert next(x for x in mine if x['id']==app['id'])['status']=='accepted'

    update=client.post('/api/distributor/updates',json={'invoice_id':invoice['id'],'update_type':'dispatch','note':'Two cartons dispatched to Kandivali store'},headers=auth_headers(client,'distributor'))
    assert update.status_code==200 and update.json()['title']=='Dispatch update shared' and update.json()['actor']=='distributor'
    feed=client.get('/api/lender/activity',headers=lender).json()
    assert feed[0]['type']=='distributor.update' and feed[0]['detail'].startswith('Two cartons dispatched')
    d=client.get('/api/distributor/1/dashboard').json()
    assert any(x['payload']['note']=='Two cartons dispatched to Kandivali store' for x in d['updates'])
    assert client.post('/api/disbursements/simulate',json={'loan_id':loan},headers={'Idempotency-Key':'pay'}).status_code==200

def test_rejection_and_reset_keeps_login(client):
    offer=create_offer(client,'F').json()
    r=submit_application(client,offer,purpose='Festival inventory',note='First restock order')
    app=r.json();assert app['status']=='pending_lender' and app['partial'] is True and app['copayment_paise']==1340000
    lender=auth_headers(client,'lender')
    rejected=client.post(f'/api/applications/{app["id"]}/decision',json={'decision':'rejected','note':'Please add another month of settlement history'},headers=lender)
    assert rejected.status_code==200 and rejected.json()['status']=='rejected'
    feed=client.get('/api/lender/activity',headers=lender).json()
    assert feed[0]['type']=='application.rejected' and 'another month' in feed[0]['detail']
    h=auth_headers(client,'merchant')
    blocked=client.post('/api/credit/accept',json={'offer_id':offer['id'],'consent':CONSENT},headers={**h,'Idempotency-Key':'rejected'})
    assert blocked.status_code==409 and blocked.json()['code']=='APPLICATION_REJECTED'
    assert client.post('/api/demo/reset',json={},headers=h).status_code==200
    assert client.get('/api/auth/me',headers=h).status_code==200
    assert client.get('/api/applications',headers=h).json()==[]
