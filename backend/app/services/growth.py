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
RESERVED = ('offered','pending_review')

def capacity(db, mid):
    m=db.get(Merchant,mid)
    rows=db.query(Settlement).filter_by(merchant_id=mid).order_by(Settlement.date.desc()).limit(30).all()
    avg=sum(r.amount_paise for r in rows)//len(rows) if rows else 0
    # Illustrative liquidity proxy, never a bank balance.
    active=db.query(Loan).filter_by(merchant_id=mid).all()
    debt=sum(max(0,l.outstanding_paise or 0) for l in active)
    from app.models import GrowthBudget, SavingsPlan, InventoryProduct
    budget=db.get(GrowthBudget,mid)
    cash=budget.cash_paise if budget else 0
    reserve=(budget.reserve_paise if budget else 0)+max(0,m.obligations_paise or 0)+debt
    committed=sum(l.principal_paise for l in db.query(PeerLoan).filter(PeerLoan.source_id==mid,PeerLoan.status.in_(RESERVED)).all())
    savings=sum(p.amount_paise for p in db.query(SavingsPlan).filter_by(merchant_id=mid,status='planned'))
    restock=sum(p.ordered_units*p.unit_cost_paise for p in db.query(InventoryProduct).filter_by(merchant_id=mid))
    return {'average_daily_paise':avg,'estimated_paise':cash,'cash_paise':cash,'reserve_paise':reserve,
            'operating_reserve_paise':budget.reserve_paise if budget else 0,
            'committed_paise':committed,'savings_paise':savings,'restock_paise':restock,
            'available_paise':max(0,cash-reserve-committed-savings-restock),'source':'demo_cash_budget'}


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
    return {'metrics':c,'plans':plans(db,mid),'services':[{'id':k,'name':SERVICES[k][0],'description':SERVICES[k][1],'reason':reason,'recommended':recommended,'interested':k in interests} for k,reason,recommended in rules]}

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

def seed_growth(db):
    from app.models import InventoryProduct, GrowthBudget
    for mid in (1,2):
        if not db.get(GrowthBudget,mid):
            db.add(GrowthBudget(merchant_id=mid,cash_paise=5000000,reserve_paise=1000000))
        if not db.query(InventoryProduct).filter_by(merchant_id=mid).first():
            for sku,name,stock,cost,lead,sales in [
                ('PARA','Paracetamol 500 mg',40,1800,3,[8,9,10,8,11,10,9,11,12,10,13,12,11,12]),
                ('ORS','ORS sachets',15,2200,2,[5,6,5,7,6,7,6,7,8,8,9,8,9,8]),
                ('COUGH','Cough syrup',80,9500,4,[4,3,4,5,4,3,4,4,4,3,5,4,4,4]),
                ('VIT','Vitamin tablets',0,6500,5,[0]*14)]:
                db.add(InventoryProduct(merchant_id=mid,sku=sku,name=name,stock=stock,
                    unit_cost_paise=cost,lead_days=lead,daily_sales=sales,ordered_units=0))
    db.flush()

def inventory(db,mid):
    from app.models import InventoryProduct
    from math import ceil
    out=[]
    for p in db.query(InventoryProduct).filter_by(merchant_id=mid).order_by(InventoryProduct.id):
        sales=p.daily_sales
        avg=sum(sales[-7:])/min(7,len(sales)) if sales else 0
        old=sum(sales[-14:-7])/len(sales[-14:-7]) if sales[-14:-7] else 0
        target=ceil(avg*(p.lead_days+7+2))
        quantity=max(0,target-p.stock-p.ordered_units)
        cover=round(p.stock/avg,1) if avg else None
        out.append({'id':p.id,'sku':p.sku,'name':p.name,'stock':p.stock,
          'unit_cost_paise':p.unit_cost_paise,'lead_days':p.lead_days,'daily_sales':sales,
          'daily_average':round(avg,2),'days_left':cover,'recommended_units':quantity,
          'estimated_cost_paise':quantity*p.unit_cost_paise,'ordered_units':p.ordered_units,
          'trend_pct':round((avg-old)/old*100) if old else None,
          'status':'insufficient_history' if not avg else 'urgent' if cover<=p.lead_days else 'reorder' if quantity else 'healthy'})
    return {'products':out,'source':'synthetic_demo','method':'Last 7 days average × (supplier lead time + 7 review days + 2 buffer days), less stock and planned units.'}

def plans(db,mid):
    from app.models import SavingsPlan
    return [{'id':p.id,'kind':p.kind,'amount_paise':p.amount_paise,'months':p.months,
             'contributions_paise':p.amount_paise*(p.months if p.kind=='sip' else 1),'status':p.status}
            for p in db.query(SavingsPlan).filter_by(merchant_id=mid).order_by(SavingsPlan.id.desc())]
