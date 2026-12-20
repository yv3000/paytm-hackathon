from auth_helpers import auth_headers

def test_shared_lender_activity(client):
    response=client.post('/api/demo/load-sample-extraction',json={'scenario':'A'},headers=auth_headers(client,'distributor'))
    assert response.status_code==200
    assert client.get('/api/lender/activity').status_code==401
    events=client.get('/api/lender/activity',headers=auth_headers(client,'lender')).json()
    assert events[0]['actor']=='distributor' and events[0]['actor_label']=='Distributor'
    assert events[0]['type']=='invoice.created' and events[0]['title']=='Invoice added'
