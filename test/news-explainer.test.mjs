import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-news-'));
process.env.OPSCODE_NEWS_DIR = path.join(tmp, 'news');
const { runTool, TOOL_DEFS } = await import('../src/tools.mjs');
const { checkSpec, words, estimate, musicJson, thumbHtml, youtubeText, indexHtml } = await import('../src/news/build.mjs');
const { findChrome } = await import('../src/deps/locate.mjs');

const example = () => JSON.parse(fs.readFileSync('src/news/examples/teen_chaal.json', 'utf8'));
const short = () => JSON.parse(fs.readFileSync('src/news/examples/teen_chaal_short.json', 'utf8'));
// a 1×1 PNG for every leader picture the examples use
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const pictures = (dir) => { fs.mkdirSync(path.join(dir, 'images'), { recursive: true }); for (const k of ['modi', 'rahul', 'akhilesh', 'mayawati', 'amitshah']) fs.writeFileSync(path.join(dir, 'images', `${k}.png`), PNG); };

test('the news-explainer theme is a tool and is in the video types guide', async () => {
  assert.ok(TOOL_DEFS.some((t) => t.name === 'video_news_explainer'));
  const t = await runTool('video_templates', {});
  assert.match(t.text, /news-explainer: News explainer/);
  const g = await runTool('video_news_explainer', { action: 'guide' });
  for (const rule of [/Neutral/, /only 2-3/, /180 s/, /first ~6 s/, /Altered or synthetic content/, /~\/\.config\/sarvam\/key/, /ख़बरों के मुताबिक/]) assert.match(g.text, rule);
  assert.match((await runTool('video_news_explainer', { action: 'guide', part: 'example' })).text, /"style": "casefile"/);
  assert.equal((await runTool('video_news_explainer', { action: 'nope' })).ok, false);
});

test('caption words follow {spoken|shown} and join punctuation to the word before', () => {
  assert.deepEqual(words('{यू पी|UP} में {पच्चीस|25} दिसंबर, ठीक !'), ['UP', 'में', '25', 'दिसंबर,', 'ठीक!']);
  const e = estimate(example());
  assert.ok(e.duration > 140 && e.duration < 175, `Ep 12 is 156 s, estimated ${e.duration}`);
});

test('the full example passes the checks (with its pictures)', () => {
  const dir = path.join(tmp, 'ex'); pictures(dir);
  const c = checkSpec(example(), { imagesDir: path.join(dir, 'images') });
  assert.deepEqual(c.errors, []);
  assert.ok(checkSpec(example(), { imagesDir: path.join(tmp, 'none') }).errors.some((e) => /image "modi" not found/.test(e)));
});

test('the Trend Topic rules are checked', () => {
  const s = example();
  // too long
  const long = { ...s, lines: [...s.lines, ...s.lines.slice(3, 9).map((l, i) => ({ ...l, id: `z${i}` }))] };
  assert.ok(checkSpec(long).errors.some((e) => /under 180 s/.test(e)));
  // more than 3 leader statements
  const q = structuredClone(s); q.scenes[0].rows.push([1, 2].map(() => ({ k: 'quote', head: 'X:', text: 'y', at: 'h1' }))); q.scenes[1].rows.push([{ k: 'quote', head: 'X:', text: 'y', at: 'b1' }]);
  assert.ok(checkSpec(q).errors.some((e) => /at most 2-3 short statements/.test(e)));
  // a cue on a word the line does not have
  const w = structuredClone(s); w.scenes[0].rows[0][0].at = 'h1:लखनऊ';
  assert.ok(checkSpec(w).errors.some((e) => /"लखनऊ" is not in line h1/.test(e)));
  // sources, thumbnail leaders, end card
  const n = structuredClone(s); delete n.sources; n.thumbnail.leaders = []; delete n.end;
  const ce = checkSpec(n).errors.join('\n');
  assert.match(ce, /sources/); assert.match(ce, /thumbnail.leaders/); assert.match(ce, /end: add the end card/);
  // neutral line and subscribe ask
  const m = structuredClone(s); m.lines[m.lines.length - 1].text = 'कमेंट में लिखिए।';
  const mw = checkSpec(m).warnings.join('\n'); assert.match(mw, /neutral/); assert.match(mw, /subscribe/);
  // infographic: one narrator, its own items
  const ig = structuredClone(s); ig.style = 'infographic';
  assert.ok(checkSpec(ig).errors.some((e) => /one narrator/.test(e)));
  assert.ok(checkSpec(ig).errors.some((e) => /k "cutout" is not one of h1/.test(e)));
});

test('music, page, thumbnail and YouTube text are made from the spec', () => {
  const s = example();
  const mj = musicJson(s);
  assert.equal(mj.fade_after, 'o1'); assert.equal(mj.sections.at(-1)[1], 'o2');
  const auto = musicJson({ ...s, music: undefined });
  assert.equal(auto.sections.at(-1)[0], 'lift');
  const html = indexHtml(s, 156.3);
  assert.match(html, /data-duration="156.3"/); assert.match(html, /casefile\.js/); assert.match(html, /page-casefile\.js/);
  assert.ok(!/<\/script><script>alert/.test(indexHtml({ ...s, title: '</script><script>alert(1)' }, 10)));
  const th = thumbHtml(s, (k) => `img/${k}.png`);
  for (const k of s.thumbnail.leaders) assert.match(th, new RegExp(`img/${k}.png`));
  const yt = youtubeText(s, 156.3);
  assert.match(yt, /Altered or synthetic content = No/); assert.match(yt, /स्रोत/); assert.match(yt, /समर्थन या विरोध/);
});

test('write, check and status through video_news_explainer', async () => {
  const w = await runTool('video_news_explainer', { action: 'write', name: 'ep_test', spec: short() });
  assert.ok(w.ok, w.text); assert.match(w.text, /image "modi" not found/);
  pictures(w.data.project);
  const c = await runTool('video_news_explainer', { action: 'check' });
  assert.equal(c.data.errors, 0, c.text);
  assert.match((await runTool('video_news_explainer', { action: 'status' })).text, /No render job yet/);
  assert.match((await runTool('video_news_explainer', { action: 'list' })).text, /ep_test/);
});

const { gsapFile } = await import('../src/hyperframes/runtime.mjs');
const gsapOk = () => { try { return !!findChrome() && !!gsapFile(); } catch { return false; } };
test('a draft preview builds both styles without page errors', { skip: !gsapOk() && 'needs Chrome and the HyperFrames GSAP' }, async () => {
  const r = await runTool('video_news_explainer', { action: 'preview', project: 'ep_test', draft: true, times: [1, 20] });
  assert.ok(r.ok, r.text); assert.deepEqual(r.data.errors, []); assert.ok(fs.existsSync(r.imageFile));
  const ig = short(); ig.style = 'infographic'; ig.lines = ig.lines.map((l) => ({ ...l, who: 'n' }));
  ig.scenes = [{ id: 's1', line: 'h1', rows: [[{ k: 'h1', text: '<grad>UP 2027</grad>', at: 'h1' }], [{ k: 'photo', img: 'modi', name: 'BJP', at: 'h1:यात्रा' }, { k: 'vs', at: 'h1:दूसरी' }, { k: 'photo', img: 'akhilesh', name: 'सपा', color: 'red', at: 'h1:गद्दार' }]] },
    { id: 's2', line: 'b1', rows: [[{ k: 'big', value: '403', caption: 'कुल सीटें', count: true, at: 'b1' }], [{ k: 'bars', bars: [{ label: 'BJP', value: 41, text: '41%', color: 'saffron' }, { label: 'सपा', value: 32, text: '32%', color: 'red' }], at: 'b1:अयोध्या' }]] }];
  ig.end = { line: 'o2', question: 'आपकी राय?', options: [['🚩', 'यात्रा'], ['🤝', 'गठबंधन']] };
  const w = await runTool('video_news_explainer', { action: 'write', name: 'ep_ig', spec: ig }); pictures(w.data.project);
  assert.equal((await runTool('video_news_explainer', { action: 'check' })).data.errors, 0);
  const p = await runTool('video_news_explainer', { action: 'preview', draft: true, times: [2, 20, 40] });
  assert.ok(p.ok, p.text); assert.deepEqual(p.data.errors, []);
  const t = await runTool('video_news_explainer', { action: 'thumbnail' });
  assert.ok(t.ok, t.text); assert.ok(fs.statSync(t.imageFile).size > 10000);
});

test('the copied engine matches Trend Topic', { skip: !fs.existsSync(path.join(os.homedir(), 'Videos', 'trend_topic', 'engine', 'casefile', 'casefile.js')) }, () => {
  const TT = path.join(os.homedir(), 'Videos', 'trend_topic', 'engine');
  const body = (f) => fs.readFileSync(f, 'utf8').split('\n').slice(1).join('\n');
  for (const [a, b] of [['casefile.js', 'casefile/casefile.js'], ['tt.js', 'tt.js'], ['align.py', 'casefile/align.py'], ['cutout.py', 'casefile/cutout.py']])
    assert.equal(body(path.join('src/news/engine', a)), fs.readFileSync(path.join(TT, b), 'utf8'), `${a} differs: run node scripts/sync-news-engine.mjs`);
});
