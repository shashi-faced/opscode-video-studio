# Copied from trend_topic/engine/casefile/align.py by scripts/sync-news-engine.mjs. Do not edit here.
"""Word timings without a speech model: detected pauses <-> punctuation (DP), then syllable-weighted inside each phrase. align.py <ep>"""
import json, os, re, sys
import numpy as np
from scipy.io import wavfile
EP = os.path.abspath(sys.argv[1]); SC = json.load(open(EP + "/script.json")); VD = EP + "/assets/audio/voices"
def weight(w):   # spoken length ~ letters + long vowels; joined letters and nukta cost less
    return sum(1.0 if "\u0905" <= c <= "\u0939" else .55 if c in "ािीूेैोौॉ" else .3 if c in "ुृंँः" else -.35 if c == "्" else 0 for c in w) + .25
def toks(text):
    out = []
    for m in re.finditer(r"\{([^|]+)\|([^}]+)\}([^\s{]*)|([^\s{]+)", text):
        shown, spoken = (m[2] + m[3], m[1]) if m[1] else (m[4], m[4])
        if not re.search(r"[\u0905-\u0939]", spoken): out[-1][0] += shown; continue
        out.append([shown, weight(spoken)])
    return out
def pauses(x, sr):
    h = sr // 100; e = np.array([np.sqrt((x[i:i + h] ** 2).mean()) for i in range(0, len(x) - h, h)]); q = np.convolve(e, np.ones(3) / 3, "same") < max(.006, np.percentile(e, 90) * .07); P = []; i = 0
    while i < len(q):
        if q[i]:
            j = i
            while j < len(q) and q[j]: j += 1
            if j - i >= 7 and i > 3 and j < len(q) - 3: P.append((i / 100, j / 100))
            i = j
        else: i += 1
    return P
def align(text, x, sr):
    tk = toks(text); d = len(x) / sr; P = pauses(x, sr); br = [i + 1 for i, t in enumerate(tk[:-1]) if re.search(r"[,।!?…]$|\.\.\.$", t[0])]
    strong = {b: bool(re.search(r"[।!?…]$|\.\.\.$", tk[b - 1][0])) for b in br}; cw = np.cumsum([0] + [t[1] for t in tk]); talk = d - sum(b - a for a, b in P); rate = talk / cw[-1]
    # cost over (break k, pause j) choices, in order; skipping a break or a long pause costs
    from functools import lru_cache
    sil = lambda a, b: sum(min(q, b) - max(p, a) for p, q in P if p < b and q > a)
    @lru_cache(None)
    def best(k, j, w0, t0):
        if k == len(br): s = (d - t0 - sil(t0, d)); return abs(s - (cw[-1] - cw[w0]) * rate), ()
        c, r = best(k + 1, j, w0, t0); c += 1.1 if strong[br[k]] else .4; res = (c, r)
        for m in range(j, len(P)):
            a, b = P[m]; s = a - t0 - sil(t0, a); ex = (cw[br[k]] - cw[w0]) * rate; co = abs(s - ex) * (1 if ex > .5 else 1.3) - min(b - a, .5) * .8
            c, r = best(k + 1, m + 1, br[k], b); 
            if c + co < res[0]: res = (c + co, ((br[k], a, b),) + r)
        return res
    cost, cut = best(0, 0, 0, 0.0); T = [0.0] * len(tk); w0, t0 = 0, 0.0
    for wi, a, b in list(cut) + [(len(tk), d, d)]:
        inner = [(p, q) for p, q in P if p >= t0 and q <= a]; sp = (a - t0) - sum(q - p for p, q in inner)
        for i in range(w0, wi):
            t = t0 + (cw[i] - cw[w0]) / (cw[wi] - cw[w0]) * sp
            for p, q in inner:
                if t >= p - .02: t += q - p
            T[i] = t
        w0, t0 = wi, b
    return tk, T, d, len(cut), len(br), len(P)
if __name__ == "__main__":
    t0 = 0; out = []
    for l in SC["lines"]:
        sr, x = wavfile.read(f"{VD}/{l['id']}.wav"); x = x / 32768.; tk, T, d, c, n, p = align(l["text"], x, sr); t0 += l["pre"]
        h = sr // 15; amp = [float(np.sqrt((x[i:i + h] ** 2).mean())) for i in range(0, len(x), h)]; mx = max(amp)
        out.append(dict(id=l["id"], who=l["who"], start=round(t0, 3), end=round(t0 + d, 3), words=[[t[0], round(t0 + a, 3)] for t, a in zip(tk, T)], amp=[round(min(1, a / mx * 1.3), 2) for a in amp] if l["who"] == "v" else None))
        gaps = np.diff(T + [d]); print(f"{l['id']} {t0:6.2f} +{d:5.2f}  breaks matched {c}/{n} (pauses {p})  shortest word {gaps.min():.2f} longest {gaps.max():.2f}"); t0 += d
    D = round(t0 + SC["tail"], 1); J = json.dumps(dict(duration=D, lines=out), ensure_ascii=False)
    open(EP + "/assets/timings.json", "w").write(J); open(EP + "/assets/timings.js", "w").write("window.TIMINGS=" + J); print("duration", D)
