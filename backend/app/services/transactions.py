from sqlalchemy import text
from app.models import Operation
from .core import fail

def begin(db):
    db.execute(text('BEGIN IMMEDIATE'))
def replay(db,key,payload):
    if not key or len(key)>200:fail('IDEMPOTENCY_REQUIRED','Provide an Idempotency-Key header')
    old=db.get(Operation,key)
    if old:
        if old.payload!=payload:fail('IDEMPOTENCY_CONFLICT','Key already used for a different request',409)
        return old.result

def record(db,key,payload,result):db.add(Operation(key=key,payload=payload,result=result))
