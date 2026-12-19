import asyncio,os,re,json
from pydantic import BaseModel,Field
from google import genai
from google.genai import types
from .core import inr
class Narrative(BaseModel):
    text:str=Field(min_length=5,max_length=2000)

def rupees(p):
    value=inr(p)
    return value+'.00' if '.' not in value else value
def numeric_tokens(value):
    return set(re.findall(r'\d+(?:\.\d+)?',str(value).replace(',','')))

async def grounded(prompt,fallback,required=None):
    if not os.getenv('GEMINI_API_KEY'):return {'text':fallback,'source':'template_fallback','ai_available':False}
    try:
        client=genai.Client(api_key=os.environ['GEMINI_API_KEY'],http_options={'timeout':20000})
        result=await asyncio.wait_for(client.aio.models.generate_content(model=os.getenv('GEMINI_MODEL','gemini-2.5-flash'),contents=prompt,config=types.GenerateContentConfig(response_mime_type='application/json',response_schema=Narrative,temperature=0)),20)
        value=Narrative.model_validate_json(result.text).text
        allowed=numeric_tokens(prompt)
        numbers=numeric_tokens(value)
        required_numbers=set().union(*(numeric_tokens(item) for item in required)) if required else set()
        if not numbers.issubset(allowed) or not required_numbers.issubset(numbers):raise ValueError('Ungrounded figures')
        return {'text':value,'source':'ai_generated','ai_available':True}
    except Exception:return {'text':fallback,'source':'template_fallback','ai_available':False}
async def explain(offer,language):
    p,i,t,d=[rupees(offer[k]) for k in ('principal_paise','interest_paise','total_paise','daily_paise')];days=str(offer['tenure_days']);final=rupees(offer['final_paise'])
    texts={
      'en-IN':f'Simulated offer: principal {p}, interest {i}, total {t}. Repay over {days} days: daily {d}, final installment {final}. Payment goes to the distributor. Please review before accepting.',
      'hi-IN':f'यह सिमुलेटेड प्रस्ताव है। मूलधन {p}, ब्याज {i}, कुल {t}। अवधि {days} दिन, दैनिक किस्त {d}, अंतिम किस्त {final}। भुगतान वितरक को होगा। स्वीकार करने से पहले कृपया समीक्षा करें।',
      'mr-IN':f'हा सिम्युलेटेड प्रस्ताव आहे. मूळ रक्कम {p}, व्याज {i}, एकूण {t}. कालावधी {days} दिवस, रोजचा हप्ता {d}, शेवटचा हप्ता {final}. पैसे वितरकाला दिले जातील. स्वीकारण्यापूर्वी कृपया तपासा.'}
    fallback=texts[language]
    prompt=f'Rephrase this simulated credit explanation clearly in {language}. Preserve every numeric string exactly, include all costs, tenure, distributor payment and a request to review before accepting. Do not promise approval or regulatory compliance. Facts: {fallback}'
    result=await grounded(prompt,fallback,[p,i,t,d,days,final])
    # The audited template remains visible alongside generated wording.
    return {**result,'facts':fallback,'language':language}
