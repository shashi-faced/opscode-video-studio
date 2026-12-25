// News explainer pipeline, step by step. Each step reads and writes files in the episode folder, so a
// step can be run again alone (the voices are cached by text, so a re-run costs no Sarvam credit):
//   voices  script.json -> voice.py --voices-only (Sarvam) -> align.py -> assets/timings.json
//   page    index.html + assets/engine + assets/img, then the page is opened once: errors, layout, sound cues
//   music   music.json -> music.py (case file) or gen_audio.py (infographic) -> assets/audio/mix.wav
//   render  HyperFrames (at most 4 workers) -> _video.mp4, ffmpeg with the mix -> out/<name>.mp4
//   thumb   assets/thumb.html -> thumb.jpg ; youtube.txt
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { ENGINE, NEWS_DIR, MAX_SECONDS, scriptJson, musicJson, infographicAudio, indexHtml, thumbHtml, youtubeText, resolveImage, draftTimings, checkSpec } from './build.mjs';
import { findFfmpeg, HOME_DIR } from '../deps/locate.mjs';
import { launchBrowser } from '../render/browser.mjs';
import { gsapFile, hf } from '../hyperframes/runtime.mjs';

export const PY = process.env.OPSCODE_PYTHON || 'python3';
export const SARVAM_KEY_FILE = path.join(os.homedir(), '.config', 'sarvam', 'key');
export const MAX_WORKERS = 4;
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
export const specOf = (dir) => readJson(path.join(dir, 'episode.json'));

function env() {
  const ff = findFfmpeg();
  return { ...process.env, OPSCODE_VIDEO_HOME: HOME_DIR, PYTHONIOENCODING: 'utf-8', ...(ff && path.isAbsolute(ff) ? { PATH: `${path.dirname(ff)}${path.delimiter}${process.env.PATH}` } : {}) };
}
/** Run a command; resolves {code, out}. Never passes a key on the command line. */
export function run(cmd, args, { cwd, timeout = 900e3, onLine } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd, env: env() }); let out = '';
    const feed = (d) => { out += d; if (out.length > 400000) out = out.slice(-200000); for (const l of String(d).split(/\r?\n|\r/)) if (l.trim()) onLine?.(l); };
    p.stdout.on('data', feed); p.stderr.on('data', feed);
    const t = setTimeout(() => p.kill('SIGKILL'), timeout);
    p.on('error', (e) => { clearTimeout(t); resolve({ code: 1, out: out + String(e.message) }); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code: code ?? 1, out }); });
  });
}
const tail = (s, n = 1200) => String(s || '').slice(-n);

/** Copy the engine, the page script and the pictures into assets/; returns the spec with _img (key -> file name). */
export function prepare(dir, spec) {
  const A = path.join(dir, 'assets'), EN = path.join(A, 'engine'), IM = path.join(A, 'img');
  for (const d of [EN, IM, path.join(A, 'audio', 'voices')]) fs.mkdirSync(d, { recursive: true });
  const style = spec.style || 'casefile';
  fs.copyFileSync(path.join(ENGINE, style === 'infographic' ? 'tt.js' : 'casefile.js'), path.join(EN, style === 'infographic' ? 'tt.js' : 'casefile.js'));
  fs.copyFileSync(path.join(NEWS_DIR, style === 'infographic' ? 'page-infographic.js' : 'page-casefile.js'), path.join(EN, style === 'infographic' ? 'page-infographic.js' : 'page-casefile.js'));
  for (const f of ['NotoSansDevanagari.ttf', 'grain.png']) fs.copyFileSync(path.join(ENGINE, 'assets', f), path.join(EN, f));
  fs.copyFileSync(path.join(ENGINE, 'assets', 'grain.png'), path.join(IM, 'grain.png'));
  const logo = spec.logo && fs.existsSync(spec.logo) ? spec.logo : path.join(ENGINE, 'assets', 'logo.png');
  fs.copyFileSync(logo, path.join(EN, 'logo.png'));
  const g = gsapFile(); if (!g) throw new Error('GSAP is missing: run hyperframes_project action "init" once (it installs the HyperFrames engine)');
  fs.copyFileSync(g, path.join(EN, 'gsap.min.js'));
  const keys = new Set();
  for (const sc of spec.scenes || []) for (const rw of sc.rows || []) for (const it of (Array.isArray(rw) ? rw : [rw])) if (it.img) keys.add(it.img);
  for (const k of spec.thumbnail?.leaders || []) keys.add(k);
  const _img = {};
  for (const k of keys) {
    const f = resolveImage(spec, k, path.join(dir, 'images'));
    if (!f) throw new Error(`image "${k}" not found in ${path.join(dir, 'images')}`);
    const name = path.basename(f); fs.copyFileSync(f, path.join(IM, name)); _img[k] = name;
  }
  return { ...spec, _img };
}

/** Voices (Sarvam, cached) and word timings. reuseFrom: other episode folders whose same lines are copied in. */
export async function voices(dir, { reuseFrom = [], onLine } = {}) {
  const spec = specOf(dir); const sj = scriptJson(spec);
  fs.mkdirSync(path.join(dir, 'assets', 'audio', 'voices'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify(sj, null, 1));
  let reused = null;
  if (reuseFrom.length) {
    const r = await run(PY, [path.join(NEWS_DIR, 'reuse.py'), dir, ...reuseFrom], { cwd: dir });
    if (r.code) throw new Error(`reusing voices failed: ${tail(r.out)}`);
    try { reused = JSON.parse(r.out.trim().split('\n').pop()); } catch { /* informational */ }
  }
  const need = sj.lines.filter((l) => !fs.readdirSync(path.join(dir, 'assets', 'audio', 'voices')).some((f) => f.startsWith(`${l.id}_`) && f.endsWith('.raw.wav'))).length;
  if (need && !fs.existsSync(SARVAM_KEY_FILE)) throw new Error(`No Sarvam key: ${need} line(s) need a voice. Save the key in ${SARVAM_KEY_FILE} (chmod 600); it is read from there only and never printed.`);
  // a changed line leaves its old cache file behind; voice.py names the new one by its text
  let r = await run(PY, [path.join(ENGINE, 'voice.py'), dir, '--voices-only'], { cwd: dir, onLine });
  if (r.code) throw new Error(`voices failed: ${tail(r.out)}`);
  r = await run(PY, [path.join(ENGINE, 'align.py'), dir], { cwd: dir, onLine });
  if (r.code) throw new Error(`word timings failed: ${tail(r.out)}`);
  const T = readJson(path.join(dir, 'assets', 'timings.json'));
  if ((spec.style || 'casefile') === 'infographic') {
    // gen_audio.py reads each line's file and the length from script.json
    T.lines.forEach((l) => { l.file = `assets/audio/voices/${l.id}.wav`; });
    const J = JSON.stringify(T); fs.writeFileSync(path.join(dir, 'assets', 'timings.json'), J); fs.writeFileSync(path.join(dir, 'assets', 'timings.js'), `window.TIMINGS=${J}`);
  }
  return { duration: T.duration, sarvam_calls: need, reused, lines: T.lines.map((l) => ({ id: l.id, start: l.start, end: l.end })), over: T.duration > MAX_SECONDS };
}

/** Write index.html and open it once: page errors, layout problems, the sound cues (sfx.json), optional frames. */
export async function page(dir, { frames = [], draft = false, scale = 0.5 } = {}) {
  let spec = specOf(dir);
  const tf = path.join(dir, 'assets', 'timings.json');
  let T = readJson(tf);
  if (!T || draft) {
    T = draftTimings(spec);
    fs.mkdirSync(path.dirname(tf), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets', 'timings.js'), `window.TIMINGS=${JSON.stringify(T)}`);
  }
  spec = prepare(dir, spec);
  fs.writeFileSync(path.join(dir, 'index.html'), indexHtml(spec, T.duration));
  const errors = [], b = await launchBrowser();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: scale });
    p.on('pageerror', (e) => errors.push(String(e.message || e).slice(0, 300)));
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 200)); });
    await p.goto('file://' + path.join(dir, 'index.html'), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready.then(() => 1));
    const layout = await p.evaluate(() => (window.__layout ? window.__layout() : []));
    if ((spec.style || 'casefile') === 'casefile') {
      const sfx = await p.evaluate(() => (window.CF ? window.CF.sfx.sort((a, b) => a[1] - b[1]) : []));
      if (!T.draft) fs.writeFileSync(path.join(dir, 'assets', 'sfx.json'), JSON.stringify(sfx));
    }
    const shots = [];
    if (frames.length) {
      const fd = path.join(dir, 'preview'); fs.mkdirSync(fd, { recursive: true });
      for (const t of frames) {
        await p.evaluate((x) => { if (window.__timelines) window.__timelines.main.seek(x, false); return 0; }, +t);
        await p.waitForTimeout(80);
        const f = path.join(fd, `${(+t).toFixed(2).padStart(6, '0')}.jpg`); await p.screenshot({ path: f, type: 'jpeg', quality: 85 }); shots.push(f);
      }
    }
    let sheet = null;
    if (shots.length) {
      const q = await b.newPage({ viewport: { width: 1620, height: 100 } });
      const cols = Math.min(6, shots.length), w = Math.floor(1600 / cols);
      await q.setContent(`<body style="margin:0;background:#222;display:flex;flex-wrap:wrap;gap:4px;padding:4px;width:1612px;font:16px sans-serif;color:#fff">${shots.map((f) => `<div style="width:${w - 4}px"><img src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}" style="width:100%"><div>${path.basename(f, '.jpg')} s</div></div>`).join('')}</body>`);
      sheet = path.join(dir, 'preview', 'sheet.jpg'); await q.screenshot({ path: sheet, type: 'jpeg', quality: 82, fullPage: true });
    }
    return { duration: T.duration, draft: !!T.draft, errors, layout, frames: shots, sheet };
  } finally { await b.close(); }
}

export async function music(dir, { onLine } = {}) {
  const spec = specOf(dir);
  if ((spec.style || 'casefile') === 'infographic') {
    const T = readJson(path.join(dir, 'assets', 'timings.json')), sj = readJson(path.join(dir, 'script.json'));
    fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify({ ...sj, duration: T.duration, audio: spec.audio || infographicAudio(spec) }, null, 1));
    const r = await run(PY, [path.join(ENGINE, 'gen_audio.py'), dir], { cwd: dir, onLine });
    if (r.code) throw new Error(`music failed: ${tail(r.out)}`);
  } else {
    fs.writeFileSync(path.join(dir, 'music.json'), JSON.stringify(musicJson(spec)));
    if (!fs.existsSync(path.join(dir, 'assets', 'sfx.json'))) throw new Error('assets/sfx.json is missing: run the page step after the voices');
    const r = await run(PY, [path.join(ENGINE, 'music.py'), dir], { cwd: dir, onLine });
    if (r.code) throw new Error(`music failed: ${/tinysoundfont/.test(r.out) ? 'the tinysoundfont module is missing: run action doctor with install: true. ' : ''}${tail(r.out)}`);
  }
  return { mix: path.join(dir, 'assets', 'audio', 'mix.wav') };
}

export async function render(dir, { workers = MAX_WORKERS, onLine } = {}) {
  const T = readJson(path.join(dir, 'assets', 'timings.json')), D = T.duration, name = path.basename(dir);
  const w = Math.max(1, Math.min(MAX_WORKERS, Math.floor(+workers || MAX_WORKERS)));
  const raw = path.join(dir, '_video.mp4');
  const r = await hf(['render', '--quality', 'delivery', '--fps', '30', '--workers', String(w), '--output', raw, '.'], { cwd: dir, timeoutMs: 3 * 3600e3, onLine });
  if (r.code || !fs.existsSync(raw)) throw new Error(`HyperFrames render failed: ${tail(r.stderr || r.stdout)}`);
  fs.mkdirSync(path.join(dir, 'out'), { recursive: true });
  const out = path.join(dir, 'out', `${name}.mp4`);
  const m = await run(findFfmpeg() || 'ffmpeg', ['-y', '-v', 'error', '-i', raw, '-i', path.join(dir, 'assets', 'audio', 'mix.wav'), '-map', '0:v:0', '-map', '1:a:0', '-t', String(D),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', '30', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', out], { cwd: dir });
  if (m.code) throw new Error(`ffmpeg failed: ${tail(m.out)}`);
  fs.rmSync(raw, { force: true });
  return { video: out, seconds: D, workers: w };
}

export async function thumb(dir) {
  let spec = prepare(dir, specOf(dir));
  const html = thumbHtml(spec, (k) => `img/${encodeURIComponent(spec._img[k] || k)}`);
  const f = path.join(dir, 'assets', 'thumb.html'); fs.writeFileSync(f, html);
  const b = await launchBrowser();
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await p.goto('file://' + f, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready.then(() => 1)); await p.waitForTimeout(150);
    const out = path.join(dir, 'thumb.jpg'); await p.screenshot({ path: out, type: 'jpeg', quality: 90 });
    const T = readJson(path.join(dir, 'assets', 'timings.json'));
    fs.writeFileSync(path.join(dir, 'youtube.txt'), youtubeText(spec, T && !T.draft ? T.duration : '?'));
    return { thumbnail: out, youtube: path.join(dir, 'youtube.txt') };
  } finally { await b.close(); }
}

/** The whole video in order, in the background job (run.mjs): voices if missing, page, music, render, thumbnail. */
export async function all(dir, { workers, reuseFrom = [], progress = () => {} } = {}) {
  const spec = specOf(dir), chk = checkSpec(spec, { imagesDir: path.join(dir, 'images') });
  if (chk.errors.length) throw new Error(`fix the spec first:\n- ${chk.errors.join('\n- ')}`);
  const res = {};
  const T = readJson(path.join(dir, 'assets', 'timings.json'));
  const sj = readJson(path.join(dir, 'script.json'));
  const fresh = T && !T.draft && sj && JSON.stringify(sj.lines) === JSON.stringify(scriptJson(spec).lines) && JSON.stringify(sj.cast) === JSON.stringify(scriptJson(spec).cast);
  if (!fresh) { progress('voices'); res.voices = await voices(dir, { reuseFrom }); }
  const T2 = readJson(path.join(dir, 'assets', 'timings.json'));
  if (T2.duration > MAX_SECONDS) throw new Error(`the voices are ${T2.duration} s long: cut lines to stay under ${MAX_SECONDS} s`);
  progress('page'); const pg = await page(dir);
  if (pg.errors.length) throw new Error(`the page has errors:\n- ${pg.errors.join('\n- ')}`);
  progress('music'); await music(dir);
  progress('render'); res.render = await render(dir, { workers, onLine: (l) => { const m = l.match(/(\d{1,3})%/); if (m) progress('render', +m[1]); } });
  progress('thumbnail'); res.thumb = await thumb(dir);
  return { ...res, layout: pg.layout };
}

export const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
export function startJob(dir, opts = {}) {
  const job = path.join(dir, 'job.json'), cur = readJson(job);
  if (cur && cur.state === 'running' && pidAlive(cur.pid)) return { already: true, job: cur };
  const log = fs.openSync(path.join(dir, 'job.log'), 'w');
  const ch = spawn(process.execPath, [path.join(NEWS_DIR, 'run.mjs'), dir, JSON.stringify(opts)], { detached: true, stdio: ['ignore', log, log], env: process.env });
  ch.unref();
  const j = { state: 'running', pid: ch.pid, step: 'starting', started: new Date().toISOString() };
  fs.writeFileSync(job, JSON.stringify(j, null, 1));
  return { already: false, job: j };
}
export const jobOf = (dir) => {
  const j = readJson(path.join(dir, 'job.json'));
  if (j && j.state === 'running' && !pidAlive(j.pid)) return { ...j, state: 'failed', error: j.error || `the job stopped (see ${path.join(dir, 'job.log')})` };
  return j;
};
export function stopJob(dir) {
  const j = readJson(path.join(dir, 'job.json'));
  if (!j || j.state !== 'running') return false;
  try { process.kill(-j.pid, 'SIGTERM'); } catch { try { process.kill(j.pid, 'SIGTERM'); } catch { /* gone */ } }
  fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ ...j, state: 'stopped' }, null, 1));
  return true;
}

/** What this computer needs for the theme; with install, the music module goes into the agent's home. */
export function doctor({ install = false } = {}) {
  const has = (code) => spawnSync(PY, ['-c', code], { encoding: 'utf8', env: env() }).status === 0;
  const pylib = path.join(HOME_DIR, 'news-pylib');
  const tsf = `import sys; sys.path.insert(0, ${JSON.stringify(pylib)}); import tinysoundfont`;
  let tinysoundfont = has(tsf), installed = null;
  if (!tinysoundfont && install) {
    const r = spawnSync(PY, ['-m', 'pip', 'install', '--quiet', '--target', pylib, 'tinysoundfont'], { encoding: 'utf8', timeout: 300e3 });
    installed = r.status === 0 ? 'tinysoundfont' : `pip failed: ${tail(r.stderr, 300)}`; tinysoundfont = has(tsf);
  }
  const sf2 = [process.env.OPSCODE_NEWS_SF2, ...fs.globSync?.('/usr/share/sounds/sf2/*.sf2') || [], ...(fs.globSync?.('/snap/vlc/*/usr/share/sounds/sf2/TimGM6mb.sf2') || [])].find((f) => f && fs.existsSync(f)) || null;
  return {
    python: has('import sys'), numpy_scipy: has('import numpy, scipy'), opencv_rembg: has('import cv2, rembg'), tinysoundfont, installed,
    soundfont: sf2, ffmpeg: !!findFfmpeg(), gsap: !!gsapFile(), sarvam_key_file: fs.existsSync(SARVAM_KEY_FILE),
    fixes: [
      !has('import numpy, scipy') && 'pip install numpy scipy',
      !has('import cv2, rembg') && 'pip install opencv-python rembg (only for action cutout)',
      !tinysoundfont && 'run action doctor with install: true (pip install --target ~/.opscode/agents/video-studio/news-pylib tinysoundfont)',
      !sf2 && 'sudo apt install timgm6mb-soundfont (or set OPSCODE_NEWS_SF2 to a General MIDI .sf2)',
      !gsapFile() && 'hyperframes_project action init (installs the HyperFrames engine and GSAP)',
      !fs.existsSync(SARVAM_KEY_FILE) && `save the Sarvam key in ${SARVAM_KEY_FILE} (chmod 600)`,
    ].filter(Boolean),
  };
}
