import os
from fastapi import FastAPI,Depends,Request,Header,UploadFile,File,Form
from typing import Annotated
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException
from sqlalchemy.exc import IntegrityError
from app.database import get_db,Base,engine
from app.models import *
from app.schemas import *
from app.services.core import *
from app.services.money import quote
from app.services.audit import install_guards
from app.services.views import merchant_activity,distributor_dashboard,lender_portfolio
from app.services import auth as auth_service, workflow
app=FastAPI(title='Paytm Restock · Unofficial simulated prototype')
app.add_middleware(CORSMiddleware,allow_origins=['http://localhost:3000']+[origin.strip() for origin in os.getenv('CORS_ORIGINS','').split(',') if origin.strip()],allow_methods=['*'],allow_headers=['*'])
Base.metadata.create_all(engine);install_guards(engine)

def _bearer(authorization:Annotated[str|None,Header()]=None):
    if not authorization or not authorization.lower().startswith('bearer '): fail('AUTH_REQUIRED','Sign in to continue.',401)
    return authorization.split(' ',1)[1].strip()
def require_account(token:str=Depends(_bearer),db=Depends(get_db)):
    account=auth_service.authenticate(db,token)
    if not account: fail('AUTH_REQUIRED','Your session expired. Sign in again.',401)
    return account
def require_role(*roles):
    def dep(account=Depends(require_account)):
        if account.role not in roles: fail('FORBIDDEN','This workspace is not available for your role.',403)
        return account
    return dep
@app.exception_handler(HTTPException)
async def http_error(request,exc):return JSONResponse(status_code=exc.status_code,content=exc.detail if isinstance(exc.detail,dict) else {'code':'HTTP_ERROR','message':str(exc.detail),'details':{}})
@app.exception_handler(RequestValidationError)
async def validation_error(request,exc):return JSONResponse(status_code=422,content={'code':'VALIDATION_ERROR','message':'Please check the submitted fields','details':{'errors':str(exc.errors())}})
@app.exception_handler(IntegrityError)
async def integrity_error(request,exc):return JSONResponse(status_code=409,content={'code':'CONFLICT','message':'This operation conflicts with an existing record','details':{}})
@app.exception_handler(Exception)
async def unexpected_error(request,exc):return JSONResponse(status_code=500,content={'code':'INTERNAL_ERROR','message':'The operation could not be completed','details':{}})
@app.get('/health')
def health():return {'status':'ok','simulated':True}

@app.post('/api/auth/login')
def auth_login(body:Login,db=Depends(get_db)):
    return auth_service.login(db,body.email,body.password)
@app.get('/api/auth/me')
def auth_me(account=Depends(require_account)):
    return auth_service.public_account(account)
@app.post('/api/auth/logout')
def auth_logout(authorization:Annotated[str|None,Header()]=None,db=Depends(get_db)):
    token=None
    if authorization and authorization.lower().startswith('bearer '): token=authorization.split(' ',1)[1].strip()
    return auth_service.logout(db,token)

@app.get('/api/distributors')
def distributors(db=Depends(get_db)):
    rows=db.query(Distributor).order_by(Distributor.id).all()
    return [{'id':d.id,'name':d.name,'gstin':d.gstin} for d in rows]

@app.get('/api/merchants')
def merchants(db=Depends(get_db)):
    rows=db.query(Merchant).order_by(Merchant.id).all()
    return [merchant_info(m) for m in rows]

@app.get('/api/merchants/{id}')
def merchant(id:int,db=Depends(get_db)):
    m=get(db,Merchant,id)
    loans=db.query(Loan).filter_by(merchant_id=id).all()
    return {**merchant_profile(db,m),
            'loans':[{'id':l.id,'invoice_id':l.invoice_id,'status':l.status,'outstanding_paise':l.outstanding_paise,'total_paise':l.total_paise,
                      'data':l.data,'next_day':l.next_day,'missed':l.missed} for l in loans]}

@app.get('/api/merchants/{id}/invoices')
def merchant_invoices(id:int,db=Depends(get_db)):
    get(db,Merchant,id)
    rows=db.query(Invoice).filter_by(merchant_id=id).all()
    rows.sort(key=lambda i:(i.data.get('invoice_date',''),i.id),reverse=True)
    return [invoice_json(i) for i in rows]

@app.get('/api/merchants/{id}/activity')
def merchant_activity_api(id:int,db=Depends(get_db)):
    get(db,Merchant,id)
    return merchant_activity(db,id)

@app.get('/api/merchants/{id}/settlements')
def settlements(id:int,db=Depends(get_db)):
    get(db,Merchant,id)
    return [{'date':s.date,'amount_paise':s.amount_paise} for s in db.query(Settlement).filter_by(merchant_id=id).order_by(Settlement.date).all()]

@app.post('/api/credit/quote')
def credit_quote(body:Quote,db=Depends(get_db)):
    m=get(db,Merchant,body.merchant_id);rows=db.query(Settlement).filter_by(merchant_id=m.id).order_by(Settlement.date.desc()).limit(30).all()
    avg=sum(s.amount_paise for s in rows)//len(rows) if rows else 0
    q=quote(body.principal_paise,body.tenure_days)
    return {**q,'burden':q['daily_paise']/max(1,avg-m.obligations_paise)}

@app.post('/api/credit/evaluate')
def credit_evaluate(body:Evaluate,db=Depends(get_db)):return assess(db,get(db,Invoice,body.invoice_id),body.tenure_days)

@app.post('/api/invoices/analyze')
async def analyze(file:UploadFile=File(...),merchant_id:int=Form(1),db=Depends(get_db)):
    from app.services import invoice_ai
    import hashlib
    get(db,Merchant,merchant_id)
    content=await file.read(5*1024*1024+1)
    if len(content)>5*1024*1024:fail('FILE_TOO_LARGE','Maximum upload size is 5 MB',413)
    mime='application/pdf' if content.startswith(b'%PDF-') else 'image/png' if content.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if content.startswith(b'\xff\xd8\xff') else None
    if not mime:fail('INVALID_FILE','Upload a PDF, PNG or JPEG',415)
    result=await invoice_ai.extract(content,mime)
    if 'data' in result:
        row=save_invoice(db,result['data'],merchant_id,'live_ai',hashlib.sha256(content).hexdigest());row.status='review' if result['status']=='review' else 'uploaded'
        result['invoice']=invoice_json(row)
    return result

@app.post('/api/invoices/verify')
def verify(body:Verify,db=Depends(get_db)):
    row=save_invoice(db,body.data.model_dump(mode='json'),body.merchant_id,'manual_entry')
    assessment=assess(db,row)
    return {'invoice':invoice_json(row),'assessment':assessment}

@app.post('/api/demo/load-sample-extraction')
def sample(body:Sample,db=Depends(get_db)):
    merchant_id=2 if body.scenario=='E' else 3 if body.scenario=='F' else 1
    row=save_invoice(db,sample_data(body.scenario),merchant_id,'sample_preextracted')
    return {'invoice':invoice_json(row),'label':'Load pre-extracted sample (NOT live AI)'}

@app.get('/api/demo/scenarios')
def scenarios():return [{'id':k,'description':v} for k,v in {'A':'Valid ₹28,400 pharmacy invoice','B':'Duplicate of A (finance A first)','C':'Invalid arithmetic','D':'Unknown distributor','E':'Unaffordable repayment','F':'First financing: ₹15,000 partial offer'}.items()]

from datetime import datetime,timedelta
from app.config import now
from app.services.credit_engine import make_offer
from app.services import transactions
@app.post('/api/credit/offer')
def offer(body:Evaluate,db=Depends(get_db)):
    transactions.begin(db)
    invoice=get(db,Invoice,body.invoice_id);assessment=assess(db,invoice,body.tenure_days)
    if assessment['decision']!='eligible':fail('NOT_ELIGIBLE','Invoice is not eligible for an offer',409,assessment)
    existing=db.query(FinancingApplication).filter(FinancingApplication.invoice_id==invoice.id,FinancingApplication.status.in_(['pending_lender','approved'])).first()
    if existing:fail('APPLICATION_PENDING','A financing request for this invoice is already awaiting review or approved.',409)
    data=make_offer(invoice.data['grand_total_paise'],assessment,body.tenure_days)
    row=CreditOffer(invoice_id=invoice.id,data=data,expires_at=(now()+timedelta(minutes=15)).isoformat());db.add(row);db.flush()
    append(db,'offer.created',{'offer_id':row.id,'invoice_id':invoice.id,'merchant_id':invoice.merchant_id,**data})
    return {'id':row.id,'invoice_id':invoice.id,**data,'expires_at':row.expires_at,'assessment':assessment}

@app.post('/api/credit/accept')
def accept(body:Accept,idempotency_key:str=Header(...),db=Depends(get_db)):
    transactions.begin(db)
    payload={'type':'accept',**body.model_dump()};old=transactions.replay(db,idempotency_key,payload)
    if old:return old
    if set(body.consent.purposes)!={'invoice_financing','settlement_repayment'} or set(body.consent.data_categories)!={'invoice','settlements'}:fail('CONSENT_REQUIRED','Explicit invoice and settlement consent is required')
    offer=get(db,CreditOffer,body.offer_id)
    if offer.status=='offered':fail('APPROVAL_REQUIRED','Submit a financing request and wait for lender approval before accepting.',409)
    if offer.status=='pending_approval':fail('APPROVAL_PENDING','Lender approval is still pending for this offer.',409)
    if offer.status=='rejected':fail('APPLICATION_REJECTED','The lender declined this financing request.',409)
    if offer.status not in ('approved','accepted'):fail('OFFER_NOT_AVAILABLE','This offer can no longer be accepted.',409)
    if offer.status!='approved':fail('OFFER_ALREADY_ACCEPTED','Offer has already been accepted',409)
    if now()>datetime.fromisoformat(offer.expires_at):fail('OFFER_EXPIRED','Offer expired; request another offer',409)
    invoice=get(db,Invoice,offer.invoice_id);assessment=assess(db,invoice,offer.data['tenure_days'])
    if assessment['decision']!='eligible':fail('NOT_ELIGIBLE','Eligibility changed',409,assessment)
    consent=body.consent
    db.add(Consent(offer_id=offer.id,language=consent.language,text_version=consent.text_version,accepted_at=now().isoformat(),purposes=consent.purposes,data_categories=consent.data_categories))
    loan=Loan(merchant_id=invoice.merchant_id,invoice_id=invoice.id,offer_id=offer.id,status='active',total_paise=offer.data['total_paise'],outstanding_paise=offer.data['total_paise'],data=offer.data,idempotency_key=idempotency_key,next_day=1,missed=0)
    db.add(loan);db.flush();offer.status='accepted';invoice.status='financed'
    application=db.query(FinancingApplication).filter_by(offer_id=offer.id).first()
    if application: application.status='accepted'
    result={'loan_id':loan.id,'status':loan.status,'outstanding_paise':loan.outstanding_paise,'simulated':True}
    transactions.record(db,idempotency_key,payload,result);append(db,'loan.accepted',{**result,'merchant_id':invoice.merchant_id,'invoice_id':invoice.id})
    return result

@app.post('/api/disbursements/simulate')
def disburse(body:Disburse,idempotency_key:str=Header(...),db=Depends(get_db)):
    transactions.begin(db);payload={'type':'disburse',**body.model_dump()};old=transactions.replay(db,idempotency_key,payload)
    if old:return old
    loan=get(db,Loan,body.loan_id);invoice=get(db,Invoice,loan.invoice_id)
    if db.query(Disbursement).filter_by(loan_id=loan.id).first():fail('ALREADY_DISBURSED','Distributor was already paid',409)
    row=Disbursement(loan_id=loan.id,distributor_id=invoice.distributor_id,amount_paise=loan.data['principal_paise'],simulated=True,idempotency_key=idempotency_key)
    db.add(row);db.flush()
    result={'id':row.id,'loan_id':loan.id,'distributor_id':row.distributor_id,'amount_paise':row.amount_paise,'simulated':True,'recipient':'distributor','copayment_paise':loan.data['copayment_paise']}
    transactions.record(db,idempotency_key,payload,result);append(db,'distributor.paid',{**result,'merchant_id':loan.merchant_id,'invoice_id':loan.invoice_id})
    return result

from app.services.repayment import collect
from app.services.money import schedule
@app.post('/api/settlements/simulate')
def simulate(body:Simulate,idempotency_key:str=Header(...),db=Depends(get_db)):
    transactions.begin(db);payload={'type':'repayment',**body.model_dump()};old=transactions.replay(db,idempotency_key,payload)
    if old:return old
    loan=get(db,Loan,body.loan_id)
    if not db.query(Disbursement).filter_by(loan_id=loan.id).first():fail('NOT_DISBURSED','Simulate distributor payment before collecting')
    if loan.status=='completed':fail('LOAN_COMPLETED','Loan is fully repaid',409)
    if body.start_day!=loan.next_day:fail('DAY_ALREADY_PROCESSED','Refresh the loan before simulating days',409)
    results=[]
    for _ in range(body.days):
        if loan.outstanding_paise==0:break
        previous=db.query(Repayment).filter_by(loan_id=loan.id,day_index=loan.next_day-1).first()
        result=collect(loan.data,loan.next_day,loan.outstanding_paise,body.settlement_paise,min(body.authorized_paise,body.settlement_paise//10),previous.shortfall_paise if previous else 0)
        db.add(Repayment(loan_id=loan.id,**result));loan.next_day+=1;loan.outstanding_paise-=result['collected_paise'];loan.missed+=int(result['status']=='missed')
        if loan.missed>=3:loan.status='defaulted_frozen'
        if loan.outstanding_paise==0:
            loan.status='completed';get(db,Invoice,loan.invoice_id).status='paid'
        db.flush();results.append(result)
        append(db,'repayment.simulated',{'loan_id':loan.id,'merchant_id':loan.merchant_id,'invoice_id':loan.invoice_id,**result})
    result={'loan_id':loan.id,'status':loan.status,'outstanding_paise':loan.outstanding_paise,'next_day':loan.next_day,'repayments':results}
    transactions.record(db,idempotency_key,payload,result)
    return result

@app.get('/api/loans/{id}/repayments')
def repayments(id:int,db=Depends(get_db)):
    loan=get(db,Loan,id)
    rows=db.query(Repayment).filter_by(loan_id=id).order_by(Repayment.day_index).all()
    invoice=db.get(Invoice,loan.invoice_id) if loan.invoice_id else None
    merchant=db.get(Merchant,loan.merchant_id)
    distributor=db.get(Distributor,invoice.distributor_id) if invoice and invoice.distributor_id else None
    disb=db.query(Disbursement).filter_by(loan_id=id).first()
    paid_on=None
    for ev in db.query(AuditEvent).filter_by(type='distributor.paid').order_by(AuditEvent.id.desc()).all():
        if (ev.payload or {}).get('loan_id')==id: paid_on=ev.ts; break
    return {'loan_id':id,'status':loan.status,'outstanding_paise':loan.outstanding_paise,'total_paise':loan.total_paise,'offer':loan.data,'next_day':loan.next_day,'missed':loan.missed,
      'disbursed':bool(disb),'disbursed_amount_paise':disb.amount_paise if disb else 0,'paid_on':paid_on,
      'merchant_name':merchant.name if merchant else 'Merchant','merchant_location':merchant.location if merchant else '',
      'distributor_name':distributor.name if distributor else None,'invoice_number':invoice.data.get('invoice_number') if invoice else None,
      'principal_paise':loan.data.get('principal_paise',0),'interest_paise':loan.data.get('interest_paise',0),'tenure_days':loan.data.get('tenure_days',0),
      'schedule':schedule(loan.data) if 'tenure_days' in loan.data else [],
      'repayments':[{k:getattr(r,k) for k in ('day_index','due_paise','collected_paise','shortfall_paise','status')} for r in rows]}

@app.get('/api/distributor/{id}/dashboard')
def distributor_dashboard_api(id:int,db=Depends(get_db)):
    return distributor_dashboard(db,id)

@app.post('/api/demo/reset')
def reset(db=Depends(get_db)):
    transactions.begin(db)
    db.query(DemoAccount).update({DemoAccount.merchant_id:None,DemoAccount.distributor_id:None})
    for table in reversed(Base.metadata.sorted_tables):
        if table.name not in ('audit_events','demo_accounts','auth_sessions'):db.execute(table.delete())
    append(db,'demo.reset',{'simulated':True});db.commit()
    from scripts.seed import seed
    return {'status':'reset','seed':seed()}

from app.services.forecasting import forecast
from app.services.voice_text import explain,grounded
@app.get('/api/merchants/{id}/restock-insight')
async def insight(id:int,db=Depends(get_db)):
    get(db,Merchant,id)
    return await forecast(id)

@app.post('/api/voice/explain')
async def voice(body:Voice,db=Depends(get_db)):
    offer=get(db,CreditOffer,body.offer_id)
    return await explain(offer.data,body.language)

@app.get('/api/lender/portfolio')
def portfolio(db=Depends(get_db)):
    return lender_portfolio(db)

@app.get('/api/invoices/{id}/explanation')
async def fraud_explanation(id:int,db=Depends(get_db)):
    invoice=get(db,Invoice,id);assessment=assess(db,invoice,persist=False)
    details=[d.get('message') for d in assessment.get('reason_details',[]) if d.get('message')]
    warnings=[d.get('message') for d in assessment.get('warning_details',[]) if d.get('message')]
    findings=details+warnings
    decision={'eligible':'Eligible','manual_review':'Needs review','not_eligible':'Not eligible'}.get(assessment['decision'],'Checked')
    fallback=(('Findings: '+'; '.join(findings)+'. ') if findings else 'No failed checks or warning signals. ')+f'Decision: {decision}. AI does not approve financing.'
    result=await grounded('Explain these deterministic findings without changing the decision, promising approval, or inventing facts: '+fallback,fallback)
    return {**result,'decision':assessment['decision'],'reasons':assessment['reasons'],'reason_details':assessment.get('reason_details',[])}

# guard against accidental namespace shadowing by route function names

@app.get('/api/applications')
def applications_api(account=Depends(require_account),db=Depends(get_db)):
    return workflow.applications_for(db,account.role)
@app.post('/api/applications')
def submit_application_api(body:ApplicationCreate,idempotency_key:str=Header(...),account=Depends(require_role('merchant')),db=Depends(get_db)):
    return workflow.submit_application(db,account,body,idempotency_key)
@app.post('/api/applications/{id}/decision')
def decide_application_api(id:int,body:ApplicationDecision,account=Depends(require_role('lender')),db=Depends(get_db)):
    return workflow.decide_application(db,account,id,body)
@app.post('/api/distributor/updates')
def distributor_update_api(body:DistributorUpdate,account=Depends(require_role('distributor')),db=Depends(get_db)):
    return workflow.add_distributor_update(db,body)
@app.get('/api/lender/activity')
def lender_activity_api(account=Depends(require_role('lender')),db=Depends(get_db)):
    return workflow.lender_activity(db)

from app.services.audit import request_actor
@app.middleware('http')
async def demo_actor_context(request,call_next):
    actor='demo'
    authorization=request.headers.get('Authorization','')
    if authorization.lower().startswith('bearer '):
        role=auth_service.resolve_token_role(authorization.split(' ',1)[1].strip())
        if role in ('merchant','distributor','lender'): actor=role
    if actor=='demo':
        header_actor=request.headers.get('X-Demo-Actor','demo')
        if header_actor in ('merchant','distributor','lender'): actor=header_actor
    token=request_actor.set(actor)
    try:return await call_next(request)
    finally:request_actor.reset(token)

@app.post('/api/invoices/{id}/nemotron-review')
async def nemotron_review(id:int,account=Depends(require_account),db=Depends(get_db)):
    from app.services.nemotron import review
    invoice=get(db,Invoice,id)
    if account.role=='merchant' and invoice.merchant_id!=account.merchant_id:fail('FORBIDDEN','Invoice belongs to another merchant.',403)
    if account.role=='distributor' and invoice.distributor_id!=account.distributor_id:fail('FORBIDDEN','Invoice belongs to another distributor.',403)
    assessment=assess(db,invoice,persist=False)
    state={'task':'Advise human reviewer of a synthetic restock invoice. No permission to approve loans or disburse funds.',
        'invoice_total_paise':invoice.data['grand_total_paise'],'confidence':invoice.data['confidence'],
        'uncertainty_notes':invoice.data.get('uncertainty_notes',[]),'deterministic_decision':assessment['decision'],
        'reasons':assessment['reasons'],'warnings':assessment.get('warnings',[])}
    result=await review(state)
    append(db,'ai.reviewed',{'invoice_id':id,'provider':'NVIDIA','status':result['status'],'advisory_only':True})
    return {**result,'invoice_id':id,'deterministic_decision':assessment['decision']}

from app.services import growth, transactions
from pydantic import BaseModel, Field

class InterestRequest(BaseModel):
    service: str

class PeerOfferRequest(BaseModel):
    borrower_id: int
    principal_paise: int = Field(gt=0,le=100000000)
    annual_rate_bps: int = Field(ge=0,le=2400)
    days: int = Field(ge=7,le=90)

class PeerDecision(BaseModel):
    action: str

@app.get('/api/growth/services')
def growth_services(account=Depends(require_role('merchant')),db=Depends(get_db)):
    return growth.recommendations(db,account.merchant_id)

@app.post('/api/growth/services/interest')
def growth_interest(body:InterestRequest,account=Depends(require_role('merchant')),db=Depends(get_db)):
    if body.service not in growth.SERVICES: fail('INVALID_SERVICE','Unknown service.')
    transactions.begin(db)
    if not db.query(ServiceInterest).filter_by(merchant_id=account.merchant_id,service=body.service).first():
        db.add(ServiceInterest(merchant_id=account.merchant_id,service=body.service))
        from app.services.audit import append
        append(db,'service_interest',{'merchant_id':account.merchant_id,'service':body.service},account.email)
    return {'status':'recorded','simulated':True}

@app.get('/api/peer')
def peer_dashboard(account=Depends(require_role('merchant','lender')),db=Depends(get_db)):
    mid=account.merchant_id if account.role=='merchant' else None
    from app.services.profiles import MERCHANT_META
    peers=[{'id':m.id,'name':m.name} for m in db.query(Merchant).filter(Merchant.id.in_([1,2])).all() if m.id!=mid]
    return {'loans':growth.peer_list(db,mid),'peers':peers,
            'capacity':growth.capacity(db,mid) if mid else None,'simulated':True}

@app.post('/api/peer/offers')
def peer_offer(body:PeerOfferRequest,idempotency_key:Annotated[str|None,Header()]=None,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    payload={'actor':account.id,'action':'peer_offer',**body.model_dump()}
    if idempotency_key:
        cached=transactions.replay(db,idempotency_key,payload)
        if cached is not None:return cached
    if body.borrower_id not in (1,2) or body.borrower_id==account.merchant_id:
        fail('INVALID_BORROWER','Choose another demo merchant.')
    if body.principal_paise>growth.capacity(db,account.merchant_id)['available_paise']:
        fail('INSUFFICIENT_SURPLUS','Amount exceeds estimated available surplus.')
    l=PeerLoan(source_id=account.merchant_id,borrower_id=body.borrower_id,
        principal_paise=body.principal_paise,annual_rate_bps=body.annual_rate_bps,
        days=body.days,status='offered',created_at=now().isoformat())
    db.add(l); db.flush()
    from app.services.audit import append
    append(db,'peer_offer_created',{'id':l.id},account.email)
    result=growth.peer_json(db,l)
    if idempotency_key:transactions.record(db,idempotency_key,payload,result)
    return result

@app.post('/api/peer/{id}/decision')
def peer_decision(id:int,body:PeerDecision,account=Depends(require_role('merchant','lender')),db=Depends(get_db)):
    transactions.begin(db)
    l=get(db,PeerLoan,id)
    transition=None
    if account.role=='merchant' and l.borrower_id==account.merchant_id:
        transition={('offered','accept'):'pending_review',('offered','decline'):'declined',('funded','repay'):'repaid'}.get((l.status,body.action))
    elif account.role=='merchant' and l.source_id==account.merchant_id:
        transition={('offered','cancel'):'cancelled'}.get((l.status,body.action))
    elif account.role=='lender':
        transition={('pending_review','approve'):'funded',('pending_review','decline'):'declined'}.get((l.status,body.action))
    if not transition: fail('INVALID_TRANSITION','This action is unavailable for your account or the current status.',403)
    if transition in ('funded','repaid'):
        source=get(db,GrowthBudget,l.source_id)
        borrower=get(db,GrowthBudget,l.borrower_id)
        if transition=='funded':
            if source.cash_paise<l.principal_paise:fail('INSUFFICIENT_CASH','Source demo cash is insufficient.')
            source.cash_paise-=l.principal_paise;borrower.cash_paise+=l.principal_paise
        else:
            total=l.principal_paise+growth.peer_json(db,l)['interest_paise']
            if total>growth.capacity(db,l.borrower_id)['available_paise']:
                fail('INSUFFICIENT_CASH','Repayment exceeds uncommitted demo cash after the business reserve.')
            borrower.cash_paise-=total;source.cash_paise+=total
    l.status=transition
    from app.services.audit import append
    append(db,'peer_status_changed',{'id':l.id,'status':l.status},account.email)
    return growth.peer_json(db,l)

class BudgetRequest(BaseModel):
    cash_paise: int = Field(ge=0,le=100000000,strict=True)
    reserve_paise: int = Field(ge=0,le=100000000,strict=True)

class SavingsRequest(BaseModel):
    kind: str
    amount_paise: int = Field(gt=0,le=100000000,strict=True)
    months: int = Field(ge=1,le=120,strict=True)

class InventoryUpdate(BaseModel):
    stock: int = Field(ge=0,le=100000,strict=True)
    lead_days: int = Field(ge=1,le=60,strict=True)
    daily_sales: list[int] = Field(min_length=7,max_length=30)

class InventoryOrder(BaseModel):
    units: int = Field(ge=0,le=100000,strict=True)

@app.post('/api/growth/budget')
def growth_budget(body:BudgetRequest,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    c=growth.capacity(db,account.merchant_id)
    locked=c['committed_paise']+c['savings_paise']+c['restock_paise']
    if body.cash_paise<body.reserve_paise+locked:
        fail('BUDGET_COMMITTED','Keep enough cash for your reserve and existing commitments.')
    row=db.get(GrowthBudget,account.merchant_id)
    if not row:
        row=GrowthBudget(merchant_id=account.merchant_id);db.add(row)
    row.cash_paise=body.cash_paise;row.reserve_paise=body.reserve_paise
    append(db,'growth.budget_updated',{'merchant_id':account.merchant_id},account.email)
    return {'status':'saved'}

@app.post('/api/growth/plans')
def growth_plan(body:SavingsRequest,idempotency_key:Annotated[str|None,Header()]=None,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    payload={'actor':account.id,'action':'savings_plan',**body.model_dump()}
    if idempotency_key:
        cached=transactions.replay(db,idempotency_key,payload)
        if cached is not None:return cached
    if body.kind not in ('gold','sip'):fail('INVALID_PLAN','Choose gold or SIP.')
    if body.amount_paise>growth.capacity(db,account.merchant_id)['available_paise']:
        fail('INSUFFICIENT_SURPLUS','Keep this plan within your available demo budget.')
    p=SavingsPlan(merchant_id=account.merchant_id,kind=body.kind,amount_paise=body.amount_paise,months=body.months if body.kind=='sip' else 1,status='planned')
    db.add(p);db.flush()
    append(db,'growth.plan_created',{'id':p.id,'kind':p.kind,'amount_paise':p.amount_paise},account.email)
    result={'id':p.id,'status':'planned'}
    if idempotency_key:transactions.record(db,idempotency_key,payload,result)
    return result

@app.post('/api/growth/plans/{id}/cancel')
def cancel_growth_plan(id:int,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    p=get(db,SavingsPlan,id)
    if p.merchant_id!=account.merchant_id:fail('FORBIDDEN','This plan belongs to another merchant.',403)
    p.status='cancelled'
    append(db,'growth.plan_cancelled',{'id':p.id},account.email)
    return {'status':p.status}

@app.get('/api/inventory')
def inventory_dashboard(account=Depends(require_role('merchant')),db=Depends(get_db)):
    return {**growth.inventory(db,account.merchant_id),'capacity':growth.capacity(db,account.merchant_id)}

def owned_product(db,id,account):
    p=get(db,InventoryProduct,id)
    if p.merchant_id!=account.merchant_id:fail('FORBIDDEN','Product belongs to another merchant.',403)
    return p

@app.post('/api/inventory/{id}')
def update_inventory(id:int,body:InventoryUpdate,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    p=owned_product(db,id,account)
    if any(type(x)!=int or x<0 or x>100000 for x in body.daily_sales):fail('INVALID_SALES','Daily sales must be non-negative whole units.')
    p.stock=body.stock;p.lead_days=body.lead_days;p.daily_sales=body.daily_sales
    append(db,'inventory.updated',{'product_id':p.id},account.email)
    return {'status':'saved'}

@app.post('/api/inventory/{id}/plan')
def plan_inventory(id:int,body:InventoryOrder,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    p=owned_product(db,id,account)
    extra=(body.units-p.ordered_units)*p.unit_cost_paise
    if extra>growth.capacity(db,account.merchant_id)['available_paise']:
        fail('INSUFFICIENT_SURPLUS','Restock plan exceeds the available demo budget.')
    p.ordered_units=body.units
    append(db,'inventory.planned',{'product_id':p.id,'units':body.units},account.email)
    return {'status':'planned'}

@app.post('/api/inventory/{id}/receive')
def receive_inventory(id:int,account=Depends(require_role('merchant')),db=Depends(get_db)):
    transactions.begin(db)
    p=owned_product(db,id,account)
    if not p.ordered_units:fail('NO_ORDER','There is no planned stock to receive.')
    budget=get(db,GrowthBudget,account.merchant_id)
    cost=p.ordered_units*p.unit_cost_paise
    if cost>budget.cash_paise:fail('INSUFFICIENT_CASH','Update your demo cash budget before receiving stock.')
    budget.cash_paise-=cost;p.stock+=p.ordered_units;p.ordered_units=0
    append(db,'inventory.received',{'product_id':p.id,'cost_paise':cost},account.email)
    return {'status':'received'}
