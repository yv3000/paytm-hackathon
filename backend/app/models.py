from sqlalchemy import Column,Integer,String,Boolean,JSON,ForeignKey,UniqueConstraint,Text
from .database import Base
class Merchant(Base):
    __tablename__='merchants'
    id=Column(Integer,primary_key=True); name=Column(String); location=Column(String); gstin=Column(String)
    obligations_paise=Column(Integer,default=0)
class Distributor(Base):
    __tablename__='distributors'
    id=Column(Integer,primary_key=True); name=Column(String); gstin=Column(String,unique=True)
class Settlement(Base):
    __tablename__='settlements'
    id=Column(Integer,primary_key=True); merchant_id=Column(Integer,ForeignKey('merchants.id')); date=Column(String); amount_paise=Column(Integer)
    __table_args__=(UniqueConstraint('merchant_id','date'),)
class Invoice(Base):
    __tablename__='invoices'
    id=Column(Integer,primary_key=True); merchant_id=Column(Integer,ForeignKey('merchants.id')); distributor_id=Column(Integer,ForeignKey('distributors.id'),nullable=True)
    status=Column(String,default='uploaded'); data=Column(JSON); source=Column(String); fingerprint=Column(String,index=True); file_hash=Column(String,index=True)
class InvoiceItem(Base):
    __tablename__='invoice_items'
    id=Column(Integer,primary_key=True); invoice_id=Column(Integer,ForeignKey('invoices.id')); data=Column(JSON)
class RiskAssessment(Base):
    __tablename__='risk_assessments'
    id=Column(Integer,primary_key=True); invoice_id=Column(Integer,ForeignKey('invoices.id')); data=Column(JSON)
class CreditOffer(Base):
    __tablename__='credit_offers'
    id=Column(Integer,primary_key=True); invoice_id=Column(Integer,ForeignKey('invoices.id')); data=Column(JSON); expires_at=Column(String); status=Column(String,default='offered')
class Consent(Base):
    __tablename__='consents'
    id=Column(Integer,primary_key=True); offer_id=Column(Integer,ForeignKey('credit_offers.id')); language=Column(String); text_version=Column(String); accepted_at=Column(String); purposes=Column(JSON); data_categories=Column(JSON)
class Loan(Base):
    __tablename__='loans'
    id=Column(Integer,primary_key=True); merchant_id=Column(Integer,ForeignKey('merchants.id')); offer_id=Column(Integer,ForeignKey('credit_offers.id'),unique=True,nullable=True)
    invoice_id=Column(Integer,ForeignKey('invoices.id'),unique=True,nullable=True); status=Column(String); total_paise=Column(Integer); outstanding_paise=Column(Integer)
    data=Column(JSON); idempotency_key=Column(String,unique=True,nullable=True); next_day=Column(Integer,default=1); missed=Column(Integer,default=0)
class Disbursement(Base):
    __tablename__='disbursements'
    id=Column(Integer,primary_key=True); loan_id=Column(Integer,ForeignKey('loans.id'),unique=True); distributor_id=Column(Integer,ForeignKey('distributors.id')); amount_paise=Column(Integer); simulated=Column(Boolean,default=True); idempotency_key=Column(String,unique=True)
class Repayment(Base):
    __tablename__='repayments'
    id=Column(Integer,primary_key=True); loan_id=Column(Integer,ForeignKey('loans.id')); day_index=Column(Integer); due_paise=Column(Integer); collected_paise=Column(Integer); shortfall_paise=Column(Integer); status=Column(String)
    __table_args__=(UniqueConstraint('loan_id','day_index'),)
class Operation(Base):
    __tablename__='operations'
    key=Column(String,primary_key=True); payload=Column(JSON); result=Column(JSON)
class AuditEvent(Base):
    __tablename__='audit_events'
    id=Column(Integer,primary_key=True); ts=Column(String); actor=Column(String); type=Column(String); payload=Column(JSON); prev_hash=Column(String); hash=Column(String)


class DemoAccount(Base):
    __tablename__='demo_accounts'
    id=Column(Integer,primary_key=True); email=Column(String,unique=True,nullable=False,index=True)
    password_hash=Column(String,nullable=False); role=Column(String,nullable=False)
    name=Column(String,nullable=False); org=Column(String,default='')
    merchant_id=Column(Integer,ForeignKey('merchants.id'),nullable=True); distributor_id=Column(Integer,ForeignKey('distributors.id'),nullable=True)

class AuthSession(Base):
    __tablename__='auth_sessions'
    id=Column(Integer,primary_key=True); token_hash=Column(String,unique=True,nullable=False,index=True)
    account_id=Column(Integer,ForeignKey('demo_accounts.id'),nullable=False); created_at=Column(String); expires_at=Column(String)

class FinancingApplication(Base):
    __tablename__='financing_applications'
    id=Column(Integer,primary_key=True); merchant_id=Column(Integer,ForeignKey('merchants.id'),nullable=False)
    distributor_id=Column(Integer,ForeignKey('distributors.id'),nullable=True); invoice_id=Column(Integer,ForeignKey('invoices.id'),nullable=False)
    offer_id=Column(Integer,ForeignKey('credit_offers.id'),unique=True,nullable=False)
    status=Column(String,default='pending_lender'); purpose=Column(String,default='Restock inventory'); note=Column(Text,default='')
    data=Column(JSON); decision_note=Column(Text,default=''); decided_by=Column(String,nullable=True)
    submitted_at=Column(String); decided_at=Column(String,nullable=True); idempotency_key=Column(String,unique=True,nullable=True)

class PeerLoan(Base):
    __tablename__='peer_loans'
    id=Column(Integer,primary_key=True)
    source_id=Column(Integer,ForeignKey('merchants.id'),nullable=False)
    borrower_id=Column(Integer,ForeignKey('merchants.id'),nullable=False)
    principal_paise=Column(Integer,nullable=False)
    annual_rate_bps=Column(Integer,nullable=False)
    days=Column(Integer,nullable=False)
    status=Column(String,nullable=False)
    created_at=Column(String)

class ServiceInterest(Base):
    __tablename__='service_interests'
    id=Column(Integer,primary_key=True)
    merchant_id=Column(Integer,ForeignKey('merchants.id'),nullable=False)
    service=Column(String,nullable=False)
    __table_args__=(UniqueConstraint('merchant_id','service'),)

class GrowthBudget(Base):
    __tablename__='growth_budgets'
    merchant_id=Column(Integer,ForeignKey('merchants.id'),primary_key=True)
    cash_paise=Column(Integer,nullable=False)
    reserve_paise=Column(Integer,nullable=False)

class SavingsPlan(Base):
    __tablename__='savings_plans'
    id=Column(Integer,primary_key=True)
    merchant_id=Column(Integer,ForeignKey('merchants.id'),nullable=False)
    kind=Column(String,nullable=False)
    amount_paise=Column(Integer,nullable=False)
    months=Column(Integer,nullable=False)
    status=Column(String,nullable=False,default='planned')

class InventoryProduct(Base):
    __tablename__='inventory_products'
    id=Column(Integer,primary_key=True)
    merchant_id=Column(Integer,ForeignKey('merchants.id'),nullable=False)
    sku=Column(String,nullable=False)
    name=Column(String,nullable=False)
    stock=Column(Integer,nullable=False)
    unit_cost_paise=Column(Integer,nullable=False)
    lead_days=Column(Integer,nullable=False)
    daily_sales=Column(JSON,nullable=False)
    ordered_units=Column(Integer,nullable=False,default=0)
    __table_args__=(UniqueConstraint('merchant_id','sku'),)
