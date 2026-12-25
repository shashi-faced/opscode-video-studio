# -*- coding: utf-8 -*-
"""voices + page blocks -> work/timeline.json (what is written when, camera, timers), captions and chapter list"""
import json, re, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import vconf
from vconf import ROOT, MCQ, PAGES, PARTS, NOTES
N = vconf.narration(); CH = vconf.chapters()
FPS = 30; TURN = .7; V = json.loads((ROOT / 'work/voices.json').read_text())
OUTS = tuple(range(NOTES + 1, NOTES + 1 + len(PARTS)))
def ids(s):
    o = []
    for t in s.split():
        m = re.match(r'([A-Z])(\d+)-(\d+)$', t); o += [f'{m[1]}{k}' for k in range(int(m[2]), int(m[3]) + 1)] if m else [t]
    return o
def chars(u):
    if u['kind'] == 'img': return 26
    if u['kind'] in ('card', 'idx'): return 34
    return max(6, sum(len(l[4]) for l in u['lines'])) * (.5 if u['kind'] == 'title' else 1)
def build(part):
    T, pages, caps, chaps = 0.0, [], [], []; chap = None
    for p in PARTS[part]:
        d = json.loads((ROOT / f'work/pages/u{p:02d}.json').read_text()); U = {u['id']: u for u in d['units']}; hero = d['type'] == 'hero'
        t = .9 if T == 0 else TURN + .25; ev, cam, voice, timers, marks, clicks = [], [], [], [], [], []
        used = set()
        def write(us, at, dur, spread=.86):
            """blocks start when the voice reaches them"""
            us = [i for i in us if not (i == 'T' and hero)]
            if not us: return
            W = [chars(U[i]) for i in us]; tot = sum(W); a = 0
            for k, (i, w) in enumerate(zip(us, W)):
                t0 = at + dur * spread * a / tot; slot = dur * spread * w / tot; a += w
                if k == 0: t0 += .1
                need = .35 + w * .034; dd = min(max(need, .55), max(.5, slot * (1.0 if len(us) > 1 else .8)))
                hd = i + 'h'
                if hd in U: ev.append([round(t0, 3), .55, hd]); used.add(hd); t0 += .5; dd = max(.45, dd - .4)
                ev.append([round(t0, 3), round(dd, 3), i]); used.add(i)
        def wide(at): cam.append([round(at, 3), 'wide'])
        wide(0)
        for k, (b, txt) in enumerate(N.get(p, [])):
            if b == '?':
                timers.append([round(t, 3), 3]); t += 3.15; continue
            key = f'p{p:02d}_{k:02d}'; dur = V[key][0]; I = ids(b); voice.append([round(t, 3), key]); caps.append((T + t, dur, txt))
            write(I, t, dur); cols = {i[0] for i in I if i != 'T'}
            if d['type'] in ('std', 'hero') and p not in OUTS and len(cols) == 1 and not (hero and 'T' in I and len(I) == 1):
                for e in [e for e in ev if e[2] in I and e[2] != 'T']: cam.append([round(max(0, e[0] - .45), 3), e[2]])
            elif b and d['type'] == 'std' and p not in OUTS and len(cols) > 1 and dur > 6:   # two columns in one sentence: visit both
                prev = None
                for e in [e for e in ev if e[2] in I and e[2] != 'T']:
                    if e[2][0] != prev: cam.append([round(max(0, e[0] - .45), 3), e[2]]); prev = e[2][0]
            else: wide(max(0, t - .3))
            t += dur + (.12 if k + 1 < len(N[p]) and N[p][k + 1][0] == '?' else .34)
        if d['type'] == 'mcq':
            t += .3; s = PAGES[p - 1]['start'] - 1
            for j in range(len(PAGES[p - 1]['qs'])):
                n = s + j + 1; u = ('L' if j < 5 else 'R') + str(j % 5 + 1); q, a = f'q{n:02d}_q', f'q{n:02d}_a'; dq, da = V[q][0], V[a][0]; U[u]['mcq'] = n
                cam.append([round(max(0, t - .5), 3), u]); voice.append([round(t, 3), q]); caps.append((T + t, dq, V[q][1]))
                ev.append([round(t + .1, 3), round(max(1.2, dq * .8), 3), u]); used.add(u); t += max(dq, 1.6) + .3
                timers.append([round(t, 3), 5]); t += 5.1; voice.append([round(t, 3), a]); caps.append((T + t, da, V[a][1]))
                marks.append([round(t + .15, 3), u, MCQ[n - 1][2], n, round(da + .75, 3)]); t += da + .75
        t += 9 if p in OUTS else dict(cover=.2, table=3, tricks=2, final=1).get(d['type'], 0)
        wide(t - .1); t += 1.6 if d['type'] not in ('cover', 'index') and p not in OUTS else .4; n = round(t * FPS); t = n / FPS
        ev.sort(key=lambda e: e[0])
        if p in CH: chap = p; chaps.append((T, CH[p]))
        pages.append(dict(page=p, type=d['type'], start=round(T, 4), frames=n, chapter=chap, events=ev, cam=cam, voice=voice, timers=timers, marks=marks, hidden=sorted(used)))
        T += t
    return dict(dur=T, pages=pages), caps, chaps
def ts(x, c=','): ms = int(round(x * 1000)); return f'{ms//3600000:02d}:{ms//60000%60:02d}:{ms//1000%60:02d}{c}{ms%1000:03d}'
if __name__ == '__main__':
    part = int(sys.argv[1]); tl, caps, chaps = build(part); tl['part'] = part; (ROOT / f'work/tl{part}.json').write_text(json.dumps(tl, ensure_ascii=False)); vconf.out_dir(part)
    out, n = [], 0
    for a, d, txt in caps:
        parts = [x for x in re.split(r'(?<=[।?!])\s+', txt) if x]; tot = sum(map(len, parts)); c = 0
        for x in parts:
            if len(x) > 84 and ', ' in x:
                m = min((i for i in range(len(x)) if x[i] == ','), key=lambda i: abs(i - len(x) / 2)); x2 = x[:m + 1] + '\n' + x[m + 2:]
            else: x2 = x
            n += 1; out.append(f'{n}\n{ts(a + d * c / tot)} --> {ts(a + d * (c + len(x)) / tot)}\n{x2}\n'); c += len(x)
    (vconf.out_dir(part) / 'subtitles.srt').write_text('\n'.join(out))
    f = lambda s: f'{int(s)//3600}:{int(s)//60%60:02d}:{int(s)%60:02d}'
    (ROOT / f'work/chapters{part}.txt').write_text('\n'.join(f'{f(a)} {b}' for a, b in chaps)); print('total', f(tl['dur']), 'frames', sum(p['frames'] for p in tl['pages'])); print((ROOT / f'work/chapters{part}.txt').read_text())
