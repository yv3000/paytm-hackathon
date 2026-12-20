import hashlib
from datetime import date
from fastapi import HTTPException
from app.models import *
from app.services.profiles import MERCHANT_META
from app.services.risk_engine import evaluate
from app.services.audit import append

def fail(code,message,status=400,details=None): raise HTTPException(status,detail={'code':code,'message':message,'details':details or {}})
def get(db,model,id):
    row=db.get(model,id)
    if not row: fail('NOT_FOUND',f'{model.__name__} not found',404)
    return row

def pretty_date(value):
    try:
        if isinstance(value,str): d=date.fromisoformat(value[:10])
        else: d=value
        return f'{d.day} {d.strftime("%b %Y")}'
    except Exception: return str(value)

def _group(n):
    s=str(n)
    if len(s)<=3: return s
    head,last3=s[:-3],s[-3:]
    parts=[]
    while len(head)>2:
        parts.insert(0,head[-2:]); head=head[:-2]
    if head: parts.insert(0,head)
    return ','.join(parts+[last3])

def inr(paise):
    p=int(paise); sign='-' if p<0 else ''; p=abs(p)
    rupees,frac=divmod(p,100)
    return f'{sign}₹{_group(rupees)}'+(f'.{frac:02d}' if frac else '')

def sample_data(scenario='A'):
    merchant_id=2 if scenario=='E' else 3 if scenario=='F' else 1
    merchant_name,_,merchant_gstin,_,_=MERCHANT_META[merchant_id]
    return dict(invoice_number='MP-2026-2840' if scenario in 'AB' else 'MP-2026-'+scenario,invoice_date='2026-12-20',due_date='2027-01-19',
      distributor_name='Metro Pharma Distributors' if scenario!='D' else 'Unknown Supplier',distributor_gstin='27ABCDE1234F1Z5' if scenario!='D' else '27UNKNOWN0000Z1',
      merchant_name=merchant_name,merchant_gstin=merchant_gstin,
      line_items=[dict(name='Pharmacy restock assortment',qty=100,unit_price_paise=25000,amount_paise=2500000,tax_paise=300000,tax_pct=12),dict(name='Medical essentials',qty=10,unit_price_paise=4000,amount_paise=40000,tax_paise=0,tax_pct=0)],
      subtotal_paise=2540000,tax_paise=300000,grand_total_paise=2840000 if scenario!='C' else 2850000,
      confidence={'invoice_number':.99,'invoice_date':.99,'due_date':.98,'distributor_name':.99,'distributor_gstin':.99,'merchant_name':.98,'merchant_gstin':.99,'line_items':.98,'subtotal':.99,'tax':.99,'grand_total':.99},
      uncertainty_notes=[])

def save_invoice(db,data,merchant_id,source,file_hash=None):
    get(db,Merchant,merchant_id)
    distributor=db.query(Distributor).filter_by(gstin=data['distributor_gstin']).first()
    fingerprint=hashlib.sha256('|'.join(str(data[k]) for k in ('distributor_gstin','invoice_number','grand_total_paise','invoice_date')).encode()).hexdigest()
    row=Invoice(merchant_id=merchant_id,distributor_id=distributor.id if distributor else None,data=data,source=source,fingerprint=fingerprint,file_hash=file_hash,status='uploaded')
    db.add(row);db.flush()
    for item in data['line_items']:db.add(InvoiceItem(invoice_id=row.id,data=item))
    append(db,'invoice.created',{'invoice_id':row.id,'source':source,'merchant_id':merchant_id,'distributor_id':row.distributor_id,'invoice_number':data.get('invoice_number'),'grand_total_paise':data.get('grand_total_paise',0)})
    return row

def _arithmetic_detail(data):
    items=data['line_items']
    line_total=sum(i['amount_paise'] for i in items)
    line_tax=sum(i['tax_paise'] for i in items)
    expected=line_total+line_tax
    stated=data['grand_total_paise']
    bad_line=any(i['qty']*i['unit_price_paise']!=i['amount_paise'] for i in items)
    if bad_line:
        return 'Invoice arithmetic does not add up. A line item quantity × unit price does not match its amount.'
    if data['subtotal_paise']!=line_total or data['tax_paise']!=line_tax or stated!=expected:
        return f'Invoice arithmetic does not add up. Line items total {inr(line_total)} with tax {inr(line_tax)}, giving {inr(expected)}, but the invoice states {inr(stated)}.'
    return 'Invoice arithmetic does not add up. Check the line items, tax and grand total.'

def _reason_details(invoice,result,match):
    data=invoice.data; codes=result['reasons']; details=[]
    for code in codes:
        if code=='DUPLICATE_INVOICE':
            if match is not None:
                when=pretty_date(match.data.get('invoice_date',''))
                if match.status in ('financed','paid'):
                    message=f'Duplicate invoice: this invoice was already financed on {when}.'
                else:
                    message=f'Duplicate invoice: this invoice matches an earlier upload from {when}.'
            else:
                message='Duplicate invoice: this invoice matches an earlier upload.'
            details.append({'code':code,'title':'Duplicate invoice','message':message})
        elif code=='INVALID_ARITHMETIC':
            details.append({'code':code,'title':'Invoice arithmetic','message':_arithmetic_detail(data)})
        elif code=='UNVERIFIED_DISTRIBUTOR':
            details.append({'code':code,'title':'Distributor not verified','message':f'Distributor GSTIN {data.get("distributor_gstin","—")} is not on the synthetic allowlist. Check the distributor details.'})
        elif code=='EXISTING_OVERDUE':
            details.append({'code':code,'title':'Earlier restock overdue','message':'An earlier restock is overdue or frozen. Clear the outstanding balance before financing another invoice.'})
        elif code=='ACTIVE_LOAN_EXISTS':
            details.append({'code':code,'title':'Restock already running','message':'This merchant already has an active restock loan. Complete it before financing another invoice.'})
        elif code=='INSUFFICIENT_HISTORY':
            details.append({'code':code,'title':'Short settlement history','message':'Fewer than 60 days of settlement history are available for this merchant.'})
        elif code=='UNAFFORDABLE_REPAYMENT':
            details.append({'code':code,'title':'Repayment too high','message':'The daily repayment would be more than 10% of average available daily settlements.'})
        elif code=='LOW_EXTRACTION_CONFIDENCE':
            details.append({'code':code,'title':'Low extraction confidence','message':'One or more extracted fields are below 80% confidence. Check the field values before continuing.'})
    return details

def _warning_details(invoice,result):
    out=[]
    for warning in result.get('warnings',[]):
        if warning=='AMOUNT_ABOVE_TYPICAL_ORDER':
            out.append({'code':warning,'title':'Unusually large order','message':'Invoice value is more than three times the typical restock order of ₹28,400.'})
        elif warning=='LOW_CONFIDENCE_FIELD':
            out.append({'code':warning,'title':'Check low-confidence fields','message':'At least one extracted field is below 90% confidence.'})
        else:
            out.append({'code':'EXTRACTION_NOTE','title':'Extraction note','message':warning})
    return out

def assess(db,invoice,tenure=30,persist=True):
    merchant=get(db,Merchant,invoice.merchant_id)
    settlements=db.query(Settlement).filter_by(merchant_id=merchant.id).order_by(Settlement.date.desc()).limit(90).all()
    loans=db.query(Loan).filter_by(merchant_id=merchant.id).all()
    others=db.query(Invoice).filter(Invoice.id!=invoice.id).all()
    match=None
    for x in others:
        same=(x.fingerprint==invoice.fingerprint or (invoice.file_hash and x.file_hash==invoice.file_hash))
        if same and (x.id<invoice.id or x.status in ('financed','paid')):
            match=x; break
    duplicate=match is not None
    warnings=list(invoice.data.get('uncertainty_notes',[]))
    if invoice.data['grand_total_paise']>3*2840000: warnings.append('AMOUNT_ABOVE_TYPICAL_ORDER')
    if any(c<.9 for c in invoice.data['confidence'].values()): warnings.append('LOW_CONFIDENCE_FIELD')
    result=evaluate(invoice.data,[s.amount_paise for s in settlements],dict(duplicate=duplicate,verified_distributor=invoice.distributor_id is not None,
       overdue=any(l.status=='defaulted_frozen' for l in loans),active=any(l.status=='active' for l in loans),completed=sum(l.status=='completed' for l in loans),obligations_paise=merchant.obligations_paise,warnings=warnings),tenure)
    result['reason_details']=_reason_details(invoice,result,match)
    result['warning_details']=_warning_details(invoice,result)
    if result['decision']=='eligible': result['decision_note']='All eligibility checks passed.'
    elif result['reasons']: result['decision_note']='One or more eligibility checks did not pass.'
    elif result['decision']=='manual_review': result['decision_note']='Score is between 60 and 79. This needs manual review.'
    else: result['decision_note']='Overall score is below 60, so this invoice is not eligible.'
    if persist:
        db.add(RiskAssessment(invoice_id=invoice.id,data=result)); invoice.status='verified' if result['decision']=='eligible' else 'review' if result['decision']=='manual_review' else 'blocked'
        append(db,'credit.assessed',{'invoice_id':invoice.id,**result})
    return result

def invoice_json(i): return dict(id=i.id,merchant_id=i.merchant_id,status=i.status,source=i.source,data=i.data)

def merchant_info(m):
    meta=MERCHANT_META.get(m.id,('Merchant','India','','Merchant owner','Retail'))
    return {'id':m.id,'name':m.name,'location':m.location,'gstin':m.gstin,'category':meta[4],'owner_name':meta[3]}

def merchant_profile(db,m):
    rows=db.query(Settlement).filter_by(merchant_id=m.id).order_by(Settlement.date.desc()).limit(90).all()
    amounts=[r.amount_paise for r in rows]
    last30=amounts[:30]
    monthly=sum(last30)
    daily_avg=monthly//len(last30) if last30 else 0
    mean90=sum(amounts)//len(amounts) if amounts else 0
    loans=db.query(Loan).filter_by(merchant_id=m.id).all()
    completed=sum(l.status=='completed' for l in loans)
    active=sum(l.status=='active' for l in loans)
    frozen=sum(l.status=='defaulted_frozen' for l in loans)
    limit=min(mean90*30//5,5000000)
    if not completed: limit=min(limit,1500000)
    if active or frozen: limit=0
    return {**merchant_info(m),'monthly_settlement_paise':monthly,'daily_average_paise':daily_avg,'available_limit_paise':limit,
            'completed_loans':completed,'active_loans':active,'frozen_loans':frozen}
