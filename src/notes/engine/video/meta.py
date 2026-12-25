# -*- coding: utf-8 -*-
"""per part: YouTube title, description with chapters, tags -> video/output/<part>/youtube.md   (video.json "youtube": {"tags": [...], "hashtags": "..."})"""
import sys, pathlib
HERE = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(HERE)); sys.dont_write_bytecode = True
import vconf
from vconf import CFG, META, PARTS, NOTE_PAGES, NOTES, CHANNEL, HI
Y = CFG.get('youtube', {}); n = len(PARTS)
for k, pp in PARTS.items():
    heroes = [NOTE_PAGES[i - 1].get('act', '') for i in pp if i <= NOTES and NOTE_PAGES[i - 1]['type'] == 'hero']
    quiz = sum(len(NOTE_PAGES[i - 1]['qs']) for i in pp if i <= NOTES and NOTE_PAGES[i - 1]['type'] == 'mcq')
    ch = (vconf.ROOT / f'work/chapters{k}.txt').read_text().strip() if (vconf.ROOT / f'work/chapters{k}.txt').exists() else ''
    if ch and not ch.startswith('0:00:00'): ch = '0:00:00 ' + ('शुरुआत' if HI else 'Intro') + '\n' + ch
    topic = ', '.join(heroes[:3]) or META['title']
    part = (f' | भाग {k}' if HI else f' | Part {k}') if n > 1 else ''
    title = (Y.get('titles', {}).get(str(k)) or f"{topic}{part} | {quiz} MCQ" if quiz else f"{topic}{part}")[:100]
    D = (f"{META['title']} {META.get('subtitle', '')}" + (f", भाग {k} (कुल {n} भाग)" if HI and n > 1 else f", part {k} of {n}" if n > 1 else '') + '\n'
         + (('इस भाग में: ' if HI else 'In this video: ') + ', '.join(heroes) + '\n' if heroes else '')
         + ('हैंडरिटन नोट्स आपके सामने लिखे जाते हैं' if HI else 'The handwritten notes are written in front of you') + (f", आख़िर में {quiz} MCQ, 5 सेकंड टाइमर के साथ।" if HI and quiz else f", then {quiz} MCQs with a 5 second timer." if quiz else '.') + '\n\n'
         + (('अध्याय:\n' if HI else 'Chapters:\n') + ch + '\n\n' if ch else '')
         + (f"{META.get('exams', '')}\n" if META.get('exams') else '')
         + (CFG.get('outro', {}).get('contact_line', '') + '\n' if CFG.get('outro', {}).get('contact_line') else '')
         + (Y.get('hashtags') or f"#{CHANNEL.replace(' ', '')} #StudyNotes"))
    tags = ', '.join(Y.get('tags') or heroes + [META['title'], CHANNEL, 'handwritten notes'])
    (vconf.out_dir(k) / 'youtube.md').write_text(f"# Title\n{title}\n\n# Description\n{D}\n\n# Tags\n{tags}\n\n# Settings\nAltered content (AI): No · Made for kids: No · Category: Education\n")
    print(k, title)
