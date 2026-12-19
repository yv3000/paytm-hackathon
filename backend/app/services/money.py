from decimal import Decimal, ROUND_HALF_UP

def paise(value):
    return int((Decimal(str(value)) * 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP))

def quote(principal: int, tenure: int):
    if type(principal) is not int or principal <= 0 or tenure not in (30, 45):
        raise ValueError('Positive integer principal and 30/45 day tenure required')
    interest = int((Decimal(principal) * Decimal('0.18') * tenure / 365).quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    total = principal + interest
    daily = total // tenure
    return dict(principal_paise=principal, interest_paise=interest, total_paise=total,
                tenure_days=tenure, daily_paise=daily, final_paise=total-daily*(tenure-1))

def schedule(q):
    return [q['daily_paise']]*(q['tenure_days']-1)+[q['final_paise']]

def tax_amount(amount_paise,tax_pct):
    return int((Decimal(amount_paise)*Decimal(str(tax_pct))/100).quantize(Decimal('1'),rounding=ROUND_HALF_UP))
