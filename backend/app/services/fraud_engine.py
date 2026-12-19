from .money import tax_amount
GATE_ORDER = ['DUPLICATE_INVOICE','INVALID_ARITHMETIC','UNVERIFIED_DISTRIBUTOR','EXISTING_OVERDUE','ACTIVE_LOAN_EXISTS','INSUFFICIENT_HISTORY','UNAFFORDABLE_REPAYMENT','LOW_EXTRACTION_CONFIDENCE']

def findings(invoice, context):
    items = invoice['line_items']
    arithmetic = bool(items) and all(i['qty']*i['unit_price_paise']==i['amount_paise'] and tax_amount(i['amount_paise'],i['tax_pct'])==i['tax_paise'] for i in items)
    arithmetic = arithmetic and sum(i['amount_paise'] for i in items)==invoice['subtotal_paise']
    arithmetic = arithmetic and sum(i['tax_paise'] for i in items)==invoice['tax_paise']
    arithmetic = arithmetic and invoice['subtotal_paise']+invoice['tax_paise']==invoice['grand_total_paise']
    checks = dict(DUPLICATE_INVOICE=context.get('duplicate',False),INVALID_ARITHMETIC=not arithmetic,
        UNVERIFIED_DISTRIBUTOR=not context.get('verified_distributor',False), EXISTING_OVERDUE=context.get('overdue',False),
        ACTIVE_LOAN_EXISTS=context.get('active',False), INSUFFICIENT_HISTORY=context.get('history_days',0)<60,
        UNAFFORDABLE_REPAYMENT=context['daily_paise']*10>context['available_daily_paise'],
        LOW_EXTRACTION_CONFIDENCE=min(invoice.get('confidence',{'all':0}).values(),default=0)<0.8)
    return [g for g in GATE_ORDER if checks[g]]
