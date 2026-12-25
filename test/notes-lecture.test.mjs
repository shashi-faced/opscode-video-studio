import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-notes-'));
process.env.OPSCODE_STUDY_DIR = path.join(tmp, 'notes');
process.env.OPSCODE_STUDY_HOME = path.join(tmp, 'home');
const { runTool, TOOL_DEFS } = await import('../src/tools.mjs');
const { inVideoStudio } = await import('../src/notesLecture.mjs');

test('the notes-lecture theme is a tool and is in the video types guide', async () => {
  assert.ok(TOOL_DEFS.some((t) => t.name === 'video_notes_lecture'));
  const t = await runTool('video_templates', {});
  assert.match(t.text, /notes-lecture: Handwritten notes lecture/);
});

test('write and check a notes project through video_notes_lecture', async () => {
  const spec = JSON.parse(fs.readFileSync('src/notes/examples/acts_1858_1947.notes.json', 'utf8'));
  const w = await runTool('video_notes_lecture', { action: 'write', spec, name: 'acts' });
  assert.ok(w.ok, w.text); assert.equal(w.data.pages, 35);
  assert.match(w.text, /video_notes_lecture action check/);
  const c = await runTool('video_notes_lecture', { action: 'check', pages: [5] });
  assert.ok(c.ok, c.text); assert.equal(c.data.over, 0);
  const s = await runTool('video_notes_lecture', { action: 'status' });
  assert.match(s.text, /No video job yet/);
  assert.equal((await runTool('video_notes_lecture', { action: 'nope' })).ok, false);
});

test('engine texts name Video Studio actions', () => {
  assert.equal(inVideoStudio('Check with notes_video status.'), 'Check with video_notes_lecture action status.');
  assert.equal(inVideoStudio('run notes_images start'), 'run video_notes_lecture action images, images_action start');
  assert.equal(inVideoStudio('use notes_render'), 'use video_notes_lecture action render_pages');
});

test('the copied engine matches Study Notes', { skip: !fs.existsSync('../opscode-study-notes/engine/build.py') }, () => {
  for (const f of ['engine/build.py', 'engine/spec.py', 'engine/page.js', 'engine/video/vconf.py', 'engine/video/render.py', 'agent/notes-guide.md'])
    assert.equal(fs.readFileSync(path.join('src/notes', f), 'utf8'), fs.readFileSync(path.join('../opscode-study-notes', f), 'utf8'), `${f} differs: run node scripts/sync-notes-engine.mjs`);
});
