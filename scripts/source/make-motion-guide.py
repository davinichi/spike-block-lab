from pathlib import Path
import json
from reportlab.pdfgen import canvas
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,PageBreak
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
r=Path(__file__).resolve().parent
pdfmetrics.registerFont(TTFont('JP','C:/Windows/Fonts/meiryo.ttc',subfontIndex=0))
ps=ParagraphStyle('body',fontName='JP',fontSize=10,leading=17,textColor=HexColor('#243b47'),spaceAfter=9,wordWrap='CJK')
hs=ParagraphStyle('head',parent=ps,fontSize=14,leading=22,spaceBefore=12,spaceAfter=9,textColor=HexColor('#116b68'))
ts=ParagraphStyle('title',parent=hs,fontSize=22,leading=31,spaceAfter=14)
small=ParagraphStyle('small',parent=ps,fontSize=9,leading=15,textColor=HexColor('#526a76'))
story=[Paragraph('SBL v1.6.5 マニュアル追補',ts),Paragraph('直進・旋回後の静止確認',hs),Paragraph('2026年12月11日 / 標準SPIKE Hub OS向け',small),Spacer(1,8)]
sections=json.loads((r/'motion-stop-guide-data.json').read_text(encoding='utf-8'))
for i,(h,paragraphs) in enumerate(sections):
 if i==2:story += [PageBreak(),Paragraph('更新手順と授業前の確認',ts)]
 story.append(Paragraph(h,hs))
 for p in paragraphs:story.append(Paragraph(p,ps))
def page(c,d):
 c.setStrokeColor(HexColor('#147b78'));c.line(45,37,A4[0]-45,37)
 c.setFont('JP',8);c.setFillColor(HexColor('#526a76'));c.drawString(45,24,'SPIKE Block Lab v1.6.5 - 基本マニュアルv1.6.4と併読')
 c.drawRightString(A4[0]-45,24,str(d.page))
SimpleDocTemplate(str(r/'motion-stop-guide-v1.6.5.pdf'),pagesize=A4,rightMargin=45,leftMargin=45,topMargin=35,bottomMargin=48,title='SBL v1.6.5 マニュアル追補：直進・旋回後の静止確認',author='SPIKE Block Lab').build(story,onFirstPage=page,onLaterPages=page)
from pypdf import PdfReader
reader=PdfReader(r/'motion-stop-guide-v1.6.5.pdf');print('PDF pages:',len(reader.pages));assert len(reader.pages)==2
