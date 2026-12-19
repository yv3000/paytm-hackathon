import hashlib
from fastapi import HTTPException
from app.models import *
from app.services.risk_engine import evaluate
from app.services.audit import append

def fail(code,message,status=400,details=None): raise HTTPException(status,detail={'code':code,'message':message,'details':details or {}})
def get(db,model,id):
    row=db.get(model,id)
    if not row: fail('NOT_FOUND',f'{model.__name__} not found',404)
    return row

def sample_data(scenario='A'):
    return dict(invoice_number='MP-2026-2840' if scenario in 'AB' else 'MP-2026-'+scenario,invoice_date='2026-12-20',due_date='2027-01-19',
      distributor_name='Metro Pharma Distributors' if scenario!='D' else 'Unknown Supplier',distributor_gstin='27ABCDE1234F1Z5' if scenario!='D' else '27UNKNOWN0000Z1',
      merchant_name='Synthetic Merchant 02' if scenario=='E' else 'Synthetic Merchant 03' if scenario=='F' else 'Shree Medical & General Store',merchant_gstin='27DEMO000000002' if scenario=='E' else '27DEMO000000003' if scenario=='F' else '27SHREE1234F1Z5',
      line_items=[dict(name='Pharmacy restock assortment',qty=100,unit_price_paise=25000,amount_paise=2500000,tax_paise=300000,tax_pct=12),dict(name='Medical essentials',qty=10,unit_price_paise=4000,amount_paise=40000,tax_paise=0,tax_pct=0)],
      subtotal_paise=2540000,tax_paise=300000,grand_total_paise=2840000 if scenario!='C' else 2850000,confidence={'invoice_number':.99,'totals':.99,'line_items':.98},uncertainty_notes=[])

def save_invoice(db,data,merchant_id,source,file_hash=None):
    get(db,Merchant,merchant_id)
    distributor=db.query(Distributor).filter_by(gstin=data['distributor_gstin']).first()
    fingerprint=hashlib.sha256('|'.join(str(data[k]) for k in ('distributor_gstin','invoice_number','grand_total_paise','invoice_date')).encode()).hexdigest()
    row=Invoice(merchant_id=merchant_id,distributor_id=distributor.id if distributor else None,data=data,source=source,fingerprint=fingerprint,file_hash=file_hash,status='uploaded')
    db.add(row);db.flush()
    for item in data['line_items']:db.add(InvoiceItem(invoice_id=row.id,data=item))
    append(db,'invoice.created',{'invoice_id':row.id,'source':source})
    return row

def assess(db,invoice,tenure=30,persist=True):
    merchant=get(db,Merchant,invoice.merchant_id)
    settlements=db.query(Settlement).filter_by(merchant_id=merchant.id).order_by(Settlement.date.desc()).limit(90).all()
    loans=db.query(Loan).filter_by(merchant_id=merchant.id).all()
    others=db.query(Invoice).filter(Invoice.id!=invoice.id).all()
    duplicate=any((x.fingerprint==invoice.fingerprint or (invoice.file_hash and x.file_hash==invoice.file_hash)) and (x.id<invoice.id or x.status in ('financed','paid')) for x in others)
    warnings=list(invoice.data.get('uncertainty_notes',[]))
    if invoice.data['grand_total_paise']>3*2840000: warnings.append('AMOUNT_ABOVE_TYPICAL_ORDER')
    if any(c<.9 for c in invoice.data['confidence'].values()): warnings.append('LOW_CONFIDENCE_FIELD')
    result=evaluate(invoice.data,[s.amount_paise for s in settlements],dict(duplicate=duplicate,verified_distributor=invoice.distributor_id is not None,
       overdue=any(l.status=='defaulted_frozen' for l in loans),active=any(l.status=='active' for l in loans),completed=sum(l.status=='completed' for l in loans),obligations_paise=merchant.obligations_paise,warnings=warnings),tenure)
    if persist:
        db.add(RiskAssessment(invoice_id=invoice.id,data=result)); invoice.status='verified' if result['decision']=='eligible' else 'review' if result['decision']=='manual_review' else 'blocked'
        append(db,'credit.assessed',{'invoice_id':invoice.id,**result})
    return result

def invoice_json(i): return dict(id=i.id,merchant_id=i.merchant_id,status=i.status,source=i.source,data=i.data)
