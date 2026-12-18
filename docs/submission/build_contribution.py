"""Builds the Team Contribution Sheet PDF from team-contribution.md.

    python docs/submission/build_contribution.py

A tiny Markdown reader (headings, paragraphs, **bold**, `code`, tables) is enough for this one file.
Writes docs/submission/CSC317_TeamContribution_DinoRacer.pdf.
"""
import os
import re

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'team-contribution.md')
OUT = os.path.join(HERE, 'CSC317_TeamContribution_DinoRacer.pdf')
MARGIN = 18 * mm
TEXT_W = A4[0] - 2 * MARGIN
INK = colors.HexColor('#1d1b1a')
ACCENT = colors.HexColor('#8a2c0b')
HEAD_BG = colors.HexColor('#2a1e1a')
RULE = colors.HexColor('#e6dcd3')
ROW_BG = colors.HexColor('#faf6f2')

S = {
    'h1': ParagraphStyle('h1', fontName='Helvetica-Bold', fontSize=18, leading=22, textColor=ACCENT, spaceAfter=6),
    'h2': ParagraphStyle('h2', fontName='Helvetica-Bold', fontSize=11.5, leading=15, textColor=INK, spaceBefore=9,
                         spaceAfter=4),
    'p': ParagraphStyle('p', fontName='Helvetica', fontSize=9.6, leading=13.4, textColor=INK, spaceAfter=5),
    'cell': ParagraphStyle('cell', fontName='Helvetica', fontSize=8.6, leading=11, textColor=INK),
    'th': ParagraphStyle('th', fontName='Helvetica-Bold', fontSize=8.6, leading=11, textColor=colors.white),
}


def inline(text):
    text = text.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
    text = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', text)
    return re.sub(r'`(.+?)`', r'<font face="Courier" size="8.4">\1</font>', text)


def make_table(rows, signature=False):
    head, body = rows[0], rows[2:]  # rows[1] is the |---| line
    n = len(head)
    data = [[Paragraph(inline(c), S['th']) for c in head]]
    data += [[Paragraph(inline(c), S['cell']) for c in r] for r in body]
    if n == 2:
        widths = [45 * mm, TEXT_W - 45 * mm]
    elif signature:
        widths = [60 * mm, TEXT_W - 100 * mm, 40 * mm]
    else:
        widths = [TEXT_W / n] * n
    t = Table(data, colWidths=widths, repeatRows=1)
    style = [
        ('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BACKGROUND', (0, 0), (-1, 0), HEAD_BG),
        ('LINEBELOW', (0, 0), (-1, -1), 0.4, RULE),
        ('LEFTPADDING', (0, 0), (-1, -1), 5), ('RIGHTPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 3.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 3.5),
    ]
    style += [('BACKGROUND', (0, r), (-1, r), ROW_BG) for r in range(2, len(data), 2)]
    if signature:  # tall empty rows with a line to sign on
        style += [('TOPPADDING', (0, 1), (-1, -1), 16), ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
                  ('LINEBELOW', (1, 1), (-1, -1), 0.8, INK)]
    t.setStyle(TableStyle(style))
    return t


def parse(md):
    story, table_rows, last_h2 = [], [], ''
    pending_head = None

    def flush():
        nonlocal table_rows, pending_head
        if table_rows:
            t = make_table(table_rows, signature=last_h2 == 'Confirmation' and 'Signature' in table_rows[0])
            story.append(KeepTogether([pending_head, t]) if pending_head else t)
            pending_head = None
            table_rows = []

    for line in md.splitlines():
        line = line.rstrip()
        if line.startswith('|'):
            table_rows.append([c.strip() for c in line.strip('|').split('|')])
            continue
        flush()
        if not line:
            continue
        if line.startswith('# '):
            story.append(Paragraph(inline(line[2:]), S['h1']))
        elif line.startswith('## '):
            last_h2 = line[3:]
            if pending_head:
                story.append(pending_head)
            pending_head = Paragraph(inline(line[3:]), S['h2'])  # kept with the table under it
        else:
            if pending_head:
                story.append(pending_head)
                pending_head = None
            story.append(Paragraph(inline(line), S['p']))
    flush()
    if pending_head:
        story.append(pending_head)
    return story


def on_page(canvas, doc):
    canvas.saveState()
    canvas.setFont('Helvetica', 7.8)
    canvas.setFillColor(colors.HexColor('#6b625c'))
    canvas.drawString(MARGIN, 9 * mm, 'Dino Racer  |  CSC317 Team Contribution Sheet (draft)')
    canvas.drawRightString(A4[0] - MARGIN, 9 * mm, f'Page {doc.page}')
    canvas.restoreState()


with open(SRC, encoding='utf-8') as f:
    story = parse(f.read())
doc = SimpleDocTemplate(OUT, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN, topMargin=16 * mm,
                        bottomMargin=18 * mm, title='Dino Racer: Team Contribution Sheet')
doc.build(story, onFirstPage=on_page, onLaterPages=on_page)
print('wrote', OUT)
