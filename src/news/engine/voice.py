# Copied from trend_topic/engine/casefile/voice.py by scripts/sync-news-engine.mjs. Do not edit here.
"""Sarvam voices + word timings for one case-file episode: voice.py <ep>"""
import json, os, re, sys, base64, subprocess, urllib.request, urllib.error, difflib, concurrent.futures as cf, hashlib, time
import numpy as np
from scipy.io import wavfile
EP = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.abspath(__file__)); VD = EP + "/assets/audio/voices"; os.makedirs(VD, exist_ok=True)
SC = json.load(open(EP + "/script.json")); KF = os.path.expanduser("~/.config/sarvam/key"); KEY = open(KF).read().strip() if os.path.exists(KF) else ""
say = lambda t: re.sub(r"\{([^|]+)\|[^}]+\}", r"\1", t)
FX = ("aresample=48000,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
      "highpass=f=75,equalizer=f=200:t=q:w=1:g=1.5,equalizer=f=3500:t=q:w=1.2:g=1.8,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=140,loudnorm=I=-17:TP=-2:LRA=9")
def one(l):
    c = SC["cast"][l["who"]]; h = hashlib.md5(json.dumps([say(l["text"]), c], ensure_ascii=False).encode()).hexdigest()[:10]; raw = f"{VD}/{l['id']}_{h}.raw.wav"; out = f"{VD}/{l['id']}.wav"
    if not os.path.exists(raw):
        if not KEY: raise SystemExit("No Sarvam key: save it in ~/.config/sarvam/key (chmod 600)")
        b = json.dumps(dict(text=say(l["text"]), target_language_code="hi-IN", model="bulbul:v3", speech_sample_rate=48000, **c)).encode()
        for k in range(5):
            try:
                r = urllib.request.Request("https://api.sarvam.ai/text-to-speech", data=b, headers={"api-subscription-key": KEY, "Content-Type": "application/json"})
                w = base64.b64decode(json.load(urllib.request.urlopen(r, timeout=120))["audios"][0]); open(raw, "wb").write(w); break
            except urllib.error.HTTPError as e:
                if e.code < 500 and e.code != 429 or k == 4: raise SystemExit(f"Sarvam {e.code}: {e.read().decode()[:200]}")
                time.sleep(3 * k + 3)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", FX.replace("highpass", f"atempo={SC.get('tempo', {}).get(l['who'], 1)},highpass"), "-ac", "1", "-ar", "48000", out], check=True); return out
with cf.ThreadPoolExecutor(4) as p: list(p.map(one, SC["lines"]))
json.dump([f"{VD}/{l['id']}.wav" for l in SC["lines"]], open(VD + "/list.json", "w"))
if "--voices-only" in sys.argv: sys.exit()
subprocess.run(["node", HERE + "/hear.mjs", VD + "/list.json", VD + "/heard.json"], check=True)
HE = json.load(open(VD + "/heard.json"))
norm = lambda w: re.sub(r"[^\u0915-\u0939\u0958-\u095fa-z0-9]", "", w.lower().replace("\u093c", ""))
t0 = 0; out = []
for l, h in zip(SC["lines"], HE):
    sr, x = wavfile.read(f"{VD}/{l['id']}.wav"); x = x.astype(float) / 32768; d = len(x) / sr; t0 = round(t0 + l["pre"], 3)
    # tokens: shown text + the spoken words behind it
    toks = [(m.group(2), m.group(1).split()) if m.group(1) else (m.group(3), [m.group(3)]) for m in re.finditer(r"\{([^|]+)\|([^}]+)\}|([^\s{]+)", l["text"])]
    tk = []
    for s, w in toks:
        if not norm(w[0]) and tk: tk[-1] = (tk[-1][0] + s, tk[-1][1]); continue
        tk.append((s, w))
    sp = [w for _, ws in tk for w in ws]; A = "".join(norm(w) + " " for w in sp); B = "".join(norm(w["text"]) + " " for w in h["words"])
    # char-level alignment, then char -> time through heard word spans
    tb = []
    for w in h["words"]:
        n = len(norm(w["text"])) + 1; tb += [w["start"] + (w["end"] - w["start"]) * i / n for i in range(n)]
    pts = [(0, 0.0)]
    for a, b, n in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
        if n >= 2: pts += [(a + i, tb[b + i]) for i in range(n)]
    pts.append((len(A), d)); P = [pts[0]]
    for p_ in pts[1:]:
        if p_[0] > P[-1][0] and p_[1] >= P[-1][1]: P.append(p_)
    f = lambda c: float(np.interp(c, [p_[0] for p_ in P], [p_[1] for p_ in P]))
    c = 0; W = []
    for s, ws in tk:
        W.append([s, round(t0 + f(c), 3)]); c += sum(len(norm(w)) + 1 for w in ws)
    r = difflib.SequenceMatcher(None, A, B, autojunk=False).ratio()
    hop = sr // 15; amp = [float(np.sqrt((x[i:i + hop] ** 2).mean())) for i in range(0, len(x), hop)]; mx = max(amp)
    out.append(dict(id=l["id"], who=l["who"], start=t0, end=round(t0 + d, 3), words=W, amp=[round(min(1, a / mx * 1.3), 2) for a in amp] if l["who"] == "v" else None))
    print(f"{l['id']} {t0:7.2f} +{d:5.2f}s match {r:.2f}  {h['text'][:110]}"); t0 += d
D = round(t0 + SC["tail"], 1); json.dump(dict(duration=D, lines=out), open(EP + "/assets/timings.json", "w"), ensure_ascii=False)
open(EP + "/assets/timings.js", "w").write("window.TIMINGS=" + json.dumps(dict(duration=D, lines=out), ensure_ascii=False)); print("duration", D)
