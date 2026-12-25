# -*- coding: utf-8 -*-
"""small overlay pictures (bottom chapter strip, answer cards, countdown digits) -> work/ov/*.png"""
import sys, pathlib, html, json
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); sys.dont_write_bytecode = True
from playwright.sync_api import sync_playwright
import vconf
from vconf import MCQ, PARTS, ENGINE as NOTES, CHANNEL, HI
CH = vconf.chapters()
OUT = vconf.ROOT / 'work/ov'; OUT.mkdir(parents=True, exist_ok=True)
YEARS = vconf.strip_marks()
ORD = [p for k in sorted(PARTS) for p in PARTS[k]]
CSS = (NOTES / 'style.css').read_text().split('*{box')[0].replace('url(assets', f'url(file://{NOTES}/assets')
BASE = f'''<!doctype html><meta charset=utf-8><style>{CSS}*{{box-sizing:border-box;margin:0;padding:0}}html,body{{background:transparent;overflow:hidden}}body{{font-family:Four,Kal;-webkit-text-stroke:.3px currentColor}}</style>'''
def strip(c):
    on = max([p for _, p in YEARS if ORD.index(p) <= ORD.index(c)], key=lambda p: ORD.index(p), default=0)
    po = lambda p: ORD.index(p) if p in ORD else -1
    ys = ''.join(f'<span style="padding:0 13px;height:34px;line-height:39px;border-radius:17px;{"background:#ffd62e;color:#14141c;font-weight:700" if p == on else "color:#8fe3a8" if po(p) < po(on) else "color:#8b93b8"}">{y}</span>' + ('<i style="width:14px;height:2px;background:#4a5384"></i>' if (y, p) != YEARS[-1] else '') for y, p in YEARS)
    return f'''<div style="width:1920px;height:48px;background:#141b3c;display:flex;align-items:center;justify-content:space-between;padding:0 26px;color:#fff;font-size:25px">
<b style="line-height:52px;width:470px">{html.escape(CH[c])}</b><div style="display:flex;align-items:center;font-size:23px">{ys}</div><b style="line-height:52px;width:470px;text-align:right;color:#ffe06a">{html.escape(CHANNEL)}</b></div>'''
def card(n):
    q, op, an, ex = MCQ[n - 1]
    return f'''<div style="display:inline-block;max-width:1560px;background:#fffdf0;border:5px solid #2c8635;border-radius:22px;padding:16px 38px 8px;box-shadow:0 8px 26px #0007;font-size:40px;line-height:56px;color:#14141c;margin:20px">
<b style="color:#0d7a2c">{"सही जवाब" if HI else "Answer"}: ({"ABCD"[an]}) {html.escape(op[an])}</b><br><span style="font-size:35px;line-height:50px;color:#1a2c9c">{html.escape(ex)}</span></div>'''
def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(); g = b.new_page(viewport=dict(width=1920, height=400))
        def shot(h, f, sel): g.goto('about:blank'); (vconf.ROOT / 'work/_c.html').write_text(BASE + h); g.goto(f'file://{vconf.ROOT}/work/_c.html'); g.evaluate("Promise.all(['400 20px Kal','700 20px Kal','400 20px Four','700 20px Four'].map(f=>document.fonts.load(f,'कa14')))"); g.locator(sel).first.screenshot(path=str(OUT / f), omit_background=True) if sel != 'card' else g.screenshot(path=str(OUT / f), omit_background=True)
        for c in CH: shot(strip(c), f'strip{c:02d}.png', 'div')
        for n in range(1, len(MCQ) + 1): shot(card(n), f'card{n:02d}.png', 'card')
        for d in range(1, 6): shot(f'<div style="width:150px;height:150px;text-align:center;font-size:92px;line-height:168px;font-weight:700;color:#14141c">{d}</div>', f'd{d}.png', 'div')
        b.close(); (vconf.ROOT / 'work/_c.html').unlink()
if __name__ == '__main__': main()
