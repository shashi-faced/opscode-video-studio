# -*- coding: utf-8 -*-
"""narration -> assets/voice/<key>.wav (Sarvam bulbul:v3 shreya) + work/voices.json {key:[seconds, spoken text]}.  Only changed lines are made again."""
import os, json, re, subprocess, pathlib, sys, hashlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent)); sys.dont_write_bytecode = True
import vconf
from vconf import ROOT, MCQ, SPEAK, VOICE, HI
N = vconf.narration()
SPEAKER, PACE, MODEL, LANGC = VOICE['speaker'], float(VOICE['pace']), VOICE['model'], VOICE['lang']
def sarvam_key():
    """the key the user saved in Opscode (this agent first, then Video Studio), else OPSCODE_SARVAM_KEY"""
    if os.environ.get('OPSCODE_SARVAM_KEY'): return os.environ['OPSCODE_SARVAM_KEY'].strip()
    for f in ('~/.opscode/agents/study-notes/secrets.json', '~/.opscode/agents/video-studio/secrets.json'):
        try:
            k = json.load(open(os.path.expanduser(f))).get('sarvam', {}).get('apiKey', '')
            if k: return k.strip()
        except Exception: pass
    raise SystemExit('NO_SARVAM_KEY: save a Sarvam API key in Opscode (Agent Settings) first')
U = ('शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस '
 'तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास '
 'पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर '
 'सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी '
 'नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे').split()
assert len(U) == 100
def num(m):
    n = int(m[0])
    if n < 100: return U[n]
    if 1100 <= n < 2000: return U[n // 100] + ' सौ' + (' ' + U[n % 100] if n % 100 else '')
    if n < 1000: return U[n // 100] + ' सौ' + (' ' + U[n % 100] if n % 100 else '')
    return U[n // 1000] + ' हज़ार' + (' ' + num(re.match(r'\d+', str(n % 1000))) if n % 1000 else '')
def say(t):
    t = re.sub(r'\[[rhukgb] ([^\]]*)\]', r'\1', t).replace('"', '')
    return re.sub(r'\d+', num, t) if HI else t
def lines():
    out = {}
    for p, L in N.items():
        for k, (_, t) in enumerate(L):
            if t: out[f'p{p:02d}_{k:02d}'] = t
    for i, (q, op, an, ex) in enumerate(MCQ, 1):
        q2 = SPEAK.get(q, q); a = op[an]
        # the options are read after the question (video.json "read_options": false to leave them out)
        ops = ' '.join(f"{L}, {SPEAK.get(o, o)}{'।' if HI else '.'}" for L, o in zip(('ए बी सी डी'.split() if HI else 'ABCD'), op)) if vconf.CFG.get('read_options', True) else ''
        if HI:
            out[f'q{i:02d}_q'] = f'सवाल {i}। {q2}' + (f' {ops}' if ops else '')
            out[f'q{i:02d}_a'] = f"सही जवाब है, {'ए बी सी डी'.split()[an]}। {SPEAK.get(a, a)}। {SPEAK.get(ex, ex)}"
        else:
            out[f'q{i:02d}_q'] = f'Question {i}. {q2}' + (f' {ops}' if ops else '')
            out[f'q{i:02d}_a'] = f"The right answer is option {'ABCD'[an]}. {SPEAK.get(a, a)}. {SPEAK.get(ex, ex)}"
    return out
def sarvam(text, out):
    import urllib.request, urllib.error, base64, time
    KEY = sarvam_key()
    body = json.dumps(dict(text=text, target_language_code=LANGC, model=MODEL, speaker=SPEAKER, pace=PACE, temperature=0.6, speech_sample_rate=48000)).encode()
    for a in range(6):
        try:
            r = urllib.request.Request('https://api.sarvam.ai/text-to-speech', data=body, headers={'api-subscription-key': KEY, 'Content-Type': 'application/json'})
            with urllib.request.urlopen(r, timeout=180) as f: open(out, 'wb').write(base64.b64decode(json.load(f)['audios'][0])); return
        except urllib.error.HTTPError as e:
            m = e.read().decode(errors='replace')[:300]
            if e.code < 500 and e.code != 429: raise RuntimeError(f'{e.code} {m}')
        except urllib.error.URLError as e: print(e)
        time.sleep(3 * (a + 1))
    raise RuntimeError('sarvam failed')
def main():
    from concurrent.futures import ThreadPoolExecutor
    V = ROOT / 'assets/voice'; V.mkdir(parents=True, exist_ok=True); L = lines(); meta = ROOT / 'work/voices.json'; old = json.loads(meta.read_text()) if meta.exists() else {}
    new = [0]
    def one(kt):
        k, t = kt; s = say(t); h = hashlib.md5((SPEAKER + MODEL + LANGC + str(PACE) + s).encode()).hexdigest()[:10]; w = V / f'{k}.wav'
        if w.exists() and old.get(k, [0, 0, ''])[2] == h: return k, old[k]
        raw = V / f'{k}.raw.wav'; sarvam(s, raw)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(raw), '-af', 'silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse,highpass=f=70', '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', str(w)], check=True)
        raw.unlink(); new[0] += 1
        return k, [round((w.stat().st_size - 44) / 96000, 3), t, h]
    only = set(sys.argv[1:])
    items = [(k, t) for k, t in L.items() if not only or k in only]
    with ThreadPoolExecutor(5) as ex: R = dict(ex.map(one, items))
    if only: R = {**old, **R}
    meta.write_text(json.dumps(R, ensure_ascii=False, indent=0))
    if not only:
        for f in V.glob('*.wav'):
            if f.stem not in R: f.unlink()
    print(len(R), 'lines,', new[0], 'new, speech', round(sum(v[0] for v in R.values()) / 60, 1), 'min; shortest', sorted((v[0], k) for k, v in R.items())[:3])
if __name__ == '__main__': main()
