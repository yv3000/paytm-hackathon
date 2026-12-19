import os,tempfile
os.environ['DATABASE_URL']='sqlite:///'+tempfile.mktemp(suffix='.db')
import pytest
from app.database import Base,engine
from app.models import *
from scripts.seed import seed
@pytest.fixture
def client():
    Base.metadata.drop_all(engine);seed()
    from app.main import app
    from fastapi.testclient import TestClient
    with TestClient(app) as c:yield c
