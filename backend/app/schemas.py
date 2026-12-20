from datetime import date
from typing import Annotated,Literal
from pydantic import BaseModel,ConfigDict,Field
Money=Annotated[int,Field(strict=True,ge=0,le=100000000000)]
class Strict(BaseModel):
    model_config=ConfigDict(extra='forbid')
class Item(Strict):
    name:str=Field(min_length=1,max_length=200)
    qty:int=Field(strict=True,ge=1,le=100000)
    unit_price_paise:Money
    amount_paise:Money
    tax_paise:Money
    tax_pct:int=Field(ge=0,le=100)
class InvoiceData(Strict):
    invoice_number:str=Field(min_length=1,max_length=100)
    invoice_date:date
    due_date:date
    distributor_name:str
    distributor_gstin:str
    merchant_name:str
    merchant_gstin:str
    line_items:list[Item]=Field(min_length=1,max_length=200)
    subtotal_paise:Money
    tax_paise:Money
    grand_total_paise:Annotated[int,Field(strict=True,gt=0,le=100000000000)]
    confidence:dict[str,Annotated[float,Field(ge=0,le=1)]]=Field(min_length=1)
    uncertainty_notes:list[str]=[]
class Quote(Strict):
    principal_paise:Annotated[int,Field(strict=True,gt=0,le=5000000)]
    tenure_days:Literal[30,45]=30
    merchant_id:int=1
class Evaluate(Strict):
    invoice_id:int
    tenure_days:Literal[30,45]=30
class Verify(Strict):
    merchant_id:int=1
    data:InvoiceData
class Sample(Strict):
    scenario:Literal['A','B','C','D','E','F']='A'
class ConsentPayload(Strict):
    accepted:Literal[True]
    language:Literal['en-IN','hi-IN','mr-IN']='en-IN'
    text_version:Literal['v1']='v1'
    purposes:list[Literal['invoice_financing','settlement_repayment']]
    data_categories:list[Literal['invoice','settlements']]
class Accept(Strict):
    offer_id:int
    consent:ConsentPayload
class Disburse(Strict):
    loan_id:int
class Simulate(Strict):
    loan_id:int
    days:int=Field(default=1,ge=1,le=45)
    settlement_paise:Money=4133333
    authorized_paise:Money=5000000
    start_day:int=Field(ge=1)
class Voice(Strict):
    offer_id:int
    language:Literal['en-IN','hi-IN','mr-IN']='en-IN'

class Login(Strict):
    email:str=Field(min_length=3,max_length=200)
    password:str=Field(min_length=1,max_length=200)
class ApplicationCreate(Strict):
    invoice_id:int=Field(strict=True,ge=1)
    offer_id:int=Field(strict=True,ge=1)
    purpose:str=Field(default='Restock inventory',min_length=2,max_length=80)
    note:str=Field(default='',max_length=300)
class ApplicationDecision(Strict):
    decision:Literal['approved','rejected']
    note:str=Field(default='',max_length=300)
class DistributorUpdate(Strict):
    invoice_id:int=Field(strict=True,ge=1)
    update_type:Literal['dispatch','delivery','payment_followup']
    note:str=Field(min_length=2,max_length=300)
