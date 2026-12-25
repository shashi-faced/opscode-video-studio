# Copied from trend_topic/engine/casefile/music.py by scripts/sync-news-engine.mjs. Do not edit here.
"""Soundtrack + mix for a case-file episode: music.py <ep>.  Sampled instruments, 102 BPM, one mood per chapter."""
import sys, os, json, subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "pylib"))
sys.path.insert(0, os.path.join(os.environ.get("OPSCODE_VIDEO_HOME") or os.path.expanduser("~/.opscode/agents/video-studio"), "news-pylib"))
import tinysoundfont as TS
EP = os.path.abspath(sys.argv[1]); SR = 48000; T = json.load(open(EP + "/assets/timings.json")); DUR = T["duration"]; L = {l["id"]: l for l in T["lines"]}
CFG = json.load(open(EP + "/music.json")) if os.path.exists(EP + "/music.json") else {}; BPM = CFG.get("bpm", 102); B = 60 / BPM; BAR = 4 * B; S16 = B / 4; N = int((DUR + 3) * SR); rng = np.random.default_rng(9)
import glob
SF = next((f for f in [os.environ.get("OPSCODE_NEWS_SF2", "")] + glob.glob("/usr/share/sounds/sf2/*.sf2") + glob.glob("/snap/vlc/*/usr/share/sounds/sf2/TimGM6mb.sf2") if f and os.path.exists(f)), None)
if not SF: raise SystemExit("No General MIDI soundfont: sudo apt install timgm6mb-soundfont (or set OPSCODE_NEWS_SF2)")
bus = {k: [] for k in ("pizz", "mar", "keys", "bass", "str", "flute", "pluck", "bell", "tom", "kit")}
PROG = dict(pizz=(0, 45), mar=(0, 12), keys=(0, 4), bass=(0, 33), str=(0, 48), flute=(0, 73), pluck=(0, 104), bell=(0, 9), tom=(128, 0), kit=(128, 0))
def note(k, t, p, v, d): bus[k].append((max(0, t + rng.normal(0, .004)), p, int(np.clip(v + rng.normal(0, 4), 1, 127)), d))
bar_at = lambda t: int(round(t / BAR))
# chapters (snapped to bars)
SEC = [] if CFG else [("hook", 0), ("open", bar_at(L["d1"]["start"])), ("land", bar_at(L["a1"]["start"])), ("think", bar_at(L["a3"]["start"])), ("house", bar_at(L["p1"]["start"])), ("sir", bar_at(L["b1"]["start"])), ("court", bar_at(L["b3"]["start"])), ("lift", bar_at(L["c1"]["start"])), ("end", int(np.ceil(DUR / BAR)) + 1)]
if CFG: SEC = [("hook", 0)] + [(m, bar_at(L[i]["start"])) for m, i in CFG["sections"]] + [("end", int(np.ceil(DUR / BAR)) + 1)]
ST = {s: b * BAR for s, b in SEC}
CH = dict(hook=[(45, "m"), (41, "M")], open=[(45, "m"), (41, "M"), (48, "M"), (43, "M")], land=[(38, "m"), (45, "m"), (46, "M"), (45, "m")], think=[(38, "m"), (43, "m"), (46, "M"), (45, "M")],
          house=[(45, "m"), (43, "M"), (41, "M"), (40, "M")], sir=[(40, "m"), (40, "m"), (36, "M"), (35, "M")], court=[(40, "m"), (45, "m"), (36, "M"), (43, "M")], lift=[(48, "M"), (43, "M"), (45, "m"), (41, "M")])
CH = {k: [(r + CFG.get("shift", 0), q) for r, q in v] for k, v in CH.items()}
tri = lambda r, q: [r, r + (3 if q == "m" else 4), r + 7]
K, SN, CL, HH, OH, SH, RIM = 36, 38, 39, 42, 46, 70, 37
for (s, b0), (_, b1) in zip(SEC, SEC[1:]):
    for b in range(b0, b1):
        t = b * BAR; r, q = CH[s][(b - b0) % len(CH[s])]; c = tri(r + 12, q); hi = [x + 12 for x in c]; last = b == b1 - 1; odd = (b - b0) % 2
        if s == "hook":       # clock + pizzicato question
            for i in range(8): note("kit", t + i * B / 2, RIM if i % 2 else 76, 62 if i % 2 else 78, .1)
            for i in (0, 3, 6, 8, 11, 14): note("pizz", t + i * S16, hi[(i + odd) % 3], 84, .25)
            note("bass", t, r, 88, .5); note("bass", t + 6 * S16, r, 74, .3); note("bass", t + 10 * S16, r + 7 - 12, 78, .4)
            for p in c: note("str", t, p, 42, BAR)
        if s in ("open", "house", "lift"):
            G = {"open": (0, 7, 10), "house": (0, 3, 8, 10), "lift": (0, 6, 8, 14)}[s]
            for i in G: note("kit", t + i * S16, K, 100, .2)
            for i in (4, 12): note("kit", t + i * S16, SN, 84, .2); note("kit", t + i * S16, CL, 78, .2)
            for i in range(16): note("kit", t + i * S16, SH if i % 4 else HH, [70, 34, 52, 38][i % 4], .06)
            for i, p in zip((0, 3, 6, 8, 11, 14), (r, r, r + 12, r, r + 7, r + 12)): note("bass", t + i * S16, p, 90, .28)
            for i, k in zip((0, 3, 6, 10, 12), (0, 2, 1, 2, 1)): note("pizz" if s != "lift" else "mar", t + i * S16, hi[k] + (12 if s == "lift" and i == 6 else 0), 82, .25)
            for i in (2, 7, 11): [note("keys", t + i * S16, p + 12, 58, .22) for p in c]
            for p in c: note("str", t, p + (12 if s == "lift" else 0), 50 if s != "house" else 58, BAR)
            if s == "lift":
                for i, k in zip((0, 4, 7, 10, 14), (2, 1, 2, 0, 1)): note("bell", t + i * S16, hi[k] + 12, 46, .4)
        if s == "land":       # forest: toms, shaker, wooden mallets, flute
            for i, d, v in ((0, 41, 104), (3, 45, 80), (6, 41, 92), (8, 43, 84), (10, 47, 78), (11, 45, 74), (14, 48, 82)): note("tom", t + i * S16, d, v, .3)
            for i in range(16): note("kit", t + i * S16, SH, [64, 30, 48, 36][i % 4], .05)
            for i, k in zip((0, 2, 5, 7, 10, 13), (0, 1, 2, 1, 0, 2)): note("mar", t + i * S16, hi[k], 80, .3)
            note("bass", t, r, 92, 1.0); note("bass", t + 10 * S16, r, 78, .5)
            for p in (r, r + 7): note("str", t, p + 12, 46, BAR)
            if odd: [note("flute", t + a * S16, hi[k] + 12, 58, d * S16) for a, k, d in ((0, 2, 5), (6, 1, 2), (8, 0, 7))]
        if s in ("think", "court"):
            for i in (0, 10): note("kit", t + i * S16, K, 82, .2)
            note("kit", t + 8 * S16, RIM, 76, .1)
            for i in range(0, 16, 2): note("kit", t + i * S16, HH, 40 if i % 4 else 54, .05)
            for i, k in zip((0, 3, 6, 9, 12, 14), (0, 1, 2, 1, 2, 0)): note("keys", t + i * S16, hi[k], 70, .5)
            note("bass", t, r, 86, 1.2); note("bass", t + 10 * S16, r + 7 - 12, 72, .6)
            for p in c: note("str", t, p, 46, BAR)
        if s == "sir":        # tense pulse
            for i in range(8): note("bass", t + i * B / 2, r + (12 if i in (3, 6) else 0), 84 if i % 2 == 0 else 66, .16)
            for i in (0, 8): note("kit", t + i * S16, K, 100, .2)
            if b - b0 > 3: note("kit", t + 4 * S16, CL, 78, .2); note("kit", t + 12 * S16, CL, 82, .2)
            for i in range(16): note("kit", t + i * S16, HH, [58, 26, 40, 30][i % 4], .04)
            for i, k in zip((0, 3, 6, 8, 11, 14), (0, 2, 1, 0, 1, 2)): note("pizz", t + i * S16, hi[k], 76, .2)
            if odd: note("pluck", t + 2 * S16, hi[0] - 12, 50, .5)
            for p in c: note("str", t, p, 50, BAR)
        if last and s != "lift":
            for i, d in enumerate((48, 47, 45, 43)): note("tom", t + (12 + i) * S16, d, 78 + 7 * i, .2)
def render(k):
    s = TS.Synth(samplerate=SR, gain=0); f = s.sfload(SF); bk, pr = PROG[k]; ch = 9 if bk else 0; s.program_select(ch, f, bk, pr, bk == 128) if bk else s.program_select(ch, f, bk, pr)
    ev = sorted([(int(t * SR), 1, p, v) for t, p, v, d in bus[k]] + [(int((t + d) * SR), 0, p, 0) for t, p, v, d in bus[k]]); o = np.zeros((N, 2), np.float32); pos = 0
    for at, on, p, v in ev + [(N, 0, 0, 0)]:
        at = min(at, N)
        while pos < at: n = min(at - pos, 48000); o[pos:pos + n] = np.frombuffer(bytes(s.generate(n)), np.float32).reshape(-1, 2)[:n]; pos += n
        s.noteon(ch, p, v) if on else s.noteoff(ch, p)
    return o.astype(np.float64)
bp = lambda x, f, k, o=2: sosfilt(butter(o, f, k, fs=SR, output="sos"), x, axis=0)
rms = lambda x: 20 * np.log10(np.sqrt((x[np.abs(x).max(1) > 1e-4] ** 2).mean()) + 1e-9)
LV = dict(pizz=-25, mar=-24, keys=-28, bass=-23, str=-31, flute=-29, pluck=-32, bell=-34, tom=-24, kit=-25)
# small bright room
n = int(1.3 * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 5.2)[:, None]; ir = bp(bp(ir, 350, "high"), 6500, "low"); ir /= np.sqrt((ir ** 2).sum(0))
mus = np.zeros((N, 2)); send = np.zeros((N, 2))
from concurrent.futures import ProcessPoolExecutor as PP
import multiprocessing as mp
use = [k for k in bus if bus[k]]
with PP(3, mp_context=mp.get_context("fork")) as ex: RX = dict(zip(use, ex.map(render, use)))
for k in use:
    x = RX[k]; x *= 10 ** ((LV[k] - rms(x)) / 20)
    if k != "bass" and k != "kit" and k != "tom": x = bp(x, 170, "high")
    if k == "str": x = bp(x, 3800, "low")
    mus += x; send += x * dict(bass=0, kit=.12, tom=.35, str=.4, flute=.6).get(k, .32)
mus += fftconvolve(send, ir, axes=0)[:N] * .55
# sub kick under the sampled one
for t, p, v, d in bus["kit"]:
    if p == K:
        i = int(t * SR); m = min(int(.22 * SR), N - i)
        if m > 0: q = np.arange(m) / SR; mus[i:i + m] += (np.sin(2 * np.pi * (48 * q + 26 * (1 - np.exp(-q * 34)) / 8)) * np.exp(-q * 15) * v / 127 * .14)[:, None]
# ---- sound effects from the page timeline
fx = np.zeros((N, 2)); nz = lambda d: rng.standard_normal((int(d * SR), 2)); env = lambda d, a, r: np.minimum(1, np.arange(int(d * SR)) / SR / a) * np.exp(-np.arange(int(d * SR)) / SR * r)
def put(t, x, g, pan=0):
    i = max(0, int(t * SR)); m = min(len(x), N - i)
    if m > 0: x = x if x.ndim == 2 else np.repeat(x[:, None], 2, 1); fx[i:i + m] += x[:m] * g * np.array([1 - max(0, pan), 1 + min(0, pan)])
def sweep(d, a, b):
    x = nz(d); m = len(x); o = np.zeros_like(x); w = 2048; h = w // 2; W = np.hanning(w)[:, None]
    for i in range(0, m - w, h):
        f = a * (b / a) ** (np.sin(np.pi * i / m)); X = np.fft.rfft(x[i:i + w] * W, axis=0); q = np.fft.rfftfreq(w, 1 / SR); o[i:i + w] += np.fft.irfft(X * np.exp(-((np.log(q + 1) - np.log(f)) / .55) ** 2)[:, None], w, axis=0) * W
    return o / (np.abs(o).max() + 1e-9) * np.hanning(m)[:, None]
def thump(d, f, dr): q = np.arange(int(d * SR)) / SR; return np.sin(2 * np.pi * (f * q + dr * (1 - np.exp(-q * 40)) / 40))
WH = sweep(.62, 350, 2600); PAPER = bp(nz(.2), [900, 7000], "band") * env(.2, .004, 26)[:, None]; PAPER /= np.abs(PAPER).max()
STAMP = thump(.32, 62, 130) * env(.32, .001, 17); STAMP = np.repeat(STAMP[:, None], 2, 1) + bp(nz(.32), [500, 4200], "band") * env(.32, .001, 60)[:, None] * 1.1; STAMP /= np.abs(STAMP).max()
q = np.arange(int(.09 * SR)) / SR; POP = np.sin(2 * np.pi * (420 * q + 2600 * q ** 2)) * np.exp(-q * 34); PEN = bp(nz(.24), [2200, 8000], "band") * env(.24, .02, 9)[:, None]; PEN /= np.abs(PEN).max(); BUB = np.sin(2 * np.pi * (300 * q + 4200 * q ** 2)) * np.exp(-q * 26)
SF_ = dict(go=(WH, .17), slap=(PAPER, .20), up=(PAPER, .13), stamp=(STAMP, .5), pop=(POP, .16), draw=(PEN, .10), bub=(BUB, .18))
ev = json.load(open(EP + "/assets/sfx.json")) if os.path.exists(EP + "/assets/sfx.json") else []
for i, (k, t) in enumerate(ev): x, g = SF_[k]; put(t, x, g, [-.25, .25, 0][i % 3])
# ---- voices, ducking, master
vo = np.zeros(N)
for l in T["lines"]:
    x = wavfile.read(f"{EP}/assets/audio/voices/{l['id']}.wav")[1] / 32768.; i = int(l["start"] * SR); vo[i:i + len(x)] += x[:N - i]
hop = 480; e = np.sqrt(np.convolve(vo ** 2, np.ones(4800) / 4800, "same"))[::hop]; g = np.zeros(len(e)); a = 0
for i, v in enumerate(e): tg = 1. if v > .012 else 0.; a += (tg - a) * (.16 if tg > a else .028); g[i] = a
g = np.interp(np.arange(N), np.arange(len(g)) * hop, g); mid = bp(mus, [400, 3600], "band", 1)
music = (mus - mid * (.42 * g)[:, None]) * (10 ** (-6.5 * g / 20))[:, None] * .95
o_ = L[CFG.get("fade_after", T["lines"][-1]["id"])]["end"]; fade = np.interp(np.arange(N) / SR, [0, .02, o_ + .6, DUR - .05, DUR], [0, 1, 1, .05, 0])[:, None]
mix = (music * fade + fx * (1 - .25 * g)[:, None] + vo[:, None] * 1.0)[:int(DUR * SR)]
print("music under voice %.1f dB vs voice %.1f dB" % (rms((music * fade)[:len(mix)][g[:len(mix)] > .9]), rms(np.repeat(vo[:, None], 2, 1))))
tmp = EP + "/assets/audio/_raw.wav"; wavfile.write(tmp, SR, (np.clip(mix * .8, -1, 1) * 32767).astype(np.int16)); wavfile.write(EP + "/assets/audio/music_only.wav", SR, (np.clip(mus[:len(mix)] * 1.4, -1, 1) * 32767).astype(np.int16))
af = "acompressor=threshold=-16dB:ratio=2:attack=12:release=180,loudnorm=I=-14:TP=-1.2:LRA=9"
j = subprocess.run(["ffmpeg", "-i", tmp, "-af", af + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr; j = json.JSONDecoder().raw_decode(j[j.rindex("{"):])[0]
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", tmp, "-af", af + f":measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}", "-ar", "48000", EP + "/assets/audio/mix.wav"], check=True); os.remove(tmp); print("mix ok", DUR)
