import random,math
from .voice_text import grounded
async def forecast(merchant_id):
    rng=random.Random(42+merchant_id)
    sales=[rng.randint(17,26)+(5 if day%7 in (5,6) else 0) for day in range(28)]
    avg7=sum(sales[-7:])/7;avg28=sum(sales)/28
    stock=82;reorder=max(0,math.ceil(avg7*14)-stock)
    data={'sales_units':sales,'average_7_days':round(avg7,2),'average_28_days':round(avg28,2),'stock_units':stock,'days_to_stockout':round(stock/avg7,1),'reorder_quantity':reorder,'revenue_at_risk_paise':max(0,math.ceil(avg7*7)-stock)*18000,'recommended_financing_paise':reorder*10000,'uncertainty_range':[math.floor(avg7*.8),math.ceil(avg7*1.2)],'assumptions':['Synthetic unit sales; seed 42 + merchant ID','14-day stock target; 7-day risk horizon','Unit cost ₹100, selling price ₹180','±20% demand range is illustrative, not a calibrated confidence interval']}
    fallback=f"At the recent demand rate of {data['average_7_days']} units per day, stock may last {data['days_to_stockout']} days. Consider reordering {reorder} units. Demand is uncertain; review inventory before financing."
    result=await grounded('Write a brief cautious stock forecast using ONLY these computed facts. Do not invent figures or recommend loan approval. '+str(data),fallback)
    return {**data,'narrative':result['text'],'source':result['source'],'ai_available':result['ai_available']}
