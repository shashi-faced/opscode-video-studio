#!/usr/bin/env node
// Background job for one news-explainer episode: node run.mjs <episode dir> '<json options>'
// Writes its progress to <dir>/job.json; video_news_explainer action status reads it.
import fs from 'node:fs';
import path from 'node:path';
import { all } from './pipeline.mjs';

const dir = path.resolve(process.argv[2]), opts = JSON.parse(process.argv[3] || '{}'), jf = path.join(dir, 'job.json');
const job = { ...(JSON.parse(fs.readFileSync(jf, 'utf8') || '{}')), pid: process.pid, state: 'running' };
let last = 0;
const save = () => fs.writeFileSync(jf, JSON.stringify(job, null, 1));
const progress = (step, pct) => {
  if (step === job.step && pct != null && Date.now() - last < 4000) return;
  last = Date.now(); job.step = step; job.percent = pct ?? null; job.updated = new Date().toISOString(); save();
  console.log(`[${job.updated}] ${step}${pct != null ? ` ${pct}%` : ''}`);
};
try {
  const r = await all(dir, { ...opts, progress });
  Object.assign(job, { state: 'done', step: 'done', percent: 100, finished: new Date().toISOString(), files: [r.render.video, r.thumb.thumbnail, r.thumb.youtube], seconds: r.render.seconds, layout: r.layout });
  save();
} catch (e) {
  Object.assign(job, { state: 'failed', error: String(e.message || e), finished: new Date().toISOString() }); save();
  console.error(e); process.exitCode = 1;
}
