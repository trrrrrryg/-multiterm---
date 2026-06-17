# -*- coding: utf-8 -*-
from docx import Document
from docx.shared import Pt, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

def set_font(run, name="微软雅黑", size=None, bold=None, color=None):
    run.font.name = name
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn('w:rFonts'))
    if rFonts is None:
        rFonts = OxmlElement('w:rFonts'); rPr.append(rFonts)
    rFonts.set(qn('w:eastAsia'), name); rFonts.set(qn('w:ascii'), name); rFonts.set(qn('w:hAnsi'), name)
    if size: run.font.size = Pt(size)
    if bold is not None: run.bold = bold
    if color: run.font.color.rgb = color

def H(doc, text, lv=1):
    sz = {0:22, 1:17, 2:14, 3:12}.get(lv, 11)
    p = doc.add_paragraph()
    if lv == 0: p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(text)
    set_font(r, size=sz, bold=True, color=RGBColor(0x1F,0x3A,0x5F))

def P(doc, text, size=11, bold=False):
    p = doc.add_paragraph()
    set_font(p.add_run(text), size=size, bold=bold)

def B(doc, text):
    p = doc.add_paragraph(style='List Bullet')
    set_font(p.add_run(text), size=11)

def C(doc, text):
    p = doc.add_paragraph()
    r = p.add_run(text); r.font.name='Consolas'; r.font.size=Pt(10)
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'),'clear'); shd.set(qn('w:fill'),'F4F4F4')
    pPr.append(shd)

def T(doc, headers, rows):
    tb = doc.add_table(rows=1+len(rows), cols=len(headers))
    tb.style = 'Light Grid Accent 1'
    for i,h in enumerate(headers):
        c = tb.rows[0].cells[i]; c.text=''
        set_font(c.paragraphs[0].add_run(h), size=11, bold=True)
    for ri,row in enumerate(rows, start=1):
        for ci,v in enumerate(row):
            c = tb.rows[ri].cells[ci]; c.text=''
            set_font(c.paragraphs[0].add_run(v), size=10)

doc = Document()
st = doc.styles['Normal']
st.font.name = '微软雅黑'; st.font.size = Pt(11)
st.element.rPr.rFonts.set(qn('w:eastAsia'), '微软雅黑')
for s in doc.sections:
    s.top_margin=Cm(2.2); s.bottom_margin=Cm(2.2)
    s.left_margin=Cm(2.4); s.right_margin=Cm(2.4)

# 封面
H(doc, "终端管理软件 MultiTerm", 0)
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(p.add_run("需求分析与架构设计文档"), size=16, bold=True, color=RGBColor(0x55,0x55,0x55))
p = doc.add_paragraph(); p.alignment = WD_ALIGN_PARAGRAPH.CENTER
set_font(p.add_run("\n版本 v1.0    日期 2026-06-01"), size=12, color=RGBColor(0x88,0x88,0x88))
doc.add_page_break()

doc.save('/d/terminaltools/docs/MultiTerm_需求分析与架构设计.docx')
print('part 1 saved')
