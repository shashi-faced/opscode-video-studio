"""fast layout check of every page without the slow paper effects"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import build
from playwright.sync_api import sync_playwright
P=build.PAGES; an={p['anchor']:i for i,p in enumerate(P,1) if p.get('anchor')}; js=open(os.path.join(build.here,'page.js')).read(); t=f'_chk{os.getpid()}.html'; only=set(map(int,sys.argv[1:]))
with sync_playwright() as pw:
    b=pw.chromium.launch(); g=b.new_page(viewport=dict(width=1600,height=900))
    for i,p in enumerate(P,1):
        if only and i not in only: continue
        open(t,'w').write(build.render_page(p,i,an)); g.goto(f'file://{build.PROJECT}/{t}'); g.evaluate("Promise.all(['400 20px Kal','700 20px Kal','400 20px Four'].map(f=>document.fonts.load(f,'कa14')))"); g.evaluate(js)
        r=g.evaluate('window.REPORT'); over=[c for c in r['cols'] if c['used']>c['H']+4]
        print(i,p['type'],'fs',[c['fs'] for c in r['cols']],'free',[c['free'] for c in r['cols']],'OVER' if over else '',r['bad'][:4] or '')
    b.close(); os.remove(t)
