// Copied from opscode-study-notes/src/index.mjs by scripts/sync-notes-engine.mjs. Do not edit here.
// Study Notes tools. Every tool returns { ok, text, data?, files?, imageFile? }.
// The notes are a JSON spec (notes.json) the chat's model writes; a Python engine (engine/) draws each page
// like a real handwritten notebook page, and exports PDF (default), images, PPTX, DOCX or HTML.
// The optional lecture video writes the same pages with a pen in time with a Sarvam voice.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.join(ROOT, 'engine');
const HOME = process.env.OPSCODE_STUDY_HOME || path.join(os.homedir(), '.opscode', 'agents', 'study-notes');
const DEFAULT_DIR = process.env.OPSCODE_STUDY_DIR || path.join(os.homedir(), 'Documents', 'Study Notes');
const PY = process.env.OPSCODE_PYTHON || 'python3';

const slug = (s) => String(s || 'notes').normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'notes';
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const ok = (text, extra = {}) => ({ ok: true, text, ...extra });
const fail = (text, extra = {}) => ({ ok: false, text, ...extra });
const pyEnv = (project, extra = {}) => ({ ...process.env, STUDY_PROJECT: project, PYTHONDONTWRITEBYTECODE: '1', OMP_NUM_THREADS: '2', ...extra });

function settings() { return readJson(path.join(HOME, 'config.json'), {}) || {}; }

/** The project folder from params: an absolute path, a name under the default folder, or the last one used. */
function projectDir(p, { mustExist = true } = {}) {
  let dir = p.project ? String(p.project) : (settings().lastProject || '');
  if (dir && !path.isAbsolute(dir)) dir = path.join(settings().notesDir || DEFAULT_DIR, dir);
  if (!dir) throw new Error('No notes project yet. Make one with notes_write first.');
  if (mustExist && !fs.existsSync(path.join(dir, 'notes.json'))) throw new Error(`No notes.json in ${dir}. Make the project with notes_write first.`);
  if (mustExist && p.project && settings().lastProject !== dir) remember(dir);
  return dir;
}
function remember(dir) {
  fs.mkdirSync(HOME, { recursive: true });
  const s = settings(); s.lastProject = dir; fs.writeFileSync(path.join(HOME, 'config.json'), JSON.stringify(s, null, 2));
}

function run(args, project, { timeout = 1400e3, env = {} } = {}) {
  const r = spawnSync(PY, args, { cwd: project, env: pyEnv(project, env), encoding: 'utf8', timeout, maxBuffer: 64 << 20 });
  if (r.error) throw new Error(r.error.code === 'ENOENT' ? `${PY} not found. Install Python 3 (see notes_doctor).` : r.error.message);
  return { code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
const lastErr = (r) => (r.err.trim().split('\n').filter((l) => l && !/Warning|warn\(/.test(l)).slice(-3).join('\n') || r.out.trim().split('\n').slice(-3).join('\n')).slice(0, 900);

// ------------------------------------------------------------------ validation of the spec
const TYPES = new Set(['cover', 'index', 'std', 'hero', 'timeline', 'table', 'tricks', 'mcq', 'mcq_all', 'final']);
const BLOCKS = new Set(['h', 'b', 'n', 'c', 'x', 'p', 'note', 'trick', 'box', 'img', 'table', 'flow', 'fig', 'gap']);
export function validate(spec) {
  const errs = [], warn = [];
  if (!spec || typeof spec !== 'object') return { errs: ['spec must be an object {meta, images, pages, mcq}'], warn };
  if (!Array.isArray(spec.pages) || !spec.pages.length) errs.push('pages: a non-empty list is needed');
  const imgs = spec.images || {};
  (spec.pages || []).forEach((p, i) => {
    const at = `pages[${i}]`;
    if (!TYPES.has(p?.type)) { errs.push(`${at}.type "${p?.type}" is not one of ${[...TYPES].join(', ')}`); return; }
    if (p.type === 'std' && (!Array.isArray(p.left) || !Array.isArray(p.right))) errs.push(`${at}: std pages need left and right block lists`);
    if (p.type === 'std' && !p.title) errs.push(`${at}: std pages need a title`);
    if (p.type === 'hero') for (const k of ['act', 'img', 'left', 'right']) if (!p[k]) errs.push(`${at}: hero pages need ${k}`);
    if (p.type === 'hero' && Array.isArray(p.facts) && p.facts.length > 5) warn.push(`${at}: a hero page shows at most 5 facts`);
    if (p.type === 'timeline' && p.items?.length !== 9) errs.push(`${at}: a timeline has exactly 9 items [year, title, line, colour]`);
    if ((p.type === 'tricks' || p.type === 'final') && (!Array.isArray(p.items) || p.items.length > 9)) errs.push(`${at}: ${p.type} needs 1 to 9 items (3 × 3 cards)`);
    if (p.type === 'table' && (!p.cols || !p.head || !p.rows)) errs.push(`${at}: table pages need cols, head, rows`);
    if ((p.type === 'cover' || p.type === 'hero') && p.img && !imgs[p.img]) warn.push(`${at}: picture "${p.img}" has no prompt in images (fine if assets/img/${p.img}.png exists)`);
    for (const side of ['left', 'right']) (p[side] || []).forEach((b, j) => {
      if (!Array.isArray(b) || !BLOCKS.has(b[0])) errs.push(`${at}.${side}[${j}]: a block is an array that starts with one of ${[...BLOCKS].join(', ')}`);
      else if (b[0] === 'img' && !imgs[b[1]]) warn.push(`${at}.${side}[${j}]: picture "${b[1]}" has no prompt in images`);
    });
    if (p.say && !Array.isArray(p.say)) errs.push(`${at}.say must be a list of [blocks, text]`);
  });
  (spec.mcq || []).forEach((q, i) => {
    if (!Array.isArray(q) || q.length < 3 || !Array.isArray(q[1]) || q[1].length !== 4) errs.push(`mcq[${i}]: [question, [A, B, C, D], answer (0-3 or "A"-"D"), explanation]`);
  });
  return { errs, warn };
}

// ------------------------------------------------------------------ jobs that outlive one tool call
function startJob(project, name, args, env = {}) {
  const dir = path.join(project, name === 'video' ? 'video' : 'jobs'); fs.mkdirSync(dir, { recursive: true });
  const log = fs.openSync(path.join(dir, `${name}.out`), 'a');
  const ch = spawn(PY, args, { cwd: project, env: pyEnv(project, env), detached: true, stdio: ['ignore', log, log] });
  ch.unref();
  fs.writeFileSync(path.join(dir, `${name}.pid`), String(ch.pid));
  return ch.pid;
}
function alive(project, name) {
  const f = path.join(project, name === 'video' ? 'video' : 'jobs', `${name}.pid`);
  const pid = Number(readJson(f, 0) || (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : 0));
  if (!pid) return 0;
  try { process.kill(pid, 0); return pid; } catch { return 0; }
}
function stopJob(project, name) {
  const pid = alive(project, name);
  if (pid) { try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } } }
  return pid;
}

// ------------------------------------------------------------------ voices
// Sarvam Bulbul v3 voices. "shreya" (hi-IN) is the one checked most; notes_voice_sample tries any other first.
export const VOICES = [
  { id: 'shreya', gender: 'female', fit: 'Clear, warm teacher voice. Best default for Hindi lectures.' },
  { id: 'priya', gender: 'female', fit: 'Warm storyteller, soft for younger students.' },
  { id: 'ritu', gender: 'female', fit: 'Calm and gentle, slow topics.' },
  { id: 'kavya', gender: 'female', fit: 'Expressive and friendly, quizzes and revision.' },
  { id: 'ishita', gender: 'female', fit: 'Professional and lively.' },
  { id: 'simran', gender: 'female', fit: 'Polite and clear.' },
  { id: 'pooja', gender: 'female', fit: 'Bright and cheerful.' },
  { id: 'shubh', gender: 'male', fit: 'Deep, clear narration: history and polity.' },
  { id: 'ratan', gender: 'male', fit: 'Authoritative, news style: current affairs, law.' },
  { id: 'amit', gender: 'male', fit: 'Conversational, explains like a friend.' },
  { id: 'manan', gender: 'male', fit: 'Warm and conversational.' },
  { id: 'rahul', gender: 'male', fit: 'Young and energetic: school students.' },
  { id: 'dev', gender: 'male', fit: 'Young and casual.' },
];
function sarvamKey() {
  if (process.env.OPSCODE_SARVAM_KEY) return process.env.OPSCODE_SARVAM_KEY.trim();
  for (const f of [path.join(HOME, 'secrets.json'), path.join(os.homedir(), '.opscode', 'agents', 'video-studio', 'secrets.json')]) {
    const k = readJson(f, {})?.sarvam?.apiKey; if (k) return String(k).trim();
  }
  return '';
}

// ------------------------------------------------------------------ tools
const P = (props, required = []) => ({ type: 'object', properties: props, required });
const projectProp = { project: { type: 'string', description: 'Project folder (absolute path or a name under ~/Documents/Study Notes). Omit for the last one used.' } };

export const TOOL_DEFS = [
  { name: 'notes_guide', description: 'The full guide to writing notes.json: page types, blocks, markup, colours, sizes, narration and examples. Read it before the first notes_write of a chat.', parameters: P({ part: { type: 'string', enum: ['all', 'pages', 'blocks', 'mcq', 'video', 'example'], description: 'Which part (default all).' } }) },
  { name: 'notes_write', description: 'Create or replace a notes project from a full notes.json spec ({meta, images, pages, mcq}). Checks the spec and says what is wrong. Returns the project folder.', parameters: P({ ...projectProp, spec: { type: 'object', description: 'The whole notes.json.' }, name: { type: 'string', description: 'Folder name for a new project (default: from meta.title).' } }, ['spec']) },
  { name: 'notes_read', description: 'Read the current notes.json of a project (or one page of it) to change it.', parameters: P({ ...projectProp, page: { type: 'number', description: 'Only this page (1-based, as in notes.json pages).' } }) },
  { name: 'notes_check', description: 'Fast layout check of every page (no paper effects, about 1 s a page): which columns overflow (OVER) and how many lines are free. Run after every notes_write; fix OVER by shortening text or moving blocks; fill big gaps with useful facts.', parameters: P({ ...projectProp, pages: { type: 'array', items: { type: 'number' }, description: 'Only these pages (numbers in the finished notes, MCQ pages included).' } }) },
  { name: 'notes_images', description: 'Pictures for the notes, free and local (SDXL-Turbo on the CPU, about 1 minute each, then a coloured-pencil look). action start runs in the background; status says what is ready; pick chooses one of the versions; list shows prompts and files.', parameters: P({ ...projectProp, action: { type: 'string', enum: ['start', 'status', 'pick', 'list', 'stop'] }, keys: { type: 'array', items: { type: 'string' }, description: 'Only these picture keys.' }, versions: { type: 'number', description: 'Versions per picture to choose from (default 2).' }, picks: { type: 'object', description: 'For pick: {key: version number}.' }, sheet: { type: 'boolean', description: 'For status: return a contact sheet of the raw versions to look at.' } }, ['action']) },
  { name: 'notes_render', description: 'Draw the finished handwritten pages (paper, ink, hand tremor), all or some, and return a contact sheet to look at. About 3 s a page with 4 processes. Pictures must be ready first.', parameters: P({ ...projectProp, pages: { type: 'array', items: { type: 'number' } }, jobs: { type: 'number', description: 'Parallel processes (default 4).' } }) },
  { name: 'notes_preview', description: 'A contact sheet (4 pages a picture) of already rendered pages, to check them by eye before export.', parameters: P({ ...projectProp, pages: { type: 'array', items: { type: 'number' } } }, ['pages']) },
  { name: 'notes_export', description: 'Give the notes to the user. Default pdf = HD + mobile PDF. Other formats: pdf-hd, pdf-mobile, pdf-print, jpg (zip of pages), png, pptx, docx, html. Comma-separate several.', parameters: P({ ...projectProp, formats: { type: 'string', description: 'e.g. "pdf" (default), "pdf-hd,pptx", "docx".' } }) },
  { name: 'notes_voices', description: 'Sarvam voices for the lecture video, with what each suits, and whether a Sarvam key is saved in Opscode. Choose one yourself from the subject, the audience and the language.', parameters: P({}) },
  { name: 'notes_voice_sample', description: 'Make a short sample (about 10 s) in one Sarvam voice, to check that voice works and sounds right before a whole video.', parameters: P({ speaker: { type: 'string' }, text: { type: 'string' }, lang: { type: 'string', description: 'hi-IN (default), en-IN, bn-IN, ta-IN, te-IN, mr-IN, gu-IN, kn-IN, ml-IN, pa-IN, od-IN' }, pace: { type: 'number' } }, ['speaker']) },
  { name: 'notes_video', description: 'Lecture video from the notes (YouTube 16:9, 1920×1080): a pen writes each page in time with the voice, MCQs with a 5 s timer and the answer circled, chapter strip, end page with contact and subscribe, thumbnail, subtitles and YouTube text. Long notes are split into parts of at most max_minutes. action start runs in the background (20 to 60 minutes); status reports progress and the files at the end; plan only times it (voice + lengths per part, no frames).', parameters: P({ ...projectProp, action: { type: 'string', enum: ['plan', 'start', 'status', 'stop'] }, voice: { type: 'object', description: '{speaker, pace (0.9-1.2, default 1.08), lang, model}' }, max_minutes: { type: 'number', description: 'Longest part (default 15).' }, parts: { type: 'array', items: { type: 'array', items: { type: 'number' } }, description: 'Pages of each part, if you want to set them yourself.' }, outro: { type: 'object', description: '{phone, contact_text, contact_title, say_contact, subscribe, contact_line}' }, channel: { type: 'string' }, thumb: { type: 'object', description: '{title, range, parts: {"1": [line1, line2]}, badge}' }, youtube: { type: 'object', description: '{titles: {"1": ...}, tags: [...], hashtags}' }, logo: { type: 'string', description: 'Path to the channel logo (PNG/JPG) for the thumbnail.' } }, ['action']) },
  { name: 'notes_doctor', description: 'Check this computer: Python, Playwright and Chromium, NumPy, OpenCV, ReportLab, python-pptx/docx, the picture model, ffmpeg and the Sarvam key, with the install command for anything missing.', parameters: P({}) },
  { name: 'notes_list', description: 'Notes projects on this computer, newest first, with what is made in each.', parameters: P({}) },
];

const GUIDE = () => fs.readFileSync(path.join(ROOT, 'agent', 'notes-guide.md'), 'utf8');

function sheet(project, pages, tag = 'preview') {
  const out = path.join(project, 'output', `${tag}.jpg`);
  const have = pages.filter((n) => fs.existsSync(path.join(project, 'output', 'pages', `page_${String(n).padStart(2, '0')}.jpg`)));
  if (!have.length) return null;
  const r = run([path.join(ENGINE, 'sheet.py'), out, ...have.slice(0, 4).map(String)], project);
  return r.code === 0 ? out : null;
}
function pageCount(project) {
  const r = run(['-c', 'import sys;sys.path.insert(0,sys.argv[1]);import spec;print(len(spec.PAGES))', ENGINE], project, { timeout: 60e3 });
  if (r.code) throw new Error(lastErr(r));
  return Number(r.out.trim());
}

export async function runTool(name, params = {}, ctx = {}) {
  const p = params || {};
  const progress = ctx.onProgress || (() => {});
  try {
    switch (name) {
      case 'notes_guide': {
        const g = GUIDE(); const part = p.part || 'all';
        if (part === 'all') return ok(g);
        const sec = g.split(/\n(?=## )/).filter((s) => s.toLowerCase().includes(`<!-- ${part} -->`));
        return ok(sec.join('\n') || g);
      }
      case 'notes_write': {
        const spec = typeof p.spec === 'string' ? JSON.parse(p.spec) : p.spec;
        const { errs, warn } = validate(spec);
        if (errs.length) return fail(`notes.json has ${errs.length} problem(s), nothing was saved:\n- ${errs.slice(0, 30).join('\n- ')}`);
        let dir;
        try { dir = projectDir(p, { mustExist: false }); if (!p.project && !p.name) throw new Error('new'); } catch { dir = path.join(settings().notesDir || DEFAULT_DIR, slug(p.name || spec.meta?.title_en || spec.meta?.title)); }
        if (p.name) dir = path.join(settings().notesDir || DEFAULT_DIR, slug(p.name));
        fs.mkdirSync(path.join(dir, 'assets', 'img'), { recursive: true });
        const f = path.join(dir, 'notes.json');
        if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dir, 'notes.prev.json'));
        fs.writeFileSync(f, JSON.stringify(spec, null, 1));
        remember(dir);
        const n = pageCount(dir);
        return ok(`Saved ${f}: ${spec.pages.length} written pages, ${(spec.mcq || []).length} MCQ, ${n} pages in all once MCQ and answer pages are added.${warn.length ? `\nWarnings:\n- ${warn.join('\n- ')}` : ''}\nNext: notes_check, then notes_images start (if pictures are missing), then notes_render.`, { data: { project: dir, pages: n } });
      }
      case 'notes_read': {
        const dir = projectDir(p); const spec = readJson(path.join(dir, 'notes.json'));
        if (p.page) return ok(JSON.stringify(spec.pages[p.page - 1] ?? null, null, 1), { data: { project: dir } });
        return ok(JSON.stringify(spec, null, 1).slice(0, 200000), { data: { project: dir } });
      }
      case 'notes_check': {
        const dir = projectDir(p);
        const r = run([path.join(ENGINE, 'check_layout.py'), ...(p.pages || []).map(String)], dir, { timeout: 900e3 });
        if (r.code) return fail(`Layout check failed: ${lastErr(r)}`);
        const lines = r.out.trim().split('\n').filter((l) => /^\d+ /.test(l));
        const over = lines.filter((l) => /OVER/.test(l)); const bad = lines.filter((l) => /\[\{|\['/.test(l) && !/OVER/.test(l));
        return ok(`${lines.length} pages checked: ${over.length ? `${over.length} overflow` : 'all fit'}.\n${lines.join('\n')}\n(fs = font size each column ended at; free = empty ruled lines left in each column; OVER = text runs past the page)`, { data: { over: over.length, report: lines } });
      }
      case 'notes_images': {
        const dir = projectDir(p); const spec = readJson(path.join(dir, 'notes.json')); const imgs = spec.images || {};
        const raw = path.join(dir, 'assets', 'raw'); const done = path.join(dir, 'assets', 'img');
        fs.mkdirSync(raw, { recursive: true }); fs.mkdirSync(done, { recursive: true });
        const keys = (p.keys && p.keys.length ? p.keys : Object.keys(imgs)).filter((k) => imgs[k]);
        const status = () => keys.map((k) => ({ key: k, versions: fs.readdirSync(raw).filter((f) => f.startsWith(`${k}_`)).length, ready: fs.existsSync(path.join(done, `${k}.png`)) }));
        if (p.action === 'list') return ok(keys.map((k) => `${k}: ${JSON.stringify(imgs[k])}`).join('\n') || 'No pictures in images.');
        if (p.action === 'stop') return ok(stopJob(dir, 'images') ? 'Stopped the picture job.' : 'No picture job was running.');
        if (p.action === 'start') {
          if (alive(dir, 'images')) return ok('Pictures are already being made. Check with notes_images status.');
          const missing = keys.filter((k) => !fs.existsSync(path.join(done, `${k}.png`)));
          if (!missing.length) return ok('Every picture is ready.', { data: { pictures: status() } });
          fs.writeFileSync(path.join(dir, 'images.json'), JSON.stringify(imgs, null, 1));
          const script = `import subprocess,sys,os;e=os.environ.copy();r=subprocess.run([sys.executable,${JSON.stringify(path.join(ENGINE, 'gen_images.py'))},*sys.argv[1:]],env=e);sys.exit(r.returncode or subprocess.run([sys.executable,${JSON.stringify(path.join(ENGINE, 'sketchify.py'))},*sys.argv[1:]],env=e).returncode)`;
          startJob(dir, 'images', ['-c', script, ...missing], { N: String(p.versions || 2), THREADS: String(Math.max(2, Math.min(6, os.cpus().length - 2))) });
          return ok(`Making ${missing.length} picture(s) in the background, ${p.versions || 2} version(s) each, about ${Math.ceil(missing.length * (p.versions || 2) * 0.9)} minutes. Do not render pages until it finishes (the machine runs out of memory). Check with notes_images status; it takes version 0 of each by default, choose others with notes_images pick.`);
        }
        if (p.action === 'pick') {
          const pf = path.join(dir, 'picks.json'); const picks = { ...readJson(pf, {}), ...(p.picks || {}) }; fs.writeFileSync(pf, JSON.stringify(picks, null, 1));
          const r = run([path.join(ENGINE, 'sketchify.py'), ...Object.keys(p.picks || {})], dir, { timeout: 600e3 });
          if (r.code) return fail(`Could not finish the pictures: ${lastErr(r)}`);
          return ok(`Using ${Object.entries(p.picks || {}).map(([k, v]) => `${k} v${v}`).join(', ')}. Re-render the pages that show them.`);
        }
        const running = !!alive(dir, 'images'); const st = status();
        let imageFile;
        if (p.sheet) {
          const shot = path.join(dir, 'output', 'pictures.jpg'); fs.mkdirSync(path.dirname(shot), { recursive: true });
          const r = run(['-c', 'import sys,glob,os\nfrom PIL import Image\nfs=sorted(glob.glob(os.path.join(sys.argv[1],"*.png")))[:16]\nW=Image.new("RGB",(4*400,((len(fs)+3)//4)*300),"white")\nfrom PIL import ImageDraw\nfor i,f in enumerate(fs):\n im=Image.open(f).convert("RGB");im.thumbnail((400,270));W.paste(im,((i%4)*400,(i//4)*300));ImageDraw.Draw(W).text(((i%4)*400+6,(i//4)*300+274),os.path.basename(f),fill="black")\nW.save(sys.argv[2],quality=85)', raw, shot], dir);
          if (r.code === 0) imageFile = shot;
        }
        return ok(`${running ? 'Still making pictures.' : 'Picture job is not running.'}\n${st.map((s) => `${s.ready ? 'ready' : 'waiting'} ${s.key} (${s.versions} version(s))`).join('\n')}\nLook at every picture zoomed in before using it: generated flags, emblems, text and hands can come out wrong or offensive.`, { data: { running, pictures: st }, ...(imageFile ? { imageFile } : {}) });
      }
      case 'notes_render': {
        const dir = projectDir(p);
        if (alive(dir, 'images')) return fail('Pictures are still being made. Wait for notes_images status to finish first (rendering at the same time can run the machine out of memory).');
        const total = pageCount(dir); const want = (p.pages && p.pages.length ? p.pages : Array.from({ length: total }, (_, i) => i + 1)).filter((n) => n >= 1 && n <= total);
        const jobs = Math.max(1, Math.min(p.jobs || 4, os.cpus().length - 1, want.length));
        const shards = Array.from({ length: jobs }, (_, j) => want.filter((_, i) => i % jobs === j));
        progress({ message: `drawing ${want.length} pages`, done: 0, of: want.length });
        const res = await Promise.all(shards.map((s) => new Promise((resolve) => {
          const ch = spawn(PY, [path.join(ENGINE, 'build.py'), ...s.map(String)], { cwd: dir, env: pyEnv(dir) }); let out = '', err = '';
          ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { err += d; });
          ch.on('close', (code) => resolve({ code, out, err }));
        })));
        const bad = res.filter((r) => r.code); if (bad.length) return fail(`Rendering failed: ${lastErr(bad[0])}`);
        const lines = res.flatMap((r) => r.out.split('\n')).filter((l) => /^\d+ /.test(l)).sort((a, b) => parseInt(a) - parseInt(b));
        const probs = lines.filter((l) => /OVER|BAD|MISSING/.test(l));
        const img = sheet(dir, want.slice(0, 4));
        return ok(`Rendered ${lines.length} page(s) into ${path.join(dir, 'output', 'pages')}. ${probs.length ? `Problems:\n${probs.join('\n')}` : 'No layout problems.'}\nLook at the pages with notes_preview (4 at a time) before exporting.`, { data: { pages: lines.length, problems: probs }, ...(img ? { imageFile: img } : {}) });
      }
      case 'notes_preview': {
        const dir = projectDir(p); const img = sheet(dir, p.pages, `preview_${p.pages.slice(0, 4).join('_')}`);
        return img ? ok(`Pages ${p.pages.slice(0, 4).join(', ')}.`, { imageFile: img }) : fail('Those pages are not rendered yet. Run notes_render.');
      }
      case 'notes_export': {
        const dir = projectDir(p); const fm = p.formats || settings().defaultFormat || 'pdf';
        progress({ message: `exporting ${fm}` });
        const r = run([path.join(ENGINE, 'export.py'), fm], dir, { timeout: 1200e3 });
        const j = (r.out.trim().split('\n').reverse().map((l) => { try { return JSON.parse(l); } catch { return null; } }).find(Boolean)) || {};
        if (r.code || j.error) return fail(j.error || `Export failed: ${lastErr(r)}`);
        const files = j.files || [];
        return ok(`Ready:\n${files.map((f) => `- ${f.path} (${(f.bytes / 1048576).toFixed(1)} MB)`).join('\n')}`, { files, data: { files } });
      }
      case 'notes_voices': {
        const key = !!sarvamKey();
        return ok(`Sarvam key in Opscode: ${key ? 'saved' : 'NOT saved (the user adds it in Agent Settings, Video Studio → voice, or Study Notes settings)'}.\nModel bulbul:v3. Choose by subject, audience and language; lang codes hi-IN, en-IN, bn-IN, ta-IN, te-IN, mr-IN, gu-IN, kn-IN, ml-IN, pa-IN, od-IN.\n${VOICES.map((v) => `- ${v.id} (${v.gender}): ${v.fit}`).join('\n')}\nTry an unsure voice with notes_voice_sample first.`, { data: { keySaved: key, voices: VOICES } });
      }
      case 'notes_voice_sample': {
        const key = sarvamKey(); if (!key) return fail('No Sarvam key is saved in Opscode. Ask the user to add one in Agent Settings.');
        const body = { text: p.text || 'नमस्कार! आज हम इस टॉपिक को आसान भाषा में, नोट्स के साथ पढ़ेंगे।', target_language_code: p.lang || 'hi-IN', model: 'bulbul:v3', speaker: p.speaker, pace: p.pace || 1.08, speech_sample_rate: 24000 };
        const res = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'api-subscription-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const j = await res.json().catch(() => ({}));
        if (!res.ok) return fail(`Sarvam said ${res.status}: ${j?.error?.message || JSON.stringify(j).slice(0, 300)}${res.status === 402 ? ' (no credits left: the user tops up the Sarvam account)' : ''}`);
        fs.mkdirSync(path.join(HOME, 'samples'), { recursive: true });
        const f = path.join(HOME, 'samples', `${p.speaker}-${Date.now().toString(36)}.wav`); fs.writeFileSync(f, Buffer.from(j.audios[0], 'base64'));
        return ok(`Sample of ${p.speaker}: ${f}`, { files: [{ path: f, kind: 'wav', bytes: fs.statSync(f).size }] });
      }
      case 'notes_video': {
        const dir = projectDir(p); const vdir = path.join(dir, 'video'); const job = () => readJson(path.join(vdir, 'job.json'), null);
        if (p.action === 'status') {
          const j = job(); const running = !!alive(dir, 'video');
          if (!j) return ok(running ? 'Starting…' : 'No video job yet. Use action plan or start.');
          progress({ message: j.message, done: j.done, of: j.of });
          const files = j.state === 'done' ? (j.files || []).filter((f) => fs.existsSync(f.path)) : [];
          const vids = files.filter((f) => f.kind === 'mp4');
          return ok(`${j.state === 'running' && !running ? 'STOPPED (the job is not running any more; start again to resume)' : j.state}: step ${j.done}/${j.of} ${j.step} — ${j.message}${j.lengths ? `\nLengths: ${Object.entries(j.lengths).map(([k, v]) => `part ${k} ${v}`).join('; ')}` : ''}${vids.length ? `\nVideos:\n${vids.map((f) => `- ${f.path} (${Math.floor(f.seconds / 60)}:${String(Math.round(f.seconds % 60)).padStart(2, '0')})`).join('\n')}` : ''}`, { data: j, ...(files.length ? { files } : {}), ...(vids[0] ? { videoFile: vids[0].path } : {}) });
        }
        if (p.action === 'stop') return ok(stopJob(dir, 'video') ? 'Stopped. Finished steps are kept; start again to resume.' : 'No video job was running.');
        if (!sarvamKey()) return fail('No Sarvam key is saved in Opscode, so there is no voice. Ask the user to add one in Agent Settings.');
        if (alive(dir, 'video')) return ok('The video is already being made. Check with notes_video status.');
        if (alive(dir, 'images')) return fail('Pictures are still being made; start the video when they are done.');
        const total = pageCount(dir); const pagesDir = path.join(dir, 'output', 'pages');
        if (!fs.existsSync(pagesDir) || fs.readdirSync(pagesDir).length < total) return fail('Render the notes first (notes_render), so the video shows the same pages.');
        const vf = path.join(dir, 'video.json'); const cfg = readJson(vf, {}) || {};
        for (const k of ['voice', 'max_minutes', 'parts', 'outro', 'channel', 'thumb', 'youtube', 'logo']) if (p[k] !== undefined) cfg[k] = k === 'voice' ? { ...(cfg.voice || {}), ...p.voice } : p[k];
        fs.writeFileSync(vf, JSON.stringify(cfg, null, 1));
        if (p.logo && fs.existsSync(p.logo)) fs.copyFileSync(p.logo, path.join(dir, 'logo.png'));
        fs.mkdirSync(vdir, { recursive: true }); try { fs.unlinkSync(path.join(vdir, 'job.json')); } catch { /* none */ }
        startJob(dir, 'video', [path.join(ENGINE, 'video', 'run.py'), p.action === 'plan' ? 'plan' : 'all']);
        return ok(p.action === 'plan'
          ? 'Timing the video in the background: layers, voice, parts. Check notes_video status in a minute or two; it lists each part\'s length. Then start.'
          : `Making the video in the background (about ${Math.round(total * 0.9)} to ${Math.round(total * 2)} minutes on this computer). Check notes_video status now and then; the files come at the end.`);
      }
      case 'notes_list': {
        const base = settings().notesDir || DEFAULT_DIR; if (!fs.existsSync(base)) return ok('No notes projects yet.');
        const rows = fs.readdirSync(base).map((d) => path.join(base, d)).filter((d) => fs.existsSync(path.join(d, 'notes.json')))
          .map((d) => ({ d, t: fs.statSync(path.join(d, 'notes.json')).mtimeMs, pdf: fs.existsSync(path.join(d, 'output')) && fs.readdirSync(path.join(d, 'output')).some((f) => f.endsWith('.pdf')), video: fs.existsSync(path.join(d, 'video', 'output')) }))
          .sort((a, b) => b.t - a.t);
        return ok(rows.map((r) => `- ${r.d}${r.pdf ? ' · PDF' : ''}${r.video ? ' · video' : ''}`).join('\n') || 'No notes projects yet.', { data: { projects: rows.map((r) => r.d) } });
      }
      default: return fail(`Unknown tool ${name}`);
    }
  } catch (e) {
    return fail(e.message || String(e));
  }
}
