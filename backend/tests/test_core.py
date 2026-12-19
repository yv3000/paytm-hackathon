from app.database import Session
from app.services.core import save_invoice,sample_data,assess
from app.models import AuditEvent
from sqlalchemy import text
import pytest

def test_main_score(client):
    with Session.begin() as db:
        invoice=save_invoice(db,sample_data(),1,'sample_preextracted')
        result=assess(db,invoice)
        assert result['score']>=80 and result['decision']=='eligible'
        assert result['limit_paise']==5000000

def test_api(client):
    assert client.get('/api/merchants/1').status_code==200
    rows=client.get('/api/merchants/1/settlements').json()
    assert len(rows)==90
    assert sum(r['amount_paise'] for r in rows[-30:])==124000000
    assert client.post('/api/credit/quote',json={'principal_paise':2840000}).json()['interest_paise']==42016

def test_audit(client):
    import hashlib
    from app.services.audit import canonical
    with Session() as db:
        prev='0'*64
        for event in db.query(AuditEvent).order_by(AuditEvent.id):
            assert event.prev_hash==prev
            assert event.hash==hashlib.sha256((prev+canonical({'ts':event.ts,'actor':event.actor,'type':event.type,'payload':event.payload})).encode()).hexdigest()
            prev=event.hash
        with pytest.raises(Exception):db.execute(text('DELETE FROM audit_events'))
