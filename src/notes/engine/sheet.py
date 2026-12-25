"""contact sheet: sheet.py <out.jpg> <page> [page...]  (STUDY_PROJECT/output/pages)"""
import os, sys
from PIL import Image
os.chdir(os.environ.get('STUDY_PROJECT') or os.getcwd())
ps = [int(a) for a in sys.argv[2:]]; w = 1240; h = w * 9 // 16
W = Image.new('RGB', (2 * w, h * ((len(ps) + 1) // 2)))
for i, p in enumerate(ps): W.paste(Image.open(f'output/pages/page_{p:02d}.jpg').resize((w, h), Image.LANCZOS), ((i % 2) * w, (i // 2) * h))
W.save(sys.argv[1], quality=88)
