// "3D Cartoon" style (plan 20): the text layer (speaker chip, captions, name cards, title card, thumbnail words) and the
// world spec for the page. The figures and backdrops are drawn by src/compiler/toon3d/world.js.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { direct, NARRATOR_COLOR, backdropKey } from './direct.mjs';
import { escapeHtml, markup } from '../timeline.mjs';

const ENGINE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'compiler', 'toon3d');
const isStory = (s) => s.template === 'story' || s.template === 'dialogue';
const sec = (v) => `${(+v).toFixed(2)}s`;
/** Shown from t0 to t1 with short fades: two nested boxes, so each fade is its own animation and the hold stays cacheable. */
const shown = (cls, t0, t1, html, style = '') => `<div class="${cls} tn-a" style="${style}animation-delay:${sec(t0)}"><div class="tn-z" style="animation-delay:${sec(t1)}">${html}</div></div>`;

/**
 * Everything compile() needs: { world, html(i), css, chars, cards, coverAt, captions }.
 * opts: { shown, first, backdrops: { key: file } } (see direct.mjs and backdrops.mjs)
 */
export function toonPage(sb, timeline, opts = {}) {
  const d = direct(sb, timeline, { shown: opts.shown || [] });
  // Caption colours: gold for the narrator, the speaker's own colour otherwise; the opening line is larger.
  let first = opts.first !== false;
  const tl = { ...timeline, scenes: timeline.scenes.map((s, i) => {
    if (!d.plans[i]) return s;
    const captions = s.captions.map((c) => {
      const p = (s.parts || []).find((q) => c.start >= q.start - 0.03 && c.start < q.end + 0.05), e = p?.kind === 'line' && p.who !== 'narrator' ? d.cast.get(p.who) : null;
      return { ...c, color: e ? e.color : NARRATOR_COLOR, ...(first ? { big: true } : {}) };
    });
    if (captions.length) first = false;
    // The mouths are drawn from the world spec, so the page's own copy stays small.
    return { ...s, captions, parts: (s.parts || []).map(({ mouth, visemes, ...q }) => q) };
  }) };
  const html = (i) => {
    const sc = sb.scenes[i], p = d.plans[i], out = [];
    p.spk.forEach((l, k) => {
      const e = d.cast.get(l.who), next = p.spk[k + 1];
      const until = next && next.who === l.who && next.t0 - l.t1 < 0.6 ? next.t0 - 0.05 : l.t1 + 0.1, prev = p.spk[k - 1];
      out.push(shown('tn-chip', prev && prev.who === l.who && l.t0 - prev.t1 < 0.6 ? l.t0 - 0.25 : l.t0 - 0.08, until, `<span>${escapeHtml(e.name || e.id)}</span>`, `color:${e.color};`));
    });
    for (const c of d.cards.filter((x) => x.scene === i)) out.push(shown('tn-card', c.t0, c.t0 + c.hold, `<div class="box"><div class="nm">${escapeHtml(c.name)}</div><div class="ln"></div><div class="rl">${markup(c.role)}</div></div>`));
    if (sc.headline) out.push(`<div class="tn-title${sc.headline.length > 18 ? ' long' : ''}">${sc.kicker ? `<div class="k">${escapeHtml(sc.kicker)}</div>` : ''}<div class="t">${markup(sc.headline)}</div>${sc.text ? `<div class="s">${markup(sc.text)}</div>` : ''}</div>`);
    else if (sc.text) out.push(`<div class="tn-title note"><div class="s">${markup(sc.text)}</div></div>`);
    return `<div class="in t-story no-scale w3d toon">${out.join('')}</div>`;
  };
  // Thumbnail: a close, settled frame of the opening (or of the chosen scene) with big words over it.
  const th = sb.thumbnail, storyIdx = sb.scenes.map((s, i) => (isStory(s) && d.plans[i]?.chars.length ? i : -1)).filter((i) => i >= 0);
  const pick = th?.scene && d.plans[th.scene - 1] ? th.scene - 1 : storyIdx[0];
  let coverAt = null;
  if (pick !== undefined) {
    const p = d.plans[pick], shots = p.cam.map((c, k) => ({ c, t0: c.t, t1: p.cam[k + 1]?.t ?? p.dur })), rank = { close: 4, low: 3, medium: 3, 'two-shot': 2, wide: 1 };
    const best = shots.sort((a, b) => (rank[b.c.type] || 0) - (rank[a.c.type] || 0) || a.t0 - b.t0)[0];
    coverAt = p.start + best.t0 + Math.min((best.t1 - best.t0) * 0.55, 1.6);
  }
  const head = th?.headline || (sb.scenes.find((s) => s.headline)?.headline ?? sb.title);
  const thumb = `<div class="tn-thumb${[...head].length > 14 ? ' long' : ''}"><div class="a">${markup(head)}${th?.line2 ? `<div class="l2">${markup(th.line2)}</div>` : ''}</div>${th?.tag ? `<div class="b"><span>${escapeHtml(th.tag)}</span></div>` : ''}</div>`;
  const used = new Map(); sb.scenes.forEach((s, i) => { if (d.plans[i]) { const k = backdropKey(s); if (!used.has(k)) used.set(k, { key: k, place: s.background || 'meadow', time: s.time || 'day', seed: s.backdrop || '' }); } });
  return { timeline: tl, plans: d.plans, chars: d.chars, cards: d.cards, html, thumb, coverAt, backdrops: [...used.values()], css: TOON_CSS };
}

/** Fingerprint of the renderer. It goes into the page, so finished segments and film shots are redrawn when the renderer changes. */
export const toonEngineId = () => { const h = crypto.createHash('sha1'); for (const f of fs.readdirSync(ENGINE_DIR).sort()) h.update(f).update(fs.readFileSync(path.join(ENGINE_DIR, f))); return h.digest('hex').slice(0, 12); };

/** Copy the renderer's modules into the build; returns the entry module's path. */
export function copyToonEngine(buildDir) {
  const dir = path.join(buildDir, 'assets', 'toon3d'); fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(ENGINE_DIR)) if (f.endsWith('.js')) fs.copyFileSync(path.join(ENGINE_DIR, f), path.join(dir, f));
  return './assets/toon3d/world.js';
}

const S = '#stage.st-3d-cartoon', U = (n) => `calc(var(--u)*${n})`;
export const TOON_CSS = `
${S}{--cy:13%;--cs:6.85;--chipy:7.8%;--ct:auto}
${S}.f-16x9{--cy:78%;--cs:4.7;--chipy:71%}${S}.f-1x1{--cy:76%;--cs:4.9;--chipy:69%}${S}.f-4x5{--cy:11%;--cs:5.6;--chipy:5.4%}
${S} .w3d.toon{display:block;inset:0}
${S} .cap{bottom:auto !important;top:max(var(--cy),calc(var(--st,0px) + ${U(9.4)}));left:0;right:0}
${S}.f-16x9 .cap,${S}.f-1x1:not(.f-4x5) .cap{top:min(var(--cy),calc(var(--sh) - var(--sb,0px) - ${U(14)}))}
${S}.cap-bottom.f-9x16 .cap,${S}.cap-bottom.f-4x5 .cap{top:auto;bottom:max(13%,var(--sb,0px)) !important}${S}.cap-top.f-16x9 .cap,${S}.cap-top.f-1x1:not(.f-4x5) .cap{top:calc(var(--st,0px) + ${U(11)})}
${S}.cap-middle .cap{top:54%}
${S} .cap span{max-width:91%;background:none;box-shadow:none;padding:0;border-radius:0;font:800 ${U('var(--cs)')} / 1.28 var(--body);color:#fff;-webkit-text-stroke:${U(0.2)} #0000008c;paint-order:stroke fill;text-shadow:0 0 2px #000,0 ${U(0.37)} 0 #000000d9,0 0 ${U(2.4)} #000000e6;transform-origin:50% 40%}
${S} .cap.big span{font-size:calc(var(--u)*var(--cs)*1.13)}
${S} .cap .w,${S} .cap .w.on,${S} .cap .w.past{opacity:1;margin:0 .09em}${S} .cap .w.on,${S} .cap .w.past{color:var(--wc,#ffd54a)}${S} .cap mark{color:inherit}
${S} .tn-a{position:absolute;opacity:0;animation:tn-in .16s ease-out both}${S} .tn-z{animation:tn-out .16s ease-in forwards}
@keyframes tn-in{from{opacity:0}to{opacity:1}}@keyframes tn-out{from{opacity:1}to{opacity:0}}
${S} .tn-chip{left:0;right:0;top:max(var(--chipy),calc(var(--st,0px) + ${U(1)}));text-align:center;font:700 ${U(4.1)} / 1.3 var(--body);letter-spacing:.02em}
${S}.f-16x9 .tn-chip,${S}.f-1x1:not(.f-4x5) .tn-chip{top:min(var(--chipy),calc(var(--sh) - var(--sb,0px) - ${U(21)}));font-size:${U(3)}}
${S}.cap-bottom.f-9x16 .tn-chip,${S}.cap-bottom.f-4x5 .tn-chip{top:auto;bottom:calc(max(13%,var(--sb,0px)) + ${U(19)})}${S}.cap-top.f-16x9 .tn-chip,${S}.cap-top.f-1x1:not(.f-4x5) .tn-chip{top:calc(var(--st,0px) + ${U(4)})}
${S} .tn-chip span{display:inline-block;padding:${U(0.5)} ${U(2.8)} ${U(0.65)};border-radius:${U(3.7)};background:#0000008c;border:${U(0.28)} solid currentColor}
${S} .tn-card{left:max(5.5%,var(--sl,0px));top:min(75.5%,calc(var(--sh) - var(--sb,0px) - ${U(19)}));max-width:84%;animation:tn-card .42s cubic-bezier(.3,1.5,.5,1) both;transform-origin:0 50%}
@keyframes tn-card{from{opacity:0;transform:translateX(${U(-5.5)}) scale(.92)}to{opacity:1;transform:none}}
${S}.f-16x9 .tn-card{top:47%;max-width:40%}${S}.f-1x1 .tn-card{top:46%}${S}.f-4x5 .tn-card{top:72%}
${S} .tn-card .box{padding:${U(2)} ${U(3.7)} ${U(2.2)};border-radius:${U(1.5)};background:linear-gradient(135deg,#280e06e0,#0a0402d1);border:${U(0.28)} solid #e8b44a;box-shadow:0 0 ${U(3.7)} #e8b44a73,inset 0 0 ${U(2.8)} #e8b44a2e}
${S} .tn-card .nm{font:800 ${U(6.5)} / 1.15 var(--body);color:#ffd76a;text-shadow:0 ${U(0.28)} 0 #000}${S} .tn-card .ln{height:${U(0.28)};margin:${U(0.8)} 0 ${U(0.9)};background:linear-gradient(90deg,#e8b44a,transparent)}${S} .tn-card .rl{font:600 ${U(3.7)} / 1.25 var(--body);color:#fff2d8}
${S}.f-16x9 .tn-card .nm,${S}.f-1x1:not(.f-4x5) .tn-card .nm{font-size:${U(4.6)}}${S}.f-16x9 .tn-card .rl,${S}.f-1x1:not(.f-4x5) .tn-card .rl{font-size:${U(2.7)}}
${S} .tn-title{position:absolute;left:0;right:0;top:33%;padding:${U(6.5)} 4% ${U(7.4)};text-align:center;background:radial-gradient(ellipse at 50% 50%,#000000b8 0%,#00000073 50%,transparent 72%);animation:tn-title .5s cubic-bezier(.2,.8,.2,1) both}
@keyframes tn-title{from{opacity:0;transform:scale(1.25)}to{opacity:1;transform:none}}
${S}.f-16x9 .tn-title{top:14%}${S}.f-1x1:not(.f-4x5) .tn-title{top:12%}${S}.f-4x5 .tn-title{top:30%}
${S} .tn-title .k{font:700 ${U(4.1)} / 1.3 var(--body);color:#ffe9b8;letter-spacing:.12em}
${S} .tn-title .t{font:900 ${U(11.9)} / 1.12 var(--body);color:#ffd24a;text-shadow:0 ${U(0.55)} 0 #5a2a00,0 0 ${U(5.5)} #ffaa28bf,0 0 6px #000;text-wrap:balance}${S} .tn-title.long .t{font-size:${U(9.2)}}${S} .tn-title mark{background:none;color:#fff}
${S} .tn-title .s{display:inline-block;margin-top:${U(1.7)};padding:${U(0.55)} ${U(3.1)} ${U(0.9)};border-radius:${U(3.7)};background:#781400cc;border:${U(0.2)} solid #ffd24a;font:700 ${U(4.4)} / 1.3 var(--body);color:#fff;text-shadow:0 ${U(0.28)} 0 #000}
${S} .tn-title.note{background:none;top:auto;bottom:16%}
${S} .brand{left:0;right:0;top:auto;bottom:max(1.7%,calc(var(--sb,0px)*.2));justify-content:center;font:700 ${U(2.4)} var(--body);letter-spacing:.3em;text-transform:uppercase;color:#ffecc8bf}
${S}.f-16x9 .brand{top:4%;bottom:auto;left:auto;right:3%;justify-content:flex-end;font-size:${U(2)}}
${S} .prog,${S} .mascot{display:none}
${S} .t-cta{background:radial-gradient(ellipse at 50% 45%,#5a2408 0%,#1a0a06 60%,#080302 100%);inset:0;padding:0 8%}${S} .t-cta .headline{color:#ffd24a;text-shadow:0 ${U(0.5)} 0 #5a2a00,0 0 ${U(5)} #ffaa2888}${S} .t-cta .headline mark{background:none;color:#fff}
.tn-thumb{display:none}
${S}.thumb .cap,${S}.thumb .tn-a,${S}.thumb .tn-title,${S}.thumb .brand{visibility:hidden !important}
${S}.thumb .tn-thumb{display:flex;position:absolute;inset:0;z-index:20;flex-direction:column;justify-content:flex-end;align-items:center;padding:0 4% 9%;text-align:center;font-family:var(--body);background:linear-gradient(transparent 42%,#000000d9 72%,#000 100%)}
${S} .tn-thumb .a{font-weight:900;font-size:${U(12.6)};line-height:1.08;color:#ffd24a;text-shadow:0 ${U(0.75)} 0 #6a1a00,0 0 ${U(4.6)} #ff8c00cc;text-wrap:balance}${S} .tn-thumb.long .a{font-size:${U(10.2)}}${S} .tn-thumb mark{background:none;color:#fff}
${S} .tn-thumb .l2{color:#fff;font-size:.84em;text-shadow:0 ${U(0.65)} 0 #000,0 0 ${U(3.7)} #000000e6}
${S} .tn-thumb .b{margin-top:${U(3)};font-weight:900;font-size:${U(6.6)};color:#fff;text-shadow:0 ${U(0.45)} 0 #000}${S} .tn-thumb .b span{display:inline-block;background:#b01010;padding:${U(0.4)} ${U(2.8)} ${U(1.1)};border-radius:${U(1.8)};border:${U(0.37)} solid #ffd24a}
${S}.f-16x9.thumb canvas{transform:translateX(20%) scale(1.4)}${S}.f-16x9.thumb .tn-thumb{right:44%;justify-content:center;padding:0 0 0 4%;background:linear-gradient(90deg,#000000d9 55%,transparent)}${S}.f-16x9 .tn-thumb .a{font-size:${U(11)}}${S}.f-16x9 .tn-thumb .b{margin-top:${U(2.4)};font-size:${U(5.4)}}
${S}.f-1x1.thumb:not(.f-4x5) canvas{transform:translateY(-6%) scale(1.12)}${S}.f-1x1.thumb:not(.f-4x5) .tn-thumb{padding-bottom:3%}${S}.f-1x1:not(.f-4x5) .tn-thumb .a{font-size:${U(9)}}${S}.f-1x1:not(.f-4x5) .tn-thumb .b{margin-top:${U(1.2)};font-size:${U(4.4)}}
`;
