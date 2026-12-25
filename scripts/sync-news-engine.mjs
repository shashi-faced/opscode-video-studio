#!/usr/bin/env node
// Copies the Trend Topic news-explainer engine (the "case file" collage engine of Ep 09+ and the navy
// infographic engine of Eps 01-08) into src/news/engine/, so Video Studio's "news explainer" theme makes
// the same videos as the hand-made episodes. Run after changing the Trend Topic engine:
//   node scripts/sync-news-engine.mjs [path-to-trend_topic] [path-to-vedic_madhubani_shorts]
// A few machine-specific lines are made portable on the way (marked "patched" below).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TT = path.resolve(process.argv[2] || path.join(os.homedir(), 'Videos', 'trend_topic'));
const VEDIC = path.resolve(process.argv[3] || path.join(path.dirname(TT), 'vedic_madhubani_shorts'));
const DST = path.join(ROOT, 'src', 'news', 'engine');
const CF = path.join(TT, 'engine', 'casefile');
if (!fs.existsSync(path.join(CF, 'casefile.js'))) { console.error(`No Trend Topic engine at ${TT}`); process.exit(1); }
if (!fs.existsSync(path.join(VEDIC, 'engine', 'gen_audio.py'))) { console.error(`No gen_audio.py under ${VEDIC}/engine`); process.exit(1); }

fs.rmSync(DST, { recursive: true, force: true });
fs.mkdirSync(path.join(DST, 'assets'), { recursive: true });
const head = (f, c = '#') => `${c} Copied from ${f} by scripts/sync-news-engine.mjs. Do not edit here.\n`;
const copy = (src, name, c) => {
  let s = fs.readFileSync(src, 'utf8');
  fs.writeFileSync(path.join(DST, name), (c ? head(path.relative(path.dirname(TT), src), c) : '') + s);
};
const patch = (name, pairs) => {
  const f = path.join(DST, name); let s = fs.readFileSync(f, 'utf8');
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { console.error(`${name} changed (no "${a.slice(0, 60)}"): update sync-news-engine.mjs`); process.exit(1); }
    s = s.replace(a, b);
  }
  fs.writeFileSync(f, s);
};

copy(path.join(CF, 'casefile.js'), 'casefile.js', '//');
copy(path.join(TT, 'engine', 'tt.js'), 'tt.js', '//');
for (const f of ['voice.py', 'align.py', 'music.py', 'cutout.py']) copy(path.join(CF, f), f, '#');
copy(path.join(VEDIC, 'engine', 'gen_audio.py'), 'gen_audio.py', '#');

// patched: the key file may be missing when every voice is already cached (reused voices cost no credit),
// and the key is never printed.
patch('voice.py', [
  ['KEY = open(os.path.expanduser("~/.config/sarvam/key")).read().strip()',
    'KF = os.path.expanduser("~/.config/sarvam/key"); KEY = open(KF).read().strip() if os.path.exists(KF) else ""'],
  ['    if not os.path.exists(raw):\n',
    '    if not os.path.exists(raw):\n        if not KEY: raise SystemExit("No Sarvam key: save it in ~/.config/sarvam/key (chmod 600)")\n'],
]);
// patched: tinysoundfont and the General MIDI soundfont are looked up instead of fixed paths, and the
// music fades after the line music.json names (fade_after) instead of a line called o1.
patch('music.py', [
  ['import tinysoundfont as TS',
    'sys.path.insert(0, os.path.join(os.environ.get("OPSCODE_VIDEO_HOME") or os.path.expanduser("~/.opscode/agents/video-studio"), "news-pylib"))\nimport tinysoundfont as TS'],
  ['SF = "/snap/vlc/4472/usr/share/sounds/sf2/TimGM6mb.sf2"',
    'import glob\nSF = next((f for f in [os.environ.get("OPSCODE_NEWS_SF2", "")] + glob.glob("/usr/share/sounds/sf2/*.sf2") + glob.glob("/snap/vlc/*/usr/share/sounds/sf2/TimGM6mb.sf2") if f and os.path.exists(f)), None)\nif not SF: raise SystemExit("No General MIDI soundfont: sudo apt install timgm6mb-soundfont (or set OPSCODE_NEWS_SF2)")'],
  ['o_ = L["o1"]["end"]', 'o_ = L[CFG.get("fade_after", T["lines"][-1]["id"])]["end"]'],
]);

const assets = [
  [path.join(TT, 'episodes', '12_teen_chaal', 'assets', 'engine', 'NotoSansDevanagari.ttf'), 'NotoSansDevanagari.ttf'],
  [path.join(TT, 'episodes', '12_teen_chaal', 'assets', 'img', 'grain.png'), 'grain.png'],
  [path.join(TT, 'branding', 'logo.png'), 'logo.png'],
];
for (const [s, d] of assets) fs.copyFileSync(s, path.join(DST, 'assets', d));
fs.writeFileSync(path.join(DST, 'VERSION'), `trend_topic engine, synced ${new Date().toISOString().slice(0, 10)}\n`);
console.log(`Synced the news engine from ${TT} into src/news/engine/`);
