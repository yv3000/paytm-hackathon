import statistics
from .money import quote
from .fraud_engine import findings

def clamp(x): return max(0,min(1,x))

def evaluate(invoice, settlements, context, tenure=30):
    q=quote(invoice['grand_total_paise'],tenure)
    mean=sum(settlements)//len(settlements) if settlements else 0
    available=max(0,mean-context.get('obligations_paise',0))
    cv=statistics.pstdev(settlements)/mean if mean else 1
    burden=q['daily_paise']/available if available else 1
    warnings=context.get('warnings',[])
    breakdown={'cash_flow':30*clamp((.9-cv)/.65), 'history':25*clamp((sum(s>0 for s in settlements)/90-.5)/.45),
       'affordability':20*clamp((.1-burden)/.07),'invoice_integrity':max(0,15-5*len(warnings)),
       'obligations':0 if context.get('overdue') else (10 if context.get('completed',0) else 6)}
    score=round(sum(breakdown.values()),2)
    reasons=findings(invoice,{**context,'daily_paise':q['daily_paise'],'available_daily_paise':available,'history_days':len(settlements)})
    decision=('manual_review' if reasons[0]=='LOW_EXTRACTION_CONFIDENCE' else 'not_eligible') if reasons else ('eligible' if score>=80 else 'manual_review' if score>=60 else 'not_eligible')
    limit=min(mean*30//5,5000000,int(score*50000)//10000*10000)
    if not context.get('completed',0): limit=min(limit,1500000)
    return dict(score=score,breakdown=breakdown,decision=decision,reasons=reasons,warnings=warnings,limit_paise=limit,burden=burden,average_daily_paise=mean)
