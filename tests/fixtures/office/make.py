"""Test documents for the office viewer (tests/office-viewer.spec.mjs).

python make.py <dir>  – needs python-docx, openpyxl, python-pptx, Pillow and LibreOffice (soffice).
Writes sample.docx/.xlsx/.pptx with Python, then lets LibreOffice convert them to
.odt/.doc/.rtf, .ods/.xls and .odp/.ppt. Values are fixed so the tests can check them."""
import io, os, subprocess, sys, datetime
from PIL import Image
import docx
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
import pptx
from pptx.util import Inches, Pt as PPt
from pptx.dml.color import RGBColor as PRGB
from pptx.enum.shapes import MSO_SHAPE

out = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(out, exist_ok=True)

def png():
    b = io.BytesIO()
    Image.new('RGB', (40, 20), (200, 30, 30)).save(b, 'PNG')
    b.seek(0)
    return b

# ---------- Word ----------
d = docx.Document()
d.add_heading('Quartalsbericht', level=1)
p = d.add_paragraph('Ein Absatz mit ')
r = p.add_run('fettem'); r.bold = True
p.add_run(' und ')
r = p.add_run('kursivem'); r.italic = True
p.add_run(' Text in ')
r = p.add_run('Blau'); r.font.color.rgb = RGBColor(0x1F, 0x4E, 0x99)
p.add_run('.')
d.add_heading('Aufgaben', level=2)
for t in ['Erster Punkt', 'Zweiter Punkt']:
    d.add_paragraph(t, style='List Bullet')
for t in ['Schritt eins', 'Schritt zwei', 'Schritt drei']:
    d.add_paragraph(t, style='List Number')
c = d.add_paragraph('Zentrierte Zeile')
c.alignment = WD_ALIGN_PARAGRAPH.CENTER
t = d.add_table(rows=3, cols=3)
t.style = 'Table Grid'
for i, row in enumerate([['Name', 'Menge', 'Preis'], ['Äpfel', '3', '1,20 €'], ['Birnen', '5', '2,50 €']]):
    for j, v in enumerate(row):
        t.cell(i, j).text = v
d.add_picture(png(), width=Cm(2))
d.add_page_break()
d.add_paragraph('Zweite Seite.')
d.save(os.path.join(out, 'sample.docx'))

# ---------- Excel ----------
wb = openpyxl.Workbook()
ws = wb.active
ws.title = 'Umsatz'
ws.append(['Monat', 'Betrag', 'Anteil', 'Datum'])
for c in ws[1]:
    c.font = Font(bold=True)
    c.fill = PatternFill('solid', fgColor='FFD966')
rows = [('Januar', 1234.5, 0.25, datetime.date(2024, 1, 31)), ('Februar', 980, 0.5, datetime.date(2024, 2, 29))]
for r in rows:
    ws.append(r)
for row in ws.iter_rows(min_row=2):
    row[1].number_format = '#,##0.00'
    row[2].number_format = '0%'
    row[3].number_format = 'DD.MM.YYYY'
ws['A4'] = 'Summe'
ws['B4'] = '=SUM(B2:B3)'
ws['B4'].number_format = '#,##0.00'
ws.merge_cells('A6:C6')
ws['A6'] = 'Zusammengeführt'
ws['A6'].alignment = Alignment(horizontal='center')
ws.column_dimensions['A'].width = 18
ws2 = wb.create_sheet('Notizen')
ws2['A1'] = 'Zweites Blatt'
ws2['B2'] = 42
wb.save(os.path.join(out, 'raw.xlsx'))

# ---------- PowerPoint ----------
pr = pptx.Presentation()
s = pr.slides.add_slide(pr.slide_layouts[0])
s.shapes.title.text = 'Projektstart'
s.placeholders[1].text = 'Kick-off 2024'
s = pr.slides.add_slide(pr.slide_layouts[1])
s.shapes.title.text = 'Agenda'
body = s.placeholders[1].text_frame
body.text = 'Begrüßung'
for t in ['Ziele', 'Zeitplan']:
    body.add_paragraph().text = t
s.notes_slide.notes_text_frame.text = 'Nicht zu lange reden'
s = pr.slides.add_slide(pr.slide_layouts[6])
sh = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(1), Inches(1), Inches(3), Inches(1.5))
sh.fill.solid(); sh.fill.fore_color.rgb = PRGB(0x2E, 0x7D, 0x32)
sh.text_frame.text = 'Grüne Box'
tb = s.shapes.add_textbox(Inches(5), Inches(1), Inches(4), Inches(1))
tb.text_frame.text = 'Freier Text'
tb.text_frame.paragraphs[0].runs[0].font.size = PPt(24)
s.shapes.add_picture(png(), Inches(1), Inches(4), Inches(2), Inches(1))
tbl = s.shapes.add_table(2, 2, Inches(5), Inches(3), Inches(4), Inches(1)).table
for i, row in enumerate([['A', 'B'], ['1', '2']]):
    for j, v in enumerate(row):
        tbl.cell(i, j).text = v
pr.save(os.path.join(out, 'sample.pptx'))

def convert(src, fmt, name):
    tmp = os.path.join(out, '_conv')
    subprocess.run(['soffice', '--headless', '--convert-to', fmt, '--outdir', tmp, os.path.join(out, src)], check=True, capture_output=True)
    base = os.path.splitext(src)[0] + '.' + fmt.split(':')[0]
    os.replace(os.path.join(tmp, base), os.path.join(out, name))
    os.rmdir(tmp)

# LibreOffice recalculates the formula and stores its result (openpyxl writes none)
convert('raw.xlsx', 'xlsx', 'sample.xlsx')
os.remove(os.path.join(out, 'raw.xlsx'))
convert('sample.docx', 'odt', 'sample.odt')
convert('sample.docx', 'doc', 'sample.doc')
convert('sample.docx', 'rtf', 'sample.rtf')
convert('sample.xlsx', 'ods', 'sample.ods')
convert('sample.xlsx', 'xls', 'sample.xls')
convert('sample.pptx', 'odp', 'sample.odp')
convert('sample.pptx', 'ppt', 'sample.ppt')
with open(os.path.join(out, 'sample.csv'), 'w', encoding='utf-8') as f:
    f.write('Name;Betrag;Ort\n"Müller; Anna";12,50;Köln\nSchmidt;7;"Bad ""Neu"" Stadt"\n')
