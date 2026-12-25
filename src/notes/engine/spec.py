# -*- coding: utf-8 -*-
"""Reads a notes project (STUDY_PROJECT/notes.json) and gives the engine its pages.

notes.json = {"meta": {...}, "images": {key: prompt | [prompt, w, h]}, "pages": [...], "mcq": [[q, [a, b, c, d], answer, why], ...]}
Blocks are JSON arrays, the same shapes as the old Python helpers:
  ["h", text, colour]            heading pill        ["b", [lines]]  red arrows   ["n", [lines], start] numbers
  ["c", [lines]] blue ticks       ["x", [lines]] red crosses          ["p", text]  plain line
  ["note", title, text, colour]  sticky note          ["trick", text] or ["trick", title, text]   bulb box
  ["box", text]                   red framed line      ["img", key, w, h, caption]
  ["table", [col widths], [head], [[row], ...], font]   ["flow", height, [[id, x, y, w, h, text, colour]], [[from, to, label]]]
  ["fig", w, h, [draw commands], [[x, y, w, text, size, colour?, align?]], caption]   ["gap", lines]
Markup inside text: [r red] [h highlight] [u underline] [k bold] [g green] [b blue bold]
"""
import json, os, re

ENGINE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.abspath(os.environ.get('STUDY_PROJECT') or os.getcwd())
SPEC = json.load(open(os.path.join(PROJECT, 'notes.json'), encoding='utf-8'))

HI = dict(cover_top='हैंडरिटन नोट्स – परीक्षा स्पेशल', facts='परीक्षा के लिए तथ्य', page='पेज', trick='याद रखने की ट्रिक',
          mcq_tag='पहले ख़ुद हल करो', mcq_title='अभ्यास प्रश्न {a} से {b}', ans_tag='उत्तर कुंजी', ans_title='उत्तर और छोटी व्याख्या',
          index_title='विषय-सूची', table_foot='दायाँ कॉलम ढककर ख़ुद से पूछो, यही सबसे तेज़ रिवीज़न है!',
          final_line='मेहनत तुम्हारी, नोट्स हमारे। परीक्षा के लिए शुभकामनाएँ!', images_note='सभी चित्र समझाने के लिए बनाए गए काल्पनिक चित्र हैं।',
          legend=['[r लाल = सीधा सवाल बनता है]', 'नीला = समझने की बात', '[h पीला = कभी मत भूलना]', '[g बल्ब वाला डिब्बा = याद रखने की ट्रिक]'], legend_head='रंगों का मतलब:',
          practice='अभ्यास प्रश्न', with_answers='{n} MCQ, हल सहित')
EN = dict(cover_top='Handwritten Notes – Exam Special', facts='Facts for the exam', page='Page', trick='Memory trick',
          mcq_tag='Try it yourself', mcq_title='Practice questions {a} to {b}', ans_tag='Answer key', ans_title='Answers and short explanations',
          index_title='Contents', table_foot='Cover the right column and test yourself: the fastest revision!',
          final_line='Your hard work, our notes. All the best for the exam!', images_note='All pictures are imagined illustrations made to explain.',
          legend=['[r Red = a direct question]', 'Blue = understand this', '[h Yellow = never forget]', '[g Bulb box = memory trick]'], legend_head='Colours:',
          practice='Practice questions', with_answers='{n} MCQ with answers')

m = SPEC.get('meta', {})
LANG = m.get('language', 'hi')
LBL = dict(HI if LANG.startswith('hi') else EN); LBL.update(m.get('labels', {}))
META = dict(title=m.get('title', 'Study Notes'), subtitle=m.get('subtitle', ''), series=m.get('series') or m.get('title', 'Study Notes'),
            brand=m.get('brand', 'Study Notes'), exams=m.get('exams', ''), cover_list=m.get('cover_list', []), cover_sticky=m.get('cover_sticky', []),
            index_note=m.get('index_note', ''), language=LANG)
NAME = m.get('file_name') or (re.sub(r'[^A-Za-z0-9]+', '_', m.get('title_en') or META['title']).strip('_') or 'Study_Notes') + '_Handwritten_Notes'

IMAGES = SPEC.get('images', {})

def _mcq_pages(qs, shuffle):
    """10 questions a page, 20 answers a page; answer letters spread evenly when shuffle is on"""
    out = []
    norm = []
    for i, q in enumerate(qs):
        t, ops, an, ex = (list(q) + ['', '', 0, ''])[:4]
        if isinstance(an, str): an = 'ABCD'.index(an.strip().upper()[0]) if an.strip().upper()[:1] in 'ABCD' else ops.index(an)
        ops = list(ops)
        if shuffle and len(ops) == 4:
            want = [2, 0, 3, 1, 1, 3, 0, 2][i % 8]          # fixed pattern, balanced over every 4
            right = ops.pop(an); ops.insert(want, right); an = want
        norm.append([t, ops, an, ex])
    pages_q = [norm[i:i + 10] for i in range(0, len(norm), 10)]
    for k, ch in enumerate(pages_q):
        a = k * 10 + 1
        out.append(dict(type='mcq', title=LBL['mcq_title'].format(a=a, b=a + len(ch) - 1), start=a, qs=ch, **({'anchor': 'mcq'} if k == 0 else {})))
    ans = []
    for k in range(0, len(norm), 20):
        ch = norm[k:k + 20]
        ans.append(dict(type='answers', title=LBL['ans_title'], start=k + 1, qs=ch))
    return out, ans

def _expand():
    pages = [dict(p) for p in SPEC['pages']]
    mcq, ans = _mcq_pages(SPEC.get('mcq', []), m.get('shuffle_answers', True))
    out, placed = [], False
    for p in pages:
        if p['type'] in ('mcq', 'mcq_all'):
            out += mcq + ans; placed = True; continue
        if p['type'] == 'final' and not placed: out += mcq + ans; placed = True
        out.append(p)
    if not placed: out += mcq + ans
    heroes = [p for p in out if p['type'] == 'hero']
    for i, p in enumerate(heroes, 1):
        p.setdefault('no', i); p.setdefault('anchor', f'h{i}'); p.setdefault('scroll', []); p.setdefault('facts', []); p.setdefault('en', p.get('act', ''))
    for p in out:
        for side in ('left', 'right'):
            bl = p.get(side)
            if bl:
                p[side] = [(['trick', LBL['trick'], b[1]] if b[0] == 'trick' and len(b) == 2 else
                            ['n', b[1], b[2] if len(b) > 2 else 1] if b[0] == 'n' else
                            ['note', b[1], b[2], b[3] if len(b) > 3 else 'yellow'] if b[0] == 'note' else
                            ['img', b[1], b[2], b[3], b[4] if len(b) > 4 else ''] if b[0] == 'img' else
                            ['table', b[1], b[2], b[3], b[4] if len(b) > 4 else 22] if b[0] == 'table' else
                            ['fig', b[1], b[2], b[3], b[4], b[5] if len(b) > 5 else ''] if b[0] == 'fig' else
                            ['h', b[1], b[2] if len(b) > 2 else 'pink'] if b[0] == 'h' else
                            ['box', b[1], b[2] if len(b) > 2 else 'red'] if b[0] == 'box' else
                            ['gap', b[1] if len(b) > 1 else 1] if b[0] == 'gap' else list(b)) for b in bl]
        if p['type'] == 'index':
            p.setdefault('title', LBL['index_title'])
            if not p.get('items'):
                items = [[str(i), h.get('act', ''), h.get('index_sub', ''), h['anchor']] for i, h in enumerate(heroes, 1)]
                if mcq: items.append([str(len(items) + 1), LBL['practice'], LBL['with_answers'].format(n=len(SPEC.get('mcq', []))), 'mcq'])
                p['items'] = items[:14]
        if p['type'] == 'tricks': p['items'] = [list(it) + ['yellow'] * (3 - len(it)) for it in p['items']]
        if p['type'] == 'final': p['items'] = [[it[0], it[1] if isinstance(it[1], list) else [it[1]], (list(it) + ['pink', 'pink'])[2]] for it in p['items']]
        if p['type'] == 'timeline': p['items'] = [(list(it) + ['', '', 'cyan'])[:4] for it in p['items']]
    return out

PAGES = _expand()
LAST = max([p['no'] for p in PAGES if p['type'] == 'hero'], default=0)

def write_images_json():
    """images.json in the project: what gen_images.py / sketchify.py / hero layout read"""
    json.dump(IMAGES, open(os.path.join(PROJECT, 'images.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
