from scripts.seed import seed
from app.database import Session
from app.models import *

def test_portfolio_reconciles(client):
    p=client.get('/api/lender/portfolio').json()
    assert p['total_loans']==len(p['loans'])==p['active_count']+p['overdue_count']+p['completed_count']
    assert p['active_count']==len(p['active_loans'])
    assert p['overdue_count']==len(p['overdue_accounts'])
    assert p['financed_paise']==sum(l['principal_paise'] for l in p['loans'])
    assert p['outstanding_paise']==sum(l['outstanding_paise'] for l in p['loans'])
    assert p['collected_paise']==sum(c['collected_paise'] for c in p['collections'])
    assert p['collected_paise']==sum(l['repaid_paise'] for l in p['loans'])
    for l in p['loans']:
        assert l['total_paise']==l['principal_paise']+l['interest_paise']
        assert l['outstanding_paise']==l['total_paise']-l['repaid_paise']
        assert l['outstanding_paise']>=0
        if l['status']=='completed': assert l['outstanding_paise']==0
        else: assert l['outstanding_paise']>0
    assert sum(p['score_distribution'].values())==len(p['assessments'])
    assert p['fraud_alerts']==len(p['flagged_invoices'])
    assert len({f['invoice_id'] for f in p['flagged_invoices']})==len(p['flagged_invoices'])
    assert all(f['reasons'] or f['warnings'] for f in p['flagged_invoices'])

def test_seeded_business_story(client):
    p=client.get('/api/lender/portfolio').json()
    assert p['total_loans']>=8 and p['completed_count']>=2 and p['active_count']>=3 and p['overdue_count']>=2
    m1=client.get('/api/merchants/1').json()
    assert m1['completed_loans']==2 and m1['active_loans']==0 and m1['frozen_loans']==0
    assert m1['available_limit_paise']==5000000 and m1['monthly_settlement_paise']==124000000
    assert m1['daily_average_paise']==4133333
    m2=client.get('/api/merchants/2').json(); assert m2['active_loans']==0 and m2['frozen_loans']==0
    m3=client.get('/api/merchants/3').json(); assert m3['completed_loans']==0 and m3['active_loans']==0 and m3['frozen_loans']==0
    for mid in (5,6,8,9): assert client.get(f'/api/merchants/{mid}').json()['active_loans']==1
    for mid in (7,12): assert client.get(f'/api/merchants/{mid}').json()['frozen_loans']==1
    activity=client.get('/api/merchants/1/activity').json()
    assert 0<len(activity)<=12 and any(r['type']=='loan.completed' for r in activity)

def test_distributor_dashboards_reconcile(client):
    seen=0; ids=set()
    for did in range(1,6):
        d=client.get(f'/api/distributor/{did}/dashboard').json()
        assert d['payments_received_paise']==sum(x['amount_paise'] for x in d['payments'])
        assert d['receivables_paise']==sum(r['receivable_paise'] for r in d['invoices'])
        assert d['total_invoiced_paise']==d['payments_received_paise']+d['receivables_paise']
        for r in d['invoices']:
            assert r['received_paise']+r['receivable_paise']==r['amount_paise']
            assert r['merchant_name'] and r['merchant_location'] and r['invoice_number']
            ids.add(r['id'])
        assert d['invoices']==sorted(d['invoices'],key=lambda r:(r['invoice_date'],r['id']),reverse=True)
        seen+=len(d['invoices'])
    assert seen==len(ids)==49
    d1=client.get('/api/distributor/1/dashboard').json()
    assert len(d1['invoices'])>=10 and {'verified','blocked','review','uploaded','financed','paid'}.issubset({r['status'] for r in d1['invoices']})
    with Session() as db: assert db.query(Invoice).count()==50
    with Session() as db:
        unassigned=db.query(Invoice).filter_by(distributor_id=None).all()
        assert len(unassigned)==1 and unassigned[0].data['distributor_name']=='Unknown Supplier'

def test_seed_is_idempotent(client):
    with Session() as db:
        before=(db.query(Merchant).count(),db.query(Invoice).count(),db.query(Loan).count(),db.query(Repayment).count(),db.query(AuditEvent).count())
    assert seed()=={'merchants':20,'distributors':5,'settlements':1800,'invoices':50}
    with Session() as db:
        after=(db.query(Merchant).count(),db.query(Invoice).count(),db.query(Loan).count(),db.query(Repayment).count(),db.query(AuditEvent).count())
    assert before==after
