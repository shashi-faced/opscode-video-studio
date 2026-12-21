// Plan 20: the "3D Cartoon" style (figures from character sheets, auto-director, name cards, lip-sync, backdrops).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { STYLES, STYLE_ALIASES, styleBase } from '../src/art/styles.mjs';
import { validate } from '../src/schema/validate.mjs';
import { CHARACTER_KINDS } from '../src/schema/spec.mjs';
import { buildTimeline } from '../src/timeline.mjs';
import { templatesDoc } from '../src/docs.mjs';
import { STYLE_NOTES } from '../src/formats-guide.mjs';
import { TOOL_DEFS } from '../src/tools.mjs';
import { findChrome } from '../src/deps/locate.mjs';
import { POSES } from '../src/compiler/toon3d/poses.js';
import { PLACE_NAMES } from '../src/compiler/toon3d/places.js';
import { TOON_POSES, TOON_PLACES, TOON_SCENE, SHEET, positivePrompt } from '../src/toon/schema.mjs';
import { toSpec, metrics } from '../src/toon/lib.mjs';
import { direct, mouthEnvelope, addMouths, CARD, NARRATOR_COLOR } from '../src/toon/direct.mjs';
import { toonPage, toonEngineId } from '../src/toon/page.mjs';
import { backdropList, paintSize } from '../src/toon/backdrops.mjs';
import { isToonName } from '../src/toon/guide.mjs';

process.env.OPSCODE_VIDEO_BACKDROPS = 'drawn';   // tests never start the painter
const example = () => JSON.parse(fs.readFileSync(new URL('../examples/3d-cartoon-hindi.json', import.meta.url), 'utf8'));
const ok = (sb) => { const r = validate(sb); assert.equal(r.ok, true, JSON.stringify(r.errors)); return r.storyboard; };
const story = (extra = {}) => ({ title: 'x', look: '3d cartoon', cast: [{ id: 'mia', kind: 'girl', name: 'Mia', role: 'A pupil' }, { id: 'tom', kind: 'man', name: 'Tom', role: 'Her teacher' }],
  scenes: [{ template: 'dialogue', characters: [{ who: 'mia' }, { who: 'tom' }], lines: [{ who: 'mia', text: 'I will not give up, not today and not tomorrow!' }] }, { template: 'story', headline: 'Never', characters: [{ who: 'mia' }], narration: 'A short story about a brave girl.' },
    { template: 'dialogue', characters: [{ who: 'mia' }, { who: 'tom' }], lines: [{ who: 'tom', text: 'You must be the last one here again, the school is closing soon.' }, { who: 'mia', text: 'One more try, sir, please, only one more try for today.' }] }], ...extra });

test('"3D cartoon" in any spelling picks the style, vertical, with captions on', () => {
  assert.equal(styleBase('3d-cartoon'), '3d'); assert.ok(STYLES['3d-cartoon'].label); assert.ok(STYLE_NOTES['3d-cartoon']);
  for (const extra of [{ look: '3D Cartoon' }, { look: '3d-cartoon' }, { look: undefined, art: { style: '3d cartoon' } }, { look: undefined, style: '3D cartoon' }]) {
    const s = ok(story(extra));
    assert.deepEqual([s.look, s.art.style, s.format, s.type], ['3d', '3d-cartoon', '9:16', 'story'], JSON.stringify(extra));
    assert.equal(s.captions.style, 'karaoke');
  }
  assert.equal(STYLE_ALIASES['3d cartoon'], '3d-cartoon'); assert.ok(isToonName('3D  Cartoon style')); assert.ok(!isToonName('3d'));
  assert.equal(ok(story({ platform: 'youtube' })).format, '16:9', 'a platform still sets the frame');
  assert.notEqual(ok({ ...story(), look: '3d', scenes: [{ template: 'story', characters: [{ who: 'mia' }] }, { template: 'story', narration: 'b' }] }).art?.style, '3d-cartoon', 'plain 3d is unchanged');
});

test('word lists match what the renderer can draw', () => {
  assert.deepEqual([...TOON_POSES].sort(), [...new Set([...Object.keys(POSES), 'idle', 'walk', 'run'])].sort());
  assert.deepEqual(TOON_PLACES.filter((p) => !PLACE_NAMES.includes(p)), []);
  for (const kind of CHARACTER_KINDS.filter((k) => !['star', 'sun', 'moon', 'cloud'].includes(k))) { const m = metrics(toSpec({ id: kind, kind })); assert.ok(m.head > 0.1 && m.half > 0.1 && Number.isFinite(m.top), kind); }
});

test('character sheets: near misses are repaired, wrong ones explained', () => {
  const s = ok(story({ cast: [{ id: 'mia', kind: 'girl', name: 'Mia', toon: { top: 'blue shirt', mustache: false, holds: 'mobile', hair: 'pigtails', jewellery: 'pearl necklace' } }, { id: 'tom', kind: 'doctor', name: 'Tom', title: 'The doctor' }] }));
  const [mia, tom] = s.cast;
  assert.deepEqual([mia.toon.top, mia.toon.topColor, mia.toon.holds.right, mia.toon.hair], ['shirt', '#2f62c4', 'phone', 'braids']);
  assert.deepEqual([tom.kind, tom.toon.top, tom.role], ['man', 'coat', 'The doctor']);
  const bad = validate(story({ cast: [{ id: 'mia', kind: 'girl' }, { id: 'tom', kind: 'moon' }] }));
  assert.equal(bad.ok, false); assert.match(JSON.stringify(bad.errors), /no figure for \\"moon\\"/);
  const gone = story(); gone.scenes[2].lines[0].acts = [{ who: 'zed', pose: 'cry' }];
  assert.match(JSON.stringify(validate(gone).errors), /not in this scene/);
});

test('painter prompts keep only what is there', () => {
  assert.equal(positivePrompt('forest clearing, no people, tall trees, without text'), 'forest clearing, tall trees');
  assert.equal(positivePrompt('old palace, a king on his throne, oil lamps'), 'old palace, oil lamps');
  const [w, h] = paintSize('9:16'); assert.ok(w % 64 === 0 && h % 64 === 0 && Math.abs(w / h - 9 / 16) < 0.03);
  const s = ok(example()); assert.equal(backdropList(s).length, 4, 'scenes in the same place share a picture');
});

test('timeline is tighter than other styles, and narrator lines are captioned', () => {
  const s = ok(story()), t = buildTimeline(s), plain = buildTimeline({ ...s, art: undefined });
  assert.ok(t.duration < plain.duration); assert.ok(t.scenes.every((x) => x.captions.length));
});

test('the director opens close on the speaker, and always frames who speaks', () => {
  const s = ok(story()), t = buildTimeline(s), d = direct(s, t);
  assert.deepEqual([d.plans[0].cam[0].type, d.plans[0].cam[0].see], ['close', ['mia']]);
  assert.equal(d.plans[1].cam[0].type, 'title');
  for (const p of Object.values(d.plans)) { assert.equal(p.cam[0].t, 0); for (const l of p.spk) { const mid = (l.t0 + l.t1) / 2, c = p.cam.filter((x) => x.t <= mid).at(-1); assert.ok(c.see.includes(l.who), `${l.who} on screen while speaking`); } }
  const r = story(); r.scenes[2].lines[0].shot = 'reaction';
  const rs = ok(r), rc = direct(rs, buildTimeline(rs)).plans[2].cam; assert.deepEqual([rc[0].see, rc[0].reaction], [['mia'], true], 'a reaction shot shows the listener');
});

test('a name card shows only while its character stays on screen, never two at once', () => {
  for (const sb of [story(), example()]) {
    const s = ok(sb), t = buildTimeline(s), d = direct(s, t), runs = [];
    assert.equal(d.cards.length, s.cast.length);
    for (const c of d.cards) {
      const p = d.plans[c.scene]; assert.ok(c.hold >= CARD.min);
      p.cam.forEach((k, i) => { const a = k.t, b = p.cam[i + 1]?.t ?? p.dur; if (a < c.t0 + c.hold && b > c.t0) assert.ok(k.see.includes(c.who), `${c.who}'s card over a shot without them`); });
      runs.push([p.start + c.t0, p.start + c.t0 + c.hold]);
    }
    runs.sort((a, b) => a[0] - b[0]); runs.forEach((r, i) => i && assert.ok(r[0] >= runs[i - 1][1]));
    assert.equal(direct(s, t, { shown: [s.cast[0].id] }).cards.length, s.cast.length - 1, 'a film shows each card once');
  }
});

test('lip-sync: the mouth follows the loudness of the voice and rests in pauses', () => {
  const rate = 48000, n = rate, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = i < n / 2 ? Math.sin(i / 20) * 0.5 : 0;
  const m = mouthEnvelope(x, rate); assert.equal(m.v.length, 60);
  assert.ok(m.v.slice(5, 25).every((v) => v > 0.7)); assert.ok(m.v.slice(35).every((v) => v === 0));
  assert.ok(mouthEnvelope(new Float32Array(n), rate).v.every((v) => v === 0), 'silence');
  const s = ok(story()), t = buildTimeline(s); addMouths(t, t.scenes.map((q) => ({ samples: new Float32Array(Math.ceil(q.duration * rate)) }))); for (const q of t.scenes) if (q.voiceStart != null) assert.ok(q.parts.filter((p) => p.kind === 'line').every((p) => p.mouth));
});

test('page: speaker chips, coloured captions, card, title, thumbnail', () => {
  const s = ok(example()), t = buildTimeline(s), p = toonPage(s, t);
  assert.match(p.html(0), /tn-chip/); assert.match(p.html(1), /tn-title/); assert.match(p.thumb, /एक छोटा दीया/);
  assert.equal((s.scenes.map((_, i) => (p.plans[i] ? p.html(i) : '')).join('').match(/class="tn-card/g) || []).length, 3);
  assert.equal(p.timeline.scenes[1].captions[0].color, NARRATOR_COLOR); assert.notEqual(p.timeline.scenes[0].captions[0].color, NARRATOR_COLOR);
  assert.ok(p.coverAt > 0 && p.coverAt < t.duration); assert.ok(p.timeline.scenes[0].captions[0].big);
  const x = story(); x.cast[0].name = '<b>Mia'; const e = ok(x); assert.ok(!toonPage(e, buildTimeline(e)).html(0).includes('<b>Mia'));
});

test('guide, tool and prompt know the style', () => {
  const d = templatesDoc('story', 'youtube-short', '3D cartoon');
  for (const w of ['Story recipe', 'HOOK', 'TITLE CARD', 'CLOSING QUESTION', '"role"', 'EMPTY place', ...Object.keys(SHEET.fields), ...TOON_POSES, ...Object.keys(TOON_SCENE).filter((k) => !['focus', 'camera', 'backdropImage', 'backdropPick'].includes(k))]) assert.ok(d.includes(w), w);
  assert.match(templatesDoc('story'), /- 3d-cartoon: 3D Cartoon/);
  assert.ok(TOOL_DEFS.find((t) => t.name === 'video_templates').parameters.properties.look.enum.includes('3d-cartoon'));
  assert.match(JSON.parse(fs.readFileSync('agent/manifest.json', 'utf8')).systemPrompt, /3D CARTOON VIDEOS: .*without any other setting/);
});

const chrome = findChrome() ? false : 'Chrome not found';
test('page renders in Chrome: figures move, mouths open, same time gives the same picture', { skip: chrome, timeout: 240000 }, async () => {
  const { prepare } = await import('../src/pipeline.mjs');
  const { openBuild } = await import('../src/render/browser.mjs');
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ovs-toon-')), 'sb.json'); fs.writeFileSync(f, JSON.stringify(story()));
  const p = await prepare(f, { voice: 'skip' });
  assert.ok(fs.readFileSync(p.build.file, 'utf8').includes(`"engine":"${toonEngineId()}"`), 'a changed renderer changes the page, so cached segments are not reused');
  const s = await openBuild(p.build.file, p.build.stage);
  try {
    const shot = async (ms) => { await s.seek(ms); return (await s.page.screenshot({ type: 'png' })).toString('base64'); };
    const a = await shot(900), b = await shot(5200), again = await shot(900);
    assert.notEqual(a, b); assert.equal(a, again, 'seeking back draws the same frame'); assert.ok(a.length > 100000, 'not an empty frame');
  } finally { await s.close(); }
});
