// "3D Cartoon" style (plan 20): the picture behind each place. In order: the user's own image, a picture painted by the
// free local SDXL-Turbo model (only if Python already has it; nothing is downloaded), or the code-drawn place.
// The painter makes four candidates per place and keeps the best one; all four stay in the cache for "backdropPick".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HOME_DIR } from '../deps/locate.mjs';
import { STAGE } from '../schema/spec.mjs';
import { backdropKey } from './direct.mjs';
import { positivePrompt } from './schema.mjs';

const PY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'paint_backdrop.py');
export const BACKDROP_DIR = path.join(HOME_DIR, 'cache', 'backdrops');
const CANDIDATES = 4;
/** The model needs about this much free memory; with less it would push the computer into swapping. */
const NEED_GB = 14;

/** What stands in each place. Only things that are there: the model draws whatever is named, even after "no". */
const PLACE_WORDS = {
  meadow: 'green meadow with wild flowers, rolling hills, a few round trees', forest: 'deep forest clearing, tall trees, mossy roots, ferns, shafts of light', mountains: 'mountain valley, snow peaks, pine trees, rocky path', beach: 'sandy beach, turquoise sea, palm trees, gentle waves',
  village: 'old Indian village lane, mud houses with thatched roofs, clay pots, banyan tree', city: 'city street, colourful shops, street lamps, tall buildings behind', sky: 'above the clouds, bright towering clouds, soft light', space: 'surface of a small planet, starry sky, nebula, ringed planet', underwater: 'coral reef under water, sun rays, sea plants, sandy sea floor',
  home: 'cosy living room, sofa, window, lamp, rug, picture frames', bedroom: 'cosy bedroom, bed with blanket, window, bedside lamp', classroom: 'school classroom, blackboard, wooden desks, large window', office: 'modern office, desks with computers, large windows, plants', festival: 'festival street, strings of lights, flower garlands, rows of oil lamps',
  ashram: 'hermitage in a forest, thatched huts, sacred fire pit, clay pots, tall trees', palace: 'ancient Indian royal palace hall, carved sandstone pillars, scalloped arches, hanging oil lamps, silk drapes, patterned stone floor', temple: 'ancient stone temple courtyard, carved towers, stone steps, flags', ghat: 'river ghat with stone steps, wide river, temples on the far bank, oil lamps',
  kailash: 'snowy Himalayan plateau, sacred snow peak, ice, thin clouds', cosmos: 'cosmic ocean of clouds, golden light, stars, galaxies', battlefield: 'wide dusty battlefield plain, war flags on poles, broken chariot wheels, dust clouds', lanka: 'golden island city, golden towers, sea, palm trees',
  river: 'river bank, calm water, reeds, smooth stones, trees', desert: 'desert dunes, warm sand, distant rocks', farm: 'golden wheat field, farm hut, scarecrow posts, hills', cave: 'large cave, rock walls, light from the entrance',
};
const TIME_WORDS = { day: 'bright warm daylight', sunset: 'golden sunset light, orange sky', night: 'moonlit night, deep blue tones, soft moonlight' };
const promptFor = (b) => `${positivePrompt(b.words || '') || PLACE_WORDS[b.place] || b.place}, ${TIME_WORDS[b.time] || TIME_WORDS.day}, open empty ground in front`;

/** Size to paint at: the frame's shape, about 0.6 megapixel, in steps of 64. */
export function paintSize(format) { const st = STAGE[format] || STAGE['9:16'], a = st.width / st.height, k = Math.sqrt(590000 / a); return [Math.round((k * a) / 64) * 64, Math.round(k / 64) * 64]; }

let ready;
/** Can the painter run here? { ok, why }. Checks only; never installs. */
export function painterReady() {
  if (ready) return ready;
  if (process.env.OPSCODE_VIDEO_BACKDROPS === 'drawn') return (ready = { ok: false, why: 'turned off (OPSCODE_VIDEO_BACKDROPS=drawn)' });
  const python = process.env.OPSCODE_VIDEO_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
  const r = spawnSync(python, [PY, '--check'], { encoding: 'utf8', timeout: 20000 });
  return (ready = r.status === 0 ? { ok: true, python } : { ok: false, why: String(r.stdout || r.error?.message || 'Python was not found').trim().split('\n').at(-1) });
}

/** Every different backdrop a storyboard needs. */
export function backdropList(sb) {
  const seen = new Map();
  for (const s of sb.scenes) if (s.template === 'story' || s.template === 'dialogue') { const key = backdropKey(s); if (!seen.has(key)) seen.set(key, { key, place: s.background || 'meadow', time: s.time || 'day', words: s.backdrop || '', image: s.backdropImage || null, pick: s.backdropPick || null }); }
  return [...seen.values()];
}

/**
 * Pictures for a storyboard: { files: { key: absolute path }, note }. Places without a picture are drawn in code.
 * opts.paint false: use pictures already made, start no painter (checks and previews stay quick).
 */
export async function prepareBackdrops(sb, { baseDir, paint = true, onProgress = () => {} } = {}) {
  const files = {}, jobs = [], [w, h] = paintSize(sb.format);
  const list = backdropList(sb), wantPaint = sb.backdrops !== 'drawn';
  for (const b of list) {
    if (b.image) { files[b.key] = path.resolve(baseDir, b.image); continue; }
    if (!wantPaint) continue;
    const prompt = promptFor(b), id = crypto.createHash('sha1').update(JSON.stringify(['sdxl-turbo-2', w, h, prompt])).digest('hex').slice(0, 16);
    const file = (k) => path.join(BACKDROP_DIR, `${id}-${k}.jpg`), best = path.join(BACKDROP_DIR, `${id}.json`);
    const use = () => { try { files[b.key] = file(b.pick || JSON.parse(fs.readFileSync(best, 'utf8')).best); if (!fs.existsSync(files[b.key])) delete files[b.key]; } catch { /* not painted yet */ } return !!files[b.key]; };
    if (!use()) jobs.push({ id, prompt, use });
  }
  if (!jobs.length) return { files, note: null };
  if (!paint) return { files, note: null };
  const p = painterReady();
  if (!p.ok) return { files, note: sb.backdrops === 'painted' ? `backdrops drawn in code: the local painter is not available (${p.why})` : null };
  const free = os.freemem() / 2 ** 30;
  if (free < NEED_GB && !process.env.OPSCODE_VIDEO_PAINT_ANYWAY) return { files, note: `backdrops drawn in code: painting needs about ${NEED_GB} GB of free memory and ${free.toFixed(0)} GB is free; close other apps and render again for painted ones` };
  fs.mkdirSync(BACKDROP_DIR, { recursive: true });
  const uniq = [...new Map(jobs.map((j) => [j.id, j])).values()];
  onProgress({ stage: 'backdrops', done: 0, total: uniq.length });
  const err = await run(p.python, { dir: BACKDROP_DIR, width: w, height: h, candidates: CANDIDATES, jobs: uniq.map(({ id, prompt }) => ({ id, prompt })) }, (n) => onProgress({ stage: 'backdrops', done: n, total: uniq.length }));
  const missing = jobs.filter((j) => !j.use()).length;
  return { files, note: missing ? `${missing} backdrop(s) drawn in code: painting failed (${err || 'no picture was made'})` : null };
}

function run(python, job, onDone) {
  return new Promise((resolve) => {
    const nice = process.platform !== 'win32' ? ['nice', ['-n', '10', python]] : [python, []];
    const c = spawn(nice[0], [...nice[1], PY], { stdio: ['pipe', 'pipe', 'pipe'] }); let err = '', n = 0, buf = '';
    c.stdout.on('data', (d) => { buf += d; let k; while ((k = buf.indexOf('\n')) >= 0) { if (buf.slice(0, k).startsWith('DONE')) onDone(++n); buf = buf.slice(k + 1); } });
    c.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    c.on('error', (e) => resolve(e.message)); c.on('close', (code) => resolve(code ? err.trim().split('\n').at(-1) || `exit ${code}` : null));
    c.stdin.on('error', () => {}); c.stdin.end(JSON.stringify(job));
  });
}
