from app.models import *
from app.services.core import inr, merchant_info, pretty_date
from app.services.profiles import DISTRIBUTOR_META, MERCHANT_META
from app.services.workflow import describe_event

def _merchant_name(db,id):
    m=db.get(Merchant,id) if id else None
    return m.name if m else 'Merchant'

def _invoice_number(inv):
    return inv.data.get('invoice_number') if inv else None

def _audit_ts_map(db,kind,key='loan_id'):
    out={}
    for ev in db.query(AuditEvent).filter_by(type=kind).order_by(AuditEvent.id).all():
        payload=ev.payload or {}
        if key in payload: out[payload[key]]=ev.ts
    return out

def merchant_activity(db,merchant_id,limit=12):
    invoices=db.query(Invoice).filter_by(merchant_id=merchant_id).all()
    inv_ids={i.id for i in invoices}; inv_map={i.id:i for i in invoices}
    loans=db.query(Loan).filter_by(merchant_id=merchant_id).all(); loan_ids={l.id for l in loans}
    offers=db.query(CreditOffer).filter(CreditOffer.invoice_id.in_(inv_ids)).all() if inv_ids else []
    offer_ids={o.id for o in offers}
    events=db.query(AuditEvent).order_by(AuditEvent.id.desc()).all()
    rows=[]
    for ev in events:
        p=ev.payload or {}
        if not (p.get('invoice_id') in inv_ids or p.get('loan_id') in loan_ids or p.get('offer_id') in offer_ids): continue
        title='Activity'; detail=''; tone='neutral'
        if ev.type=='invoice.created':
            inv=inv_map.get(p.get('invoice_id'))
            title='Invoice added'
            if inv: detail=f"{inv.data.get('invoice_number','Invoice')} from {inv.data.get('distributor_name','distributor')}"
        elif ev.type=='credit.assessed':
            dec=p.get('decision','')
            label={'eligible':'Eligible','manual_review':'Needs review','not_eligible':'Not eligible'}.get(dec,'Checked')
            title='Eligibility checked'; detail=f"{label} · score {p.get('score','—')}/100"
            tone='good' if dec=='eligible' else 'warn' if dec=='manual_review' else 'bad'
        elif ev.type=='offer.created':
            title='Credit offer prepared'; detail=f"{inr(p.get('principal_paise',0))} for {p.get('tenure_days','—')} days"
        elif ev.type=='loan.accepted':
            title='Offer accepted'; detail='Repayment schedule created'; tone='good'
        elif ev.type=='distributor.paid':
            title='Distributor payment simulated'; detail=f"{inr(p.get('amount_paise',0))} sent to distributor"
        elif ev.type=='repayment.simulated':
            status=p.get('status')
            if status=='missed':
                title='Repayment missed'; detail=f"Day {p.get('day_index','—')} · {inr(p.get('shortfall_paise',0))} shortfall"; tone='bad'
            elif status=='partial':
                title='Partial repayment collected'; detail=f"Day {p.get('day_index','—')} · {inr(p.get('collected_paise',0))} collected"; tone='warn'
            else:
                title='Repayment collected'; detail=f"Day {p.get('day_index','—')} · {inr(p.get('collected_paise',0))}"; tone='good'
        elif ev.type=='loan.completed':
            title='Restock fully repaid'; detail='Loan completed'; tone='good'
        elif ev.type=='loan.frozen':
            title='Future credit frozen'; detail='Three missed repayment days'; tone='bad'
        else:
            continue
        rows.append({'id':ev.id,'type':ev.type,'ts':ev.ts,'title':title,'detail':detail,'tone':tone})
        if len(rows)>=limit: break
    return rows

def distributor_dashboard(db,id):
    d=get_distributor(db,id)
    invoices=db.query(Invoice).filter_by(distributor_id=id).all()
    loans={l.invoice_id:l for l in db.query(Loan).all() if l.invoice_id}
    disb_by_loan={x.loan_id:x for x in db.query(Disbursement).all()}
    paid_on=_audit_ts_map(db,'distributor.paid')
    rows=[]
    for inv in invoices:
        loan=loans.get(inv.id)
        disb=disb_by_loan.get(loan.id) if loan else None
        received=disb.amount_paise if disb else 0
        total=inv.data.get('grand_total_paise',0)
        rows.append({
            'id':inv.id,'invoice_number':inv.data.get('invoice_number'),'merchant_id':inv.merchant_id,
            'merchant_name':_merchant_name(db,inv.merchant_id),'merchant_location':(db.get(Merchant,inv.merchant_id).location if db.get(Merchant,inv.merchant_id) else ''),
            'invoice_date':inv.data.get('invoice_date'),'due_date':inv.data.get('due_date'),
            'amount_paise':total,'tax_paise':inv.data.get('tax_paise',0),'subtotal_paise':inv.data.get('subtotal_paise',0),
            'status':inv.status,'source':inv.source,'received_paise':received,'receivable_paise':max(0,total-received),
            'loan_id':loan.id if loan else None,
        })
    rows.sort(key=lambda r:(r['invoice_date'] or '',r['id']),reverse=True)
    payments=[]
    for p in db.query(Disbursement).filter_by(distributor_id=id).order_by(Disbursement.id.desc()).all():
        loan=db.get(Loan,p.loan_id); inv=db.get(Invoice,loan.invoice_id) if loan and loan.invoice_id else None
        payments.append({'id':p.id,'loan_id':p.loan_id,'invoice_id':inv.id if inv else None,'invoice_number':_invoice_number(inv),
            'merchant_name':_merchant_name(db,loan.merchant_id) if loan else 'Merchant','merchant_location':(db.get(Merchant,loan.merchant_id).location if loan and db.get(Merchant,loan.merchant_id) else ''),
            'amount_paise':p.amount_paise,'simulated':True,'paid_on':paid_on.get(p.loan_id)})
    total_invoiced=sum(r['amount_paise'] for r in rows)
    payments_received=sum(r['amount_paise'] for r in payments)
    updates=[describe_event(db,e) for e in db.query(AuditEvent).filter_by(type='distributor.update').order_by(AuditEvent.id.desc()).all()
             if (e.payload or {}).get('distributor_id')==id][:12]
    return {'id':d.id,'name':d.name,'invoices':rows,'total_invoiced_paise':total_invoiced,
        'receivables_paise':sum(r['receivable_paise'] for r in rows),'payments_received_paise':payments_received,
        'payments':payments,'simulated':True,'updates':updates}

def get_distributor(db,id):
    d=db.get(Distributor,id)
    if not d:
        from app.services.core import fail
        fail('NOT_FOUND','Distributor not found',404)
    return d

def lender_portfolio(db):
    loans=db.query(Loan).all(); disbursements=db.query(Disbursement).all(); repayments=db.query(Repayment).all()
    disb_by_loan={d.loan_id:d for d in disbursements}
    reps_by_loan={}
    for r in repayments: reps_by_loan.setdefault(r.loan_id,[]).append(r)
    paid_on=_audit_ts_map(db,'distributor.paid')
    loan_rows=[]
    for l in loans:
        inv=db.get(Invoice,l.invoice_id) if l.invoice_id else None
        disb=disb_by_loan.get(l.id)
        reps=reps_by_loan.get(l.id,[])
        repaid=sum(r.collected_paise for r in reps)
        merchant=db.get(Merchant,l.merchant_id)
        distributor=db.get(Distributor,inv.distributor_id) if inv and inv.distributor_id else None
        principal=(disb.amount_paise if disb else l.data.get('principal_paise',0)) or 0
        loan_rows.append({'id':l.id,'loan_id':l.id,'merchant_id':l.merchant_id,'merchant_name':merchant.name if merchant else 'Merchant',
            'merchant_location':merchant.location if merchant else '','invoice_id':inv.id if inv else None,'invoice_number':_invoice_number(inv),
            'invoice_date':inv.data.get('invoice_date') if inv else None,'distributor_name':distributor.name if distributor else None,
            'status':l.status,'principal_paise':principal,'total_paise':l.total_paise,'repaid_paise':repaid,
            'outstanding_paise':l.outstanding_paise,'interest_paise':max(0,l.total_paise-principal),
            'tenure_days':l.data.get('tenure_days',0),'next_day':l.next_day,'missed':l.missed,
            'disbursed':bool(disb),'paid_on':paid_on.get(l.id)})
    loan_rows.sort(key=lambda r:r['id'],reverse=True)
    assessments_rows=db.query(RiskAssessment).order_by(RiskAssessment.id.desc()).all()
    invoice_cache={}; merchant_cache={}
    assessments=[]
    distribution={'80–100 eligible range':0,'60–79 review range':0,'0–59 ineligible range':0}
    for a in assessments_rows:
        inv=db.get(Invoice,a.invoice_id)
        if inv is None: continue
        merchant=db.get(Merchant,inv.merchant_id)
        data=dict(a.data)
        score=data.get('score',0)
        distribution['80–100 eligible range' if score>=80 else '60–79 review range' if score>=60 else '0–59 ineligible range']+=1
        assessments.append({'id':a.id,'invoice_id':inv.id,'invoice_number':inv.data.get('invoice_number'),
            'merchant_id':inv.merchant_id,'merchant_name':merchant.name if merchant else 'Merchant',
            'merchant_location':merchant.location if merchant else '','invoice_date':inv.data.get('invoice_date'),
            'amount_paise':inv.data.get('grand_total_paise',0),'invoice_status':inv.status,
            'decision':data.get('decision'),'score':score,'breakdown':data.get('breakdown',{}),
            'reasons':data.get('reasons',[]),'warnings':data.get('warnings',[]),
            'reason_details':data.get('reason_details',[]),'warning_details':data.get('warning_details',[]),
            'decision_note':data.get('decision_note'),'limit_paise':data.get('limit_paise',0),
            'burden':data.get('burden'),'average_daily_paise':data.get('average_daily_paise')})
    flagged=[]; seen=set()
    for a in assessments:
        if a['reasons'] or a['warnings']:
            if a['invoice_id'] in seen: continue
            seen.add(a['invoice_id'])
            flagged.append({'invoice_id':a['invoice_id'],'invoice_number':a['invoice_number'],'merchant_name':a['merchant_name'],
                'merchant_location':a['merchant_location'],'invoice_date':a['invoice_date'],'amount_paise':a['amount_paise'],
                'invoice_status':a['invoice_status'],'assessment_id':a['id'],'score':a['score'],'decision':a['decision'],
                'reasons':a['reasons'],'warnings':a['warnings'],'reason_details':a['reason_details'],'warning_details':a['warning_details']})
    collections=[]
    for r in db.query(Repayment).order_by(Repayment.id.desc()).all():
        loan=db.get(Loan,r.loan_id); inv=db.get(Invoice,loan.invoice_id) if loan and loan.invoice_id else None
        merchant=db.get(Merchant,loan.merchant_id) if loan else None
        collections.append({'id':r.id,'loan_id':r.loan_id,'merchant_name':merchant.name if merchant else 'Merchant',
            'invoice_number':_invoice_number(inv),'day_index':r.day_index,'due_paise':r.due_paise,
            'collected_paise':r.collected_paise,'shortfall_paise':r.shortfall_paise,'status':r.status})
    active=[l for l in loan_rows if l['status']=='active']
    overdue=[l for l in loan_rows if l['status']=='defaulted_frozen']
    return {'financed_paise':sum(d.amount_paise for d in disbursements),'outstanding_paise':sum(l.outstanding_paise for l in loans),
        'active_count':len(active),'overdue_count':len(overdue),'completed_count':sum(l.status=='completed' for l in loans),
        'total_loans':len(loans),'collected_paise':sum(r.collected_paise for r in repayments),
        'score_distribution':distribution,'assessments':assessments,'fraud_alerts':len(flagged),'flagged_invoices':flagged,
        'loans':loan_rows,'active_loans':active,'overdue_accounts':overdue,'collections':collections,
        'partner_name':'Arjun Mehta','partner_org':'Lending partner operations','simulated':True}
