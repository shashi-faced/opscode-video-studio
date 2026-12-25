// News explainer (Trend Topic) theme: the episode spec, its checks, and the files made from it
// (script.json for the voices, music.json, index.html, the thumbnail page and the YouTube text).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const NEWS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ENGINE = path.join(NEWS_DIR, 'engine');
export const MAX_SECONDS = 180;
export const STYLES = ['casefile', 'infographic'];
export const CAST = {
  casefile: { n: { speaker: 'kavya', pace: 1.17, temperature: 0.75 }, v: { speaker: 'rohan', pace: 1.12, temperature: 0.9 } },
  infographic: { n: { speaker: 'shubh', pace: 1.15, temperature: 0.75 } },
};
// letters (no spaces) per second, measured on Eps 07-12
const RATE = { kavya: 11.6, rohan: 14.1, shubh: 15.0 };
const CF_KINDS = ['label', 'headline', 'cutout', 'stamp', 'quote', 'slip', 'number', 'date', 'tag', 'bars'];
const IG_KINDS = ['h1', 'h2', 'card', 'big', 'photo', 'vs', 'quote', 'chip', 'bars'];
const MOODS = ['open', 'land', 'think', 'house', 'sir', 'court', 'lift'];

export const say = (t) => String(t || '').replace(/\{([^|]+)\|[^}]+\}/g, '$1');

/** The caption words of a line as the aligner makes them (shown text; punctuation-only bits join the word before). */
export function words(text) {
  const out = [];
  for (const m of String(text || '').matchAll(/\{([^|]+)\|([^}]+)\}([^\s{]*)|([^\s{]+)/g)) {
    const [shown, spoken] = m[1] ? [m[2] + m[3], m[1]] : [m[4], m[4]];
    if (!/[\u0905-\u0939]/.test(spoken) && out.length) { out[out.length - 1] += shown; continue; }
    out.push(shown);
  }
  return out;
}

export const castOf = (spec) => ({ ...CAST[spec.style || 'casefile'], ...(spec.voices || {}) });

export function estimate(spec) {
  const cast = castOf(spec); let t = 0; const lines = [];
  for (const l of spec.lines || []) {
    const sp = cast[l.who]?.speaker || 'kavya', pace = cast[l.who]?.pace || 1.15;
    const d = say(l.text).replace(/\s/g, '').length / ((RATE[sp] || 12) * pace / (sp === 'kavya' ? 1.17 : sp === 'rohan' ? 1.12 : 1.15));
    t += l.pre ?? 0.3; lines.push({ id: l.id, who: l.who, start: +t.toFixed(3), end: +(t + d).toFixed(3) }); t += d;
  }
  return { duration: +(t + (spec.tail ?? 1.8)).toFixed(1), lines };
}

/** Timings without voices (letters spread over an estimated length): for a layout preview before the voices exist. */
export function draftTimings(spec) {
  const e = estimate(spec);
  return { duration: e.duration, draft: true, lines: e.lines.map((l, i) => {
    const ws = words(spec.lines[i].text), n = ws.reduce((a, w) => a + w.length + 1, 0) || 1; let c = 0;
    return { ...l, words: ws.map((w) => { const t = +(l.start + (l.end - l.start) * c / n).toFixed(3); c += w.length + 1; return [w, t]; }),
      amp: l.who === 'v' ? Array.from({ length: Math.ceil((l.end - l.start) * 15) }, (_, k) => +(0.3 + 0.5 * Math.abs(Math.sin(k * 1.3))).toFixed(2)) : null };
  }) };
}

const cueRe = /^([A-Za-z0-9_]+)(?::(.+?)(?:#(\d+))?|@([0-9.]+))?$/;
function checkCue(c, lines, where, errs) {
  if (c == null || c === '' || typeof c === 'number') return;
  let s = String(c).trim(); const off = s.match(/([+-]\d+(?:\.\d+)?)$/); if (off && s.length > off[1].length) s = s.slice(0, -off[1].length);
  const m = s.match(cueRe);
  if (!m) return errs.push(`${where}: cue "${c}" is not "line", "line:word", "line:word#2" or "line@0.5" (+/- seconds at the end)`);
  const l = lines[m[1]]; if (!l) return errs.push(`${where}: cue "${c}" names line "${m[1]}", which does not exist`);
  if (m[2] != null) {
    const n = words(l.text).filter((w) => w.includes(m[2])).length;
    if (n < (+m[3] || 1)) errs.push(`${where}: the word "${m[2]}" is ${n ? `only ${n} time(s)` : 'not'} in line ${m[1]} as written in the captions (${words(l.text).slice(0, 14).join(' ')} …). Use a word from the caption text (for {spoken|shown} the shown part).`);
  }
}

/**
 * Check an episode spec. Returns { errors, warnings, estimate }. Errors stop the voices and the render.
 * The rules are the Trend Topic rules: neutral, a disclaimer, ≤ 3 leader statements, under 180 s,
 * a surprising first line, leader photos on the thumbnail, sources for the facts.
 */
export function checkSpec(spec, { imagesDir } = {}) {
  const E = [], W = [];
  if (!spec || typeof spec !== 'object') return { errors: ['spec must be an object'], warnings: [] };
  const style = spec.style || 'casefile';
  if (!STYLES.includes(style)) E.push(`style must be "casefile" (default, the collage) or "infographic" (old navy style), not "${style}"`);
  if (!spec.title) E.push('title is missing (the video title, Hindi, ≤ 60 letters)');
  const cast = castOf(spec), L = {}, ids = new Set();
  if (!Array.isArray(spec.lines) || spec.lines.length < 2) E.push('lines: write the whole voice script, at least 2 lines [{id, who, pre, text}]');
  for (const [i, l] of (spec.lines || []).entries()) {
    const w = `lines[${i}]`;
    if (!/^[A-Za-z0-9_]+$/.test(l.id || '')) E.push(`${w}: id must be letters/digits like "h1", "b2", "v1"`);
    if (ids.has(l.id)) E.push(`${w}: id "${l.id}" is used twice`); ids.add(l.id); L[l.id] = l;
    if (!cast[l.who]) E.push(`${w}: who "${l.who}" is not a voice (${Object.keys(cast).join(', ')})`);
    if (style === 'infographic' && l.who !== 'n') E.push(`${w}: the infographic style has one narrator: who must be "n"`);
    if (!say(l.text).trim()) E.push(`${w}: text is empty`);
    else if (!/[\u0905-\u0939]/.test(say(l.text).trim().split(/\s+/)[0].replace(/\{([^|]+)\|[^}]+\}.*/, '$1'))) E.push(`${w}: the line starts with "${say(l.text).trim().split(/\s+/)[0]}": the aligner needs a Hindi first word. Write it as spoken, e.g. {यू पी|UP} … or {दो हज़ार बाईस|2022} …`);
    if (/[A-Za-z]{2,}/.test(say(l.text).replace(/\{[^}]*\}/g, ''))) W.push(`${w}: English letters in the spoken text ("${(say(l.text).match(/[A-Za-z]{2,}/) || [''])[0]}"): write how it is said in Devanagari and show the short form with {बी जे पी|BJP}`);
    if (/\d/.test(say(l.text))) W.push(`${w}: digits in the spoken text: write the number as words and show the digits with {पच्चीस|25}`);
    if (say(l.text).length > 330) W.push(`${w}: a long line (${say(l.text).length} letters): split it so the camera can move`);
  }
  const est = estimate(spec);
  if (est.duration > MAX_SECONDS) E.push(`about ${est.duration} s long: a Trend Topic Short must stay under ${MAX_SECONDS} s. Cut lines (keep the explanation, drop extra statements).`);
  if (est.lines[0] && est.lines[0].end > 8.5) W.push(`the first line takes about ${est.lines[0].end.toFixed(1)} s: the first ~6 s must be the single most surprising line (the hook). Shorten it.`);
  const all = (spec.lines || []).map((l) => say(l.text)).join(' ');
  if (!/समर्थन या विरोध|निष्पक्ष|पक्ष नहीं/.test(all) && !spec.disclaimer_said) W.push('no line says the channel is neutral: add one sentence in the last line, e.g. "ट्रेंड टॉपिक, किसी पार्टी का समर्थन या विरोध नहीं करता।"');
  if (!/सब्सक्राइब/.test(all)) W.push('the last line has no subscribe ask ("… सब्सक्राइब कीजिए")');
  if (!Array.isArray(spec.sources) || spec.sources.length < 2) E.push('sources: give at least 2 news links you checked the facts against (they go in the YouTube description). Soften anything only one source says: "ख़बरों के मुताबिक".');
  if (!spec.date) W.push('date is missing (e.g. "25 दिसंबर 2026"): the end card says "… तक की जानकारी"');

  const kinds = style === 'infographic' ? IG_KINDS : CF_KINDS, sids = new Set(); let quotes = 0;
  const imgs = new Set();
  if (!Array.isArray(spec.scenes) || !spec.scenes.length) E.push('scenes: at least one scene [{id, line, rows: [[item, …], …]}]');
  for (const [si, sc] of (spec.scenes || []).entries()) {
    const w = `scenes[${si}] (${sc.id})`;
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(sc.id || '') || sc.id === 'end') E.push(`${w}: id must be a short word (not "end")`);
    if (sids.has(sc.id)) E.push(`${w}: id used twice`); sids.add(sc.id);
    if (!L[sc.line]) E.push(`${w}: line "${sc.line}" does not exist (the scene arrives just before this line)`);
    checkCue(sc.at, L, w, E);
    const rows = sc.rows || []; if (!rows.length && !(sc.items || []).length) E.push(`${w}: no rows`);
    if (rows.length > 5) W.push(`${w}: ${rows.length} rows: more than 4-5 rows will not fit one sheet; split the scene`);
    rows.forEach((rw, ri) => (Array.isArray(rw) ? rw : [rw]).forEach((it, j) => {
      const iw = `${w} rows[${ri}][${j}]`;
      if (!kinds.includes(it.k)) return E.push(`${iw}: k "${it.k}" is not one of ${kinds.join(', ')} (${style} style)`);
      if (it.k === 'quote') quotes++;
      if ((it.k === 'cutout' || it.k === 'photo')) { if (!it.img) E.push(`${iw}: ${it.k} needs img`); else imgs.add(it.img); }
      if (it.k === 'bars' && !(it.bars || []).length) E.push(`${iw}: bars needs bars [{value, label, text, color}]`);
      if (['label', 'headline', 'stamp', 'quote', 'slip', 'tag', 'h1', 'h2', 'card', 'chip'].includes(it.k) && !it.text) E.push(`${iw}: ${it.k} needs text`);
      if (['number', 'big'].includes(it.k) && it.value == null) E.push(`${iw}: ${it.k} needs value`);
      checkCue(it.at, L, iw, E); checkCue(it.hide, L, iw, E); checkCue(it.pulse, L, iw, E);
      (it.bars || []).forEach((b, k) => checkCue(b.at, L, `${iw} bars[${k}]`, E));
      if (!it.at) W.push(`${iw}: no "at" cue: it appears on a default beat. Tie it to the word that names it ("${sc.line}:word").`);
    }));
  }
  if (quotes > 3) E.push(`${quotes} quote items: show at most 2-3 short statements from top leaders; explain the rest in your own words`);
  if (spec.end) { if (!L[spec.end.line]) E.push(`end.line "${spec.end.line}" does not exist (the end card arrives with this line)`); else ['question_at', 'comment_at', 'disclaimer_at', 'subscribe_at'].forEach((k) => checkCue(spec.end[k], L, `end.${k}`, E)); }
  else E.push('end: add the end card {line, question, stamps}: it carries the disclaimer and the subscribe card');
  if (style === 'casefile') {
    for (const [i, c] of (spec.chapters || []).entries()) checkCue(c.done, L, `chapters[${i}]`, E);
    if ((spec.chapters || []).length > 3) W.push('chapters: at most 3 folders fit the top bar');
    for (const [i, s] of (spec.music?.sections || []).entries()) {
      if (!MOODS.includes(s[0])) E.push(`music.sections[${i}]: mood "${s[0]}" is not one of ${MOODS.join(', ')}`);
      if (!L[s[1]]) E.push(`music.sections[${i}]: line "${s[1]}" does not exist`);
    }
  }
  const th = spec.thumbnail;
  if (!th) E.push('thumbnail: add {title, leaders: [image keys], stamps, strip, tag}: leader photos are on every thumbnail');
  else {
    if (!th.title) E.push('thumbnail.title is missing (2-3 big words)');
    if (!(th.leaders || []).length) E.push('thumbnail.leaders: put the photos (cut-outs) of the 1-4 leaders the story is about, all on one shared neutral background');
    (th.leaders || []).forEach((k) => imgs.add(k));
    if ((th.leaders || []).length > 4) W.push('thumbnail.leaders: more than 4 faces get small');
  }
  if (imagesDir) for (const k of imgs) if (!resolveImage(spec, k, imagesDir)) E.push(`image "${k}" not found: put it in ${imagesDir} (action cutout makes a cut-out from a photo) or map it in spec.images`);
  return { errors: E, warnings: W, estimate: { seconds: est.duration, first_line: est.lines[0] ? +est.lines[0].end.toFixed(1) : 0 } };
}

/** An image key -> a file: spec.images[key], images/<key>, images/<key>.png/.jpg/.webp. */
export function resolveImage(spec, key, imagesDir) {
  const m = spec.images?.[key];
  const cands = [m && (path.isAbsolute(m) ? m : path.join(imagesDir, '..', m)), path.join(imagesDir, key), ...['.png', '.jpg', '.jpeg', '.webp'].map((e) => path.join(imagesDir, key + e))].filter(Boolean);
  return cands.find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) || null;
}

export function scriptJson(spec) {
  return { tail: spec.tail ?? 1.8, cast: castOf(spec), lines: spec.lines.map((l) => ({ id: l.id, who: l.who, pre: l.pre ?? (l.who === 'v' ? 0.12 : 0.3), text: l.text })) };
}

/** music.json for the case-file soundtrack: the chapters' moods, or a default walk through them. */
export function musicJson(spec) {
  const m = spec.music || {}, ids = spec.lines.map((l) => l.id);
  let sections = m.sections;
  if (!sections) {
    const starts = (spec.scenes || []).map((s) => s.line).filter((x, i, a) => x && a.indexOf(x) === i && x !== ids[0]);
    const order = ['open', 'think', 'house', 'land', 'court', 'sir'];
    sections = starts.slice(0, 8).map((id, i) => [order[i % order.length], id]);
    if (spec.end?.line && spec.end.line !== ids[0]) sections = sections.filter((s) => ids.indexOf(s[1]) < ids.indexOf(spec.end.line)).concat([['lift', spec.end.line]]);
  }
  const endIdx = spec.end?.line ? ids.indexOf(spec.end.line) : ids.length - 1;
  return { bpm: m.bpm || 102, shift: m.shift || 0, sections, fade_after: m.fade_after || ids[Math.max(0, endIdx - 1)] };
}

/** The old style's soundtrack block for gen_audio.py: string pad, light drums, a braam on the hook, whooshes on scene changes. */
export function infographicAudio(spec) {
  const ids = spec.lines.map((l) => l.id), last = ids[ids.length - 1];
  const sfx = [[ids[0], 'braam', 0.7, 0], [`${ids[1] || ids[0]}`, 'hit', 0.5, 0]];
  for (const sc of (spec.scenes || []).slice(1)) sfx.push([`${sc.line}-0.3`, 'whoosh', 0.45, 0]);
  if (spec.end?.line) sfx.push([`${spec.end.line}-0.3`, 'whoosh', 0.45, 0]);
  return { pad: 'cine', drone: [[0, 0.55], [4, 0.35], [`${last}`, 0.35], [`${last}>`, 0.6]], drums: [[ids[0], `${ids[1] || ids[0]}>`, 'light', 0.35], ...(ids.length > 4 ? [[ids[3], `${last}>`, 'light', 0.26]] : [])], sfx };
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function indexHtml(spec, duration) {
  const style = spec.style || 'casefile', D = (+duration).toFixed(1);
  const engine = style === 'infographic' ? 'tt.js' : 'casefile.js', page = style === 'infographic' ? 'page-infographic.js' : 'page-casefile.js';
  const ep = JSON.stringify(spec).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="hi" data-resolution="portrait">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<title>${esc(spec.title)}</title>
<script src="assets/engine/gsap.min.js"></script>
<script src="assets/timings.js"></script>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${D}" data-width="1080" data-height="1920">
  <audio id="mix" src="assets/audio/mix.wav" data-start="0" data-duration="${D}" data-volume="1"></audio>
</div>
<script>window.EPISODE = ${ep};</script>
<script src="assets/engine/${engine}"></script>
<script src="assets/engine/${page}"></script>
</body>
</html>
`;
}

/** The thumbnail page (1080×1920): every leader cut-out on one shared neutral panel, stamps, a strip and a tag. */
export function thumbHtml(spec, img) {
  const th = spec.thumbnail || {}, L = (th.leaders || []).slice(0, 4), n = L.length;
  const PAL = { yellow: '#F5B82E', red: '#E0432A', green: '#1F7A4D', blue: '#1E5AA8', ink: '#1d1a16', saffron: '#E8791E', navy: '#2456a6', teal: '#1f8f8f', kraft: '#C9A26B' };
  const col = (c, d) => PAL[c] || (/^#[0-9a-f]{3,8}$/i.test(c || '') ? c : d);
  const tx = (s) => esc(s).replace(/&lt;br\s*\/?&gt;/g, '<br>').replace(/&lt;([rygb])&gt;/g, (_, k) => `<span style="color:${{ r: '#E0432A', y: '#F5B82E', g: '#1F7A4D', b: '#1E5AA8' }[k]}">`).replace(/&lt;\/[rygb]&gt;/g, '</span>');
  if ((spec.style || 'casefile') === 'infographic') {
    const d = n >= 3 ? 330 : 450, gap = (1080 - n * d) / (n + 1);
    return `<!doctype html><html lang="hi"><head><meta charset="utf-8"><style>
@font-face{font-family:N;src:url(engine/NotoSansDevanagari.ttf);font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;overflow:hidden;font-family:N,sans-serif;color:#fff;background:radial-gradient(ellipse at 50% 40%,#24336b 0%,#0b1020 65%);position:relative}
.grid{position:absolute;inset:0;opacity:.5;background-image:linear-gradient(rgba(255,255,255,.05) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.05) 2px,transparent 2px);background-size:80px 80px}
.a{position:absolute}.big{left:0;width:1080px;text-align:center;font-weight:900;line-height:1.08;text-shadow:0 8px 0 rgba(0,0,0,.45),0 0 40px rgba(0,0,0,.5)}
.pic{border-radius:50%;border:14px solid #ffb23f;background-size:cover;background-position:50% 18%;background-color:#dfe3ea}
</style></head><body><div class="grid"></div>
<div class="a" style="left:50px;top:70px;display:flex;align-items:center;gap:20px"><div style="width:110px;height:110px;border-radius:50%;background:url(engine/logo.png) center/cover"></div><div style="font-weight:900;font-size:52px;letter-spacing:2px">TREND <b style="color:#ffb23f">TOPIC</b></div></div>
<div class="a big" style="top:260px;font-size:${th.size || 170}px">${tx(th.title)}</div>
${L.map((k, i) => `<div class="a pic" style="left:${Math.round(gap + i * (d + gap))}px;top:${n >= 3 ? 760 : 700}px;width:${d}px;height:${d}px;background-image:url('${img(k)}')"></div>`).join('')}
${(th.stamps || []).slice(0, 4).map((s, i, a) => `<div class="a" style="left:${Math.round((1080 / a.length) * i + 30)}px;top:${n >= 3 ? 1140 : 1210}px;width:${Math.round(1080 / a.length) - 60}px;text-align:center;font-weight:900;font-size:60px;padding:12px 0;border-radius:22px;border:6px solid ${col(s.color, '#ffb23f')};background:rgba(10,16,40,.85);transform:rotate(${i % 2 ? 3 : -3}deg)">${tx(s.text || s)}</div>`).join('')}
${th.strip ? `<div class="a" style="left:0;top:1420px;width:1080px;padding:26px 0;text-align:center;font-weight:900;font-size:64px;background:linear-gradient(90deg,#ff3d5a,#ff8a1f)">${tx(th.strip)}</div>` : ''}
${th.tag ? `<div class="a big" style="top:1640px;font-size:84px;color:#ffd23f">${tx(th.tag)}</div>` : ''}
</body></html>`;
  }
  const W = n >= 3 ? 470 : n === 2 ? 560 : 720, step = n > 1 ? (1080 + 80 - W) / (n - 1) : 0, x0 = n > 1 ? -40 : (1080 - W) / 2;
  const tops = [540, 640, 470, 600];
  return `<!doctype html><html lang="hi"><head><meta charset="utf-8"><style>
@font-face{font-family:N;src:url(engine/NotoSansDevanagari.ttf);font-weight:100 900;font-stretch:62.5% 100%}
*{box-sizing:border-box}body{margin:0;width:1080px;height:1920px;overflow:hidden;position:relative;font-family:N;font-weight:900;color:#1d1a16;background:url(engine/grain.png) ${col(th.bg, '#F5B82E')}}
.a{position:absolute}.c{filter:drop-shadow(0 16px 14px rgba(20,10,0,.45))}.k{font-stretch:75%;line-height:1.06}
.st{padding:22px 30px 6px;border:13px solid;border-radius:22px;background:rgba(251,246,234,.97);text-align:center;white-space:nowrap;line-height:1.05;font-stretch:75%;font-size:${n >= 3 ? 100 : 112}px}
</style></head><body>
<div class="a k" style="left:0;top:40px;width:1080px;text-align:center;font-size:${th.size || 230}px;color:#fff;-webkit-text-stroke:26px #1d1a16;paint-order:stroke fill;line-height:1;white-space:nowrap">${tx(th.title)}</div>
<div class="a" style="left:-20px;top:330px;width:1120px;height:900px;background:url(engine/grain.png) ${col(th.panel, '#2b2722')};clip-path:polygon(0 3%,52% 0,100% 2%,100% 98%,48% 100%,0 97%)"></div>
${L.map((k, i) => `<img class="a c" src="${img(k)}" style="left:${Math.round(x0 + i * step)}px;top:${n === 1 ? 420 : tops[i % 4]}px;width:${W}px">`).join('\n')}
<div class="a" style="left:0;top:1224px;width:1080px;height:80px;background:url(engine/grain.png) ${col(th.bg, '#F5B82E')}"></div>
${(th.stamps || []).slice(0, 3).map((s, i, a) => { const c = col(s.color, ['#E8791E', '#E0432A', '#2456a6'][i]); return `<div class="a st c" style="left:${a.length === 1 ? 300 : Math.round(20 + i * (1040 / a.length))}px;top:${1010 + (i % 2) * 40}px;color:${c};border-color:${c};transform:rotate(${[-6, 4, -4][i]}deg)">${tx(s.text || s)}</div>`; }).join('\n')}
${th.strip ? `<div class="a k c" style="left:-20px;top:1300px;width:1120px;height:300px;background:url(engine/grain.png) #1d1a16;color:#fff;text-align:center;font-size:${th.strip_size || 118}px;padding-top:74px;transform:rotate(-2deg);white-space:nowrap">${tx(th.strip)}</div>` : ''}
${th.tag ? `<div class="a k" style="left:50px;top:1680px;width:980px;background:#1E5AA8;color:#fff;text-align:center;font-size:96px;padding:22px 10px 8px;transform:rotate(-1deg)">${tx(th.tag)}</div>` : ''}
<div class="a" style="left:0;top:1845px;width:1080px;text-align:center;font-size:40px;letter-spacing:1px">${esc((spec.channel?.name1 || 'TREND') + ' ' + (spec.channel?.name2 || 'TOPIC'))}</div>
</body></html>`;
}

/** Title, description and tags for the upload, with the disclaimer and the sources. */
export function youtubeText(spec, seconds) {
  const y = spec.youtube || {}, ch = spec.channel || {};
  const title = y.title || `${spec.title} | ${(ch.name1 || 'Trend') + ' ' + (ch.name2 || 'Topic')}`;
  const desc = [y.description || spec.title, '', (spec.disclaimer || 'यह वीडियो किसी पार्टी का समर्थन या विरोध नहीं करता।') + (spec.date ? ` ${spec.date} तक की जानकारी।` : ''),
    '', 'स्रोत:', ...(spec.sources || []).map((s) => `- ${s}`), '', (y.hashtags || ['#TrendTopic', '#Shorts', '#Hindi']).join(' ')].join('\n');
  return [`TITLE: ${title}`, '', 'DESCRIPTION:', desc, '', `TAGS: ${(y.tags || []).join(', ')}`, '',
    `LENGTH: ${seconds} s (Short, 1080×1920)`,
    'UPLOAD: Altered or synthetic content = No. Do not add an AI credit or AI label. Thumbnail: thumb.jpg. Made for kids = No.'].join('\n');
}
