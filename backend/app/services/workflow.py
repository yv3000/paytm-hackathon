from datetime import timedelta
from app.config import now
from app.models import *
from .core import fail,assess
from .audit import append

ACTOR_LABELS={'merchant':'Merchant','distributor':'Distributor','lender':'Lending partner','demo':'System'}

def _merchant(db,mid):
    m=db.get(Merchant,mid) if mid else None
    return m

def _distributor_name(db,did):
    d=db.get(Distributor,did) if did else None
    return d.name if d else 'Unassigned distributor'

def _mmss(value):
    try:
        return value.strftime('%d %b %Y, %I:%M %p').lstrip('0')
    except Exception: return ''

def describe_event(db,event):
    p=event.payload or {}; kind=event.type
    inv=db.get(Invoice,p.get('invoice_id')) if p.get('invoice_id') else None
    merchant=_merchant(db,p.get('merchant_id') or (inv.merchant_id if inv else None))
    actor=event.actor or 'demo'
    title='Activity recorded'; detail=''; tone='neutral'
    def rs(paise):
        p=int(paise or 0); sign='-' if p<0 else ''; p=abs(p); r,f=divmod(p,100)
        s=str(r); out=''
        if len(s)>3:
            last=s[-3:]; head=s[:-3]; parts=[]
            while len(head)>2: parts.insert(0,head[-2:]); head=head[:-2]
            if head: parts.insert(0,head)
            out=','.join(parts+[last])
        else: out=s
        return f'{sign}₹{out}'+(f'.{f:02d}' if f else '')
    if kind=='invoice.created':
        number=inv.data.get('invoice_number') if inv else None
        title='Invoice added'
        detail=f"{number or 'Invoice'} · {rs(inv.data.get('grand_total_paise') if inv else 0)}" + (f" · {merchant.name}" if merchant else '')
        tone='info'
    elif kind=='credit.assessed':
        dec=p.get('decision','')
        label={'eligible':'Eligible','manual_review':'Needs review','not_eligible':'Not eligible'}.get(dec,'Checked')
        title='Eligibility checked'; detail=f"{label} · score {p.get('score','—')}/100"; tone='good' if dec=='eligible' else 'warn' if dec=='manual_review' else 'bad'
    elif kind=='offer.created':
        title='Credit offer prepared'; detail=f"{rs(p.get('principal_paise'))} for {p.get('tenure_days','—')} days"; tone='info'
    elif kind=='application.submitted':
        title='Financing request submitted'
        detail=f"{rs(p.get('principal_paise'))} for {p.get('tenure_days','—')} days · {p.get('purpose','Restock inventory')}" + (f" · {merchant.name}" if merchant else '')
        tone='warn'
    elif kind=='application.approved':
        title='Financing request approved'; detail=f"{rs(p.get('principal_paise'))} · {p.get('merchant_name') or (merchant.name if merchant else 'Merchant')}"; tone='good'
    elif kind=='application.rejected':
        title='Financing request declined'; detail=(p.get('decision_note') or 'No reason added') + (f" · {p.get('merchant_name') or (merchant.name if merchant else '')}" if (p.get('merchant_name') or merchant) else ''); tone='bad'
    elif kind=='loan.accepted':
        title='Offer accepted'; detail='Repayment schedule created'; tone='good'
    elif kind=='distributor.paid':
        title='Distributor payment simulated'; detail=f"{rs(p.get('amount_paise'))} sent to {_distributor_name(db,p.get('distributor_id'))}"; tone='good'
    elif kind=='repayment.simulated':
        status=p.get('status')
        if status=='missed':
            title='Repayment missed'; detail=f"Day {p.get('day_index','—')} · {rs(p.get('shortfall_paise'))} shortfall"; tone='bad'
        elif status=='partial':
            title='Partial repayment collected'; detail=f"Day {p.get('day_index','—')} · {rs(p.get('collected_paise'))} collected"; tone='warn'
        else:
            title='Repayment collected'; detail=f"Day {p.get('day_index','—')} · {rs(p.get('collected_paise'))}"; tone='good'
    elif kind=='loan.completed':
        title='Restock fully repaid'; detail='Loan completed'; tone='good'
    elif kind=='loan.frozen':
        title='Future credit frozen'; detail='Three missed repayment days'; tone='bad'
    elif kind=='distributor.update':
        label={'dispatch':'Dispatch update shared','delivery':'Delivery update shared','payment_followup':'Payment follow-up raised'}.get(p.get('update_type'),'Distributor update')
        title=label; detail=(p.get('note') or '') + (f" · {inv.data.get('invoice_number') if inv else 'Invoice'}" if inv else ''); tone='info'
    elif kind=='seed.version':
        title='Synthetic demo prepared'; detail='Seeded merchants, distributors, invoices and repayment history'
    else:
        title=kind.replace('.',' ').replace('_',' ').capitalize()
    return {'id':event.id,'type':kind,'ts':event.ts,'actor':actor,'actor_label':ACTOR_LABELS.get(actor,actor.title()),
            'title':title,'detail':detail,'tone':tone,'payload':p,
            'invoice_id':p.get('invoice_id'),'invoice_number':inv.data.get('invoice_number') if inv else None,
            'merchant_id':p.get('merchant_id') or (inv.merchant_id if inv else None),
            'merchant_name':merchant.name if merchant else None}

def lender_activity(db,limit=80):
    rows=db.query(AuditEvent).filter(AuditEvent.type!='demo.reset').order_by(AuditEvent.id.desc()).limit(limit).all()
    return [describe_event(db,e) for e in rows]

def application_json(db,app):
    inv=db.get(Invoice,app.invoice_id); offer=db.get(CreditOffer,app.offer_id)
    merchant=_merchant(db,app.merchant_id); dist=_distributor_name(db,app.distributor_id)
    data=app.data or (offer.data if offer else {}) or {}
    return {
        'id':app.id,'status':app.status,'purpose':app.purpose,'note':app.note or '',
        'submitted_at':app.submitted_at,'decided_at':app.decided_at,'decision_note':app.decision_note or '','decided_by':app.decided_by,
        'merchant_id':app.merchant_id,'merchant_name':merchant.name if merchant else 'Merchant','merchant_location':merchant.location if merchant else '',
        'distributor_id':app.distributor_id,'distributor_name':dist,
        'invoice_id':app.invoice_id,'invoice_number':inv.data.get('invoice_number') if inv else None,
        'invoice_date':inv.data.get('invoice_date') if inv else None,'invoice_amount_paise':inv.data.get('grand_total_paise',0) if inv else 0,
        'offer_id':app.offer_id,'offer_status':offer.status if offer else None,'offer_expires_at':offer.expires_at if offer else None,
        'principal_paise':data.get('principal_paise',0),'total_paise':data.get('total_paise',0),'interest_paise':data.get('interest_paise',0),
        'tenure_days':data.get('tenure_days',0),'daily_paise':data.get('daily_paise',0),'final_paise':data.get('final_paise',0),
        'partial':bool(data.get('partial')),'copayment_paise':data.get('copayment_paise',0),'offer':data,
    }

def applications_for(db,role):
    rows=db.query(FinancingApplication).order_by(FinancingApplication.id.desc()).all()
    if role=='distributor':
        rows=[a for a in rows if a.distributor_id is not None]
    return [application_json(db,a) for a in rows]

def submit_application(db,account,body,idempotency_key):
    from . import transactions
    transactions.begin(db)
    payload={'type':'application.create','invoice_id':body.invoice_id,'offer_id':body.offer_id,'purpose':body.purpose,'note':body.note}
    old=transactions.replay(db,idempotency_key,payload)
    if old: return old
    invoice=db.get(Invoice,body.invoice_id)
    if not invoice: fail('NOT_FOUND','Invoice not found',404)
    offer=db.get(CreditOffer,body.offer_id)
    if not offer: fail('NOT_FOUND','Credit offer not found',404)
    if offer.invoice_id!=invoice.id: fail('INVALID_OFFER','This offer does not belong to the selected invoice',400)
    if db.query(FinancingApplication).filter_by(offer_id=offer.id).first(): fail('APPLICATION_EXISTS','A financing request already exists for this offer.',409)
    if offer.status!='offered': fail('OFFER_NOT_AVAILABLE','This offer can no longer be submitted.',409)
    from datetime import datetime
    try:
        if now()>datetime.fromisoformat(offer.expires_at): fail('OFFER_EXPIRED','This offer expired. Refresh the offer before submitting a request.',409)
    except ValueError: pass
    assessment=assess(db,invoice,offer.data.get('tenure_days',30),persist=False)
    if assessment['decision']!='eligible': fail('NOT_ELIGIBLE','This invoice is no longer eligible for an offer.',409,assessment)
    app=FinancingApplication(merchant_id=invoice.merchant_id,distributor_id=invoice.distributor_id,invoice_id=invoice.id,offer_id=offer.id,
        status='pending_lender',purpose=body.purpose.strip(),note=body.note.strip(),data={**offer.data,'assessment':assessment},submitted_at=now().isoformat(),idempotency_key=idempotency_key)
    db.add(app); db.flush(); offer.status='pending_approval'
    append(db,'application.submitted',{'application_id':app.id,'offer_id':offer.id,'invoice_id':invoice.id,'merchant_id':invoice.merchant_id,
        'distributor_id':invoice.distributor_id,'merchant_name':(db.get(Merchant,invoice.merchant_id).name if db.get(Merchant,invoice.merchant_id) else 'Merchant'),
        'principal_paise':offer.data.get('principal_paise',0),'tenure_days':offer.data.get('tenure_days',0),'purpose':app.purpose,'note':app.note},actor='merchant')
    result=application_json(db,app)
    transactions.record(db,idempotency_key,payload,result)
    return result

def decide_application(db,account,app_id,body):
    from . import transactions
    transactions.begin(db)
    app=db.get(FinancingApplication,app_id)
    if not app: fail('NOT_FOUND','Financing request not found',404)
    if app.status in ('approved','rejected','accepted'):
        if app.status==body.decision: return application_json(db,app)
        fail('ALREADY_DECIDED','This financing request has already been decided.',409)
    if app.status!='pending_lender': fail('NOT_PENDING','This request is not awaiting review.',409)
    offer=db.get(CreditOffer,app.offer_id); invoice=db.get(Invoice,app.invoice_id)
    if not offer or not invoice: fail('NOT_FOUND','Related offer or invoice is missing',404)
    note=body.note.strip()
    if body.decision=='approved':
        assessment=assess(db,invoice,app.data.get('tenure_days',30),persist=False)
        if assessment['decision']!='eligible': fail('NOT_ELIGIBLE','This invoice no longer meets eligibility checks.',409,assessment)
        offer.status='approved'; offer.expires_at=(now()+timedelta(minutes=30)).isoformat()
        app.status='approved'
        kind='application.approved'
    else:
        offer.status='rejected'; app.status='rejected'
        kind='application.rejected'
    app.decision_note=note; app.decided_by=account.name; app.decided_at=now().isoformat()
    db.flush()
    merchant=db.get(Merchant,app.merchant_id)
    append(db,kind,{'application_id':app.id,'offer_id':offer.id,'invoice_id':invoice.id,'merchant_id':app.merchant_id,
        'distributor_id':app.distributor_id,'merchant_name':merchant.name if merchant else 'Merchant','principal_paise':app.data.get('principal_paise',0),
        'tenure_days':app.data.get('tenure_days',0),'decision_note':note,'decided_by':account.name},actor='lender')
    return application_json(db,app)

def add_distributor_update(db,body):
    invoice=db.get(Invoice,body.invoice_id)
    if not invoice: fail('NOT_FOUND','Invoice not found',404)
    if invoice.distributor_id is None: fail('UNASSIGNED_INVOICE','Assign this invoice to a verified distributor before sharing an update.',409)
    merchant=db.get(Merchant,invoice.merchant_id)
    p={'invoice_id':invoice.id,'merchant_id':invoice.merchant_id,'distributor_id':invoice.distributor_id,'update_type':body.update_type,'note':body.note.strip(),
       'merchant_name':merchant.name if merchant else 'Merchant'}
    event=append(db,'distributor.update',p,actor='distributor')
    return describe_event(db,event)
