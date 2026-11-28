import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { projectStatus, statusText } from '../src/project/status.mjs';
import { loadDefaults, saveDefaults, defaultsText } from '../src/project/defaults.mjs';
import { runTool, TOOL_DEFS } from '../src/tools.mjs';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vs-proj-'));
const board = { version: 1, title: 'Muchukunda', format: '9:16', scenes: [{ template: 'title', headline: 'Muchukunda *story*' }, { template: 'cta', headline: 'Jai *Shri* Krishna' }] };

test('empty workspace: says nothing is written yet and how to start', () => {
  const ws = tmp();
  assert.deepEqual(projectStatus(ws), []);
  assert.match(statusText([], ws), /No storyboard\.json or film\.json found.*Nothing has been written yet/s);
});

test('a written storyboard is found in video/<name>/ and the next step is preview and render', () => {
  const ws = tmp();
  const f = path.join(ws, 'video', 'muchukunda', 'storyboard.json');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(board));
  const [row] = projectStatus(ws);
  assert.equal(row.file, f);
  assert.equal(row.valid, true);
  assert.equal(row.scenes, 2);
  assert.match(row.next, /video_preview, then video_render/);
  // A rendered video newer than the storyboard: done.
  const mp4 = path.join(path.dirname(f), 'out', 'muchukunda', 'muchukunda.mp4');
  fs.mkdirSync(path.dirname(mp4), { recursive: true });
  fs.writeFileSync(mp4, Buffer.alloc(4096));
  const later = new Date(Date.now() + 5000); fs.utimesSync(mp4, later, later);
  assert.match(projectStatus(ws)[0].next, /^done: the video is .*muchukunda\.mp4/);
});

test('an invalid storyboard asks for fixes; broken JSON is reported', () => {
  const ws = tmp();
  fs.writeFileSync(path.join(ws, 'storyboard.json'), '{ "title": ');
  const [row] = projectStatus(ws);
  assert.equal(row.valid, false);
  assert.match(row.next, /fix the JSON/);
});

test('video_status and video_defaults are registered tools', async () => {
  const names = TOOL_DEFS.map(t => t.name);
  assert.ok(names.includes('video_status') && names.includes('video_defaults'));
  const ws = tmp();
  const r = await runTool('video_status', {}, { cwd: ws });
  assert.equal(r.ok, true);
  assert.match(r.text, /Nothing has been written yet/);
  const manifest = JSON.parse(fs.readFileSync(new URL('../agent/manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.allowedTools.includes('video_status') && manifest.allowedTools.includes('video_defaults'));
  assert.match(manifest.systemPrompt, /call video_status first/);
});

test('defaults are saved, merged and removed with an empty value', () => {
  const home = tmp();
  assert.deepEqual(loadDefaults(home), {});
  saveDefaults({ channel: 'Puraan Knowledge', endLine: 'Like and share', bogus: 'x' }, home);
  saveDefaults({ voice: 'hi-IN-SwaraNeural', endLine: '' }, home);
  assert.deepEqual(loadDefaults(home), { channel: 'Puraan Knowledge', voice: 'hi-IN-SwaraNeural' });
  assert.match(defaultsText(loadDefaults(home)), /channel: Puraan Knowledge/);
});

import { parsePages, readDocument, documentText } from '../src/input/readDocument.mjs';

test('document pages: "1-3,5" within the page count', () => {
  assert.deepEqual(parsePages('1-3,5', 4), [1, 2, 3]);
  assert.deepEqual(parsePages('2,9', 10), [2, 9]);
  assert.deepEqual(parsePages('', 3), [1, 2, 3]);
});

test('a text script is read, cached and reported with its full-text file', async () => {
  const home = tmp();
  const f = path.join(tmp(), 'script.txt');
  fs.writeFileSync(f, 'राजा मुचुकुन्द गुफा में सो रहे थे।');
  const r = await readDocument(f, { home });
  assert.equal(r.method, 'text');
  assert.match(documentText(r), /राजा मुचुकुन्द/);
  assert.ok(fs.existsSync(r.textFile));
  assert.equal((await readDocument(f, { home })).cached, true);
  await assert.rejects(readDocument(path.join(home, 'missing.pdf'), { home }), /File not found/);
});

test('the agent is told to read documents with the tool, draft first, and hand uploads to @browser', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../agent/manifest.json', import.meta.url), 'utf8'));
  assert.ok(manifest.allowedTools.includes('video_read_document'));
  assert.match(manifest.systemPrompt, /video_read_document/);
  assert.match(manifest.systemPrompt, /draft: true/);
  assert.match(manifest.systemPrompt, /@browser/);
  assert.ok(TOOL_DEFS.find(t => t.name === 'video_render').parameters.properties.draft);
});
