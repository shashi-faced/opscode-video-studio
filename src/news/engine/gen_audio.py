# Copied from vedic_madhubani_shorts/engine/gen_audio.py by scripts/sync-news-engine.mjs. Do not edit here.
#!/usr/bin/env python3
"""Procedural score + SFX + voice mix for one episode.  Usage: gen_audio.py <episode_dir>

script.json "audio" block (all optional):
  "drone":  [[t, level], ...]                    tanpura drone envelope (0..1)
  "bright": [t0, t1]                             extra bright upper drone section
  "drums":  [[t0, t1, style, gain], ...]         style: slow | mid | accel | light | march | heart
  "flute":  [[t, phrase, gain], ...]             phrase: bhupali_a | bhupali_b | end | sad | mystic
  "sfx":    [[t, name, gain, pan, dur?], ...]    name: boom wind rumble thunder shimmer impact water bell
             hiss riser splash fire whoosh chime conch crack sea moo heartbeat gong braam hit
  "pad": "cine"                                   string pad instead of tanpura drone
Output: <ep>/assets/audio/mix.wav, 48 kHz stereo, exact duration, -14 LUFS.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

EP = os.path.abspath(sys.argv[1])
SC = json.load(open(os.path.join(EP, "script.json"), encoding="utf-8"))
AU = SC.get("audio", {})
SR, DUR = 48000, float(SC.get("duration", 60.0))
N = int(SR * DUR)
rng = np.random.default_rng(int(SC.get("seed", 108)))
SA = float(AU.get("tonic", 138.6))
# times may be numbers or line references: "k1" (line start), "k1+0.5", "k1>" (line end), "k1>-0.3"
_TIM = {l["id"]: l for l in json.load(open(os.path.join(EP, "assets", "timings.json"), encoding="utf-8"))["lines"]}
def tm(v):
    if not isinstance(v, str): return float(v)
    import re
    m = re.match(r"^([A-Za-z0-9_]+)(>)?([+-][0-9.]+)?$", v.strip())
    ln = _TIM[m.group(1)]; return (ln["end"] if m.group(2) else ln["start"]) + float(m.group(3) or 0)

def t_arr(d): return np.arange(int(SR * d)) / SR
def lp(x, f, o=4): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def hp(x, f, o=4): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
def bp(x, a, b, o=3): return sosfilt(butter(o, [a, min(b, SR / 2 - 100)], "band", fs=SR, output="sos"), x)
def noise(d): return rng.standard_normal(int(SR * d))
def env_ar(n, a, r):
    e = np.ones(n); na = max(1, min(n, int(a * SR))); nr = max(1, min(n, int(r * SR)))
    e[:na] = np.linspace(0, 1, na); e[-nr:] *= np.linspace(1, 0, nr); return e

L = np.zeros(N); R = np.zeros(N); SL = np.zeros(N); SRr = np.zeros(N)
def add(bus, x, at, gain=1.0, pan=0.0):
    s = int(at * SR)
    if s >= N or len(x) == 0: return
    e = min(N, s + len(x)); x = x[: e - s] * gain
    l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414
    if bus == "m": L[s:e] += x * l; R[s:e] += x * r
    else: SL[s:e] += x * l; SRr[s:e] += x * r

# ------------------------------------------------------------------ instruments
def drone(d, f0=SA, bright=1.0):
    t = t_arr(d); x = np.zeros_like(t)
    for f, a in [(f0 / 2, 1.0), (f0 * 0.75, 0.6), (f0, 0.7), (f0 * 1.5, 0.35)]:
        for h in range(1, 9):
            x += a / h ** (1.3 / bright) * np.sin(2 * np.pi * f * h * t * (1 + 0.0007 * h) + 0.3 * np.sin(2 * np.pi * 0.2 * h * t))
    return lp(x, 2500 * bright) / 6
def dhol(big=1.0):
    t = t_arr(0.9); f = 55 * big ** -0.3 * (1 + 1.8 * np.exp(-t * 28))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * (5 / big))
    return np.tanh((body + lp(rng.standard_normal(len(t)), 2200) * np.exp(-t * 60) * 0.5) * 1.6) * 0.8
def tak():
    t = t_arr(0.25)
    return (np.sin(2 * np.pi * 420 * t) * np.exp(-t * 30) + bp(rng.standard_normal(len(t)), 1500, 5000) * np.exp(-t * 70) * 0.4) * 0.45
def wind(d):
    t = t_arr(d); return bp(noise(d), 300, 1400, 2) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.23 * t) * np.sin(2 * np.pi * 0.07 * t + 1)) * 0.25 * env_ar(len(t), 0.4, 1.0)
def rumble(d, f=90):
    x = lp(np.cumsum(noise(d)) * 0.02, f, 2); x = x - lp(x, 15, 2)
    return x / (np.abs(x).max() + 1e-9) * 0.6 * env_ar(len(x), 0.3, 1.0)
def thunder(d=3.5):
    t = t_arr(d); roll = lp(noise(d), 260) * (np.exp(-t * 1.1) * (1 - np.exp(-t * 18)))
    roll *= 1 + 0.6 * np.sin(2 * np.pi * 3.1 * t) * np.sin(2 * np.pi * 0.7 * t)
    x = hp(noise(d), 900) * np.exp(-t * 9) * 0.6 + roll * 2.2; return x / np.abs(x).max() * 0.9
def shimmer(d=2.5):
    t = t_arr(d); x = sum(np.sin(2 * np.pi * f * t + i) * np.exp(-t * (1.2 + i * 0.3)) for i, f in enumerate([1318, 1975, 2637, 3520, 4186, 5274]))
    return x * env_ar(len(t), 0.25, 0.5) * 0.12
def impact(d=4.0):
    t = t_arr(d); sub = np.sin(2 * np.pi * np.cumsum(38 + 90 * np.exp(-t * 12)) / SR) * np.exp(-t * 1.0)
    return np.tanh((sub * 1.6 + lp(noise(d), 5000) * np.exp(-t * 3.0) * 0.8) * 1.4) * 0.95
def boom(d=2.5):
    t = t_arr(d); return np.tanh(np.sin(2 * np.pi * np.cumsum(45 + 60 * np.exp(-t * 15)) / SR) * np.exp(-t * 2.2) * 2) * 0.8
def water(d):
    t = t_arr(d); x = bp(noise(d), 400, 3500, 2) * 0.5 + lp(noise(d), 300) * 0.6
    b = np.zeros_like(t)
    for _ in range(int(d * 14)):
        s = int(rng.uniform(0, max(0.01, d - 0.1)) * SR); tt = t_arr(0.06); f = rng.uniform(600, 1600)
        seg = np.sin(2 * np.pi * f * (1 + 2 * tt) * tt) * np.exp(-tt * 60) * 0.25; b[s:s + len(seg)] += seg[:len(b) - s]
    return (x * (0.75 + 0.25 * np.sin(2 * np.pi * 0.4 * t)) + b) * 0.3 * env_ar(len(t), 0.5, 1.0)
def sea(d):
    t = t_arr(d); swell = 0.55 + 0.45 * np.sin(2 * np.pi * t / 3.2) ** 2
    return (lp(noise(d), 700) * 0.7 + bp(noise(d), 1200, 6000) * 0.25 * swell) * swell * 0.45 * env_ar(len(t), 0.6, 1.2)
def splash(d=1.5):
    t = t_arr(d); return (bp(noise(d), 500, 6000) * np.exp(-t * 4) + lp(noise(d), 400) * np.exp(-t * 6)) * 0.6 * (1 - np.exp(-t * 80))
def bell(f=554, d=5.0):
    t = t_arr(d); x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * dc) for r, a, dc in
                          [(0.5, .5, .6), (1, 1, .9), (1.19, .6, 1.3), (1.56, .5, 1.6), (2.0, .45, 2), (2.74, .3, 2.6), (3.76, .2, 3.5)])
    return (x + hp(noise(d), 3000) * np.exp(-t * 60) * 0.3) * 0.25
def gong(d=6.0):
    t = t_arr(d); x = sum(np.sin(2 * np.pi * f * t * (1 + 0.002 * np.sin(2 * np.pi * 3 * t))) * np.exp(-t * dc) for f, dc in [(98, .5), (147, .7), (211, .9), (290, 1.2), (377, 1.5)])
    return x * (1 - np.exp(-t * 40)) * 0.25
def chime(d=2.0):
    x = np.zeros(int(SR * d))
    for i, f in enumerate([1760, 2217, 2637, 3322, 2637, 3520]):
        add_t = t_arr(d - i * 0.12); seg = np.sin(2 * np.pi * f * add_t) * np.exp(-add_t * 3) * 0.12
        s = int(i * 0.12 * SR); x[s:s + len(seg)] += seg
    return x
def braam(d=3.5):
    t = t_arr(d); x = np.zeros_like(t)
    for f, a in [(SA / 4, 1.0), (SA / 4 * 1.006, 0.8), (SA / 2, 0.6), (SA / 2 * 0.994, 0.5), (SA * 0.75 / 2, 0.4)]:
        ph = 2 * np.pi * f * t; x += a * (2 * ((ph / (2 * np.pi)) % 1) - 1)
    k = np.exp(-t * 1.6); y = lp(x, 1900) * k + lp(x, 320) * (1 - k)
    return np.tanh(y * 1.4) * env_ar(len(t), 0.04, 1.6) * 0.5
def hit(d=2.5):
    t = t_arr(d); f = 48 * (1 + 2.2 * np.exp(-t * 22))
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.2)
    return np.tanh((body * 1.2 + lp(noise(d), 1500) * np.exp(-t * 30) * 0.6 + rumble(d, 60) * np.exp(-t * 1.2) * 0.8) * 1.8) * 0.9
def strings(d, f0=SA):
    t = t_arr(d); x = np.zeros_like(t)
    for f, a in [(f0 / 2, 1.0), (f0 * 0.75, 0.55), (f0, 0.7), (f0 * 1.5, 0.4), (f0 * 2, 0.25)]:
        for det in (-0.004, 0.0, 0.0045):
            ph = 2 * np.pi * f * (1 + det) * t + 0.4 * np.sin(2 * np.pi * 0.15 * t + f)
            x += a * (2 * ((ph / (2 * np.pi)) % 1) - 1)
    x = lp(x, 1400) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.11 * t))
    return x / 14
def hiss(d=1.6): return hp(noise(d), 3000) * env_ar(int(SR * d), 0.4, 0.8) * 0.2
def riser(d):
    t = t_arr(d); x = np.sin(2 * np.pi * np.cumsum(SA * (1 + t / d)) / SR) * (t / d) ** 2 + bp(noise(d), 800, 6000) * (t / d) ** 3 * 0.4
    return x * 0.5
def fire(d):
    t = t_arr(d); x = lp(noise(d), 900) * 0.5
    for _ in range(int(d * 25)):
        s = int(rng.uniform(0, max(0.01, d - 0.02)) * SR); seg = hp(rng.standard_normal(200), 2000) * np.exp(-np.arange(200) / 30) * rng.uniform(0.3, 1)
        x[s:s + 200] += seg[:len(x) - s]
    return x * 0.35 * env_ar(len(t), 0.5, 1.0)
def whoosh(d=1.2):
    t = t_arr(d); e = np.sin(np.pi * t / d) ** 2
    return bp(noise(d), 300, 3000) * e * 0.6
def conch(d=3.0):
    t = t_arr(d); f = 233 * (1 + 0.01 * np.sin(2 * np.pi * 5 * t)) * (1 - 0.03 * np.exp(-t * 3))
    ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(h * ph) / h ** 0.8 for h in range(1, 10))
    return lp(x, 2500) * env_ar(len(t), 0.4, 0.8) * 0.18 + bp(noise(d), 800, 3000) * 0.03 * env_ar(len(t), .4, .8)
def crack(d=2.0):
    t = t_arr(d); return np.tanh((hp(noise(d), 200) * np.exp(-t * 14) * 1.5 + rumble(d, 120) * np.exp(-t * 1.5)) * 1.3) * 0.8
def moo(d=1.8):
    t = t_arr(d); f = 120 + 50 * np.sin(np.pi * t / d); ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(h * ph) / h for h in range(1, 14)); x = bp(x, 200, 1600)
    return x * env_ar(len(t), 0.25, 0.6) * 0.25
def heartbeat(d):
    x = np.zeros(int(SR * d))
    for k in np.arange(0, d - 0.4, 0.85):
        for off, g in ((0, 1), (0.22, 0.7)):
            tt = t_arr(0.25); seg = np.sin(2 * np.pi * 50 * tt) * np.exp(-tt * 18) * g
            s = int((k + off) * SR); x[s:s + len(seg)] += seg[:len(x) - s]
    return x * 0.9

def rain(d=8.0):
    d = d or 8.0; t = t_arr(d)
    hiss_ = bp(noise(d), 900, 7000) * 0.22
    drops = (rng.random(len(t)) < 0.0035) * rng.standard_normal(len(t))
    drops = bp(drops, 1500, 6000) * 1.5
    return (hiss_ + drops + lp(noise(d), 300) * 0.15) * env_ar(len(t), 0.8, 1.5)

SFX = dict(rain=rain, boom=lambda d: boom(), wind=wind, rumble=rumble, thunder=lambda d: thunder(d or 3.5),
           shimmer=lambda d: shimmer(d or 2.5), impact=lambda d: impact(), water=water, bell=lambda d: bell(),
           hiss=lambda d: hiss(d or 1.6), riser=riser, splash=lambda d: splash(), fire=fire,
           whoosh=lambda d: whoosh(d or 1.2), chime=lambda d: chime(), conch=lambda d: conch(d or 3.0),
           crack=lambda d: crack(), braam=lambda d: braam(d or 3.5), hit=lambda d: hit(), sea=sea, moo=lambda d: moo(), heartbeat=heartbeat, gong=lambda d: gong())

def flute_note(f, d):
    t = t_arr(d); fm = f * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.35, 0, 1))
    ph = 2 * np.pi * np.cumsum(fm) / SR
    x = np.sin(ph) + 0.25 * np.sin(2 * ph) + 0.08 * np.sin(3 * ph) + bp(noise(d), f * 0.9, f * 4) * 0.08
    return x * env_ar(len(t), 0.08, min(0.25, d * 0.4)) * 0.18
DEG = {"S": 0, "r": 1, "R": 2, "g": 3, "G": 4, "m": 5, "M": 6, "P": 7, "d": 8, "D": 9, "n": 10, "N": 11, "S'": 12, "R'": 14, "G'": 16, ".D": -3, ".P": -5}
PHRASES = {
    "bhupali_a": [("G", .5), ("P", .5), ("D", 1.0), ("P", .5), ("G", .5), ("R", 1.0), ("S", 1.2), ("-", .3), ("G", .4), ("P", .4), ("D", .4), ("S'", 1.2), ("D", .5), ("P", 1.4)],
    "bhupali_b": [("S'", .6), ("D", .4), ("P", .6), ("G", .5), ("P", .5), ("D", .8), ("P", .4), ("G", .4), ("R", .6), ("S", 1.6)],
    "end": [("S'", .8), ("D", .5), ("P", .7), ("G", .6), ("R", .6), ("S", 2.0)],
    "sad": [("S", .6), ("r", .6), ("g", 1.0), ("r", .5), ("S", .8), ("-", .3), (".D", .6), ("S", .6), ("r", .5), ("g", .5), ("m", 1.0), ("g", .6), ("r", .6), ("S", 1.4)],
    "mystic": [("S", 1.2), ("-", .4), ("P", 1.0), ("m", .8), ("g", 1.2), ("-", .5), ("r", .8), ("S", 2.0)],
}
def flute(at, name, gain):
    t = at
    for n, d in PHRASES[name]:
        if n != "-": add("m", flute_note(SA * 4 * 2 ** (DEG[n] / 12), d * 1.05), t, gain, 0.15)
        t += d

# ------------------------------------------------------------------ score
tt = np.arange(N) / SR
env = [[tm(a), b] for a, b in AU.get("drone", [[0, 0.5], [1, 0.8], [DUR, 0.8]])]
add("m", (strings(DUR) * 1.6 if AU.get("pad") == "cine" else drone(DUR)) * np.interp(tt, [p[0] for p in env], [p[1] for p in env]), 0, 0.55)
if "bright" in AU:
    _b = AU["bright"]
    for k in range(0, len(_b) - 1, 2):
        b0, b1 = tm(_b[k]), tm(_b[k + 1]); add("m", drone(b1 - b0, SA * 2, 1.6) * env_ar(int(SR * (b1 - b0)), 2, 2), b0, 0.25, -0.3)
for t0, t1, style, g in AU.get("drums", []):
    t0, t1 = tm(t0), tm(t1)
    if style == "slow":
        for i, at in enumerate(np.arange(t0, t1, 0.95)): add("m", dhol(1.5 if i % 2 == 0 else 1.0), at, 0.75 * g)
    elif style == "mid":
        for i, at in enumerate(np.arange(t0, t1, 0.6)): add("m", dhol(1.2) if i % 4 == 0 else tak(), at, 0.6 * g)
    elif style == "light":
        for i, at in enumerate(np.arange(t0, t1, 0.5)): add("m", dhol(0.9) if i % 4 == 0 else tak(), at, (0.45 if i % 4 == 0 else 0.35) * g)
    elif style == "march":
        for i, at in enumerate(np.arange(t0, t1, 0.45)): add("m", dhol(1.1) if i % 2 == 0 else tak(), at, 0.55 * g)
    elif style == "accel":
        at, step = t0, 0.42
        while at < t1:
            add("m", dhol(1.1), at, 0.6 * g); add("m", tak(), at + step / 2, 0.55 * g); at += step; step = max(0.16, step * 0.955)
    elif style == "heart":
        add("s", heartbeat(t1 - t0), t0, g)
for at, name, g in AU.get("flute", []): flute(tm(at), name, g)
for c in AU.get("sfx", []):
    at, name, g = tm(c[0]), c[1], c[2]; pan = c[3] if len(c) > 3 else 0.0; d = c[4] if len(c) > 4 else 0
    add("s", SFX[name](d), at, g, pan)

# ------------------------------------------------------------------ voices + duck + master
tim = json.load(open(os.path.join(EP, "assets", "timings.json"), encoding="utf-8"))
V = np.zeros(N)
for ln in tim["lines"]:
    sr, x = wavfile.read(os.path.join(EP, ln["file"]))
    x = x.astype(np.float64) / 32768.0 if x.dtype == np.int16 else x.astype(np.float64)
    if x.ndim > 1: x = x.mean(axis=1)
    s = int(ln["start"] * SR); e = min(N, s + len(x)); V[s:e] += x[: e - s]
V = V / (np.abs(V).max() + 1e-9) * 0.9
act = lp(np.abs(V), 6, 2)
dm, ds = 1 - 0.6 * np.clip(act / 0.05, 0, 1), 1 - 0.4 * np.clip(act / 0.05, 0, 1)
def norm(a, b, k):
    p = max(np.abs(a).max(), np.abs(b).max(), 1e-9); return a / p * k, b / p * k
L, R = norm(L, R, 0.45); SL, SRr = norm(SL, SRr, 0.75)
fade = np.ones(N); nf = int(1.4 * SR); fade[-nf:] = np.linspace(1, 0, nf) ** 1.5
out = np.stack([(L * dm + SL * ds + V) * fade, (R * dm + SRr * ds + V) * fade], axis=1)
out = np.tanh(out * 1.1) / np.tanh(1.1)
tmp = os.path.join(EP, "assets", "audio", "mix_raw.wav"); dst = os.path.join(EP, "assets", "audio", "mix.wav")
wavfile.write(tmp, SR, (out * 32000).astype(np.int16))
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", tmp, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", str(SR), "-t", f"{DUR:.3f}", dst], check=True)
os.remove(tmp); print("mix ->", dst)
