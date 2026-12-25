"""voice + soft pencil, page turns, timer ticks, answer bell and a quiet music bed -> work/mix.wav (48 kHz stereo)"""
import json, pathlib, wave
import numpy as np
from scipy.signal import butter, sosfilt
import sys, os; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import vconf
ROOT = vconf.ROOT; PART = int(os.environ.get('PART', '1')); TL = json.loads((ROOT / f'work/tl{PART}.json').read_text()); SR = 48000; n = int(TL['dur'] * SR) + SR
voice = np.zeros(n, np.float32); fx = np.zeros(n, np.float32); rng = np.random.default_rng(3); tt = lambda d: np.arange(int(d * SR)) / SR
def load(k):
    with wave.open(str(ROOT / f'assets/voice/{k}.wav')) as w: return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
def put(b, at, x, g=1.): i = int(at * SR); x = x[:max(0, n - i)]; b[i:i + len(x)] += (x * g).astype(np.float32)
bp = lambda x, a, b: sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
scr = bp(rng.normal(0, 1, 40 * SR), 1800, 6500); scr /= np.abs(scr).max()
def pencil(d):
    x = tt(d); i = rng.integers(0, len(scr) - len(x) - 1); st = np.abs(np.sin(np.pi * (x * 6.3 + .35 * np.sin(x * 5)))) ** 1.6 * (.6 + .4 * np.sin(x * 2.1 + rng.random() * 6)); e = np.minimum(1, np.minimum(x, d - x) / .05); return scr[i:i + len(x)] * st * e
def page():
    d = .62; x = tt(d); w = bp(rng.normal(0, 1, len(x)), 500, 5200); w /= np.abs(w).max(); return w * (np.exp(-((x - .16) / .09) ** 2) + .8 * np.exp(-((x - .40) / .07) ** 2)) * (.7 + .3 * np.sin(x * 190))
tone = lambda f, d, dec: np.sin(2 * np.pi * f * tt(d)) * np.exp(-dec * tt(d)); tick = tone(1500, .09, 55) + .4 * tone(2900, .09, 80); bell = sum(tone(f, 1.5, 3.2) for f in (784, 988, 1319)) / 3
for P in TL['pages']:
    T = P['start']
    if P['start'] > 0: put(fx, T + .05, page(), .34)
    for t, k in P['voice']: put(voice, T + t, load(k))
    for t, d, i in P['events']: put(fx, T + t, pencil(max(.3, d)), .075)
    for t, d in P['timers']:
        for k in range(d): put(fx, T + t + k, tick, .16 if d - k > 2 else .24)
        pass
    for m in P['marks']: put(fx, T + m[0] - .12, bell, .16)
# voice level: even loudness between clips
r = np.sqrt(np.mean(voice[np.abs(voice) > .02] ** 2)); voice *= .185 / r; voice = np.tanh(voice * 1.15) / 1.15
# music: slow warm chords, 32 s loop
L = 32 * SR; loop = np.zeros(L + 6 * SR); ch = [(146.83, 220, 277.18, 329.63), (123.47, 185, 293.66, 369.99), (98, 196, 246.94, 293.66), (110, 164.81, 277.18, 329.63)]
for k, c in enumerate(ch):
    x = tt(12); e = np.minimum(1, x / 2.5) * np.minimum(1, (12 - x) / 4.5); pad = sum(np.sin(2 * np.pi * f * x) + .45 * np.sin(2 * np.pi * f * 1.0025 * x + 1) for f in c) * e * .16; i = k * 8 * SR; loop[i:i + len(pad)] += pad[:len(loop) - i]
    for q in range(8):
        f = c[[0, 2, 3, 1, 2, 3, 1, 2][q]] * 2; z = (tone(f, 2.2, 2.6) + .3 * tone(2 * f, 2.2, 4)) * np.minimum(1, tt(2.2) / .008) * (.12 if q % 2 else .17); i = int((k * 8 + q) * SR); loop[i:i + len(z)] += z[:len(loop) - i]
loop[:6 * SR] += loop[L:]; loop = loop[:L] / np.abs(loop[:L]).max(); music = np.tile(loop.astype(np.float32), n // L + 1)[:n]
act = (np.abs(voice) > .01).astype(np.float32); w = int(.5 * SR); c = np.concatenate([[0], np.cumsum(act, dtype=np.float64)]); i = np.arange(n); a = (c[np.minimum(i + w, n)] - c[np.maximum(i - w, 0)]) / (2 * w)
g = .075 - .045 * np.clip(a * 2.5, 0, 1).astype(np.float32); end = int(TL['dur'] * SR); g[:2 * SR] *= np.linspace(0, 1, 2 * SR); g[end - 3 * SR:end] *= np.linspace(1, 0, 3 * SR)
m = (voice + fx + music * g)[:end]; m /= max(1, np.abs(m).max() / .97); q = (m * 32767).astype(np.int16)
with wave.open(str(ROOT / f'work/mix{PART}.wav'), 'wb') as f: f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(np.repeat(q[:, None], 2, 1).tobytes())
print('mix', round(end / SR, 1), 's  peak', round(float(np.abs(m).max()), 2), 'voice rms', round(float(np.sqrt(np.mean(voice[np.abs(voice) > .02] ** 2))), 3))
