from app.models import Merchant, Settlement, Loan, PeerLoan, ServiceInterest
from app.services.core import fail
from app.services.audit import append
from app.config import now

SERVICES = {
    'gold': ('Explore gold', 'Save an interest in learning about gold before choosing a provider.'),
    'sip': ('Explore mutual fund SIPs', 'Explore regular contributions and choose an amount after reviewing your business cash needs.'),
    'qr': ('Paytm QR', 'Accept in-store digital payments.'),
    'soundbox': ('Paytm Soundbox', 'Hear payment confirmations at the counter.'),
    'links': ('Payment Links', 'Collect remote payments through a shared link.'),
    'insights': ('Business insights', 'Review settlement trends and plan inventory.'),
}
RESERVED = ('offered','pending_review','funded')

def capacity(db, mid):
    m=db.get(Merchant,mid)
    rows=db.query(Settlement).filter_by(merchant_id=mid).order_by(Settlement.date.desc()).limit(30).all()
    avg=sum(r.amount_paise for r in rows)//len(rows) if rows else 0
    # Illustrative liquidity proxy, never a bank balance.
    active=db.query(Loan).filter_by(merchant_id=mid).all()
    debt=sum(max(0,l.outstanding_paise or 0) for l in active)
    reserve=max(0,m.obligations_paise or 0)+avg*7+debt
    estimated=sum(r.amount_paise for r in rows)
    committed=sum(l.principal_paise for l in db.query(PeerLoan).filter(PeerLoan.source_id==mid,PeerLoan.status.in_(RESERVED)).all())
    return {'average_daily_paise':avg,'estimated_paise':estimated,'reserve_paise':reserve,'available_paise':max(0,estimated-reserve-committed)}

def recommendations(db,mid):
    c=capacity(db,mid); avg=c['average_daily_paise']
    rules=[
      ('qr','Daily settlements are present.' if avg else 'Start accepting digital payments.',True),
      ('soundbox','Higher daily settlement volume may benefit from audio confirmation.',avg>=10000),
      ('links','Useful for remote orders as sales grow.',avg>=20000),
      ('insights','Use settlement trends to plan restocking.',avg>0),
      ('gold','Educational option. Settlement history alone cannot establish investable cash or suitability.',False),
      ('sip','Educational option. Review recurring expenses and available cash before considering a recurring contribution.',False)]
    interests={x.service for x in db.query(ServiceInterest).filter_by(merchant_id=mid).all()}
    return {'metrics':c,'services':[{'id':k,'name':SERVICES[k][0],'description':SERVICES[k][1],'reason':reason,'recommended':recommended,'interested':k in interests} for k,reason,recommended in rules]}

def peer_json(db,l):
    return {'id':l.id,'source_id':l.source_id,'borrower_id':l.borrower_id,
      'source_name':db.get(Merchant,l.source_id).name,'borrower_name':db.get(Merchant,l.borrower_id).name,
      'principal_paise':l.principal_paise,'annual_rate_bps':l.annual_rate_bps,'days':l.days,'status':l.status,
      'interest_paise':(l.principal_paise*l.annual_rate_bps*l.days+3650000//2)//3650000}

def peer_list(db,mid=None):
    q=db.query(PeerLoan)
    if mid is not None:
        from sqlalchemy import or_
        q=q.filter(or_(PeerLoan.source_id==mid,PeerLoan.borrower_id==mid))
    return [peer_json(db,l) for l in q.order_by(PeerLoan.id.desc()).all()]
