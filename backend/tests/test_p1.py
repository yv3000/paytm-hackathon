from test_financing import create_offer,finance

def test_forecast(client,monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY',raising=False)
    a=client.get('/api/merchants/1/restock-insight').json();b=client.get('/api/merchants/1/restock-insight').json()
    assert a==b and a['source']=='template_fallback'
    assert a['average_7_days']==round(sum(a['sales_units'][-7:])/7,2)
    assert a['recommended_financing_paise']==a['reorder_quantity']*10000

def test_languages(client,monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY',raising=False)
    offer=create_offer(client).json()
    for language in ('en-IN','hi-IN','mr-IN'):
        r=client.post('/api/voice/explain',json={'offer_id':offer['id'],'language':language}).json()
        assert all(s in r['text'] for s in ['₹28,400.00','₹420.16','₹28,820.16','₹960.67','₹960.73','30'])
        assert r['source']=='template_fallback'

def test_portfolio_history(client):
    before=client.get('/api/lender/portfolio').json()
    dbefore=client.get('/api/distributor/1/dashboard').json()
    loan=finance(client)
    client.post('/api/disbursements/simulate',json={'loan_id':loan},headers={'Idempotency-Key':'pay'})
    p=client.get('/api/lender/portfolio').json();d=client.get('/api/distributor/1/dashboard').json()
    assert p['financed_paise']-before['financed_paise']==2840000
    assert p['active_count']-before['active_count']==1
    assert p['total_loans']-before['total_loans']==1
    assert d['payments'][0]['amount_paise']==2840000 and d['payments'][0]['invoice_number']=='MP-2026-2840'
    assert d['payments_received_paise']-dbefore['payments_received_paise']==2840000
    assert d['total_invoiced_paise']-dbefore['total_invoiced_paise']==2840000
    assert len(d['invoices'])==len(dbefore['invoices'])+1

def test_ai_numeric_grounding(client,monkeypatch):
    import asyncio
    from app.services.voice_text import grounded,numeric_tokens
    monkeypatch.delenv('GEMINI_API_KEY',raising=False)
    assert asyncio.run(grounded('facts','safe text'))['text']=='safe text'
    assert numeric_tokens('₹28,400.00 and 28400.00')=={'28400.00'}
