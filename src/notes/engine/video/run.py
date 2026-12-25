# -*- coding: utf-8 -*-
"""Whole lecture video for a notes project, step by step; finished steps are kept, so a second run resumes.
usage: STUDY_PROJECT=... run.py [all|voice|plan|render|finish] [--jobs N]
progress -> STUDY_PROJECT/video/job.json  {"step", "done", "of", "message", "state": running|done|failed, "files": [...]}"""
import json, os, sys, subprocess, time, pathlib, shutil
HERE = pathlib.Path(__file__).resolve().parent
PROJECT = pathlib.Path(os.environ.get('STUDY_PROJECT') or os.getcwd()).resolve(); os.environ['STUDY_PROJECT'] = str(PROJECT)
VID = PROJECT / 'video'; WORK = VID / 'work'; WORK.mkdir(parents=True, exist_ok=True)
JOB = VID / 'job.json'; LOG = VID / 'log.txt'
STEPS = ['pages', 'voice', 'parts', 'ink', 'timeline', 'cards', 'render', 'sound', 'join', 'extras']
jobs = int(sys.argv[sys.argv.index('--jobs') + 1]) if '--jobs' in sys.argv else max(1, min(7, (os.cpu_count() or 4) - 1))
state = dict(state='running', step='', done=0, of=len(STEPS), message='', started=time.time(), files=[])

def note(step=None, msg='', **k):
    if step: state['step'] = step; state['done'] = STEPS.index(step)
    state['message'] = msg; state.update(k); state['at'] = time.time()
    JOB.write_text(json.dumps(state, ensure_ascii=False))
    with open(LOG, 'a') as f: f.write(f"{time.strftime('%H:%M:%S')} [{state['step']}] {msg}\n")

def py(script, *args, env=None):
    e = dict(os.environ, OMP_NUM_THREADS='1', **(env or {}))
    r = subprocess.run([sys.executable, str(HERE / script), *map(str, args)], env=e, capture_output=True, text=True)
    with open(LOG, 'a') as f: f.write(r.stdout[-4000:] + r.stderr[-4000:])
    if r.returncode: raise RuntimeError(f'{script} {" ".join(map(str, args[:6]))} failed: ' + (r.stderr.strip().splitlines() or ['?'])[-1][:400])
    return r.stdout

def para(script, items, n, env=None, extra=()):
    """split items over n processes of the same script"""
    from concurrent.futures import ThreadPoolExecutor
    chunks = [items[j::n] for j in range(n) if items[j::n]]
    with ThreadPoolExecutor(len(chunks) or 1) as ex: list(ex.map(lambda c: py(script, *extra, *c, env=env), chunks))

def conf():
    """fresh view of parts and pages (they change once the voice lengths are known)"""
    r = subprocess.run([sys.executable, '-c', 'import sys,json;sys.path.insert(0,sys.argv[1]);import vconf as v;'
                        'print(json.dumps(dict(notes=v.NOTES,parts=v.PARTS,types=[p["type"] for p in v.PAGES])))', str(HERE)], capture_output=True, text=True, env=os.environ)
    if r.returncode: raise RuntimeError(r.stderr.strip().splitlines()[-1])
    return json.loads(r.stdout)

def fresh(out, *srcs):
    return out.exists() and all(out.stat().st_mtime >= s.stat().st_mtime for s in srcs if s.exists())

def main():
    what = next((a for a in sys.argv[1:] if not a.startswith('--') and not a.isdigit()), 'all')
    spec = PROJECT / 'notes.json'; vj = PROJECT / 'video.json'
    try:
        c = conf()
        note('pages', 'drawing the notes pages in layers')
        want = [i for i, t in enumerate(c['types'][:c['notes']], 1) if t != 'answers' and not fresh(WORK / f'pages/u{i:02d}.json', spec)]
        if want: para('layers.py', want, min(6, jobs))
        note('voice', 'recording the voice')
        py('gen_voice.py')
        c = conf()
        note('parts', f"{len(c['parts'])} part(s)")
        outs = list(range(c['notes'] + 1, c['notes'] + 1 + len(c['parts'])))
        para('layers.py', outs, min(4, len(outs)))
        py('gen_voice.py')                                   # the end pages' lines
        c = conf(); allp = sorted({p for v in c['parts'].values() for p in v})
        note('ink', 'matching every stroke to its line')
        want = [p for p in allp if not fresh(WORK / f'pages/own{p:02d}.npz', WORK / f'pages/u{p:02d}.json')]
        if want: para('owners.py', want, min(6, jobs))
        note('timeline', 'timing the writing to the voice')
        lens = {}
        for k in c['parts']:
            out = py('plan.py', k); lens[k] = out.split('\n')[0]
        note('timeline', '; '.join(f'part {k}: {v}' for k, v in lens.items()), lengths=lens)
        if what == 'plan': note(msg='planned', state='done'); return
        note('cards', 'answer cards and chapter strip'); py('cards.py')
        note('render', 'drawing the frames (the slow step)')
        todo = []
        for k, pp in c['parts'].items():
            tl = json.loads((WORK / f'tl{k}.json').read_text())
            for q in tl['pages']:
                f = WORK / f"seg/p{q['page']:02d}.mp4"
                if not fresh(f, WORK / f'tl{k}.json', HERE / 'render.py'): todo.append((q['frames'], k, q['page']))
        todo.sort(reverse=True); (WORK / 'seg').mkdir(exist_ok=True)
        from concurrent.futures import ThreadPoolExecutor
        done = [0]
        def one(t):
            py('render.py', t[2], env={'PART': str(t[1])}); done[0] += 1; note(msg=f'page clips {done[0]} of {len(todo)}')
        with ThreadPoolExecutor(jobs) as ex: list(ex.map(one, todo))
        note('sound', 'mixing voice, pencil sounds and music')
        with ThreadPoolExecutor(4) as ex: list(ex.map(lambda k: py('audio.py', env={'PART': str(k)}), c['parts']))
        note('join', 'joining the clips')
        files = []
        name = json.loads(spec.read_text()).get('meta', {}).get('file_name') or 'Lecture'
        for k in c['parts']:
            tl = json.loads((WORK / f'tl{k}.json').read_text()); lst = WORK / f'list{k}.txt'
            lst.write_text(''.join(f"file 'seg/p{q['page']:02d}.mp4'\n" for q in tl['pages']))
            od = VID / 'output' / (f'part{k}' if len(c['parts']) > 1 else 'video'); od.mkdir(parents=True, exist_ok=True)
            out = od / (f"{name.replace('_Handwritten_Notes', '')}_{'Part' + str(k) + '_' if len(c['parts']) > 1 else ''}Lecture.mp4")
            r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', str(lst), '-i', str(WORK / f'mix{k}.wav'), '-map', '0:v', '-map', '1:a',
                                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', str(tl['dur']), '-movflags', '+faststart', str(out)], capture_output=True, text=True)
            if r.returncode: raise RuntimeError('ffmpeg: ' + r.stderr[-400:])
            files.append(dict(path=str(out), kind='mp4', bytes=out.stat().st_size, part=int(k), seconds=round(tl['dur'], 1)))
            for extra in ('subtitles.srt',):
                if (od / extra).exists(): files.append(dict(path=str(od / extra), kind='srt', part=int(k)))
        note('extras', 'thumbnails and YouTube text')
        for k in c['parts']:
            try: py('thumb.py', env={'PART': str(k)}); files.append(dict(path=str(VID / 'output' / (f'part{k}' if len(c['parts']) > 1 else 'video') / 'thumbnail.jpg'), kind='jpg', part=int(k)))
            except Exception as e: note(msg=f'thumbnail {k} skipped: {e}')
        try:
            py('meta.py')
            for k in c['parts']: files.append(dict(path=str(VID / 'output' / (f'part{k}' if len(c['parts']) > 1 else 'video') / 'youtube.md'), kind='md', part=int(k)))
        except Exception as e: note(msg=f'YouTube text skipped: {e}')
        note('extras', 'done', state='done', files=files); state['done'] = len(STEPS); JOB.write_text(json.dumps(state, ensure_ascii=False))
    except Exception as e:
        note(msg=str(e)[:600], state='failed')
        sys.exit(1)

if __name__ == '__main__': main()
