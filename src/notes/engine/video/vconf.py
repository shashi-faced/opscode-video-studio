# -*- coding: utf-8 -*-
"""Everything the lecture-video scripts share: where files go, the narration, the parts, the chapters and the end pages.

STUDY_PROJECT/video.json (written by the notes_video tool):
  {"parts": [[1, 2, 3, ...], ...] | null (= worked out from the voice lengths), "max_minutes": 15,
   "voice": {"speaker": "shreya", "model": "bulbul:v3", "pace": 1.08, "lang": "hi-IN"},
   "outro": {"contact_title", "contact_text", "phone", "say_contact", "subscribe"}, "channel": "..."}
Narration: each page of notes.json may carry "say": [[blocks, text], ...]; blocks are unit ids (L1 R2 F0 T I3, ranges L1-5);
["?", ""] is a 3 s pause. Pages without "say" read their own text aloud, block by block.
"""
import json, os, re, sys, pathlib
ENGINE = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ENGINE)); sys.dont_write_bytecode = True
import spec
from spec import PAGES as NOTE_PAGES, LBL, META, PROJECT, LANG

ROOT = pathlib.Path(PROJECT) / 'video'; (ROOT / 'work').mkdir(parents=True, exist_ok=True)
CFG = json.loads((pathlib.Path(PROJECT) / 'video.json').read_text()) if (pathlib.Path(PROJECT) / 'video.json').exists() else {}
HI = LANG.startswith('hi')
VOICE = dict(speaker='shreya' if HI else 'anushka', model='bulbul:v3', pace=1.08, lang='hi-IN' if HI else 'en-IN'); VOICE.update(CFG.get('voice', {}))
CHANNEL = CFG.get('channel') or META['brand']
NOTES = len(NOTE_PAGES)
MCQ = [q for p in NOTE_PAGES if p['type'] == 'mcq' for q in p['qs']]       # in page order, letters as printed
SPEAK = spec.SPEC.get('speak', {})                                         # written form -> spoken form (questions, answers, notes)

T = dict(intro='शुरुआत' if HI else 'Introduction', thanks='धन्यवाद' if HI else 'Thank you', quiz='{n} MCQ' if HI else '{n} MCQ quiz',
         part='भाग' if HI else 'Part', done='भाग {k} पूरा!' if HI else 'Part {k} done!', title='मेहनत करते रहो, सफलता पक्की है' if HI else 'Keep going, you are doing great',
         your_turn='अब तुम्हारी बारी' if HI else 'Your turn', score='अपना स्कोर [r कमेंट] में लिखो।' if HI else 'Write your score in the [r comments].',
         like='वीडियो को [r लाइक] करो और दोस्तों को [r शेयर] करो।' if HI else '[r Like] the video and [r share] it with friends.',
         sub='चैनल को [r सब्सक्राइब] करो, अगला भाग छूटे नहीं।' if HI else '[r Subscribe] so you do not miss the next part.',
         revise='एक बार और दोहराओ' if HI else 'Revise once more', next='भाग {k} में' if HI else 'In part {k}', watch='आगे यह देखो' if HI else 'Watch next',
         notes_q='पूरे नोट्स चाहिए?' if HI else 'Want the full notes?', notes_n='हैंडरिटन नोट्स PDF' if HI else 'Handwritten notes PDF',
         notes_t='ऐसे ही [r पूरे हैंडरिटन नोट्स] खरीदने के लिए हमसे संपर्क करें।' if HI else 'To buy the [r complete handwritten notes] like these, contact us.',
         mobile='मोबाइल' if HI else 'Mobile', last='सबसे ज़रूरी' if HI else 'Most important',
         last_t='कल सुबह एक बार [r बिना देखे] सब क्रम से लिखो। जो छूटे, वही दोबारा पढ़ो।' if HI else 'Tomorrow morning write it all once [r without looking]. Read again what you missed.',
         ask='अगला टॉपिक कौन-सा चाहिए? कमेंट में बताओ!' if HI else 'Which topic next? Tell us in the comments!')

# ---------------------------------------------------------------- chapters (one name per notes page that starts one)
def chapter_of(i, p):
    if p.get('chapter'): return p['chapter']
    if p['type'] == 'hero': return p.get('act', '')
    if p['type'] == 'mcq': return f"{T['quiz'].format(n=len(p['qs']))}"
    if p['type'] in ('std', 'table', 'tricks', 'final', 'timeline') and p.get('title') and p['type'] != 'std': return p['title']
    return None

# ---------------------------------------------------------------- parts
def default_parts(voices=None):
    """parts as given, else one video, else (with voice lengths) consecutive pages grouped under max_minutes, MCQ pages shared out"""
    if CFG.get('parts'): return [list(map(int, x)) for x in CFG['parts']]
    body = [i for i, p in enumerate(NOTE_PAGES, 1) if p['type'] not in ('mcq', 'answers')]
    quiz = [i for i, p in enumerate(NOTE_PAGES, 1) if p['type'] == 'mcq']
    if not voices: return [sorted(body + quiz)]
    lim = float(CFG.get('max_minutes', 15)) * 60 * .93
    def sec(i):
        p = NOTE_PAGES[i - 1]; s = sum(v[0] + .4 for k, v in voices.items() if k.startswith(f'p{i:02d}_')) + 2.5
        if p['type'] == 'mcq': s += sum(voices.get(f'q{p["start"]+j:02d}_q', [3])[0] + voices.get(f'q{p["start"]+j:02d}_a', [6])[0] + 6.6 for j in range(len(p['qs'])))
        return s
    total = sum(sec(i) for i in body + quiz) + 40
    k = max(1, -(-int(total) // int(lim)))
    while True:
        qs = [quiz[j * len(quiz) // k:(j + 1) * len(quiz) // k] for j in range(k)]
        tail = [i for i in body if NOTE_PAGES[i - 1]['type'] in ('tricks', 'final', 'table')][-3:]
        main = [i for i in body if i not in tail]; target = (sum(sec(i) for i in main)) / k; parts, cur, acc = [], [], 0
        for i in main:
            if cur and acc + sec(i) > target * 1.08 and len(parts) < k - 1 and NOTE_PAGES[i - 1]['type'] == 'hero' or (cur and acc + sec(i) > target * 1.3 and len(parts) < k - 1):
                parts.append(cur); cur, acc = [], 0
            cur.append(i); acc += sec(i)
        parts.append(cur)
        while len(parts) < k: parts.append([])
        parts[-1] += tail
        parts = [sorted(a + b) for a, b in zip(parts, qs)]
        if all(sum(sec(i) for i in a) + 40 <= lim for a in parts) or k >= 12: return [a for a in parts if a]
        k += 1

# ---------------------------------------------------------------- end page of every part (video only)
def outro(k, nparts, parts):
    o = CFG.get('outro', {})
    nx = None
    if k < nparts:
        nxt = [NOTE_PAGES[i - 1] for i in parts[k] if i <= NOTES and NOTE_PAGES[i - 1]['type'] == 'hero'][:3]
        names = [h.get('act', '') for h in nxt] or [c for c in (chapter_of(i, NOTE_PAGES[i - 1]) for i in parts[k] if i <= NOTES) if c][:3]
        nx = (T['next'].format(k=k + 1), names[:3])
    heroes = [NOTE_PAGES[i - 1] for i in parts[k - 1] if i <= NOTES and NOTE_PAGES[i - 1]['type'] == 'hero']
    rev = ', '.join(h.get('act', '') for h in heroes[:3]) or META['title']
    left = [['h', T['your_turn'], 'pink'], ['n', [T['score'], T['like'], T['sub']], 1], ['h', T['revise'], 'cyan'], ['c', [f'[r {rev}]']]]
    if nx: left += [['h', nx[0], 'green'], ['b', [f'[r {x}]' for x in nx[1]]]]
    else: left += [['note', T['last'], T['last_t'], 'yellow'], ['box', T['ask'], 'red']]
    right = []
    if o.get('phone') or o.get('contact_text'):
        right += [['h', o.get('contact_title', T['notes_q']), 'yellow'], ['note', T['notes_n'], o.get('contact_text', T['notes_t']), 'yellow']]
        if o.get('phone'): right.append(['box', f"{T['mobile']}: {o['phone']}", 'red'])
    right.append(['h', T['watch'], 'violet'])
    return dict(type='std', tag=T['done'].format(k=k) if nparts > 1 else T['thanks'], title=T['title'], accent='green', left=left, right=right, chapter=T['thanks'])

def _spell_phone(ph):
    d = 'शून्य एक दो तीन चार पाँच छह सात आठ नौ'.split() if HI else 'zero one two three four five six seven eight nine'.split()
    groups = [g for g in re.split(r'\s+', ph.strip()) if g]
    return ', '.join(' '.join(d[int(c)] for c in g if c.isdigit()) for g in groups)

def outro_say(k, nparts, page):
    o = CFG.get('outro', {}); s = []
    s.append(('T L1 L2 L3 L4', (f'भाग {k} पूरा! ' if nparts > 1 else 'वीडियो पूरा! ') + 'अपना स्कोर कमेंट में लिखिए। वीडियो अच्छा लगा हो, तो लाइक और शेयर कीजिए।' if HI else
              (f'Part {k} is done! ' if nparts > 1 else 'That is the end! ') + 'Write your score in the comments, and like and share the video.'))
    if o.get('phone') or o.get('contact_text'):
        s.append(('R1 R2', o.get('say_contact') or ('और एक ख़ास बात। अगर आपको ऐसे ही सुंदर, साफ़ और पूरे हैंडरिटन नोट्स चाहिए, तो पूरे नोट्स की PDF ख़रीदने के लिए हमसे ज़रूर संपर्क करें।' if HI else
                                                  'And one more thing. If you want the complete handwritten notes like these, contact us to buy the full PDF.')))
        if o.get('phone'):
            sp = _spell_phone(o['phone'])
            s.append(('R3', f'हमारा मोबाइल नंबर है, {sp}। एक बार फिर, {sp}। नंबर स्क्रीन पर लिखा है।' if HI else f'Our mobile number is {sp}. Once again, {sp}. The number is on the screen.'))
    s.append(('L5 L6', o.get('subscribe') or (f'और हाँ, {CHANNEL} चैनल को सब्सक्राइब ज़रूर कीजिए, और बेल आइकन दबाइए। एक बार दोहरा लीजिए।' if HI else f'And do subscribe to {CHANNEL} and press the bell icon. Let us revise once.')))
    # the next-part list holds as many lines as it has names (1 to 3), so the ids follow the page
    nxt = page['left'][-1][1] if k < nparts and page['left'][-1][0] == 'b' else []
    rest = ' '.join(f'L{j}' for j in range(7, 8 + len(nxt))) if k < nparts else 'L7 L8'
    last = f'R{len(page["right"])}'
    s.append((f'{rest} {last}', ((f'भाग {k + 1} में हम पढ़ेंगे, ' + ', '.join(_plain(x) for x in nxt) + '। अगला भाग स्क्रीन पर है, ज़रूर देखिए।') if k < nparts and nxt else 'अगला भाग स्क्रीन पर है, ज़रूर देखिए।' if k < nparts else 'अगला टॉपिक कौन-सा चाहिए, कमेंट में बताइए। मेहनत करते रहिए, परीक्षा के लिए शुभकामनाएँ!') if HI else
              ((f'In part {k + 1} we study ' + ', '.join(_plain(x) for x in nxt) + '. The next part is on the screen, do watch it.') if k < nparts and nxt else 'The next part is on the screen, do watch it.' if k < nparts else 'Tell us in the comments which topic you want next. Keep working hard, all the best!')))
    return s

def _voices():
    f = ROOT / 'work/voices.json'
    return json.loads(f.read_text()) if f.exists() else None

PARTS_LIST = default_parts(_voices())
NPARTS = len(PARTS_LIST)
OUTROS = [outro(k, NPARTS, PARTS_LIST) for k in range(1, NPARTS + 1)]
PAGES = NOTE_PAGES + OUTROS                                              # what layers.py renders
PARTS = {k: PARTS_LIST[k - 1] + [NOTES + k] for k in range(1, NPARTS + 1)}

# ---------------------------------------------------------------- narration
def _plain(t): return re.sub(r'\[[rhukgb] ([^\]]*)\]', r'\1', t).replace('\n', ' ').strip()
def _auto(i):
    """a page with no "say": read each block's text in order (unit ids come from layers.py)"""
    f = ROOT / f'work/pages/u{i:02d}.json'
    if not f.exists(): return []
    d = json.loads(f.read_text()); out = []
    for u in d['units']:
        if u['id'] == 'T' or u['id'].endswith('h') or u['kind'] in ('img', 'flow'): continue
        txt = ' '.join(l[4] for l in u.get('lines', [])).strip()
        if txt: out.append((u['id'], txt))
    if d['type'] == 'hero' and NOTE_PAGES[i - 1].get('act'): out.insert(0, ('T', NOTE_PAGES[i - 1]['act']))
    return out

def _cards(p):
    """pages drawn as cards (cover, index, timeline, tricks, final): speak their items"""
    t, it = p['type'], p.get('items', [])
    if t == 'cover':
        what = ', '.join(_plain(x) for x in META['cover_list'][:5])
        return [('', (f'नमस्कार! {CHANNEL} में आपका स्वागत है। आज हम पढ़ेंगे, {_plain(META["title"])}, {_plain(META["subtitle"])}। ' + (f'इन नोट्स में है, {what}। ' if what else '') + 'तो चलिए, शुरू करते हैं।') if HI else
                     (f'Hello and welcome to {CHANNEL}! Today: {_plain(META["title"])}, {_plain(META["subtitle"])}. ' + (f'Inside: {what}. ' if what else '') + "Let's begin."))]
    if t == 'index':
        names = ', '.join(_plain(x[1]) for x in it[:8])
        return [('T', ('पहले देख लेते हैं, आज क्या-क्या पढ़ेंगे।' if HI else "First, here is what we will cover.")),
                (' '.join(f'I{k}' for k in range(1, len(it) + 2)), (f'हम पढ़ेंगे, {names}। और आख़िर में अभ्यास प्रश्न।' if HI else f'We will study {names}, and finish with practice questions.'))]
    if t == 'timeline':
        out = [('T', ('अब पूरी कहानी एक नज़र में, टाइमलाइन से।' if HI else 'Now the whole story at a glance.'))]
        return out + [(f'I{k}', f'{_plain(x[0])}, {_plain(x[1])}। {_plain(x[2])}।' if HI else f'{_plain(x[0])}: {_plain(x[1])}. {_plain(x[2])}.') for k, x in enumerate(it, 1)]
    if t == 'tricks':
        out = [('T', ('अब याद रखने की कुछ आसान ट्रिक्स।' if HI else 'Now some easy memory tricks.'))]
        return out + [(f'I{k}', f'{_plain(x[0])}। ' + '। '.join(_plain(l) for l in str(x[1]).split('\n')) + ('।' if HI else '.')) for k, x in enumerate(it, 1)]
    if t == 'final':
        out = [('T', ('और अब, आख़िरी पाँच मिनट का रिवीज़न।' if HI else 'And now, the last five minute revision.'))]
        return out + [(f'I{k}', f'{_plain(x[0])}, ' + ', '.join(_plain(l) for l in x[1]) + ('।' if HI else '.')) for k, x in enumerate(it, 1)]
    return None

def narration():
    N = {}
    for i, p in enumerate(NOTE_PAGES, 1):
        if p['type'] == 'answers': continue
        if p.get('say'): N[i] = [(b, t) for b, t in p['say']]
        elif _cards(p) is not None: N[i] = _cards(p)
        elif p['type'] == 'mcq':
            n = len(p['qs']); N[i] = [('', f'अब आपकी बारी! ये रहे {n} सवाल। हर सवाल के बाद 5 सेकंड मिलेंगे। जवाब कॉपी में लिखिए, और अपना स्कोर गिनते जाइए।' if HI else
                                         f'Now it is your turn! Here are {n} questions. You get 5 seconds after each one. Write your answers down and count your score.')]
        else: N[i] = _auto(i)
    for k in range(1, NPARTS + 1): N[NOTES + k] = outro_say(k, NPARTS, OUTROS[k - 1])
    return N

def chapters():
    CH = {}
    for k, pp in PARTS.items():
        first = True
        for i in pp:
            if i > NOTES: CH[i] = T['thanks']; continue
            c = chapter_of(i, NOTE_PAGES[i - 1])
            if NOTE_PAGES[i - 1]['type'] == 'mcq' and NPARTS > 1: c = f"{T['part']} {k}: {c}"
            if first: CH[i] = c or T['intro']; first = False
            elif c: CH[i] = c
    return CH

def strip_marks():
    """labels on the bottom strip: one per hero page (its year if it has one)"""
    out = []
    for i, p in enumerate(NOTE_PAGES, 1):
        if p['type'] != 'hero': continue
        lab = p.get('strip') or next((s for s in reversed(p.get('scroll', [])) if re.fullmatch(r'\d{3,4}', str(s))), None) or (re.findall(r'\d{4}', p.get('act', '')) or [str(p['no'])])[-1]
        out.append((str(lab), i))
    return out[:9]

def out_dir(k): d = ROOT / 'output' / (f'part{k}' if NPARTS > 1 else 'video'); d.mkdir(parents=True, exist_ok=True); return d
