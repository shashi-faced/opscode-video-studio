# -*- coding: utf-8 -*-
"""render.py page [page...]            -> work/seg/pNN.mp4 (silent)
   render.py --snap page t [t...]      -> work/snap/pNN_t.jpg"""
import os, sys, json, math, subprocess, pathlib, functools
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
cv2.setNumThreads(1)
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import vconf
ROOT = vconf.ROOT; PART = int(os.environ.get('PART', '1')); TL = json.loads((ROOT / f'work/tl{PART}.json').read_text()); ORDER = [q['page'] for q in TL['pages']]; FIRST, LAST = ORDER[0], ORDER[-1]; FPS = 30; TURN = .7
S = 1.8; PX, PY = 65, 14; WW, WH = 1730, 973; Wp, Hp = int(WW * S), int(WH * S); ox, oy = int(PX * S), int(PY * S); W, H, BAR = 1920, 1080, 48
VW = 980                                     # width (in page units) seen when zoomed on a column
smooth = lambda x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, x)))
def desk():
    r = np.random.default_rng(5); n = lambda a, b: cv2.resize(r.standard_normal((a, b)).astype(np.float32), (Wp, Hp), interpolation=cv2.INTER_CUBIC)
    g = .5 + .09 * n(90, 5) + .05 * n(400, 8) + .04 * n(5, 4); base = np.array([38, 62, 98], np.float32)          # BGR walnut
    im = base * g[..., None] * 1.55; sh = np.zeros((Hp, Wp), np.float32); sh[oy + 10:oy + 1620 + 12, ox + 6:ox + 2880 + 12] = 1
    return np.clip(im * (1 - .62 * cv2.GaussianBlur(sh, (0, 0), 14)[..., None]), 0, 255).astype(np.uint8)
def load(kind, p): return cv2.imread(str(ROOT / f'work/pages/{kind}{p:02d}.jpg'))
DESK = None
def world(im):
    global DESK
    if DESK is None: DESK = desk()
    w = DESK.copy(); w[oy:oy + 1620, ox:ox + 2880] = im; return w
def pen_sprite():
    k = 4; im = Image.new('RGBA', (400 * k, 400 * k)); d = ImageDraw.Draw(im); a = math.radians(43); c, s = math.cos(a), math.sin(a)
    def poly(pts, col): d.polygon([((20 + u * c - v * s) * k, (20 + u * s + v * c) * k) for u, v in pts], fill=col)
    def seg(u0, u1, r0, r1, cols):
        n = len(cols)
        for i, col in enumerate(cols):
            f0, f1 = -1 + 2 * i / n, -1 + 2 * (i + 1) / n; poly([(u0, r0 * f0), (u1, r1 * f0), (u1, r1 * f1), (u0, r0 * f1)], col)
    seg(0, 9, 1.4, 3, ['#8d8d95', '#c9c9d0', '#77777f']); seg(9, 44, 3.4, 10, ['#9a9aa3', '#dadae0', '#ffffff', '#c2c2ca', '#8a8a93', '#6e6e78'])
    seg(44, 130, 10.5, 12.5, ['#0f2f8f', '#1c49c4', '#5d86f0', '#2653d1', '#173ca6', '#0d2a80']); seg(130, 136, 13, 13, ['#a07a1c', '#ffe08a', '#d9ad3c', '#8f6a14'])
    seg(136, 372, 12.5, 12.5, ['#0f2f8f', '#1c49c4', '#6b92f5', '#2653d1', '#173ca6', '#0d2a80']); seg(372, 392, 12, 9, ['#a07a1c', '#ffe08a', '#d9ad3c', '#8f6a14'])
    for u in range(56, 124, 9): poly([(u, -11), (u + 2, -11), (u + 2, 11), (u, 11)], '#0b2470')
    im = im.resize((400, 400), Image.LANCZOS); p = np.array(im).astype(np.float32); sh = np.array(im.split()[3].filter(ImageFilter.GaussianBlur(7))).astype(np.float32) / 255
    return p[..., 2::-1], p[..., 3] / 255, sh * .34
PEN = None
def blend(fr, rgb, a, x, y):
    h, w = a.shape; x0, y0 = max(0, x), max(0, y); x1, y1 = min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0: return
    A = a[y0 - y:y1 - y, x0 - x:x1 - x, None]; R = rgb if np.ndim(rgb) == 1 else rgb[y0 - y:y1 - y, x0 - x:x1 - x]
    fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * (1 - A) + R * A + .5).astype(np.uint8)
def ov(name):
    im = np.array(Image.open(ROOT / f'work/ov/{name}.png').convert('RGBA')).astype(np.float32); return im[..., 2::-1], im[..., 3] / 255

@functools.lru_cache(2)
def inkmap(p):
    d = np.abs(load('final', p).astype(np.int16) - load('fill', p)).max(2); m = np.zeros((Hp, Wp), np.float32); m[oy:oy + 1620, ox:ox + 2880] = d > 40; return cv2.dilate(m, np.ones((9, 9)))
RINGS = {}
def oval(R, a):
    """hand-drawn oval; long answers get a flatter, box-like one that does not cut the first and last word"""
    cx, cy, rx, ry = R; e = 1 - .5 * min(1, max(0, (rx / ry - 5) / 6)); c, s = np.cos(a), np.sin(a)
    return cx + (rx + 3 * np.sin(3 * a)) * np.sign(c) * np.abs(c) ** e, cy + (ry + 2 * np.sin(2 * a)) * np.sign(s) * np.abs(s) ** e
def ring(p, box):
    """the ellipse around an answer that crosses the least writing (its own matras, the lines above and below)"""
    k = (p, tuple(box))
    if k not in RINGS:
        x, y, w, h = box; I = inkmap(p); a = np.linspace(0, 2 * math.pi, 240, endpoint=False); best = None
        for dy in np.arange(-8, 4.1, 1):
            for ey in np.arange(-1, 6.1, 1):
                for ex in np.arange(11, 25.1, 2):
                    q = (x + w / 2 + PX) * S, (y + h / 2 + dy + PY) * S, (w / 2 + ex) * S, (h / 2 + ey) * S
                    X, Y = np.round(oval(q, a)).astype(int); X = np.clip(X, 0, Wp - 1); Y = np.clip(Y, 0, Hp - 1)
                    c = float(I[Y, X].sum()) + .25 * abs(dy) + .35 * abs(ey - 1) + .12 * abs(ex - 13)
                    if best is None or c < best[0]: best = (c, q)
        RINGS[k] = best[1]
    return RINGS[k]
def circle(im, R, a0, a1):
    n = 90; pts = np.stack(oval(R, -2.6 + 6.6 * np.arange(int(a0 * n), int(a1 * n) + 1) / n), 1).astype(np.float32)
    if len(pts) > 1: cv2.polylines(im, [np.round(pts * 16).astype(np.int32)], False, (44, 134, 30), 6, cv2.LINE_AA, 4)
    return pts
def turned(p):
    """the finished previous sheet, with the answer circles that were drawn on it"""
    im = world(load('final', p)); U = {u['id']: u for u in json.loads((ROOT / f'work/pages/u{p:02d}.json').read_text())['units']}
    for m in TL['pages'][ORDER.index(p)]['marks']: circle(im, ring(p, U[m[1]]['ops'][m[2]]), 0, 1)
    return im
class Page:
    def __init__(s, P):
        s.P = P; p = P['page']; d = json.loads((ROOT / f'work/pages/u{p:02d}.json').read_text()); s.type = d['type']
        s.fin, s.fill, s.blank = (world(load(k, p)) for k in ('final', 'fill', 'blank')); s.U = {u['id']: u for u in d['units']}; s.own = np.load(ROOT / f'work/pages/own{p:02d}.npz'); s.lines = json.loads(str(s.own['lines'])) if 'lines' in s.own else {}
        s.ink = np.abs(s.fin[..., 1].astype(np.int16) - s.blank[..., 1]).astype(np.float32); s.bands = {}; s.regions()
        s.ev = []
        for t0, dd, i in P['events']:
            b = s.bands[i]; k = s.U[i]['kind']; pre = .3 if k in ('note', 'card') else 0; w = [max(4., x[4]) for x in b]; tot = sum(w); a = t0 + pre; L = max(.3, dd - pre)
            s.ev.append(dict(i=i, t=t0, pre=pre, kind=k, bands=[[a + L * sum(w[:j]) / tot, L * w[j] / tot * .97, x, 0., (i, j)] for j, x in enumerate(b)], stage=0))
        s.owners()
        s.marks = [dict(t=m[0], box=s.U[m[1]]['ops'][m[2]], n=m[3], d=m[4], done=0., u=m[1]) for m in P['marks']]
    def under(s, i): return s.fill if s.U[i]['kind'] == 'title' else s.blank
    def x(s, u): return int(round((u + PX) * S))
    def y(s, v): return int(round((v + PY) * S))
    def put(s, b, src): x0, y0, x1, y1 = b[:4]; s.cur[y0:y1, x0:x1] = src[y0:y1, x0:x1]
    def regions(s):
        """every block owns a slice of its column; cuts run where there is least ink"""
        groups = {}
        for u in s.U.values(): groups.setdefault(u['id'] if u['kind'] in ('title', 'card', 'idx') else u['id'][0], []).append(u)
        pad = dict(note=(15, 16), img=(6, 6), flow=(9, 8), li=(9, 9), h=(9, 8), p=(9, 9), row=(6, 8), q=(9, 9), a=(9, 9))
        for g in groups.values():
            u = g[0]
            if u['kind'] in ('card', 'idx', 'title'):
                x, y, w, h = u['box']; a = (15, 4, 4, 4) if u['kind'] == 'idx' else (12, 6, 12, 8) if u['kind'] == 'title' else (17, 18, 17, 17)
                if 'cx' in u: a = (2, 15, 15, 14)
                r = [x - a[0], y - a[1], x + w + a[2], min(y + h + a[3], 88) if u['kind'] == 'title' else y + h + a[3]]; n = 1 if u['kind'] in ('idx', 'title') else max(1, round(h / 46)); bs = []
                L = s.lines.get(u['id'])
                if L:                                                            # sticky note: one band per real text line
                    c = [r[1]] + [s.cut(s.x(x + 8), s.x(x + w - 8), (L[j][1] + L[j][3] + L[j + 1][1]) / 2) for j in range(len(L) - 1)] + [r[3]]
                    for j, l in enumerate(L): bs.append([s.x(l[0] - 10), s.y(c[j]), s.x(l[0] + l[2] + 18), s.y(c[j + 1]), l[4]])
                else:
                    for j in range(n): bs.append([s.x(r[0]), s.y(r[1] + (r[3] - r[1]) * j / n), s.x(r[2]), s.y(r[1] + (r[3] - r[1]) * (j + 1) / n), 10])
                if 'cx' in u:
                    up = y < u['cy']; y0, y1 = (y + h + 14, u['cy'] - 46) if up else (u['cy'] + 46, y - 15); bs.append([s.x(u['cx'] - 7), s.y(y0), s.x(u['cx'] + 7), s.y(y1), 2])
                s.bands[u['id']] = bs; continue
            g.sort(key=lambda u: u['box'][1]); hero = s.type == 'hero'; cx, _, cw = g[-1]['col'][:3]; px = 8 if hero else 14
            X0, X1 = s.x(max(-8, cx - px)), s.x(cx + cw + (5 if hero and u['id'][0] != 'R' else px))
            E = []
            for u in g: x, y, w, h = u['box']; a, b = pad[u['kind']]; E.append([y - a, y + h + b])
            for j in range(len(g) - 1):
                if E[j][1] > E[j + 1][0] - 4:
                    m = (g[j]['box'][1] + g[j]['box'][3] + g[j + 1]['box'][1]) / 2; txt = all(q['kind'] in ('li', 'p', 'h', 'q', 'a') for q in (g[j], g[j + 1]))
                    if g[j]['kind'] == 'row': m = g[j + 1]['box'][1] + 3
                    E[j][1] = E[j + 1][0] = s.cut(X0, X1, m) if txt else m
            for u, (y0, y1) in zip(g, E):
                x, y, w, h = u['box']; bs = []
                if u['kind'] == 'flow':
                    nd = sorted(u['nodes'], key=lambda n: n[1]); rows = []
                    for n in nd:
                        if rows and n[1] < rows[-1][1] - 8: rows[-1][1] = max(rows[-1][1], n[1] + n[3])
                        else: rows.append([n[1], n[1] + n[3]])
                    c = [y0] + [rows[j][1] + 6 for j in range(len(rows) - 1)] + [y1]; bs = [[X0, s.y(c[j]), X1, s.y(c[j + 1]), 12] for j in range(len(rows))]
                elif u['kind'] == 'img': bs = [[X0, s.y(y0), X1, s.y(y1), 10]]
                elif u['kind'] == 'row': bs = [[X0, s.y(y0), X1, s.y(y1), 10]]
                else:
                    L = u['lines'] or [[x, y, w, h, 'x' * 10]]; c = [y0] + [s.cut(X0, X1, (L[j][1] + L[j][3] + L[j + 1][1]) / 2) for j in range(len(L) - 1)] + [y1]
                    for j, l in enumerate(L): bs.append([X0, s.y(c[j]), X1 if u['kind'] == 'note' else min(X1, s.x(x + w + 9) if u['kind'] == 'h' else s.x(l[0] + l[2] + 20)), s.y(c[j + 1]), len(l[4])])
                    if u['kind'] in ('h', 'li', 'p', 'q', 'a'): s.bands[u['id']] = bs; [b.append(X1) for b in bs]; continue
                s.bands[u['id']] = bs
    def owners(s):
        """every pixel of ink and of colour belongs to one line of one block (owners.py) and is only ever touched by that line"""
        z = s.own; codes = json.loads(str(z['codes'])); hid = [e['i'] for e in s.ev]; bid = {}; when = [-1.]
        for e in s.ev:
            for j, q in enumerate(e['bands']): bid[e['i'], j] = len(when); when.append(q[0])
        when = np.array(when); V = np.arange(Hp); lut = np.zeros((len(codes) + 1, Hp), np.int16)                      # code, row -> line number
        def byrow(us):
            best = np.full(Hp, 1e9); out = np.zeros(Hp, np.int16)
            for u in us:
                for j, b in enumerate(s.bands.get(u, [])):
                    d = np.maximum(np.maximum(b[1] - V, V - b[3] + 1), 0); m = d < best; best[m] = d[m]; out[m] = bid.get((u, j), 0)
            return out
        for c, q in enumerate(codes):
            if not q or not q[0]: continue
            us = q[0] if isinstance(q[0], list) else [q[0]]; n = len(s.bands.get(us[0], []))
            lut[c] = byrow(us) if q[1] < 0 or q[1] >= n else bid.get((us[0], q[1]), 0)
        def near(nm, diff, lim):
            m = np.zeros((Hp, Wp), np.uint8); m[oy:oy + 1620, ox:ox + 2880] = z[nm]; on = cv2.blur(diff, (3, 3)) > lim; D, L = cv2.distanceTransformWithLabels((m == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
            of = np.zeros(L.max() + 1, np.uint8); of[L[m > 0]] = m[m > 0]; o = lut[of[L], V[:, None]]; o[D > 60] = 0; o[~on] = -1; return o
        df = lambda a, b: np.abs(a.astype(np.int16) - b).max(2).astype(np.float32)
        I = near('ink', df(s.fin, s.fill), 5.5); F = near('fill', df(s.fill, s.blank), 5.5); h, f = I > 0, F > 0; s.IO, s.FO = I, F
        s.cur = s.fin.copy(); m = (h & f) | ((I < 0) & f); s.cur[m] = s.blank[m]; m = h & ~f; s.cur[m] = s.fill[m]
        A = np.where(I < 0, F, I); G = np.where(h & f & (I != F), F, 0); w1 = when[np.maximum(I, 0)]; w2 = when[np.maximum(F, 0)]; G[w1 <= w2] = 0     # colour under ink that comes later
        s.M = {}; s.paper = {}; tot = 0
        def box(k, b, pad):
            y0, y1, x0, x1 = max(0, b[1] - pad), min(Hp, b[3] + pad), max(0, b[0] - pad), min(Wp, b[2] + pad); m = (A[y0:y1, x0:x1] == k) | (G[y0:y1, x0:x1] == k); r, c = np.where(m.any(1))[0], np.where(m.any(0))[0]
            return (x0 + c[0], y0 + r[0], x0 + c[-1] + 1, y0 + r[-1] + 1) if len(r) else None
        cnt = np.bincount(A[A > 0], minlength=len(when)) + np.bincount(G[G > 0], minlength=len(when))
        for (i, j), k in bid.items():
            b = s.bands[i][j]; q = box(k, b, 60)
            if q is None: s.M[i, j] = None; continue
            x0, y0, x1, y1 = q; a, g = A[y0:y1, x0:x1] == k, G[y0:y1, x0:x1] == k
            if a.sum() + g.sum() < cnt[k]: ys, xs = np.where((A == k) | (G == k)); x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; a, g = A[y0:y1, x0:x1] == k, G[y0:y1, x0:x1] == k
            src = s.fin[y0:y1, x0:x1].copy(); src[g] = s.fill[y0:y1, x0:x1][g]; s.M[i, j] = (int(x0), int(y0), int(x1), int(y1), (a | g).astype(np.float32)[..., None], src)
        for e in s.ev:
            if not e['pre']: continue
            ks = [bid[e['i'], j] for j in range(len(e['bands']))]; m = np.isin(F, ks) & ((I < 0) | h); ys, xs = np.where(m)
            if len(ys): x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; s.paper[e['i']] = (x0, y0, x1, y1, m[y0:y1, x0:x1, None].astype(np.float32))
    def show(s, M, A=None):
        """paint a line's own pixels; A = how far the pen has come (0..1 per pixel)"""
        if M is None: return
        x0, y0, x1, y1, m, src = M; c = s.cur[y0:y1, x0:x1]
        if A is None: k = m[..., 0] > .5; c[k] = src[k]
        else: A = A * m; s.cur[y0:y1, x0:x1] = (c * (1 - A) + src * A + .5).astype(np.uint8)
    def cut(s, X0, X1, m):
        a, b = s.y(m - 5), s.y(m + 6); r = s.ink[a:b, X0:X1].sum(1); r = r + np.abs(np.arange(len(r)) - len(r) / 2) * r.mean() * .02; return (a + int(r.argmin())) / S - PY
    def step(s, t):
        """advance the writing to time t; returns pen tip (page px) or None"""
        tip = None
        for e in s.ev:
            if e['stage'] == 2 or t < e['t']: continue
            if e['pre'] and e['stage'] == 0:                                    # sticky paper lands first
                a = smooth((t - e['t']) / e['pre'])
                if e['i'] in s.paper: x0, y0, x1, y1, m = s.paper[e['i']]; A = m * a; c = s.cur[y0:y1, x0:x1]; s.cur[y0:y1, x0:x1] = np.where(m > 0, s.blank[y0:y1, x0:x1] * (1 - A) + s.fill[y0:y1, x0:x1] * A + .5, c).astype(np.uint8)
                if a >= 1: e['stage'] = 1
            done = True
            for q in e['bands']:
                t0, L, b, last, key = q
                if last >= 1: continue
                f = min(1, max(0, (t - t0) / L))
                if f <= 0: done = False; break
                x0, y0, x1, y1 = b[:4]; q[3] = f; MK = s.M[key]
                if e['kind'] == 'img':                                         # pencil shading: diagonal strokes
                    h, w = y1 - y0, x1 - x0
                    if MK: Y, X = np.mgrid[MK[1] - y0:MK[3] - y0, MK[0] - x0:MK[2] - x0].astype(np.float32); D = (X + Y * .6 + 22 * np.sin((X - Y) / 19)) / (w + .6 * h); s.show(MK, np.clip((f * 1.12 - D) / .06, 0, 1)[..., None])
                    tip = (x0 + w * f, y0 + h * (.5 + .42 * math.sin(t * 17)))
                else:
                    xb = x0 + (x1 - x0) * f
                    if MK: s.show(MK, np.clip((xb - np.arange(MK[0], MK[2])) / 16., 0, 1)[None, :, None].astype(np.float32))
                    h = min(70, y1 - y0); tip = (xb - 6, (y0 + y1) / 2 + h * (.20 * math.sin(t * 31) + .10 * math.sin(t * 53)))
                if f >= 1: s.show(MK)
                if f < 1: done = False; break
            if done:
                e['stage'] = 2
                for q in e['bands']: s.show(s.M[q[4]])
        for m in s.marks:
            f = min(1, max(0, (t - m['t']) / .45))
            if f > m['done']:
                pts = circle(s.cur, ring(s.P['page'], m['box']), m['done'], f)
                m['done'] = f; tip = tuple(pts[-1]) if len(pts) else tip
        return tip

def cam_target(pg, c, prev):
    if c == 'wide': return [WW / 2 - PX, WH / 2 - PY, WW]
    u = pg.U[c]; x, y, w, h = u['box']; col = u['col']; vw = VW; vh = (H - BAR) / W * vw
    if h > vh * .86: vw = min(WW, h / .84 * W / (H - BAR)); vh = (H - BAR) / W * vw
    cx = col[0] + col[2] / 2 if u['id'][0] in 'LRF' else x + w / 2
    if prev and abs(prev[2] - vw) < 1 and abs(prev[0] - cx) < 60:
        top = prev[1] - H / W * vw / 2
        if y - 14 >= top and y + h + (104 if pg.type == 'mcq' else 22) <= top + vh: return prev
    cyv = y + h / 2 if h > vh * .6 else y + h / 2 + vh * .2                       # leave room for the next lines
    top = min(max(cyv - vh / 2, -PY), WH - PY - H / W * vw); half = vw / 2
    if pg.type == 'mcq': top = max(top, y + h + 107 - vh)                          # room for the answer card, even below the sheet
    return [min(max(cx, half - PX), WW - PX - half), top + H / W * vw / 2, vw]

# opening page: the camera follows the voice [second, centre x, centre y, width seen]
TOUR = [[0, 835, 560, 900], [7.4, 1010, 540, 1180], [10.3, 1330, 520, 900], [14.8, 800, 300, 1470], [24.0, 800, 473, 1730], [32.6, 300, 600, 900], [40.3, 1330, 640, 900], [44.6, 800, 473, 1730]]
def cardy(pg, mk, h, M):
    u = pg.U[mk['u']]['box']; low = H - BAR - h - 14; q0, q1 = (M[1, 1] * (v + PY) * S + M[1, 2] for v in (u[1], u[1] + u[3]))
    return low if q1 + 8 <= low else q0 - h - 16

def frames(P, only=None):
    global PEN
    if PEN is None: PEN = pen_sprite()
    pg = Page(P); p = P['page']; prevw = turned(ORDER[ORDER.index(p) - 1]) if p != FIRST else None; strip = ov(f"strip{P['chapter']:02d}")[0].astype(np.uint8); tot = TL['dur']
    cams = []; prev = None
    for t, c in P['cam']: prev = cam_target(pg, c, prev); cams.append((t, prev))
    if p == 1 and pg.type == 'cover': sc = P['frames'] / FPS / 48.5; cams = [(q[0] * sc, q[1:]) for q in TOUR]
    pos = np.array(cams[0][1], float); vel = np.zeros(3); om = 5.2 if p != 1 else 2.3; dt = 1 / FPS; ci = 0; tip = None; pen = None; pa = 0.; lift = 1.; digits = {k: ov(f'd{k}') for k in range(1, 6)} if P['timers'] else {}; cards = {}; lastkey = None; fr = None
    for f in range(P['frames']):
        t = f / FPS
        while ci + 1 < len(cams) and cams[ci + 1][0] <= t: ci += 1
        tg = np.array(cams[ci][1], float)
        if p == 1:                                                              # slow push-in, kept inside the sheet
            if tg[2] < 1700: tg[2] *= 1 - .009 * min(9, t - cams[ci][0])
            hw, hh = tg[2] / 2, tg[2] * H / W / 2; tg[0] = min(max(tg[0], hw - PX), WW - PX - hw); tg[1] = min(max(tg[1], hh - PY), WH - PY - hh + BAR * tg[2] / W * 0)
        for _ in range(2): acc = om * om * (tg - pos) - 2 * om * vel; vel += acc * dt / 2; pos += vel * dt / 2
        if abs(tg - pos).max() < .15 and abs(vel).max() < .3: pos = tg.astype(float).copy(); vel[:] = 0
        new = pg.step(t); act = new is not None
        if act: tip = new
        pa += ((1. if act else 0.) - pa) * (.35 if act else .10); lift += ((0. if act else 1.) - lift) * .25
        if pa < .02: pa = 0.
        zoomy = 0.
        k = W / pos[2] / S; M = np.array([[k, 0, W / 2 - k * (pos[0] + PX) * S], [0, k, H / 2 - k * (pos[1] + PY) * S]])
        turning = prevw is not None and t < TURN
        tm = next((q for q in P['timers'] if q[0] <= t < q[0] + q[1]), None); mk = next((m for m in pg.marks if m['t'] <= t < m['t'] + m['d'] - .15), None)
        want = only is None or f in only
        key = (tuple(np.round(pos, 3)), act, round(pa, 3), turning, tm is not None, mk is not None and t - mk['t'] < .6, mk is None, t < .7 and p == FIRST, P['frames'] - f < 20 and p == LAST, int(W * (P['start'] + t) / tot))
        if not want: continue
        if key == lastkey and not (act or pa or turning or tm or key[5] or key[7] or key[8]): yield f, fr; continue
        lastkey = key
        fr = cv2.warpAffine(pg.cur, M, (W, H), flags=cv2.INTER_LINEAR if k > .75 else cv2.INTER_AREA, borderMode=cv2.BORDER_REFLECT)
        if turning:                                                             # the previous sheet turns over its left edge
            a = smooth(t / TURN) * math.pi / 2 * 1.02; c, sn = max(.001, math.cos(a)), math.sin(a); xl, yt = (0 + PX) * S * k + M[0, 2], PY * S * k + M[1, 2]; pw, ph = 2880 * k, 1620 * k
            if c > .02:
                pf = cv2.warpAffine(prevw, M, (W, H), flags=cv2.INTER_LINEAR); src = np.float32([[xl, yt], [xl + pw, yt], [xl + pw, yt + ph], [xl, yt + ph]]); g = ph * .11 * sn
                dst = np.float32([[xl, yt], [xl + pw * c, yt - g], [xl + pw * c, yt + ph + g], [xl, yt + ph]]); Hm = cv2.getPerspectiveTransform(src, dst); w = cv2.warpPerspective(pf, Hm, (W, H)); m = np.zeros((H, W), np.uint8); cv2.fillConvexPoly(m, dst.astype(np.int32), 255, cv2.LINE_AA)
                shd = np.clip(1 - (np.arange(W) - (xl + pw * c)) / (260 * sn + 1), 0, 1) * (np.arange(W) > xl + pw * c) * .45 * sn; fr = (fr * (1 - shd[None, :, None])).astype(np.uint8)
                A = (m / 255.)[..., None].astype(np.float32); fr = (fr * (1 - A) + w * (1 - .42 * sn) * A).astype(np.uint8)
        if pa and tip is not None and not turning:
            ks = .62 + .22 * k; q = PEN if abs(ks - 1) < .02 else None
            tx, ty = M[0, 0] * tip[0] + M[0, 2] + 26 * lift, M[1, 1] * tip[1] + M[1, 2] + 34 * lift; px, py = int(tx - 20), int(ty - 20)
            blend(fr, np.zeros(3), PEN[2] * pa, px + 12 + int(16 * lift), py + 16 + int(18 * lift)); blend(fr, PEN[0], PEN[1] * min(1, pa * 1.3), px, py)
        if tm:
            left = tm[1] - (t - tm[0]); n = min(tm[1], int(math.ceil(left))); cx, cy, r = 1778, 540, 92; pop = 1 + .10 * max(0, 1 - (n - left) * -1 - 0) if False else 1
            o = fr.copy(); cv2.circle(o, (cx + 4, cy + 7), r + 6, (30, 20, 20), -1, cv2.LINE_AA); fr = cv2.addWeighted(o, .35, fr, .65, 0); cv2.circle(fr, (cx, cy), r, (238, 253, 255), -1, cv2.LINE_AA); cv2.circle(fr, (cx, cy), r - 9, (214, 220, 226), 12, cv2.LINE_AA)
            cv2.ellipse(fr, (cx, cy), (r - 9, r - 9), -90, 0, 360 * left / tm[1], (46, 60, 224) if left < 2 else (44, 134, 30), 12, cv2.LINE_AA); D = digits[n]; h, w = D[1].shape; blend(fr, D[0], D[1], cx - w // 2, cy - h // 2)
        if mk:
            if mk['n'] not in cards:
                c, a = ov(f"card{mk['n']:02d}"); ys, xs = np.where(a > .01); cards = {mk['n']: (c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], a[ys.min():ys.max() + 1, xs.min():xs.max() + 1])}
            c, a = cards[mk['n']]; h, w = a.shape; e = smooth((t - mk['t'] - .25) / .35)
            if e: blend(fr, c, a * e, (W - w) // 2, int(cardy(pg, mk, h, M) + 60 * (1 - e)))
        fr[H - BAR:] = strip; b = int(W * (P['start'] + t) / tot); fr[H - BAR:H - BAR + 4] = (84, 60, 40); fr[H - BAR:H - BAR + 4, :b] = (46, 214, 255)
        if p == FIRST and t < .7: fr = (fr * smooth(t / .7)).astype(np.uint8)
        if p == LAST and P['frames'] - f < 20: fr = (fr * (P['frames'] - f) / 20.).astype(np.uint8)
        yield f, fr
def main():
    by = {q['page']: q for q in TL['pages']}
    if sys.argv[1] == '--snap':
        p = int(sys.argv[2]); ts = [float(x) for x in sys.argv[3:]]; (ROOT / 'work/snap').mkdir(exist_ok=True); fs = {min(by[p]['frames'] - 1, int(x * FPS)): x for x in ts}
        for f, fr in frames(by[p], set(fs)): cv2.imwrite(str(ROOT / f'work/snap/p{p:02d}_{fs[f]:06.1f}.jpg'), fr, [1, 90])
        return
    (ROOT / 'work/seg').mkdir(exist_ok=True)
    for p in map(int, sys.argv[1:]):
        out = ROOT / f'work/seg/p{p:02d}.mp4'; tmp = out.with_suffix('.part.mp4')
        ff = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-g', '90', '-threads', '2',
            '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-video_track_timescale', '30000', str(tmp)], stdin=subprocess.PIPE)
        n = 0
        for f, fr in frames(by[p]): ff.stdin.write(fr.tobytes()); n += 1
        ff.stdin.close(); assert ff.wait() == 0 and n == by[p]['frames']; tmp.rename(out); print(p, n, flush=True)
if __name__ == '__main__': main()
