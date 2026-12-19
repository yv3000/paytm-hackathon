from fastapi import FastAPI,Depends,Request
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
app=FastAPI(title='Paytm Restock · Unofficial simulated prototype')
app.add_middleware(CORSMiddleware,allow_origins=['http://localhost:3000'],allow_methods=['*'],allow_headers=['*'])
Base.metadata.create_all(engine);install_guards(engine)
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
@app.get('/api/merchants/{id}')
def merchant(id:int,db=Depends(get_db)):
    m=get(db,Merchant,id)
    return {'id':m.id,'name':m.name,'location':m.location,'gstin':m.gstin,'obligations_paise':m.obligations_paise,'loans':[{'id':l.id,'status':l.status,'outstanding_paise':l.outstanding_paise} for l in db.query(Loan).filter_by(merchant_id=id).all()]}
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
