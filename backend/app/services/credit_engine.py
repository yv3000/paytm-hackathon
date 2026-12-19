from .money import quote

def make_offer(invoice_total, assessment, tenure):
    if assessment['decision']!='eligible': raise ValueError('Assessment is not eligible')
    principal=min(invoice_total,assessment['limit_paise'])
    return {**quote(principal,tenure),'partial':principal<invoice_total,'copayment_paise':invoice_total-principal}
