// Build and change a storyboard in small steps. Free models cut off long tool calls: a whole
// storyboard in one write_file stopped after 1.3-5.5k characters four times in one chat (2026-11-28),
// and edit_file could not find Hindi lines to replace. Here the model sends the settings, then a few
// scenes per call, and changes a scene by its number. Storyboards always live in video/<name>/.
import fs from 'node:fs';
import path from 'node:path';
import { slug } from '../pipeline.mjs';
import { validate } from '../schema/validate.mjs';
import { TOON_LIMITS } from '../toon/schema.mjs';

export const MAX_SCENES_PER_CALL = 4;
export const MAX_STORYBOARD_SCENES = 16;

/** The 3D Cartoon style cuts faster, so its storyboards may have more scenes. */
const maxScenes = (sb) => (/3d.?(cartoon|toon|animat)/i.test(`${sb.look} ${sb.style} ${sb.art?.style ?? sb.art}`) ? TOON_LIMITS.scenes : MAX_STORYBOARD_SCENES);
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function writeJson(f, v) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 2) + '\n');
  fs.renameSync(tmp, f);
}

/**
 * Where a project's storyboard goes: <cwd>/video/<name>/storyboard.json. A path already inside a
 * video/<name>/ folder is kept; a loose file or folder elsewhere (e.g. ~/muchukunda.json) is moved
 * into video/<name>/, named from the title or the file name.
 */
export function projectFile(cwd, given, title, kind = 'storyboard') {
  const fileName = `${kind === 'film' ? 'film' : 'storyboard'}.json`;
  if (given) {
    const abs = path.resolve(cwd, String(given));
    const isFile = /\.json$/i.test(abs);
    const dir = isFile ? path.dirname(abs) : abs;
    if (path.basename(path.dirname(dir)) === 'video' && path.dirname(dir) !== path.resolve(cwd)) {
      return isFile ? abs : path.join(dir, fileName);
    }
    const base = isFile ? path.basename(abs, '.json').replace(/[_-]?(storyboard|film)$/i, '') : path.basename(abs);
    return path.join(path.resolve(cwd), 'video', slug(base || title), fileName);
  }
  return path.join(path.resolve(cwd), 'video', slug(title), fileName);
}

/** The most recently changed video/<name>/storyboard.json (or film.json) under cwd, or null. */
export function latestStoryboard(cwd) {
  const root = path.join(path.resolve(cwd), 'video');
  let best = null;
  let names;
  try { names = fs.readdirSync(root); } catch { return null; }
  for (const n of names) {
    for (const f of ['storyboard.json', 'film.json']) {
      const p = path.join(root, n, f);
      let st; try { st = fs.statSync(p); } catch { continue; }
      if (!best || st.mtimeMs > best.t) best = { p, t: st.mtimeMs };
    }
  }
  return best?.p || null;
}

/** The storyboard file named by `path` (a file, a project folder or a project name). No path: the
 *  newest project in this folder (models often leave the path out after "start"). */
export function findStoryboard(cwd, given) {
  if (!given) return latestStoryboard(cwd);
  const abs = path.resolve(cwd, String(given));
  const tries = /\.json$/i.test(abs) ? [abs] : [path.join(abs, 'storyboard.json'), path.join(abs, 'film.json'), path.join(cwd, 'video', String(given), 'storyboard.json'), path.join(cwd, 'video', String(given), 'film.json')];
  return tries.find((f) => fs.existsSync(f)) || null;
}

function oneLine(s) {
  const t = s.headline || s.title || s.question || s.text || s.narration || (Array.isArray(s.lines) && s.lines[0]?.text) || '';
  return String(t).replace(/\s+/g, ' ').slice(0, 70);
}

/** Short outline: settings and one line per scene. */
export function outline(sb, file) {
  const top = ['title', 'type', 'platform', 'look', 'language'].filter((k) => sb[k]).map((k) => `${k}: ${typeof sb[k] === 'string' ? sb[k] : JSON.stringify(sb[k])}`).join(', ');
  const cast = Array.isArray(sb.cast) && sb.cast.length ? `\ncast: ${sb.cast.map((c) => c.id).join(', ')}` : '';
  const scenes = (sb.scenes || []).map((s, i) => `${i + 1}. ${s.template || '?'}${s.background ? ` @${s.background}` : ''}: ${oneLine(s)}`).join('\n');
  return `${file}\n${top}${cast}\n${(sb.scenes || []).length} scene(s):\n${scenes || '(none yet)'}`;
}

/** Errors that matter while building (a storyboard with 1 scene is fine until it is finished). */
function quickCheck(sb, baseDir) {
  const scenes = sb.scenes || [];
  const pad = Array.from({ length: Math.max(0, 2 - scenes.length) }, () => ({ template: 'cta', headline: 'x' }));
  const v = validate({ ...sb, scenes: [...scenes, ...pad] }, { baseDir, limits: { scenes: 1000 } });
  return v.errors.filter((e) => e.path !== 'scenes').slice(0, 8);
}

const fmt = (errs) => errs.map((e, i) => `${i + 1}. ${e.path}: ${e.message}${e.fix ? ` → FIX: ${e.fix}` : ''}`).join('\n');

/**
 * action: start | add_scenes | set_scene | remove_scene | set | show | to_film
 * Returns { ok, text, data }.
 */
/** Models sometimes send a list or object as JSON text ("scenes": "[{...}]"): read it. */
function asJson(v) {
  if (typeof v !== 'string') return v;
  const t = v.trim();
  if (!/^[[{]/.test(t)) return v;
  try { return JSON.parse(t); } catch { return v; }
}

export function storyboardTool(params = {}, { cwd = process.cwd() } = {}) {
  params = { ...params, fields: asJson(params.fields), scenes: asJson(params.scenes) };
  const action = params.action || 'show';
  if (action === 'start') {
    const fields = isObj(params.fields) ? params.fields : {};
    if (!fields.title) return { ok: false, text: 'start needs fields.title (and usually type, platform, voice, cast, look).' };
    const file = projectFile(cwd, params.path, fields.title);
    const existing = fs.existsSync(file) ? readJson(file) : null;
    if (existing && !params.overwrite) {
      return { ok: false, text: `A storyboard already exists: ${file} (${(existing.scenes || []).length} scenes). Use add_scenes / set_scene to change it, or start with overwrite: true to begin again.`, data: { file } };
    }
    const sb = { version: 1, ...fields, scenes: Array.isArray(fields.scenes) ? fields.scenes.slice(0, MAX_SCENES_PER_CALL) : [] };
    writeJson(file, sb);
    const errs = quickCheck(sb, path.dirname(file));
    return { ok: true, text: `Started ${file}.${errs.length ? `\nFix these settings with action "set":\n${fmt(errs)}` : ''}\nNext: add the scenes with action "add_scenes", ${MAX_SCENES_PER_CALL} at most per call, in order.`, data: { file } };
  }

  const file = findStoryboard(cwd, params.path);
  if (!file) return { ok: false, text: `No storyboard found at ${params.path || '(no path)'}. Start one with action "start" (or call video_status to see the projects).` };
  const sb = readJson(file);
  if (!Array.isArray(sb.scenes)) sb.scenes = [];
  const n = sb.scenes.length;
  const sceneIndex = () => {
    const i = Number(params.scene);
    if (!Number.isInteger(i) || i < 1 || i > n) return null;
    return i - 1;
  };

  if (action === 'show') return { ok: true, text: outline(sb, file), data: { file, scenes: n } };

  if (action === 'add_scenes') {
    let scenes = Array.isArray(params.scenes) ? params.scenes : isObj(params.scenes) ? [params.scenes] : [];
    scenes = scenes.filter(isObj);
    if (!scenes.length) return { ok: false, text: 'add_scenes needs "scenes": a list of 1-4 scene objects.' };
    let note = '';
    if (scenes.length > MAX_SCENES_PER_CALL) note = ` (only the first ${MAX_SCENES_PER_CALL} were added; send the rest in the next call)`;
    scenes = scenes.slice(0, MAX_SCENES_PER_CALL);
    const at = params.after != null ? Math.max(0, Math.min(n, Number(params.after) || 0)) : n;
    sb.scenes.splice(at, 0, ...scenes);
    writeJson(file, sb);
    const errs = quickCheck(sb, path.dirname(file)).filter((e) => scenes.some((_, k) => e.path.startsWith(`scenes[${at + k}]`)));
    const most = maxScenes(sb), tooMany = sb.scenes.length > most ? `\n${sb.scenes.length} scenes is more than ${most}: when all are added, call action "to_film" to turn it into a film (any length).` : '';
    return { ok: true, text: `Added ${scenes.length} scene(s) as ${at + 1}-${at + scenes.length}${note}. ${file} now has ${sb.scenes.length} scene(s).${errs.length ? `\nFix with set_scene:\n${fmt(errs)}` : ''}${tooMany}\nNext: add more scenes, or call video_validate when all are in.`, data: { file, scenes: sb.scenes.length } };
  }

  if (action === 'set_scene') {
    const i = sceneIndex();
    if (i == null) return { ok: false, text: `set_scene needs "scene": a number from 1 to ${n}.` };
    if (!isObj(params.fields)) return { ok: false, text: 'set_scene needs "fields": the fields to change, e.g. { "narration": "..." } (null removes a field).' };
    const s = params.replace ? { ...params.fields } : { ...sb.scenes[i] };
    if (!params.replace) for (const [k, v] of Object.entries(params.fields)) { if (v === null) delete s[k]; else s[k] = v; }
    sb.scenes[i] = s;
    writeJson(file, sb);
    const errs = quickCheck(sb, path.dirname(file)).filter((e) => e.path.startsWith(`scenes[${i}]`));
    return { ok: true, text: `Scene ${i + 1} updated (${s.template}: ${oneLine(s)}).${errs.length ? `\nStill to fix:\n${fmt(errs)}` : ''}\nNext: video_validate, then video_preview or video_render.`, data: { file } };
  }

  if (action === 'remove_scene') {
    const i = sceneIndex();
    if (i == null) return { ok: false, text: `remove_scene needs "scene": a number from 1 to ${n}.` };
    const [gone] = sb.scenes.splice(i, 1);
    writeJson(file, sb);
    return { ok: true, text: `Removed scene ${i + 1} (${gone.template}: ${oneLine(gone)}). ${sb.scenes.length} scene(s) left.`, data: { file } };
  }

  if (action === 'set') {
    if (!isObj(params.fields)) return { ok: false, text: 'set needs "fields": top-level settings to change, e.g. { "platform": "youtube-short" } (null removes one).' };
    for (const [k, v] of Object.entries(params.fields)) { if (k === 'scenes') continue; if (v === null) delete sb[k]; else sb[k] = v; }
    writeJson(file, sb);
    return { ok: true, text: `Settings updated in ${file}.`, data: { file } };
  }

  if (action === 'to_film') {
    if (/film\.json$/.test(file)) return { ok: true, text: `${file} is already a film.`, data: { file } };
    const per = Math.max(4, Math.min(12, Number(params.shotsPerSequence) || 8));
    const { scenes, ...top } = sb;
    const sequences = [];
    for (let k = 0; k < scenes.length; k += per) sequences.push({ id: `part-${sequences.length + 1}`, title: oneLine(scenes[k]) || `Part ${sequences.length + 1}`, shots: scenes.slice(k, k + per).map((s, j) => ({ id: `s${k + j + 1}`, ...s })) });
    const filmFile = path.join(path.dirname(file), 'film.json');
    writeJson(filmFile, { ...top, sequences });
    fs.renameSync(file, `${file}.before-film`);
    return { ok: true, text: `Made ${filmFile}: ${scenes.length} shots in ${sequences.length} sequence(s). The old storyboard is kept as storyboard.json.before-film.\nNext: video_validate on film.json, then video_film_render.`, data: { file: filmFile } };
  }

  return { ok: false, text: `Unknown action "${action}". Use start, add_scenes, set_scene, remove_scene, set, show or to_film.` };
}
