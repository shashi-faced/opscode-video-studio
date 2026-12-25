// News explainer (Trend Topic) theme: faceless Hindi news-explainer Shorts (1080×1920, < 180 s) in the two
// Trend Topic looks: the "case file" paper collage (default; kavya + rohan, the talking voter, sampled music)
// and the old navy "infographic" (shubh, string pad). The engine is the channel's own (src/news/engine/,
// copied by scripts/sync-news-engine.mjs); src/news/ builds each episode's page from an episode.json spec.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { NEWS_DIR, ENGINE, checkSpec, estimate } from './news/build.mjs';
import * as P from './news/pipeline.mjs';

const ACTIONS = ['guide', 'write', 'read', 'check', 'cutout', 'preview', 'voices', 'start', 'status', 'stop', 'thumbnail', 'doctor', 'list'];
const ROOT_DIR = () => process.env.OPSCODE_NEWS_DIR || path.join(os.homedir(), 'Documents', 'Trend Topic');
const LAST = () => path.join(ROOT_DIR(), '.last-episode');

export const NEWS_EXPLAINER_DEF = {
  name: 'video_news_explainer',
  description: 'Theme "news explainer" (type news-explainer, the Trend Topic style): a faceless Hindi news-explainer Short (1080×1920, under 180 s). style casefile (default): paper collage with a flying camera, halftone leader cut-outs, stamps, a talking "आम वोटर" cartoon, word-synced captions, kavya + rohan Sarvam voices, sampled music; style infographic: the old navy cards look with one narrator (shubh) and a string pad. Neutral, with a disclaimer and subscribe end card, 2-3 short leader statements at most, facts checked against news sources, the most surprising line in the first 6 s, leader photos on the thumbnail. No storyboard: write an episode.json. Steps: guide (read once) → write → check (fix errors) → cutout (leader photos) → preview draft: true → voices → preview → start (background render, ≤ 4 workers) → status (video, thumb.jpg, youtube.txt).',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ACTIONS },
      project: { type: 'string', description: 'Episode folder (absolute, or a name under ~/Documents/Trend Topic). Omit for the last one used.' },
      name: { type: 'string', description: 'write: folder name for a new episode, e.g. "13_budget".' },
      spec: { type: 'object', description: 'write: the whole episode.json {style, title, topic, date, sources, lines, scenes, chapters, music, end, thumbnail, youtube}.' },
      part: { type: 'string', enum: ['all', 'example', 'example_short'], description: 'guide: the guide, or a complete example episode.json.' },
      photo: { type: 'string', description: 'cutout: path of a leader photo (jpg/png).' },
      key: { type: 'string', description: 'cutout: image key, e.g. "modi" (saved as images/<key>.png).' },
      draft: { type: 'boolean', description: 'preview: use estimated timings (before the voices exist).' },
      times: { type: 'array', items: { type: 'number' }, description: 'preview: seconds to look at (default: each scene).' },
      reuse_from: { type: 'array', items: { type: 'string' }, description: 'voices/start: older episode folders; their identical lines are reused (no Sarvam credit).' },
      workers: { type: 'number', description: 'start: render workers (1-4, default 4).' },
      install: { type: 'boolean', description: 'doctor: install the music module (tinysoundfont) into the agent home.' },
    },
    required: ['action'],
  },
};

const ok = (text, extra = {}) => ({ ok: true, text, ...extra });
const fail = (text, extra = {}) => ({ ok: false, text, ...extra });
const readJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

function projectDir(p, { create = false } = {}) {
  let d = p ? (path.isAbsolute(p) ? p : path.join(ROOT_DIR(), p)) : (fs.existsSync(LAST()) ? fs.readFileSync(LAST(), 'utf8').trim() : '');
  if (!d) return null;
  if (create) fs.mkdirSync(path.join(d, 'images'), { recursive: true });
  if (!fs.existsSync(path.join(d, 'episode.json')) && !create) return null;
  try { fs.mkdirSync(ROOT_DIR(), { recursive: true }); fs.writeFileSync(LAST(), d); } catch { /* not important */ }
  return d;
}
const report = (c) => [
  `About ${c.estimate.seconds} s (first line ~${c.estimate.first_line} s).`,
  c.errors.length ? `ERRORS (${c.errors.length}), fix and write again:\n- ${c.errors.join('\n- ')}` : 'No errors.',
  c.warnings.length ? `Warnings:\n- ${c.warnings.join('\n- ')}` : '',
].filter(Boolean).join('\n');

export async function newsExplainer(params = {}, ctx = {}) {
  const { action } = params || {};
  if (!ACTIONS.includes(action)) return fail(`Unknown action "${action}". Use one of: ${ACTIONS.join(', ')}.`);
  try {
    switch (action) {
      case 'guide': {
        if (params.part === 'example' || params.part === 'example_short') {
          const f = path.join(NEWS_DIR, 'examples', params.part === 'example' ? 'teen_chaal.json' : 'teen_chaal_short.json');
          return ok(`A complete episode.json (Trend Topic Ep 12, "तीन चालें", case-file style; its sources are placeholders):\n${fs.readFileSync(f, 'utf8')}`);
        }
        return ok(fs.readFileSync(path.join(NEWS_DIR, 'guide.md'), 'utf8'));
      }
      case 'write': {
        if (!params.spec) return fail('write needs spec: the whole episode.json.');
        const dir = projectDir(params.project || params.name || `${new Date().toISOString().slice(0, 10)}_news`, { create: true });
        fs.writeFileSync(path.join(dir, 'episode.json'), JSON.stringify(params.spec, null, 1));
        const c = checkSpec(params.spec, { imagesDir: path.join(dir, 'images') });
        return ok(`Saved ${path.join(dir, 'episode.json')} (${params.spec.style || 'casefile'} style, ${params.spec.lines?.length || 0} lines, ${params.spec.scenes?.length || 0} scenes).\n${report(c)}\nNext: ${c.errors.length ? 'fix the errors, then write again' : 'cutout for missing leader pictures, then preview with draft: true'} (video_news_explainer action check / cutout / preview).`, { data: { project: dir, errors: c.errors.length, warnings: c.warnings.length, seconds: c.estimate.seconds } });
      }
      case 'read': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        return ok(fs.readFileSync(path.join(dir, 'episode.json'), 'utf8'), { data: { project: dir } });
      }
      case 'check': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        const c = checkSpec(P.specOf(dir), { imagesDir: path.join(dir, 'images') });
        return ok(report(c), { data: { project: dir, errors: c.errors.length, warnings: c.warnings.length, seconds: c.estimate.seconds } });
      }
      case 'cutout': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        if (!params.photo || !fs.existsSync(params.photo)) return fail('cutout needs photo: the path of a saved leader photo.');
        if (!/^[A-Za-z0-9_-]+$/.test(params.key || '')) return fail('cutout needs key: a short name like "modi".');
        const out = path.join(dir, 'images', `${params.key}.png`); fs.mkdirSync(path.dirname(out), { recursive: true });
        const r = spawnSync(P.PY, [path.join(ENGINE, 'cutout.py'), params.photo, out], { encoding: 'utf8', timeout: 600e3 });
        if (r.status !== 0) return fail(`cutout failed: ${String(r.stderr || r.stdout).slice(-600)}\n(needs: pip install rembg opencv-python)`);
        return ok(`Cut-out saved: ${out}. Look at it: one person, face clear, no extra hands or text.`, { imageFile: out, files: [out] });
      }
      case 'preview': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        const spec = P.specOf(dir), c = checkSpec(spec, { imagesDir: path.join(dir, 'images') });
        if (c.errors.length) return fail(`Fix the spec first:\n- ${c.errors.join('\n- ')}`);
        const T = readJson(path.join(dir, 'assets', 'timings.json'));
        const draft = params.draft || !T || T.draft;
        const est = draft ? estimate(spec) : T, starts = {}; est.lines.forEach((l) => { starts[l.id] = l; });
        const times = params.times?.length ? params.times : [0.6, ...(spec.scenes || []).slice(1).map((s) => +(starts[s.line]?.start + 2.2).toFixed(1)), ...(spec.end ? [+(starts[spec.end.line]?.end - 1).toFixed(1)] : [])].filter((x) => x >= 0 && x < est.duration).slice(0, 18);
        const r = await P.page(dir, { frames: times, draft, scale: 0.4 });
        const lay = r.layout.map((x) => `- ${x.scene}: ${x.problems.join('; ')}`).join('\n');
        return ok(`${r.draft ? 'DRAFT preview (estimated timings, no voices yet)' : 'Preview'}: ${r.duration} s, frames at ${times.join(', ')} s.\n${r.errors.length ? `Page errors:\n- ${r.errors.join('\n- ')}\n` : ''}${lay ? `Layout:\n${lay}\n` : 'Layout fits.\n'}Look at the sheet: text cut off, items on top of the captions (screen y 1466-1700), faces covered?`, { imageFile: r.sheet, files: r.sheet ? [r.sheet] : [], data: { project: dir, errors: r.errors, layout: r.layout, frames: r.frames } });
      }
      case 'voices': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        const c = checkSpec(P.specOf(dir), { imagesDir: path.join(dir, 'images') });
        if (c.errors.length) return fail(`Fix the spec first:\n- ${c.errors.join('\n- ')}`);
        const v = await P.voices(dir, { reuseFrom: params.reuse_from || [], onLine: ((n) => () => { if (n++ % 20 === 0) ctx.onProgress?.({ stage: 'voices' }); })(0) });
        return ok(`Voices ready: ${v.duration} s${v.over ? ` — OVER ${180} s: cut lines and run voices again` : ''}. Sarvam made ${v.sarvam_calls} new line(s)${v.reused ? `, ${v.reused.reused_or_cached}/${v.reused.lines} came from the cache or older episodes` : ''}.\n${v.lines.map((l) => `${l.id} ${l.start.toFixed(1)}-${l.end.toFixed(1)}`).join('  ')}\nNext: preview, then start.`, { data: { project: dir, ...v } });
      }
      case 'start': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        const c = checkSpec(P.specOf(dir), { imagesDir: path.join(dir, 'images') });
        if (c.errors.length) return fail(`Fix the spec first:\n- ${c.errors.join('\n- ')}`);
        const j = P.startJob(dir, { workers: Math.min(P.MAX_WORKERS, params.workers || P.MAX_WORKERS), reuseFrom: params.reuse_from || [] });
        return ok(j.already ? `A render is already running (step ${j.job.step}).` : `Render started in the background (voices if needed, music, video with ≤ ${P.MAX_WORKERS} workers, thumbnail, youtube.txt). A 150 s episode takes about 10-20 min. Check with action status.`, { data: { project: dir, job: j.job } });
      }
      case 'status': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        const j = P.jobOf(dir);
        if (!j) return ok('No render job yet: action start.', { data: { project: dir } });
        if (j.state === 'done') return ok(`Done: ${j.seconds} s.\nVideo: ${j.files[0]}\nThumbnail: ${j.files[1]}\nYouTube text: ${j.files[2]} (upload with "Altered content" = No and no AI credit).`, { data: { project: dir, job: j }, files: j.files, videoFile: j.files[0], imageFile: j.files[1] });
        if (j.state === 'failed') return fail(`The render failed at ${j.step}: ${j.error}`, { data: { project: dir, job: j } });
        return ok(`${j.state}: ${j.step}${j.percent != null ? ` ${j.percent}%` : ''} (started ${j.started}).`, { data: { project: dir, job: j } });
      }
      case 'stop': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet.');
        return ok(P.stopJob(dir) ? 'Stopped.' : 'No render is running.');
      }
      case 'thumbnail': {
        const dir = projectDir(params.project); if (!dir) return fail('No episode yet: write one first.');
        const r = await P.thumb(dir);
        return ok(`Thumbnail: ${r.thumbnail}\nYouTube text: ${r.youtube}`, { imageFile: r.thumbnail, files: [r.thumbnail, r.youtube] });
      }
      case 'doctor': {
        const d = P.doctor({ install: !!params.install });
        return ok(`${Object.entries(d).filter(([k]) => k !== 'fixes').map(([k, v]) => `${k}: ${v === true ? 'ok' : v === false ? 'MISSING' : v ?? '-'}`).join('\n')}${d.fixes.length ? `\nTo fix:\n- ${d.fixes.join('\n- ')}` : '\nAll set.'}`, { data: d });
      }
      case 'list': {
        const root = ROOT_DIR(); const eps = fs.existsSync(root) ? fs.readdirSync(root).filter((n) => fs.existsSync(path.join(root, n, 'episode.json'))) : [];
        return ok(eps.length ? `Episodes in ${root}:\n${eps.map((n) => { const j = P.jobOf(path.join(root, n)); return `- ${n}${j ? ` (${j.state})` : ''}`; }).join('\n')}` : `No episodes in ${root} yet.`);
      }
    }
  } catch (e) {
    return fail(String(e.fix ? `${e.message}: ${e.fix}` : e.message || e));
  }
  return fail('unreachable');
}
