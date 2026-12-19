#!/usr/bin/env node
// Score Video Studio chats from the Opscode app's saved sessions (plan 08, measured in the real app).
//   node eval/agent/score.mjs [--since 2026-12-05T10:00] [--until ...] [--dir <agent-sessions>] [--json]
// One row per chat that used Video Studio tools: model, tool calls, how the storyboard was written,
// validate rounds and errors, auto-fixes, drafts and renders, failed calls. Nothing is sent anywhere.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : null; };
const DIR = flag('dir') || path.join(os.homedir(), '.local/share/com.opscode.agent/agent-sessions');
const since = flag('since') ? Date.parse(flag('since')) : 0;
const until = flag('until') ? Date.parse(flag('until')) : Infinity;

const VIDEO = /^(video_|hyperframes_)/;
const isStoryboardWrite = (t) => (t.name === 'write_file' || t.name === 'edit_file') && /(storyboard|film)[^/]*\.json/i.test(String(t.params?.path || t.params?.file_path || ''));

export function scoreSession(messages) {
  const calls = [];
  for (const m of messages) for (const t of m.toolCalls || []) calls.push({ ...t, at: t.startedAt || m.createdAt, model: m.tokens?.servedModel });
  const vcalls = calls.filter((t) => VIDEO.test(t.name) || isStoryboardWrite(t));
  if (!vcalls.length) return null;
  const by = (n) => calls.filter((t) => t.name === n);
  const res = (t) => String(t.result ?? '');
  const sb = by('video_storyboard');
  const validates = by('video_validate');
  const renders = by('video_render');
  const okRender = (t) => t.status === 'completed' && !/error|failed|could not/i.test(res(t).slice(0, 200)) && /\.mp4/.test(res(t));
  const firstValidOk = validates.findIndex((t) => /valid|no errors|0 error/i.test(res(t).slice(0, 300)) && !/\d+ error\(s\)|errors?:\s*\n?\s*1\./i.test(res(t).slice(0, 300)));
  const users = messages.filter((m) => m.role === 'user').map((m) => String(m.content));
  return {
    start: new Date(messages[0]?.createdAt || 0).toISOString().slice(0, 16),
    request: users[0]?.replace(/\s+/g, ' ').slice(0, 60) || '',
    models: [...new Set(calls.map((t) => t.model).concat(messages.map((m) => m.tokens?.servedModel)).filter(Boolean))].join(' '),
    toolCalls: calls.length,
    failedCalls: calls.filter((t) => t.status === 'failed').length,
    templates: by('video_templates').length,
    storyboardTool: sb.length,
    storyboardActions: [...new Set(sb.map((t) => t.params?.action))].join(','),
    storyboardFileWrites: calls.filter(isStoryboardWrite).length,
    storyboardFileWritesFailed: calls.filter((t) => isStoryboardWrite(t) && t.status === 'failed').length,
    setScene: sb.filter((t) => t.params?.action === 'set_scene').length,
    toFilm: sb.filter((t) => t.params?.action === 'to_film').length,
    validateRounds: validates.length,
    validRound: firstValidOk >= 0 ? firstValidOk + 1 : null,
    autoFixed: validates.filter((t) => /auto-?fixed|fixed automatically/i.test(res(t))).length,
    drafts: renders.filter((t) => t.params?.draft).length,
    renders: renders.filter((t) => !t.params?.draft).length,
    rendersOk: renders.filter(okRender).length,
    status: by('video_status').length,
    defaults: by('video_defaults').length,
    errors: calls.filter((t) => t.status === 'failed').map((t) => `${t.name}: ${res(t).replace(/\s+/g, ' ').slice(0, 90)}`).slice(0, 4),
  };
}

function main() {
  const rows = [];
  for (const f of fs.readdirSync(DIR).filter((f) => f.startsWith('session_') && f.endsWith('.json'))) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { continue; }
    const msgs = j.messages || [];
    const t0 = msgs[0]?.createdAt || 0;
    if (t0 < since || t0 > until) continue;
    const r = scoreSession(msgs);
    if (r) rows.push({ file: f, ...r });
  }
  rows.sort((a, b) => a.start.localeCompare(b.start));
  if (args.includes('--json')) { console.log(JSON.stringify(rows, null, 2)); return; }
  const cols = ['start', 'request', 'models', 'toolCalls', 'failedCalls', 'templates', 'storyboardTool', 'storyboardActions', 'storyboardFileWrites', 'storyboardFileWritesFailed', 'validateRounds', 'validRound', 'autoFixed', 'drafts', 'renders', 'rendersOk'];
  console.log(`| ${cols.join(' | ')} |\n| ${cols.map(() => '---').join(' | ')} |`);
  for (const r of rows) console.log(`| ${cols.map((c) => String(r[c] ?? '').replace(/\|/g, '/')).join(' | ')} |`);
  for (const r of rows) if (r.errors.length) console.log(`\n${r.start} ${r.request}\n  - ${r.errors.join('\n  - ')}`);
  const n = rows.length || 1;
  const pct = (k) => `${Math.round((rows.filter(k).length / n) * 100)}%`;
  console.log(`\n${rows.length} chat(s). Valid within 3 rounds: ${pct((r) => r.validRound && r.validRound <= 3)}. Render ok: ${pct((r) => r.rendersOk > 0)}. ≤10 tool calls: ${pct((r) => r.toolCalls <= 10)}. Storyboard written with the tool: ${pct((r) => r.storyboardTool > 0)}; with write_file/edit_file: ${pct((r) => r.storyboardFileWrites > 0)}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
