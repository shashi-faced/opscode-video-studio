# -*- coding: utf-8 -*-
"""rendered pages (STUDY_PROJECT/output/pages/page_NN.jpg) -> the formats the user asked for.
usage: export.py <format>[,<format>...]      formats: pdf (HD + mobile), pdf-hd, pdf-mobile, pdf-print, jpg, png, zip, pptx, docx, html
prints one JSON line: {"files": [{"path", "kind", "pages", "bytes"}]}"""
import json, os, sys, zipfile, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import PAGES, META, NAME, PROJECT
os.chdir(PROJECT)
import build                                        # pdf() helper (same look as before)

OUT = os.path.join(PROJECT, 'output'); PG = [os.path.join(OUT, 'pages', f'page_{i:02d}.jpg') for i in range(1, len(PAGES) + 1)]
miss = [p for p in PG if not os.path.exists(p)]
if miss: print(json.dumps({'error': f'{len(miss)} pages are not rendered yet (first: {os.path.basename(miss[0])}). Run notes_render first.'})); sys.exit(1)
files = []
def add(path, kind): files.append(dict(path=path, kind=kind, pages=len(PG), bytes=os.path.getsize(path)))

def pdf(kind):
    w = dict(hd='HD', mobile='Mobile', print='Print')[kind]; dst = os.path.join(OUT, f'{NAME}_{w}.pdf')
    q = dict(hd=(2560, 84), mobile=(1600, 72), print=(3200, 92))[kind]; build.pdf(PG, dst, *q); add(dst, 'pdf')

def images(ext):
    d = os.path.join(OUT, f'{NAME}_pages_{ext}'); os.makedirs(d, exist_ok=True)
    from PIL import Image
    for i, f in enumerate(PG, 1):
        dst = os.path.join(d, f'page_{i:02d}.{ext}')
        if ext == 'jpg': shutil.copyfile(f, dst)
        else: Image.open(f).save(dst)
    z = d + '.zip'
    with zipfile.ZipFile(z, 'w', zipfile.ZIP_STORED) as zf:
        for n in sorted(os.listdir(d)): zf.write(os.path.join(d, n), n)
    add(z, 'zip')

def mid():
    """2400 px copies for PPTX and DOCX (sharp on a projector, a quarter of the size)"""
    from PIL import Image
    d = os.path.join(OUT, '_mid'); os.makedirs(d, exist_ok=True); out = []
    for f in PG:
        dst = os.path.join(d, os.path.basename(f))
        if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(f): Image.open(f).convert('RGB').resize((2400, 1350), Image.LANCZOS).save(dst, quality=86, optimize=True)
        out.append(dst)
    return out

def pptx():
    from pptx import Presentation; from pptx.util import Emu
    pr = Presentation(); pr.slide_width, pr.slide_height = Emu(12192000), Emu(6858000)
    for f in mid(): s = pr.slides.add_slide(pr.slide_layouts[6]); s.shapes.add_picture(f, 0, 0, pr.slide_width, pr.slide_height)
    pr.core_properties.title = META['series']; pr.core_properties.author = META['brand']
    dst = os.path.join(OUT, f'{NAME}.pptx'); pr.save(dst); add(dst, 'pptx')

def docx():
    from docx import Document; from docx.shared import Mm; from docx.enum.section import WD_ORIENT
    d = Document(); s = d.sections[0]; s.orientation = WD_ORIENT.LANDSCAPE; s.page_width, s.page_height = Mm(297), Mm(210)
    for m in ('left_margin', 'right_margin', 'top_margin', 'bottom_margin'): setattr(s, m, Mm(8))
    d.core_properties.title = META['series']; d.core_properties.author = META['brand']
    for i, f in enumerate(mid()):
        d.add_picture(f, width=Mm(281))
        if i < len(PG) - 1: d.add_page_break()
    dst = os.path.join(OUT, f'{NAME}.docx'); d.save(dst); add(dst, 'docx')

def html():
    d = os.path.join(OUT, f'{NAME}_web'); os.makedirs(d, exist_ok=True)
    from PIL import Image
    for i, f in enumerate(PG, 1): Image.open(f).resize((1920, 1080), Image.LANCZOS).save(os.path.join(d, f'page_{i:02d}.jpg'), quality=82)
    body = ''.join(f'<img loading="lazy" src="page_{i:02d}.jpg" alt="page {i}">' for i in range(1, len(PG) + 1))
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(f'<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><title>{META["series"]}</title><style>body{{margin:0;background:#2b2b33}}img{{display:block;width:100%;max-width:1280px;margin:12px auto;box-shadow:0 4px 18px #0008}}</style>{body}')
    add(os.path.join(d, 'index.html'), 'html')

for fmt in sys.argv[1].lower().replace(' ', '').split(','):
    if fmt == 'pdf': pdf('hd'); pdf('mobile')
    elif fmt.startswith('pdf-'): pdf(fmt[4:])
    elif fmt in ('jpg', 'jpeg', 'images'): images('jpg')
    elif fmt == 'png': images('png')
    elif fmt == 'zip': images('jpg')
    elif fmt in ('pptx', 'ppt', 'powerpoint'): pptx()
    elif fmt in ('docx', 'word', 'doc'): docx()
    elif fmt in ('html', 'web'): html()
    else: print(json.dumps({'error': f'unknown format {fmt}: use pdf, pdf-hd, pdf-mobile, pdf-print, jpg, png, pptx, docx or html'})); sys.exit(1)
print(json.dumps({'files': files}, ensure_ascii=False))
