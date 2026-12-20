def test_shared_lender_activity(client):
    response=client.post('/api/demo/load-sample-extraction',json={'scenario':'A'},headers={'X-Demo-Actor':'distributor'})
    assert response.status_code==200
    events=client.get('/api/lender/activity').json()
    assert events[0]['actor']=='distributor'
    assert events[0]['type']=='invoice.created'
