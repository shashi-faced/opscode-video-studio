# -*- coding: utf-8 -*-
"""notes.json (STUDY_PROJECT) -> handwritten pages in STUDY_PROJECT/output/pages. usage: build.py [page numbers...] | build.py pdf"""
import html, io, json, os, re, sys, zlib
import numpy as np, cv2
from PIL import Image
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from spec import PAGES, META, LBL, NAME, LAST, PROJECT, write_images_json
os.chdir(PROJECT); write_images_json()
L = 34; DSF = 2
BRAND = META['brand']; SERIES = META['series']
COL = dict(pink='#c9207f', yellow='#b97a00', cyan='#0a7f9f', green='#2c8635', orange='#d0650f', violet='#6b3bbd')
LIGHT = dict(pink='#ffb0dc', yellow='#ffe06a', cyan='#a3ebf8', green='#c3f0ae', orange='#ffcd9c', violet='#d8c4ff')

VIS = re.compile('ः(?=[क-ह])'); VGAP = 'ः<span style="display:inline-block;width:.22em"></span>'
def words(t, cls=''):
    return ' '.join(f'<span class="w {cls}">{VIS.sub(VGAP, html.escape(w))}</span>' for w in t.split())
GID = [0]
def tx(t):
    """markup -> word spans; text touching a coloured word (quotes, danda) never wraps away from it"""
    # a danda after a digit reads as the digit 1 in handwriting: drop it at the end, use a comma inside a line
    t = re.sub(r'(\d\]?)।(?=\s*(?:\n|$))', r'\1', t); t = re.sub(r'(\d\]?)।', r'\1,', t)
    out = []
    for ln in t.split('\n'):
        segs, pos = [], 0
        for m in re.finditer(r'\[([rhukgb]) ([^\]]*)\]', ln):
            segs.append(('', ln[pos:m.start()])); segs.append((m[1], m[2])); pos = m.end()
        segs.append(('', ln[pos:])); toks = [[]]
        for k, s in segs:
            GID[0] += 1
            for i, w in enumerate(re.split(r'\s+', s)):
                if i: toks.append([])
                if w: toks[-1].append((k, w, GID[0]))
        r = []
        for tk in toks:
            if not tk: continue
            h = ''.join(f'<span class="w {dict(h="k hlw", u="ulw").get(k, k)}" data-g="{g}">{VIS.sub(VGAP, html.escape(w))}</span>' for k, w, g in tk)
            r.append(f'<span class="nb">{h}</span>' if len(tk) > 1 else h)
        out.append(' '.join(r))
    return '<br>'.join(out)

def img(k): return f'assets/img/{k}.png'
def block(b, first=False):
    k = b[0]; f1 = ' first' if first else ''
    if k == 'h': return f'<div class="blk h{f1}"><span class="pill" data-c="{b[2]}">{tx(b[1])} <span class="w">–</span></span></div>'
    if k in 'bcx' and k != 'box':
        mk = dict(b='arrow', c='tick', x='cross')[k]
        return '<div class="blk">' + ''.join(f'<div class="li"><span class="mk" data-k="{mk}"></span>{tx(t)}</div>' for t in b[1]) + '</div>'
    if k == 'n': return '<div class="blk">' + ''.join(f'<div class="li"><span class="num"><span class="w">{i}</span></span>{tx(t)}</div>' for i, t in enumerate(b[1], b[2])) + '</div>'
    if k == 'p': return f'<div class="blk">{tx(b[1])}</div>'
    if k == 'note': return f'<div class="blk note snap" data-pre="20" data-c="{b[3]}"><div class="t">{tx(b[1])}</div>{tx(b[2])}</div>'
    if k == 'trick': return f'<div class="blk trick snap" data-pre="14"><div class="t">{tx(b[1])}</div>{tx(b[2])}</div>'
    if k == 'box': return f'<div class="blk box snap" data-pre="12" style="padding:7px 12px 3px">{tx(b[1])}</div>'
    if k == 'img':
        cap = f'<div class="cap">{tx(b[4])}</div>' if b[4] else ''
        return f'<div class="blk imgb snap" data-pre="8"><div class="slot" data-src="{img(b[1])}" style="width:{b[2]}px;height:{b[3]}px"></div>{cap}</div>'
    if k == 'fig':
        ls = ''.join(f'<div class="flab" style="left:{l[0]}px;top:{l[1]}px;width:{l[2]}px;font-size:{l[4]}px;line-height:{round(l[4]*1.25)}px;color:{l[5] if len(l) > 5 else "#14141c"};text-align:{l[6] if len(l) > 6 else "center"}">{tx(l[3])}</div>' for l in b[4])
        cap = f'<div class="cap">{tx(b[5])}</div>' if b[5] else ''
        return f'<div class="blk imgb snap" data-pre="8"><div class="fig" data-d=\'{json.dumps(b[3])}\' style="width:{b[1]}px;height:{b[2]}px">{ls}</div>{cap}</div>'
    if k == 'flow':
        ns = ''.join(f'<div class="node" data-id="{i}" data-c="{c}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px"><div>{tx(t)}</div></div>' for i, x, y, w, h, t, c in b[2])
        ls = ''.join(f'<span class="lab" data-k="{a}-{c}">{tx(l)}</span>' for a, c, l in b[3] if l)
        return f'<div class="blk flow" data-e=\'{json.dumps(b[3], ensure_ascii=False)}\' style="height:{b[1]}px;margin-top:10px;margin-bottom:{(-b[1]-10)%L}px">{ns}{ls}</div>'
    if k == 'table': return f'<div class="blk snap" data-pre="12">{table(b[1], b[2], b[3], b[4])}</div>'
    if k == 'gap': return f'<div style="height:{b[1]*L}px"></div>'
    raise ValueError(k)
def table(cols, head, rows, fs, c='cyan', pad=''):
    cg = ''.join(f'<col style="width:{w}px">' for w in cols)
    return (f'<table data-c="{c}" style="width:{sum(cols)}px;font-size:{fs}px"><colgroup>{cg}</colgroup><thead><tr>' + ''.join(f'<th>{tx(h)}</th>' for h in head) + '</tr></thead><tbody>'
            + ''.join('<tr>' + ''.join(f'<td style="{pad}">{tx(c)}</td>' for c in r) + '</tr>' for r in rows) + '</tbody></table>')
def col(x, y, w, n, blocks, fs=28, gap=3):
    return f'<div class="col" data-h="{n*L}" data-fs="{fs}" data-maxgap="{gap}" style="left:{x}px;top:{y}px;width:{w}px">' + ''.join(block(b, i == 0) for i, b in enumerate(blocks)) + '</div>'
def A(x, y, w, h, t, st='', cls=''): return f'<div class="abs {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{st}">{t}</div>'

Y0 = 112  # first text line on standard pages
def brand(x=1330, y=8, fs=34, D=None, one=False):
    if one:
        D.append(['scribble', 1322, 14, 236, 42, '#ffe93b']); D.append(['line', 1342, 56, 1540, 53, '#d3121d', 3])
        return A(1316, 14, 250, 44, words(BRAND), 'font-size:27px;line-height:44px', 'brand')
    D.append(['scribble', 1300, 10, 236, 100, '#ffe93b']); D.append(['line', 1398, 116, 1534, 112, '#d3121d', 4])
    w = BRAND.split(); a, b = ' '.join(w[:max(1, len(w) // 2)]), ' '.join(w[max(1, len(w) // 2):])
    return A(1296, 14, 246, 100, words(a) + '<br>' + words(b), 'font-size:39px;line-height:46px', 'brand')
def footer(n, D, badge=None):
    D.append(['circle', 1562, 868, 21, '#c9207f', 2.4, '#ffd9ee'])
    o = A(1540, 849, 44, 40, words(str(n)), '', 'pgno')
    if badge:
        w = 60 + len(badge) * 13; D.append(['pill', 800 - w / 2, 853, w, 38, 'pink'])
        D.append(['star', 800 - w / 2 + 22, 872, 9, '#d3121d', '#d3121d']); D.append(['star', 800 + w / 2 - 22, 872, 9, '#d3121d', '#d3121d'])
        o += A(800 - w / 2, 853, w, 38, words(badge), 'text-align:center;color:#14141c;font-size:23px;line-height:42px')
    return o
def header(p, D, c):
    o = ''
    if p.get('tag'):
        w = 44 + len(p['tag']) * 11.7; D.append(['pill', 58, 16, w, 42, c])
        o += A(58, 16, w, 42, words(p['tag']), 'text-align:center;color:#14141c;font-weight:700;font-size:23px;line-height:46px;white-space:nowrap')
    n = len(p['title']); fs = 50 if n < 34 else 46 if n < 40 else 41
    x = 330 if p.get('tag') else 100; w = 980 if p.get('tag') else 1200
    o += A(x, 14, w, 76, f'<span id="ttl">{words(p["title"])}</span>', f'text-align:center;font-size:{fs}px;line-height:76px', 'ttl')
    return o

def render_page(p, n, anchors):
    D = []; t = p['type']; dom = ''; rules = True
    if t == 'std':
        a = p['accent']; dom += header(p, D, a) + brand(D=D, one=True)
        dom += col(62, Y0, 716, 22, p['left']) + col(836, Y0, 716, 22, p['right']) + footer(n, D)
        D.append(['line', 806, 128, 806, 850, '#7a86c8', 1.6])
    elif t == 'hero':
        D += [['cloud', 232, 14, 884, 52, 'pink'], ['banner', 345, 74, 880, 112], ['burst', 322, 130, -1], ['burst', 1248, 130, 1]]
        dom += A(232, 14, 884, 54, words(SERIES), 'text-align:center;font-size:33px;line-height:60px;font-weight:700;color:#1b2470')
        fs = 76          # page.js shrinks it to fit between the rolls
        dom += A(345, 78, 880, 110, words(p['act']), f'text-align:center;font-size:{fs}px;line-height:118px', 'ttl fit')
        dom += A(500, 190, 580, 44, words('(' + p['en'] + ')'), f'text-align:center;font-size:{29 if len(p["en"])<30 else 26}px;line-height:44px;font-weight:700;white-space:nowrap')
        dom += brand(D=D)
        D.append(['circle', 98, 72, 40, '#d3121d', 3.4, '#ffe06a']); dom += A(48, 38, 100, 70, words(str(p['no'])), 'text-align:center;font-size:46px;line-height:78px', 'ttl')
        dom += A(150, 66, 90, 30, words(f'/ {LAST}'), 'font-size:26px;color:#444a5c')
        dom += col(50, Y0 + 3 * L, 548, 19, p['left'], 28) + col(1080, Y0 + 3 * L, 482, 19, p['right'], 28)
        # centre picture
        im = json.load(open('images.json')).get(p['img'], ''); D.append(['parchment', 616, 256, 208, 322])
        if isinstance(im, list) and im[1] == im[2]:   # single object: keep it fully visible beside the scroll
            dom += f'<div class="slot abs" data-src="{img(p["img"])}" style="left:848px;top:356px;width:226px;height:226px"></div>'
            D += [['star', 872, 300, 15, '#c47a00', '#ffd62e'], ['star', 1040, 318, 11, '#c47a00', '#ffd62e']]
        else:
            dom += f'<div class="slot abs" data-src="{img(p["img"])}" style="left:606px;top:288px;width:462px;height:308px"></div>'
            D += [['quill', 1016, 604, .62]]
        for i, s in enumerate(p['scroll']):
            if s: dom += A(616, 318 + i * 62, 208, 62, words(s), f'text-align:center;font-size:{(46 if s.isdigit() else 34) if len(s) < 11 else 28}px;line-height:62px', 'ttl')
        y = Y0 + 15 * L
        dom += f'<div class="abs" style="left:640px;top:{y-6}px;width:400px;height:46px;text-align:center;font-weight:700;font-size:26px;line-height:50px;color:#14141c" data-pill="cyan">{words(LBL["facts"])}</div>'
        dom += f'<div class="col" data-h="{5*L}" data-fs="24.5" data-maxgap="0" style="left:612px;top:{y+44}px;width:456px;line-height:32px">' + ''.join(f'<div class="li" style="padding-left:40px"><span class="mk" data-k="tick"></span>{tx(f)}</div>' for f in p['facts']) + '</div>'
        dom += footer(n, D, p['en'].split(' / ')[-1])
    elif t == 'cover':
        rules = True
        D += [['cloud', 330, 40, 940, 62, 'pink'], ['banner', 180, 128, 1240, 190], ['burst', 150, 222, -1], ['burst', 1450, 222, 1], ['parchment', 92, 392, 300, 400], ['quill', 1370, 806, .9]] + ([['sticky', 1228, 404, 300, 196, 'cyan']] if META['cover_sticky'] else [])
        dom += A(330, 40, 940, 64, words(LBL['cover_top']), 'text-align:center;font-size:38px;line-height:72px;font-weight:700;color:#1b2470')
        dom += A(180, 140, 1240, 100, words(META['title']), f'text-align:center;font-size:{76 if len(META["title"]) < 30 else 60}px;line-height:104px', 'ttl')
        dom += A(180, 232, 1240, 70, words(META['subtitle']), 'text-align:center;font-size:54px;line-height:70px;color:#c4111c', 'ttl')
        dom += f'<div class="slot abs" data-src="{img(p["img"])}" style="left:412px;top:350px;width:780px;height:440px"></div>'
        for i, s in enumerate(META['cover_list'][:5]): dom += A(92, 448 + i * 57, 300, 57, words(s), 'text-align:center;font-size:38px;line-height:57px', 'ttl')
        D += [['scribble', 560, 806, 480, 66, '#ffe93b'], ['line', 600, 876, 1010, 872, '#d3121d', 4]]
        dom += A(540, 806, 520, 70, words(BRAND), 'text-align:center;font-size:48px;line-height:76px', 'ttl')
        dom += A(1080, 818, 480, 50, words(META['exams']), 'font-size:26px;line-height:50px;text-align:right;font-weight:700')
        dom += A(1240, 424, 276, 170, ''.join(f'<div>{words(s)}</div>' for s in META['cover_sticky'][:3]), 'text-align:center;font-size:33px;line-height:52px;font-weight:700;color:#c4111c')
        D += [['star', 80, 70, 20, '#c47a00', '#ffd62e'], ['star', 1520, 70, 20, '#c47a00', '#ffd62e'], ['star', 60, 850, 14, '#c47a00', '#ffd62e']]
    elif t == 'index':
        dom += header(p, D, 'pink') + brand(D=D, one=True)
        cs = ['pink', 'yellow', 'cyan', 'green', 'orange', 'violet']
        for i, (no, a, b, an) in enumerate(p['items']):
            c, r = (0, i) if i < 7 else (1, i - 7); x = 70 + c * 770; y = 118 + r * 98
            D += [['pill', x, y + 8, 58, 58, cs[i % 6]], ['line', x + 80, y + 78, x + 706, y + 78, '#9aa3d6', 1.4]]
            dom += A(x, y + 8, 58, 58, words(no), 'text-align:center;font-size:29px;line-height:64px', 'ttl')
            big = b.isdigit(); dom += A(x + 82, y + 4, 420, 40, words(a), 'font-size:32px;line-height:44px;font-weight:700;color:#14141c')
            dom += A(x + 82, y + 42, 460, 36, words(b), 'font-size:27px;line-height:36px;font-weight:700;color:#d3121d' if big else 'font-size:24px;line-height:36px')
            D.append(['dots', x + (400 if big else 470), x + 620, y + 56]); dom += A(x + 610, y + 34, 96, 40, words(LBL['page'] + ' ' + str(anchors.get(an, '?'))), 'text-align:right;font-size:25px;line-height:44px;font-weight:700')
        dom += A(70, 800, 740, 36, tx(META['index_note']), 'font-size:27px;font-weight:700;line-height:36px')
        dom += A(70, 838, 740, 34, words(LBL['images_note']), 'font-size:22px;color:#444a5c')
        D.append(['sticky', 852, 738, 668, 116, 'cyan'])
        dom += A(876, 748, 640, 104, f'<b class="k">{words(LBL["legend_head"])}</b> ' + tx(LBL['legend'][0]) + '<br>' + tx(LBL['legend'][1]) + ', ' + tx(LBL['legend'][2]) + '<br>' + tx(LBL['legend'][3]), 'line-height:34px;font-size:25px')
        dom += footer(n, D)
    elif t == 'timeline':
        dom += header(p, D, 'cyan') + brand(D=D, one=True); it = p['items']; xs = [190 + i * 153 for i in range(9)]
        ys = [480 + (26 if i % 2 else -26) for i in range(9)]
        pts = [[60, 500]] + [[x, y] for x, y in zip(xs, ys)] + [[1560, 500]]
        D += [['curve', pts, '#8d6a43', 34, .9], ['curve', pts, '#f4dfb2', 26, 1], ['curve', pts, '#a06a2a', 1.6, .8]]
        for i, (yr, a, b, c) in enumerate(it):
            up = i % 2 == 0; x, y = xs[i], ys[i]; w = 290; bx = min(max(40, x - w / 2), 1560 - w); by = 128 if up else 632
            if up: by = 150
            D += [['circle', x, y, 44, COL[c], 3.2, LIGHT[c]], ['sticky', bx, by, w, 200, c, False], ['arrow', x, by + 204 if up else by - 6, x, y - 50 if up else y + 50, COL[c], 3, 11] if False else ['line', x, by + 206 if up else by - 6, x, y - 48 if up else y + 48, COL[c], 3]]
            dom += A(x - 50, y - 26, 100, 56, words(yr), 'text-align:center;font-size:31px;line-height:58px', 'ttl')
            dom += A(bx + 10, by + 12, w - 20, 180, f'<div style="font-weight:700;font-size:29px;line-height:44px;color:#c4111c">{words(a)}</div><div style="font-size:26px;line-height:36px;color:#14141c">{words(b)}</div>', 'text-align:center;display:flex;flex-direction:column;justify-content:center')
        dom += footer(n, D)
    elif t == 'table':
        dom += header(p, D, 'cyan') + brand(D=D, one=True)
        dom += A(55, 118, sum(p['cols']), 700, table(p['cols'], p['head'], p['rows'], 25.5, 'yellow', p.get('pad', 'padding-top:23px;padding-bottom:14px'))) + footer(n, D)
        dom += A(70, 846, 1300, 40, tx(p.get('foot', LBL['table_foot'])), 'font-weight:700;font-size:25px')
    elif t in ('tricks', 'final'):
        dom += header(p, D, 'yellow') + brand(D=D, one=True)
        for i, it in enumerate(p['items']):
            x = 62 + (i % 3) * 506; y = 128 + (i // 3) * 244; w, h = 470, 206; c = it[2]
            D.append(['sticky', x, y, w, h, c])
            if t == 'tricks':
                D.append(['bulb', x + 34, y + 42, .85])
                dom += A(x + 62, y + 18, w - 70, 44, words(it[0]), 'font-weight:700;font-size:29px;line-height:48px;color:#7a1fa0')
                f, *rest = it[1].split('\n'); lng = len(f) > 27
                dom += A(x + 12, y + 68, w - 24, 128, f'<div style="font-size:{26 if lng else 33}px;line-height:46px;font-weight:700;color:#c4111c">{words(f)}</div>' + ''.join(f'<div style="font-size:{25 if len(r)>22 else 30}px;line-height:40px;color:#14141c;{"font-weight:700" if len(r)<=22 else ""}">{words(r)}</div>' for r in rest), 'text-align:center;display:flex;flex-direction:column;justify-content:center')
            else:
                D.append(['circle', x + 62, y + 60, 44, COL[c], 3, '#ffffff'])
                dom += A(x + 8, y + 34, 108, 56, words(it[0]), f'text-align:center;font-size:{31 if len(it[0]) < 4 else 23}px;line-height:58px;color:#c4111c', 'ttl')
                dom += A(x + 122, y + 26, w - 132, 160, ''.join(f'<div style="font-size:27px;line-height:38px;margin-bottom:8px;color:#14141c">{words(r)}</div>' for r in it[1]), 'display:flex;flex-direction:column;justify-content:center')
        if t == 'final':
            D.append(['hl', 300, 852, 1000, 38, '#fff04a']); dom += A(200, 846, 1200, 44, words(p.get('line', LBL['final_line'])), 'text-align:center;font-weight:700;font-size:31px;line-height:46px;color:#14141c')
        dom += footer(n, D)
    elif t == 'mcq':
        p = dict(p, tag=LBL['mcq_tag']); dom += header(p, D, 'green') + brand(D=D, one=True); D.append(['line', 806, 128, 806, 850, '#7a86c8', 1.6])
        for c in (0, 1):
            h = ''
            for j, (q, op, an, ex) in enumerate(p['qs'][c * 5:c * 5 + 5]):
                m = max(len(o) for o in op); k = 4 if m <= 7 else 2 if m <= 22 else 1
                h += f'<div class="blk q h2"><span class="num"><span class="w">{p["start"]+c*5+j}</span></span><div class="qt">{tx(q)}</div><div class="op" style="grid-template-columns:repeat({k},1fr)">' + ''.join(f'<div><span class="w r">({"ABCD"[i]})</span> {tx(o)}</div>' for i, o in enumerate(op)) + '</div></div>'
            dom += f'<div class="col" data-h="{22*L}" data-fs="26" data-maxgap="8" style="left:{62+c*774}px;top:{Y0}px;width:716px">{h}</div>'
        dom += footer(n, D)
    elif t == 'answers':
        p = dict(p, tag=LBL['ans_tag']); dom += header(p, D, 'orange') + brand(D=D, one=True); D.append(['line', 806, 128, 806, 850, '#7a86c8', 1.6]); half = len(p['qs']) // 2
        for c in (0, 1):
            h = ''.join(f'<div class="blk a"><span class="num"><span class="w">{p["start"]+c*half+j}</span></span><span class="an"><span class="w">({"ABCD"[an]})</span></span><b class="k" style="font-weight:700">{words(op[an].replace(", ", ", "))}</b>: {tx(ex)}</div>' for j, (q, op, an, ex) in enumerate(p['qs'][c * half:(c + 1) * half]))
            dom += f'<div class="col" data-h="{22*L}" data-fs="25" data-maxgap="10" style="left:{62+c*774}px;top:{Y0}px;width:716px">{h}</div>'
        dom += footer(n, D)
    seed = zlib.crc32(f'{t}{n}'.encode()) % 99991
    rl = ''.join(f'<line x1="-5" x2="1605" y1="{y}" y2="{y}" stroke="#a9b6ec" stroke-width="1.5"/>' for y in range(Y0 - 2 * L + 29, 900, L)) + '<line x1="40" x2="40" y1="-5" y2="905" stroke="#f0a3b4" stroke-width="1.8"/>'
    return f'''<!doctype html><html><head><meta charset="utf-8"><base href="file://{PROJECT}/"><link rel="stylesheet" href="file://{here}/style.css"></head><body data-seed="{seed}">
<svg id="rules" viewBox="0 0 1600 900">{rl}</svg><svg id="fill" viewBox="0 0 1600 900"><defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter></defs></svg>
<svg id="fill2" viewBox="0 0 1600 900"></svg><div id="dom">{dom}</div><svg id="ink" viewBox="0 0 1600 900"></svg><script>window.DRAW={json.dumps(D, ensure_ascii=False)}</script></body></html>'''

# ---------------------------------------------------------------- realism
W, Hh = 1600 * DSF, 900 * DSF
def noise(rng, wl, w=W, h=Hh, aniso=1.0):
    a = rng.standard_normal((max(4, int(h / wl)) + 3, max(4, int(w / (wl * aniso))) + 3)).astype(np.float32)
    n = cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC); return n / (n.std() + 1e-6)
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
YY, XX = np.mgrid[0:Hh, 0:W].astype(np.float32)
def realism(fill, rules, ink, seed, ghost=None):
    rng = np.random.default_rng(seed)
    # hand tremor: every letter is bent a little differently
    dx = noise(rng, 46) * 1.15 + noise(rng, 15) * .42; dy = noise(rng, 46) * 1.25 + noise(rng, 15) * .42
    ink = cv2.remap(ink, XX + dx, YY + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    a = ink[..., 3].astype(np.float32) / 255; rgb = ink[..., :3].astype(np.float32) / 255
    rgb = np.where(a[..., None] > .3, rgb, 1.0)
    # pressure: thick / thin strokes, rounded corners
    ab = cv2.GaussianBlur(a, (0, 0), 1.15); thr = .47 + .075 * noise(rng, 70) + .03 * noise(rng, 22)
    a2 = np.clip((ab - thr) * 3.1 + .5, 0, 1)
    k = cv2.erode(rgb, np.ones((9, 9), np.uint8)); k = cv2.GaussianBlur(k, (0, 0), .8)      # colour under grown edges
    fibre = noise(rng, 2.2); dens = .93 + .05 * noise(rng, 90) - .10 * smoothstep(1.0, 2.2, fibre)
    edge = np.clip(cv2.GaussianBlur(a2, (0, 0), 3.2), 0, 1); dens = dens + .10 * (1 - edge)     # ink pools at stroke edge
    a2 = a2 * np.clip(dens, .55, 1)
    # marker / pencil layer
    f = fill[..., :3].astype(np.float32) / 255
    f = cv2.remap(f, XX + dx * 1.3, YY + dy * 1.3, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    grain = np.clip(1 + .055 * noise(rng, 3) + .04 * noise(rng, 26, aniso=5), .8, 1.15)[..., None]
    f = 1 - (1 - f) * grain
    f = f * rules          # printed lines do not shake with the hand
    # paper
    pap = np.array([.985, .982, .992], np.float32) * (1 + (.0055 * noise(rng, 2) + .006 * noise(rng, 9) + .006 * noise(rng, 240))[..., None])
    if ghost is not None: pap = pap * (1 - .035 * ghost[:, ::-1, None])
    out = pap * f
    out = out * (1 - a2[..., None]) + out * k * a2[..., None] * .55 + k * a2[..., None] * .45
    # pen dents + camera light
    emb = cv2.GaussianBlur(a2, (0, 0), 1.6); out += .035 * (np.roll(emb, -2, 0) - np.roll(emb, 2, 0))[..., None]
    light = 1.012 - .030 * (XX / W) - .035 * (YY / Hh) + .008 * noise(rng, 700); e = np.minimum(np.minimum(XX, W - XX), np.minimum(YY, Hh - YY)); light -= .055 * np.exp(-e / 34)
    out = out * light[..., None] * np.array([1.0, .997, .985], np.float32)
    wx = noise(rng, 900) * 2.2; wy = noise(rng, 800) * 2.6                                   # paper is never perfectly flat
    out = cv2.remap(out.astype(np.float32), XX + wx, YY + wy, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REFLECT)
    return (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), a2

def _small(a):
    f, w, q, tmp = a; Image.open(f).convert('RGB').resize((w, w * 9 // 16), Image.LANCZOS).save(tmp, 'JPEG', quality=q, optimize=True); return tmp
def pdf(files, dst, w, q):
    import tempfile; from concurrent.futures import ProcessPoolExecutor; from reportlab.pdfgen import canvas
    with tempfile.TemporaryDirectory() as td, ProcessPoolExecutor(4) as ex:
        ims = list(ex.map(_small, [(f, w, q, f'{td}/{i}.jpg') for i, f in enumerate(files)]))
        c = canvas.Canvas(dst, pagesize=(960, 540)); c.setTitle(SERIES); c.setAuthor(BRAND)
        for i, (im, p) in enumerate(zip(ims, PAGES)):
            c.bookmarkPage(f'p{i}'); c.addOutlineEntry(p.get('act') or p.get('title') or META['title'], f'p{i}', 0); c.drawImage(im, 0, 0, 960, 540); c.showPage()
        c.save()
    print(dst, os.path.getsize(dst) // 1024, 'KB')

def main():
    if sys.argv[1:] == ['pdf']:
        fs = [f'output/pages/page_{i:02d}.jpg' for i in range(1, len(PAGES) + 1)]
        pdf(fs, f'output/{NAME}_HD.pdf', 2560, 84); pdf(fs, f'output/{NAME}_Mobile.pdf', 1600, 72); return
    if sys.argv[1:2] == ['pdfonly']:
        fs = [f'output/pages/page_{i:02d}.jpg' for i in range(1, len(PAGES) + 1)]; w, q = dict(hd=(2560, 84), mobile=(1600, 72), print=(3200, 92))[sys.argv[2]]
        pdf(fs, sys.argv[3], w, q); return
    only = [int(a) for a in sys.argv[1:]] or list(range(1, len(PAGES) + 1))
    anchors = {p['anchor']: i for i, p in enumerate(PAGES, 1) if p.get('anchor')}
    os.makedirs('output/pages', exist_ok=True); js = open(os.path.join(here, 'page.js')).read(); ghost = None; probs = 0; tmp = f'_page{os.getpid()}.html'
    with sync_playwright() as pw:
        br = pw.chromium.launch(); pg = br.new_page(viewport=dict(width=1600, height=900), device_scale_factor=DSF)
        for i, p in enumerate(PAGES, 1):
            if only and i not in only: continue
            open(tmp, 'w').write(render_page(p, i, anchors)); pg.goto(f'file://{PROJECT}/{tmp}'); pg.evaluate('document.fonts.ready'); pg.evaluate("Promise.all(['400 20px Kal','700 20px Kal'].map(f=>document.fonts.load(f,'कa1')))")
            pg.evaluate(js); pg.wait_for_function("[...document.images].every(i=>i.complete)")
            rep = pg.evaluate('window.REPORT'); miss = pg.evaluate("[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src.split('/').pop())")
            over = [c for c in rep['cols'] if c['used'] > c['H'] + 4]
            if over or rep['bad'] or miss: probs += 1
            print(i, p['type'], 'fs', [c['fs'] for c in rep['cols']], 'free', [c['free'] for c in rep['cols']], 'OVER ' + str(over) if over else '', 'BAD ' + str(rep['bad'][:5]) if rep['bad'] else '', 'MISSING ' + str(miss) if miss else '', flush=True)
            shot = lambda cls, bg: (pg.evaluate(f"document.body.className='{cls}'"), np.array(Image.open(io.BytesIO(pg.screenshot(omit_background=bg))).convert('RGBA')))[1]
            def flat(cls): f = shot(cls, True).astype(np.float32); al = f[..., 3:] / 255; return f[..., :3] * al + 255 * (1 - al)
            f0 = flat('L-fill nor'); rl = np.clip(flat('L-fill') / np.maximum(f0, 1), 0, 1)
            out, g = realism(f0.astype(np.uint8), rl, shot('L-ink', True), 1000 + i, ghost); ghost = cv2.GaussianBlur(g, (0, 0), 2.5)
            Image.fromarray(out).save(f'output/pages/page_{i:02d}.jpg', quality=93, subsampling=0)
        br.close(); os.remove(tmp)
    print('pages with problems:', probs)
if __name__ == '__main__': main()
