"""Reuse voices another episode already paid for: reuse.py <this_ep> <other_ep> [<other_ep> ...]
A line is reused when its spoken text and speaker are the same. The voice is copied in as this episode's
Sarvam cache file (the name voice.py looks for), so voice.py then makes no Sarvam call for it."""
import json, os, re, sys, glob, hashlib, shutil
EP = os.path.abspath(sys.argv[1]); VD = EP + "/assets/audio/voices"; os.makedirs(VD, exist_ok=True)
say = lambda t: re.sub(r"\{([^|]+)\|[^}]+\}", r"\1", t)
norm = lambda t: re.sub(r"\s+", " ", say(t)).strip()
SC = json.load(open(EP + "/script.json"))
have = {}
for other in sys.argv[2:]:
    other = os.path.abspath(os.path.expanduser(other)); f = other + "/script.json"
    if not os.path.exists(f): continue
    O = json.load(open(f)); OV = other + "/assets/audio/voices"
    cast = O.get("cast", {})
    for l in O.get("lines", []):
        c = cast.get(l.get("who"), {}); sp = c.get("speaker") or c.get("sv_speaker")
        oh = hashlib.md5(json.dumps([say(l["text"]), c], ensure_ascii=False).encode()).hexdigest()[:10]
        raw = f"{OV}/{l['id']}_{oh}.raw.wav"; done = f"{OV}/{l['id']}.wav"
        src = (raw, c) if os.path.exists(raw) else (done, None) if os.path.exists(done) else None
        if src: have.setdefault((norm(l["text"]), sp), src)
n = 0
for l in SC["lines"]:
    c = SC["cast"][l["who"]]; h = hashlib.md5(json.dumps([say(l["text"]), c], ensure_ascii=False).encode()).hexdigest()[:10]
    dst = f"{VD}/{l['id']}_{h}.raw.wav"
    if os.path.exists(dst): n += 1; continue
    s = have.get((norm(l["text"]), c.get("speaker")))
    if s and (s[1] is None or s[1].get("pace") == c.get("pace")):
        shutil.copyfile(s[0], dst); n += 1
print(json.dumps({"reused_or_cached": n, "lines": len(SC["lines"])}))
