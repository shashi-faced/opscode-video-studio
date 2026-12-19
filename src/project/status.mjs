// Where each video project in the workspace stands, read from the files on disk (so it is right
// after a revert, a crash or a new chat): storyboard or film written? valid? rendered? Next step.
import fs from 'node:fs';
import path from 'node:path';
import { validateFile, loadStoryboard } from '../schema/validate.mjs';
import { isFilm } from '../film/film.mjs';

const BOARD_NAMES = ['storyboard.json', 'film.json'];
const localTime = (ms) => { const d = new Date(ms); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };

/** Storyboard/film files: <dir>/video/<name>/, <dir>/<name>/ and <dir> itself. */
export function findBoards(dir) {
  const out = new Set();
  const add = (d) => { for (const n of BOARD_NAMES) { const f = path.join(d, n); if (fs.existsSync(f)) out.add(f); } };
  const subdirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map(e => path.join(d, e.name)); } catch { return []; } };
  add(dir);
  for (const d of subdirs(path.join(dir, 'video'))) add(d);
  for (const d of subdirs(dir)) add(d);
  return [...out];
}

/** Finished MP4s under a project folder (out/ and next to the storyboard), newest first. */
function videosIn(dir) {
  const found = [];
  const walk = (d, depth) => {
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(d, e.name);
      if (e.isDirectory() && depth < 3 && !['shots', 'build', 'node_modules', '.cache'].includes(e.name)) walk(p, depth + 1);
      else if (e.isFile() && /\.mp4$/i.test(e.name) && !/^(chunk-|segment)/.test(e.name)) found.push({ file: p, at: mtime(p), sizeMB: +(fs.statSync(p).size / 1048576).toFixed(2) });
    }
  };
  walk(dir, 0);
  return found.sort((a, b) => b.at - a.at);
}

/** Status of one storyboard.json / film.json. */
export function boardStatus(file) {
  const dir = path.dirname(file);
  const at = mtime(file);
  let raw = null;
  try { raw = loadStoryboard(file); } catch (e) {
    return { file, title: null, kind: 'storyboard', valid: false, errors: [`not valid JSON: ${e.message}`], videos: [], next: `fix the JSON in ${file}, then call video_validate` };
  }
  const film = isFilm(raw);
  const v = film ? { ok: true, errors: [] } : validateFile(file);
  const videos = videosIn(dir).filter(x => x.at > 0);
  const fresh = videos.find(x => x.at >= at);
  const kind = film ? 'film' : 'storyboard';
  const scenes = film ? (raw.sequences || []).reduce((n, s) => n + (s.shots || []).length, 0) : (raw.scenes || []).length;
  let next;
  if (!v.ok) next = `fix the ${v.errors.length} error(s) with edit_file, then call video_validate`;
  else if (fresh) next = `done: the video is ${fresh.file}. Tell the user, or make the change they ask for`;
  else if (film) next = `call video_validate, then video_film_render (unchanged shots are reused${videos.length ? '; the last film is older than film.json' : ''})`;
  else next = `call video_preview, then video_render${videos.length ? ' (the last video is older than the storyboard)' : ''}`;
  return { file, title: raw.title || null, kind, scenes, valid: v.ok, errors: (v.errors || []).slice(0, 5).map(e => e.message || String(e)), updatedAt: new Date(at).toISOString(), changed: localTime(at), videos: videos.slice(0, 3), next };
}

/** Every project in the workspace, most recently changed first. target: a storyboard/film path or folder. */
export function projectStatus(cwd, target) {
  let boards;
  if (target) {
    const t = path.resolve(cwd, target);
    boards = fs.existsSync(t) && fs.statSync(t).isDirectory() ? findBoards(t) : (fs.existsSync(t) ? [t] : []);
  } else boards = findBoards(cwd);
  return boards.map(boardStatus).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 8);
}

export function statusText(rows, cwd, target) {
  if (!rows.length) {
    return `No storyboard.json or film.json found ${target ? `at ${target}` : `in ${cwd} (looked in ./video/<name>/, ./<name>/ and here)`}. Nothing has been written yet: start one with video_storyboard (action "start", then "add_scenes" 4 at a time), then call video_validate.`;
  }
  return rows.map((r, i) => `${i + 1}. ${r.title ? `"${r.title}" ` : ''}${r.kind}: ${r.file}\n   ${r.scenes} ${r.kind === 'film' ? 'shots' : 'scenes'}, changed ${r.changed}, ${r.valid ? 'valid' : `NOT valid (${r.errors.join('; ')})`}${r.videos.length ? `\n   video: ${r.videos[0].file} (${r.videos[0].sizeMB} MB)` : ''}\n   Next: ${r.next}`).join('\n')
    + (rows.length > 1 ? '\nThe first one is the most recent: continue with it unless the user means another.' : '');
}
