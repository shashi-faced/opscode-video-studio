import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { storyboardTool, projectFile } from '../src/project/storyboard.mjs';
import { repairValue, validate } from '../src/schema/validate.mjs';
import { runTool } from '../src/tools.mjs';

const ws = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vs-sb-'));
const scene = (n) => ({ template: 'story', background: 'palace', headline: `Scene ${n}`, narration: `कथा का भाग ${n}।` });
const top = { title: 'मुचुकुंद और कालयवन', type: 'story', platform: 'youtube-short', voice: { provider: 'edge', voice: 'hi-IN-SwaraNeural', rate: 5 }, cast: [{ id: 'krishna', kind: 'krishna', name: 'कृष्ण', skin: '#2a4fa0' }] };

test('storyboards always go to video/<name>/, whatever path the model gives', () => {
  const cwd = '/home/u';
  assert.equal(projectFile(cwd, undefined, 'Vamana Avatar'), '/home/u/video/vamana-avatar/storyboard.json');
  assert.equal(projectFile(cwd, '/home/u/vamana_avatara_storyboard.json', 'Vamana'), '/home/u/video/vamana-avatara/storyboard.json');
  assert.equal(projectFile(cwd, 'video/vamana/storyboard.json', 'x'), '/home/u/video/vamana/storyboard.json');
  assert.equal(projectFile(cwd, 'video/vamana', 'x'), '/home/u/video/vamana/storyboard.json');
});

test('build a storyboard step by step, change a scene by number, then validate and save fixes', async () => {
  const cwd = ws();
  const r = storyboardTool({ action: 'start', path: path.join(cwd, 'muchukunda_storyboard.json'), fields: top }, { cwd });
  assert.equal(r.ok, true);
  const file = r.data.file;
  assert.equal(file, path.join(cwd, 'video', 'muchukunda', 'storyboard.json'));
  const a = storyboardTool({ action: 'add_scenes', path: file, scenes: [scene(1), scene(2), scene(3), scene(4), scene(5)] }, { cwd });
  assert.match(a.text, /only the first 4 were added/);
  storyboardTool({ action: 'add_scenes', path: 'video/muchukunda', scenes: [scene(5)] }, { cwd });
  // Hindi text changed by scene number: no text matching.
  const e = storyboardTool({ action: 'set_scene', path: file, scene: 2, fields: { narration: 'कृष्ण! कहाँ भागे?', headline: null } }, { cwd });
  assert.equal(e.ok, true);
  const sb = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(sb.scenes.length, 5);
  assert.equal(sb.scenes[1].narration, 'कृष्ण! कहाँ भागे?');
  assert.equal(sb.scenes[1].headline, undefined);
  assert.match(storyboardTool({ action: 'show', path: file }, { cwd }).text, /5 scene\(s\):\n1\. story @palace: Scene 1/);
  assert.equal(storyboardTool({ action: 'remove_scene', path: file, scene: 9 }, { cwd }).ok, false);
  // validate repairs rate 5 and the hex skin and saves them.
  const v = await runTool('video_validate', { storyboard: file }, { cwd });
  assert.equal(v.ok, true, v.text);
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.voice.rate, '+5%');
  assert.equal(saved.cast[0].skin, 'dark');
});

test('start refuses to overwrite; errors name the scene number used by set_scene', async () => {
  const cwd = ws();
  const { data: { file } } = storyboardTool({ action: 'start', fields: { ...top, title: 'x' } }, { cwd });
  assert.equal(storyboardTool({ action: 'start', fields: { ...top, title: 'x' } }, { cwd }).ok, false);
  storyboardTool({ action: 'add_scenes', path: file, scenes: [scene(1), { template: 'story', background: 'patal', narration: 'n' }] }, { cwd });
  const v = await runTool('video_validate', { storyboard: file }, { cwd });
  assert.equal(v.ok, false);
  assert.match(v.text, /scenes\[1\] \(scene 2\)\.background: "patal" is not allowed/);
  assert.match(v.text, /set_scene/);
});

test('more than 16 scenes becomes a film', async () => {
  const cwd = ws();
  const { data: { file } } = storyboardTool({ action: 'start', fields: { ...top, title: 'long katha' } }, { cwd });
  for (let k = 0; k < 17; k += 4) storyboardTool({ action: 'add_scenes', path: file, scenes: [1, 2, 3, 4].map((j) => scene(k + j)).slice(0, Math.min(4, 17 - k)) }, { cwd });
  const before = await runTool('video_validate', { storyboard: file }, { cwd });
  assert.match(before.text, /limit is 16/);
  const f = storyboardTool({ action: 'to_film', path: file }, { cwd });
  assert.equal(f.ok, true);
  const film = JSON.parse(fs.readFileSync(f.data.file, 'utf8'));
  assert.equal(film.sequences.reduce((n, s) => n + s.shots.length, 0), 17);
  const after = await runTool('video_validate', { storyboard: f.data.file }, { cwd });
  assert.equal(after.ok, true, after.text);
});

test('repairs: types, rates, skin colours, typos; real choices stay errors', () => {
  assert.equal(repairValue({ type: 'str', doc: 'e.g. +4% or -6%' }, 5), '+5%');
  assert.equal(repairValue({ type: 'enum', values: ['light', 'medium', 'tan', 'dark'] }, '#f2c9a0'), 'light');
  assert.equal(repairValue({ type: 'enum', values: ['meadow', 'forest', 'palace'] }, 'Palace'), 'palace');
  assert.equal(repairValue({ type: 'enum', values: ['meadow', 'forest', 'palace'] }, 'palce'), 'palace');
  assert.equal(repairValue({ type: 'enum', values: ['ram', 'rabbit'] }, 'ramesh'), undefined);
  assert.equal(repairValue({ type: 'num', min: 1, max: 4 }, '3'), 3);
  assert.equal(repairValue({ type: 'num', min: 1, max: 4 }, 7), undefined, 'a quiz answer out of range is a real error');
  assert.equal(repairValue({ type: 'bool' }, 'yes'), true);
  const r = validate({ version: 1, title: 't', scenes: [{ template: 'title', headline: 'a' }, { template: 'cta', headline: 'b' }], voice: { provider: 'edge', rate: -6 } });
  assert.equal(r.storyboard.voice.rate, '-6%');
  assert.ok(r.warnings.some((w) => w.autoFixed));
});

test('after "start" the path can be left out, and scenes sent as JSON text are read (eval 2026-12-06)', () => {
  const cwd = ws();
  const r = storyboardTool({ action: 'start', fields: { ...top, title: 'वामन अवतार' } }, { cwd });
  assert.equal(r.ok, true);
  const a = storyboardTool({ action: 'add_scenes', scenes: JSON.stringify([scene(1), scene(2)]) }, { cwd });
  assert.equal(a.ok, true, a.text);
  assert.match(a.text, /now has 2 scene/);
  const s = storyboardTool({ action: 'set_scene', scene: 2, fields: '{"narration":"नई पंक्ति।"}' }, { cwd });
  assert.equal(s.ok, true, s.text);
  assert.equal(JSON.parse(fs.readFileSync(r.data.file, 'utf8')).scenes[1].narration, 'नई पंक्ति।');
  assert.equal(storyboardTool({ action: 'show' }, { cwd: ws() }).ok, false, 'an empty folder still says none was found');
});
