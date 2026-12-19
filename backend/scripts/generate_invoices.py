import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.services.core import sample_data
from reportlab.pdfgen import canvas
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[2]/'demo/invoices'
def generate():
    ROOT.mkdir(parents=True,exist_ok=True)
    for case in 'ABCDE':
        d=sample_data(case)
        lines=['SYNTHETIC DEMO INVOICE',d['distributor_name'],'GSTIN: '+d['distributor_gstin'],'Invoice: '+d['invoice_number'],'Date: '+d['invoice_date'],'Bill to: '+d['merchant_name'],'Merchant GSTIN: '+d['merchant_gstin'],'Due: '+d['due_date'],'']
        for i in d['line_items']:lines.append(f"{i['name']} | Qty {i['qty']} | Unit INR {i['unit_price_paise']//100:.2f} | Amount INR {i['amount_paise']//100:.2f} | GST {i['tax_pct']}%")
        lines+=['',f"Subtotal INR {d['subtotal_paise']//100:.2f}",f"Tax INR {d['tax_paise']//100:.2f}",f"TOTAL INR {d['grand_total_paise']//100:.2f}",'Unofficial hackathon prototype - No real payment']
        c=canvas.Canvas(str(ROOT/f'{case}.pdf'),pagesize=(760,900),invariant=1);c.setFont('Helvetica',12)
        for n,line in enumerate(lines):c.drawString(35,850-n*38,line)
        c.save()
        im=Image.new('RGB',(1500,1800),'white');draw=ImageDraw.Draw(im);font=ImageFont.load_default(size=24)
        for n,line in enumerate(lines):draw.text((60,70+n*76),line,fill='#002970',font=font)
        im.save(ROOT/f'{case}.png')
    print('Generated A–E PDF and PNG invoices')
if __name__=='__main__':generate()
