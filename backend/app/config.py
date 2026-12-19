import os
from datetime import datetime, timedelta
from time import monotonic
from dotenv import load_dotenv
load_dotenv('../.env')
load_dotenv('.env')
START=monotonic()
DEMO_TODAY=os.getenv('DEMO_TODAY','2026-12-20')
def now(): return datetime.fromisoformat(DEMO_TODAY)+timedelta(seconds=monotonic()-START)
DATABASE_URL=os.getenv('DATABASE_URL','sqlite:///./restock.db')
