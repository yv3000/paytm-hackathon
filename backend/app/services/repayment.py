from .money import schedule

def collect(offer,day,outstanding,available,authorized,carried=0):
    plan=schedule(offer)
    installment=plan[day-1] if day<=len(plan) else 0
    due=min(outstanding,installment+carried)
    collected=max(0,min(due,outstanding,available,authorized))
    return dict(day_index=day,due_paise=due,collected_paise=collected,shortfall_paise=due-collected,status='paid' if collected==due else 'partial' if collected else 'missed')
