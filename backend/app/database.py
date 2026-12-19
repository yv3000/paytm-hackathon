from sqlalchemy import create_engine,event
from sqlalchemy.orm import DeclarativeBase,sessionmaker
from .config import DATABASE_URL
class Base(DeclarativeBase): pass
engine=create_engine(DATABASE_URL,connect_args={'check_same_thread':False})
@event.listens_for(engine,'connect')
def setup(connection,record):
    connection.execute('PRAGMA foreign_keys=ON')
    connection.execute('PRAGMA busy_timeout=10000')
Session=sessionmaker(engine,expire_on_commit=False)
def get_db():
    with Session() as db:
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
