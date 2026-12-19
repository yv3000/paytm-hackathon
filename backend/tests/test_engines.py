import pytest
from app.services.money import quote,schedule
from app.services.risk_engine import evaluate

@pytest.mark.parametrize('days,interest,total,daily,final',[(30,42016,2882016,96067,96073),(45,63025,2903025,64511,64541)])
def test_vectors(days,interest,total,daily,final):
    q=quote(2840000,days)
    assert (q['interest_paise'],q['total_paise'],q['daily_paise'],q['final_paise'])==(interest,total,daily,final)
    assert sum(schedule(q))==total

@pytest.mark.parametrize('principal',[1,99,10000,1500000,5000000])
@pytest.mark.parametrize('days',[30,45])
def test_rounding(principal,days):
    q=quote(principal,days)
    assert sum(schedule(q))==q['total_paise']

def test_invalid():
    with pytest.raises(ValueError): quote(1.5,30)
