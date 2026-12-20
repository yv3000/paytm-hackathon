import asyncio
import pytest
import httpx
from app.services import nemotron
from auth_helpers import auth_headers
@pytest.mark.parametrize('p,status',[(.1,'no_additional_flag'),(.5,'uncertain'),(.95,'extra_review_suggested')])
def test_valid_probability(monkeypatch,p,status):
 monkeypatch.setenv('NVIDIA_API_KEY','test-private')
 async def mock(state):return {'model':'nvidia/nemotron-3.5-decision-8b','answers':{'needs_review':{'type':'noul','noul':p}}}
 monkeypatch.setattr(nemotron,'request_decision',mock)
 result=asyncio.run(nemotron.review({}))
 assert result['status']==status and result['changes_eligibility'] is False
@pytest.mark.parametrize('p',[-.1,1.5,'yes'])
def test_invalid_response(monkeypatch,p):
 monkeypatch.setenv('NVIDIA_API_KEY','test-private')
 async def mock(state):return {'model':'test','answers':{'needs_review':{'type':'noul','noul':p}}}
 monkeypatch.setattr(nemotron,'request_decision',mock)
 assert asyncio.run(nemotron.review({}))['available'] is False

def test_missing_key(monkeypatch):
 monkeypatch.delenv('NVIDIA_API_KEY',raising=False)
 assert asyncio.run(nemotron.review({}))['available'] is False

def test_timeout(monkeypatch):
 monkeypatch.setenv('NVIDIA_API_KEY','test-private')
 async def mock(state):raise asyncio.TimeoutError()
 monkeypatch.setattr(nemotron,'request_decision',mock)
 assert asyncio.run(nemotron.review({}))['available'] is False

def test_provider_error_is_redacted(monkeypatch):
 monkeypatch.setenv('NVIDIA_API_KEY','test-private')
 async def mock(state):
  r=httpx.Response(400,request=httpx.Request('POST',nemotron.ENDPOINT),text='test-private')
  r.raise_for_status()
 monkeypatch.setattr(nemotron,'request_decision',mock)
 result=asyncio.run(nemotron.review({}))
 assert result['provider_status']==400 and 'test-private' not in str(result)

def test_authenticated_advisory_endpoint(client,monkeypatch):
 monkeypatch.delenv('NVIDIA_API_KEY',raising=False)
 i=client.post('/api/demo/load-sample-extraction',json={'scenario':'A'}).json()['invoice']
 assert client.post(f'/api/invoices/{i["id"]}/nemotron-review').status_code==401
 from app.database import Session
 from app.models import Loan,Invoice
 with Session() as db:
  before=[(l.id,l.status,l.outstanding_paise) for l in db.query(Loan).order_by(Loan.id)]
  invoice_status=db.get(Invoice,i['id']).status
 r=client.post(f'/api/invoices/{i["id"]}/nemotron-review',headers=auth_headers(client,'lender'))
 assert r.status_code==200 and r.json()['advisory_only'] is True
 from app.database import Session
 from app.models import Loan
 with Session() as db:
  assert [(l.id,l.status,l.outstanding_paise) for l in db.query(Loan).order_by(Loan.id)]==before
  assert db.get(Invoice,i['id']).status==invoice_status
