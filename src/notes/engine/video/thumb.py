# -*- coding: utf-8 -*-
"""one click-worthy thumbnail per part -> video/output/<part>/thumbnail.jpg (1920x1080).   PART=N thumb.py
video.json "thumb": {"title": "भारत शासन अधिनियम", "range": "1858-1947", "parts": {"1": ["1858 · 1861 · 1892", "ताज का राज, परिषद अधिनियम"], ...}, "badge": "10 MCQ + व्याख्या"}
logo: STUDY_PROJECT/logo.png (or video.json "logo": path); without one a round badge with the channel's initials is drawn"""
import os, sys, pathlib, re, html, json
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); sys.dont_write_bytecode = True
import vconf
from vconf import CFG, META, PARTS, NOTE_PAGES, NOTES, CHANNEL, HI, ENGINE, PROJECT
from playwright.sync_api import sync_playwright
K = int(os.environ.get('PART', '1')); n = len(PARTS)
TH = CFG.get('thumb', {}); e = html.escape
heroes = [NOTE_PAGES[i - 1] for i in PARTS[K] if i <= NOTES and NOTE_PAGES[i - 1]['type'] == 'hero']
years = [y for h in heroes for y in re.findall(r'\d{4}', h.get('act', ''))][:3]
line1, line2 = (TH.get('parts', {}).get(str(K)) or [' · '.join(years) or (heroes[0].get('act', '') if heroes else META['title']), ', '.join(h.get('act', '') for h in heroes[:3])[:40]])[:2]
title = TH.get('title') or META['title']; rng = TH.get('range') or META.get('subtitle', '')
quiz = sum(len(NOTE_PAGES[i - 1]['qs']) for i in PARTS[K] if i <= NOTES and NOTE_PAGES[i - 1]['type'] == 'mcq')
badge = TH.get('badge') or ((f'{quiz} MCQ + व्याख्या' if HI else f'{quiz} MCQ + explanations') if quiz else ('हैंडरिटन नोट्स' if HI else 'Handwritten notes'))
imgs = [h['img'] for h in heroes if h.get('img')] + [p.get('img') for p in NOTE_PAGES if p.get('img')]
pic = next((pathlib.Path(PROJECT) / 'assets/img' / f'{k}.png' for k in imgs if (pathlib.Path(PROJECT) / 'assets/img' / f'{k}.png').exists()), None)
logo = pathlib.Path(CFG.get('logo') or pathlib.Path(PROJECT) / 'logo.png')
CSS = (ENGINE / 'style.css').read_text().split('*{box')[0].replace('url(assets', f'url(file://{ENGINE}/assets')
ini = ''.join(w[0] for w in CHANNEL.split()[:3]).upper()
badge_html = (f'<img src="file://{logo}" style="left:26px;top:22px;width:132px;height:132px;border-radius:50%;box-shadow:0 6px 16px #0007;border:5px solid #14141c">' if logo.exists() else
  f'<div style="left:26px;top:22px;width:132px;height:132px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ff5a5f,#b30f1a);border:7px solid #ffd62e;box-shadow:0 6px 16px #0007;color:#fff;text-align:center;font-size:54px;line-height:118px">{e(ini)}</div>')
tfs = 86 if len(title) <= 18 else 70 if len(title) <= 24 else 56
part_badge = (f'<div style="left:560px;top:300px;width:200px;height:200px;border-radius:50%;background:#ffd62e;border:8px solid #14141c;transform:rotate(8deg);box-shadow:0 10px 22px #0007;text-align:center">'
              f'<div class="t" style="position:static;font-size:40px;line-height:40px;margin-top:34px">PART</div><div class="t" style="position:static;font-size:110px;line-height:108px;color:#c4111c;-webkit-text-stroke:3px #c4111c">{K}</div></div>') if n > 1 else ''
corner = f'<div class="t" style="right:24px;bottom:22px;padding:0 22px;background:#141b3c;color:#ffe06a;border-radius:12px;font-size:34px;line-height:62px">{e(("भाग" if HI else "Part") + f" {K} / {n}")}</div>' if n > 1 else ''
photo = f'<img src="file://{pic}" style="right:-30px;top:110px;width:640px;height:480px;object-fit:cover;mix-blend-mode:multiply;opacity:.92;border-radius:24px">' if pic else ''
H = f'''<!doctype html><meta charset=utf-8><style>{CSS}*{{box-sizing:border-box;margin:0;padding:0}}
body{{width:1280px;height:720px;overflow:hidden;font-family:Four,Kal;font-weight:700;color:#14141c;background:#fbfaf5 repeating-linear-gradient(#fbfaf5 0 33px,#a9b6ec 33px 34px);position:relative}}
div,img{{position:absolute}}.t{{white-space:nowrap}}</style>
{photo}
<div style="right:0;top:0;width:700px;height:720px;background:linear-gradient(90deg,#fbfaf5 0%,#fbfaf500 34%)"></div>
{badge_html}
<div class="t" style="left:172px;top:36px;font-size:46px;line-height:56px">{e(CHANNEL)}</div>
<div class="t" style="left:174px;top:94px;font-size:27px;line-height:34px;color:#1a2c9c">{e('हैंडरिटन नोट्स · परीक्षा स्पेशल' if HI else 'Handwritten notes · exam special')}</div>
<div class="t" style="left:24px;top:176px;padding:4px 26px 0;background:#c4111c;color:#fff;border-radius:14px;font-size:{tfs}px;line-height:118px;transform:rotate(-1.5deg);box-shadow:0 8px 0 #7a0910,0 14px 22px #0006;max-width:1000px;overflow:hidden">{e(title)}</div>
<div class="t" style="left:36px;top:318px;font-size:{96 if len(rng) < 11 else 64}px;line-height:110px;-webkit-text-stroke:3px #14141c;text-shadow:5px 5px 0 #ffd62e">{e(rng)}</div>
{part_badge}
<div class="t" style="left:40px;top:440px;font-size:54px;line-height:66px;color:#1a2c9c;text-shadow:0 0 10px #fff,0 0 10px #fff">{e(line1)}</div>
<div class="t" style="left:40px;top:508px;font-size:38px;line-height:48px;text-shadow:0 0 10px #fff,0 0 10px #fff">{e(line2)}</div>
<div class="t" style="left:24px;top:590px;padding:2px 28px 0;background:#13873a;color:#fff;border-radius:16px;font-size:58px;line-height:96px;box-shadow:0 7px 0 #0a5322,0 12px 20px #0006;transform:rotate(-1deg)">✔ {e(badge)}</div>
{corner}'''
od = vconf.out_dir(K); tmp = vconf.ROOT / f'work/_t{K}.html'; tmp.write_text(H)
with sync_playwright() as pw:
    b = pw.chromium.launch(); g = b.new_page(viewport=dict(width=1280, height=720), device_scale_factor=1.5); g.goto(f'file://{tmp}')
    g.evaluate("Promise.all(['700 20px Kal','700 20px Four'].map(f=>document.fonts.load(f,'कa14')))"); g.wait_for_timeout(300)
    g.evaluate("""()=>{for(const e of document.querySelectorAll('.t')){let f=parseFloat(getComputedStyle(e).fontSize);const r=e.getBoundingClientRect(),lim=Math.min(parseFloat(getComputedStyle(e).maxWidth)||1e9,1256-r.left);
      while((e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().width>lim)&&f>24){f-=2;e.style.fontSize=f+'px'}}}""")
    g.screenshot(path=str(od / 'thumbnail.jpg'), type='jpeg', quality=93); b.close()
tmp.unlink(); print(od / 'thumbnail.jpg')
