// "3D Cartoon" style (plan 20): the auto-director. From the storyboard and the finished timeline (so from the real
// voice timings) it plans where everyone stands, what they act, the shot list, and when each name card may show.
// Every shot records who is in it ("see"); a name card only runs while its character stays on screen.
// All times in a scene plan are seconds from the scene start. Output is plain data for src/compiler/toon3d/world.js.
import { STAGE } from '../schema/spec.mjs';
import { toSpec, metrics } from './lib.mjs';

const LIE = new Set(['sleep', 'dying', 'dead']);
const DROP = { sit: -0.6, tapas: -0.6, kneel: -0.33, kneel1: -0.33, fall: -0.33, fly: 0.25, float: 0.18 };
const LIGHTS = { night: [0x8090c0, 0xc0d0ff, 2.0, 0x6080ff], warm: [0xffe0c0, 0xffd8a0, 3.0, 0xffb070], divine: [0xfff4e0, 0xfff0d0, 3.2, 0xffe090], fire: [0xffc090, 0xffa060, 2.8, 0xff6020], cool: [0xd8e4ff, 0xe8f0ff, 2.7, 0x9ab8ff], dark: [0x605070, 0xb0a0c0, 1.8, 0x8060c0] };
const INDOOR = new Set(['home', 'bedroom', 'classroom', 'office', 'palace']);
const STRONG = new Set(['curse', 'oath', 'proud', 'fight', 'angry']);
/** Caption and speaker-chip colours: the narrator is gold, each speaker gets the next one. */
export const VOICE_COLORS = ['#a8f0a0', '#a8d0ff', '#ffb98a', '#ffa8d0', '#8ff0e0', '#d8b8ff', '#ffe08a', '#ff9f9f', '#c8f07a', '#b0c4ff'];
export const NARRATOR_COLOR = '#ffd54a';
export const CARD = { hold: 3.0, min: 1.9, delay: 0.2, gap: 0.5 };

const r3 = (v) => (Array.isArray(v) ? v.map((x) => +(+x).toFixed(3)) : +(+v).toFixed(3));
const isStory = (s) => s.template === 'story' || s.template === 'dialogue';
const isTitle = (s) => isStory(s) && !!s.headline;
const POS_X = { 'far-left': -1.3, left: -0.5, center: 0, right: 0.45, 'far-right': 1.2 };
const SPREAD = { 1: [0], 2: [-0.5, 0.45], 3: [-0.95, 0, 0.92], 4: [-1.35, -0.46, 0.44, 1.32], 5: [-1.75, -0.88, 0, 0.86, 1.72] };

/** Cast lookup by id or by name; a scene may also use a plain kind ("rabbit"). */
export function castOf(sb) {
  const map = new Map(), list = [];
  const add = (c) => { const id = String(c.id).toLowerCase(); const spec = toSpec(c); const e = { ...c, id, spec, m: metrics(spec), color: VOICE_COLORS[list.length % VOICE_COLORS.length] }; map.set(id, e); if (c.name && !map.has(String(c.name).toLowerCase())) map.set(String(c.name).toLowerCase(), e); list.push(e); return e; };
  for (const c of sb.cast || []) add(c);
  return { list, get: (who) => { const k = String(who || '').toLowerCase(); return map.get(k) || add({ id: k, kind: k, name: k[0]?.toUpperCase() + k.slice(1) }); } };
}

/** Who stands where: named positions, or an even spread; never closer than their widths allow. */
function stage(sc, cast, wide) {
  const listed = [...(sc.characters || [])];
  for (const l of sc.lines || []) if (l.who !== 'narrator' && !listed.some((c) => cast.get(c.who).id === cast.get(l.who).id)) listed.push({ who: l.who });
  const who = new Map(), n = Math.min(5, listed.length), k = wide ? 1.15 : 1;
  listed.slice(0, 5).forEach((c, i) => {
    const e = cast.get(c.who); if (who.has(e.id)) return;
    const size = { small: 0.75, large: 1.25 }[c.size] || 1;
    who.set(e.id, { e, m: size === 1 ? e.m : e.m, x: (c.position ? POS_X[c.position] : SPREAD[n][i]) * k, z: n >= 3 && i % 2 ? -0.28 : 0, pose: c.pose && c.pose !== 'idle' && c.pose !== 'talk' ? c.pose : null, mood: c.mood, facing: c.facing, enter: c.enter && c.enter !== 'none' ? c.enter : null });
  });
  const row = [...who.values()].sort((a, b) => a.x - b.x);
  // Lying figures lie in front of the others; tall ones get more room.
  for (const w of row) if (LIE.has(w.pose)) w.z += 0.2;
  const need = (a, b) => (a.m.half + b.m.half) * 0.98 + (a.pose === 'hug' && b.pose === 'hug' ? -0.42 * (a.m.scale + b.m.scale) / 2 : 0.08);
  const x0 = row.length ? (row[0].x + row.at(-1).x) / 2 : 0;
  for (let i = 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + need(row[i - 1], row[i]));
  if (row.length > 1) { const d = x0 - (row[0].x + row.at(-1).x) / 2; for (const w of row) w.x += d; }
  const mid = row.length ? row.reduce((s, w) => s + w.x, 0) / row.length : 0;
  for (const w of row) {
    const side = row.length === 1 ? (w.m.quad ? -1 : 0) : Math.sign(w.x - mid + (w.x === mid ? 0.001 : 0)) * (Math.abs(w.x - mid) < 0.25 && row.length > 2 ? 0.25 : 1);
    const turn = w.m.quad ? 0.95 : w.pose === 'hug' && row.length > 1 ? 1.25 : 0.45;
    w.face = w.facing === 'left' ? -turn : w.facing === 'right' ? turn : w.facing === 'camera' ? 0 : -side * turn;
    if (LIE.has(w.pose) && !w.m.bird && !w.m.quad) w.face = 0;
    w.pos = [w.x, LIE.has(w.pose) && !w.m.bird && !w.m.quad && !w.m.creature ? w.z + 0.745 * w.m.scale : w.z];
  }
  return who;
}

const lying = (w) => LIE.has(w.pose) && !w.m.quad && !w.m.creature;
/** Head height of someone in this pose. */
function headY(w, pose = w.pose) {
  const m = w.m; if (LIE.has(pose) || (m.quad && DROP[pose] < -0.4)) return m.lieHead;
  return m.head + (m.quad ? 0 : (DROP[pose] || 0) * m.scale) + (m.bird && pose === 'fly' ? m.hover : 0);
}
function focusPt(w) {
  const [x, z] = w.pos, s = w.m.scale;
  if (lying(w)) return w.m.bird ? [x, 0.85 * s, z + 0.15 * s] : [x, 0.22 * s, z - 1.42 * s];
  return [x + Math.sin(w.face) * w.m.forward, headY(w), z + Math.cos(w.face) * w.m.forward];
}

/** One camera set-up. kind: wide, two-shot, top, title, empty, medium, close, low. ids: who the shot must contain. */
function shot(kind, who, t, ids, { asp, shake = 0 } = {}) {
  const all = [...who.keys()];
  if (!all.length || kind === 'empty') return { type: 'empty', t: r3(t), pos: [0, 1.4, 6], look: [0, 1.3, 0], pos2: [0, 1.4, 5.7], fov: 38, bg: 1, see: [], shake };
  const bgx = (x) => 0.5 + Math.max(-0.3, Math.min(0.3, x * 0.16)), V = asp > 1 ? 0.92 : 1;
  if (['wide', 'two-shot', 'top', 'title'].includes(kind) || ids.length > 1) {
    const use = ids.length ? ids : all, xs = [], tops = [], zs = []; let lie = false, big = 0;
    for (const id of use) { const w = who.get(id), h = lying(w) ? (w.m.bird ? 0.9 : 0.45) * w.m.scale : w.m.half; const x = w.pos[0]; xs.push(x - h, x + h); if (lying(w)) lie = true; tops.push(headY(w) + w.m.top * (LIE.has(w.pose) ? 0.4 : 1)); zs.push(w.z); big = Math.max(big, w.m.scale); }
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, hw = (Math.max(...xs) - Math.min(...xs)) / 2 + 0.18 + (use.length > 2 ? 0.16 : 0), top = Math.max(...tops) + 0.1; let zc = zs.reduce((a, b) => a + b, 0) / zs.length;
    const fov = kind === 'two-shot' ? 36 : 38, tv = Math.tan((fov / 2) * Math.PI / 180), th = tv * asp;
    // Tall frames leave air above for the captions; wide frames fill the height.
    let ly = top * 0.5, dist = Math.max(hw / th + Math.max(...zs) - zc, ((top * 0.5) / tv) * (asp > 1 ? 1.28 : 1.55), 3.2 * Math.min(1, 0.55 + big * 0.45) * V), cy = ly + 0.12 + (kind === 'top' ? 0.9 : 0);
    if (kind === 'title') { const up = top * (asp > 1 ? 0.3 : 0.52); dist *= asp > 1 ? 1.2 : 1.24; ly += up; cy += up; }
    let pos = [cx, cy, zc + dist], pos2 = [cx + (use.length > 2 ? 0 : 0.15), cy, zc + Math.max(dist * 0.92, hw / th + Math.max(...zs) - zc)];
    if (lie && use.length === 1) { zc -= 0.5 * big; pos = [cx + 1.3 * big, 2.5 * big, zc + 2.3 * big]; pos2 = [cx + big, 2.35 * big, zc + 2.1 * big]; ly = 0.25 * big; } else if (lie) { pos[1] += 0.9; pos2[1] += 0.9; ly -= 0.15; }
    return { type: kind, t: r3(t), pos: r3(pos), look: r3([cx, ly, zc]), pos2: r3(pos2), fov, bg: 1, bgx: r3(bgx(cx)), see: use, shake };
  }
  const id = ids[0], w = who.get(id), s = w.m.scale * (w.m.view || 1), [x, hy, z] = focusPt(w), others = all.filter((o) => o !== id).map((o) => who.get(o).pos[0]);
  const sd = others.length ? (others.reduce((a, b) => a + b, 0) / others.length > x ? 1 : -1) : w.face <= 0 ? 1 : -1;
  const mk = (p, l, p2, fov, bg, blur) => ({ type: kind, t: r3(t), pos: r3(p), look: r3(l), pos2: r3(p2), fov, bg, bgx: r3(bgx(x)), blur, see: [id], shake });
  if (lying(w)) {
    if (w.m.bird) { const p = [x + sd * 0.5 * s, 1.5 * s, z + (kind === 'close' ? 1.9 : 2.7) * s]; return mk(p, [x, 0.7 * s, z], [p[0], p[1], p[2] - 0.2], 30, 1.3, 2.6); }
    const dz = { close: 1.45, medium: 2.3, low: 2.3 }[kind] * s, up = { close: 1.05, medium: 1.5, low: 0.9 }[kind] * s, p = [x + sd * 0.12, hy + up, z + dz];
    return mk(p, [x, hy, z], [p[0], p[1] - 0.05, p[2] - 0.15 * s], 30, 1.3, 2.6);
  }
  if (kind === 'close') { const p = [x + sd * 0.16 * s, hy + 0.01 * s, z + 2.15 * s * V]; return mk(p, [x, hy - 0.04 * s, z], [p[0], p[1], z + 1.95 * s * V], 28, 1.4, 3.4); }
  if (kind === 'low') { const p = [x + sd * 0.45 * s, Math.max(0.12, hy - 0.55 * s), z + 2.9 * s * V]; return mk(p, [x, hy - 0.2 * s, z], [p[0] - sd * 0.1, p[1], z + 2.6 * s * V], 34, 1.12, 1.2); }
  const p = [x + sd * 0.32 * s, hy - 0.02 * s, z + 2.75 * s * V]; return mk(p, [x + sd * 0.05, hy - 0.17 * s, z], [p[0] - sd * 0.08, p[1], z + 2.5 * s * V], 30, 1.26, 2.2);
}

/** Plan one scene. */
function planScene(sc, tl, cast, { asp, first, hook, prevKey, tileId }) {
  const who = stage(sc, cast, asp > 1), acts = {}, place = {}, emo = {}, dur = tl.duration;
  const add = (box, id, v) => { (box[id] = box[id] || []).push(v); };
  for (const [id, w] of who) {
    const [x, z] = w.pos, side = x < 0 ? -1 : 1;
    let from = null, t1 = 2.0, run = false;
    if (w.enter) { from = [x + side * 2.6, z + (w.enter === 'fly-in' ? -0.4 : 0.3)]; run = w.enter !== 'walk-in'; t1 = run ? 1.3 : 2.0; } else if (w.pose === 'walk' || w.pose === 'run') { const d = w.facing === 'left' ? 1 : w.facing === 'right' ? -1 : side; run = w.pose === 'run'; const len = Math.min(run ? 3.4 : 2.2, dur * (run ? 1.3 : 0.7)); from = [x + d * len, z + 0.1]; t1 = Math.min(dur, len / (run ? 1.3 : 0.7)); }
    if (w.pose === 'walk' || w.pose === 'run') w.pose = null;
    if (from) { add(place, id, { t: 0, x: r3(from[0]), z: r3(from[1]), face: r3(w.face) }); add(acts, id, { a: 'walk', t0: 0.05, t1: r3(t1), from: r3(from), to: r3([x, z]), end: r3(w.face), run }); w.settles = t1; if (w.m.bird && w.enter === 'fly-in') add(acts, id, { a: 'fly', t0: 0, t1: r3(t1), bg: true }); } else add(place, id, { t: 0, x: r3(x), z: r3(z), face: r3(w.face) });
    if (w.pose) add(acts, id, { a: w.pose, t0: r3(from ? t1 : -0.4), t1: r3(dur + 1), bg: true, ...(from ? {} : { fi: 0, fo: 0 }) });
    if (w.mood) add(emo, id, { t0: 0, t1: r3(dur + 1), e: w.mood });
  }
  // What someone does from t0 to t1 (a gesture, a feeling, a walk, leaving).
  const perform = (a, t0, t1) => {
    const e = cast.get(a.who), w = who.get(e.id); if (!w) return;
    const s = t0 + (a.at || 0) * (t1 - t0);
    if (a.pose && a.pose !== 'idle' && a.pose !== 'walk' && a.pose !== 'run' && a.pose !== w.pose) {
      if (a.pose === 'hug' && who.size > 1) {   // step up to the nearest one and embrace
        const other = [...who.values()].filter((o) => o !== w).sort((p, q) => Math.abs(p.pos[0] - w.pos[0]) - Math.abs(q.pos[0] - w.pos[0]))[0], d = Math.sign(other.pos[0] - w.pos[0]) || 1, to = [other.pos[0] - d * 0.36 * (w.m.scale + other.m.scale) / 2, other.pos[1] + 0.02];
        add(acts, e.id, { a: 'walk', t0: r3(s), t1: r3(s + 0.7), from: r3(w.pos), to: r3(to), end: r3(d * 1.2) }); add(acts, other.e.id, { a: 'turn', t0: r3(s), t1: r3(s + 0.6), from: r3(other.face), to: r3(-d * 1.1) }); add(acts, other.e.id, { a: 'hug', t0: r3(s + 0.6), t1: r3(t1 + 0.15) }); w.pos = to; w.face = d * 1.2; other.face = -d * 1.1;
      }
      add(acts, e.id, { a: a.pose, t0: r3(s - 0.05), t1: r3(t1 + 0.15) });
    }
    if (a.mood) add(emo, e.id, { t0: r3(s - 0.1), t1: r3(t1 + 0.4), e: a.mood });
    if (a.exit) { const d = a.exit === 'left' ? -1 : 1, run = !!a.run || a.pose === 'run', T = run ? 1.3 : 2.2; add(acts, e.id, { a: 'walk', t0: r3(s + 0.1), t1: r3(s + 0.1 + T), from: r3(w.pos), to: r3([w.pos[0] + d * 2.9, w.pos[1] + 0.3]), end: r3(d * 1.57), run }); w.gone = s + 0.6; }
    else if (a.move) {
      const near = [...who.values()].filter((o) => o !== w).sort((p, q) => Math.abs(p.pos[0] - w.pos[0]) - Math.abs(q.pos[0] - w.pos[0]))[0], out = Math.sign(w.pos[0] || 1); let x = a.move === 'closer' ? (near ? near.pos[0] - Math.sign(near.pos[0] - w.pos[0] || 1) * (near.m.half + w.m.half) * 0.92 : 0) : a.move === 'away' ? w.pos[0] + out * 0.5 : POS_X[a.move] * (asp > 1 ? 1.15 : 1);
      for (const o of who.values()) if (o !== w && !o.gone && Math.abs(o.pos[0] - x) < (o.m.half + w.m.half) * 0.9) x = o.pos[0] + (w.pos[0] < o.pos[0] ? -1 : 1) * (o.m.half + w.m.half) * 0.92;
      const run = !!a.run || a.pose === 'run'; add(acts, e.id, { a: 'walk', t0: r3(s), t1: r3(s + Math.min(2.4, Math.max(0.7, Math.abs(x - w.pos[0]) / (run ? 1.8 : 0.9)))), from: r3(w.pos), to: r3([x, w.pos[1]]), end: r3(w.face), run }); w.pos = [x, w.pos[1]];
    }
  };
  // ---------- beats: the narration, then each line ----------
  const cam = [], ids = () => [...who].filter(([, w]) => !w.gone).map(([id]) => id), opt = { asp };
  let lastOne = null, same = 0;
  const push = (kind, t, list, o = {}) => {
    if (cam.length && t - cam.at(-1).t < 0.55) return;
    if (['medium', 'close', 'low'].includes(kind) && list.length === 1) { same = lastOne === `${list[0]}|${kind}` ? same + 1 : 0; if (same && !o.forced) kind = kind === 'medium' ? 'close' : 'medium'; lastOne = `${list[0]}|${kind}`; }
    cam.push({ ...shot(kind, who, t, list, { ...opt, shake: o.shake ? 1 : 0 }), ...(o.reaction ? { reaction: true } : {}) });
  };
  const forced = sc.camera && sc.camera !== 'auto' && sc.camera !== 'reaction' ? sc.camera : null, focus = sc.focus && who.has(cast.get(sc.focus).id) ? cast.get(sc.focus).id : null;
  const t0s = tl.start, parts = (tl.parts || []).map((p) => ({ ...p, t0: p.start - t0s, t1: p.end - t0s })), spk = [];
  parts.forEach((p, k) => {
    const l = p.kind === 'line' ? sc.lines[p.line] : null, voiceOver = !l || l.who === 'narrator', d = p.t1 - p.t0, st = cam.length ? p.t0 - 0.12 : 0, shake = !!(l?.shake || (!k && sc.shake));
    const extra = voiceOver && !l ? sc.acts || [] : l?.acts || [];
    if (!voiceOver) { const e = cast.get(l.who); spk.push({ who: e.id, t0: r3(p.t0), t1: r3(p.t1), mouth: p.mouth || null, vis: p.mouth ? null : (p.visemes || []).map(([v, s]) => [r3(v - t0s), s]) }); perform({ who: l.who, pose: l.pose, mood: l.mood }, p.t0, p.t1); }
    // The camera frames people where they stand after they moved.
    const walks = extra.some((a) => a.move || a.exit); if (!walks) extra.forEach((a) => perform(a, p.t0, p.t1));
    const here = ids(), many = here.length > 1;
    if (voiceOver) {
      const star = focus || (extra[0] && cast.get(extra[0].who).id) || here[0], shotKind = l?.shot && l.shot !== 'auto' ? l.shot : forced;
      if (shotKind) push(shotKind, st, ['wide', 'two-shot', 'top'].includes(shotKind) ? here : star ? [star] : [], { forced: true, shake });
      else if (isTitle(sc)) push(who.size ? 'title' : 'empty', st, here, { shake });
      else {
        push(here.length ? (cam.length && cam.at(-1).type === 'wide' && star ? 'medium' : 'wide') : 'empty', st, cam.length && cam.at(-1).type === 'wide' && star ? [star] : here, { shake });
        // Long narration: cut every four seconds or so, wide, the focus, someone else, wide.
        if (here.length && d > 5) { const n = Math.min(4, Math.round(d / 3.6)); const other = here.find((x) => x !== star) || star; for (let q = 1; q < n; q++) { const v = ['medium', 'close', 'wide'][(q - 1) % 3]; push(v, p.t0 + (d * q) / n, v === 'wide' ? here : [v === 'close' ? other : star]); } }
      }
    } else {
      const me = cast.get(l.who).id, want = l.shot && l.shot !== 'auto' ? l.shot : forced, strong = STRONG.has(l.pose) || l.mood === 'proud', feel = ['crying', 'sad', 'pain'].includes(l.mood) || l.pose === 'cry';
      const base = first && !k ? 'close' : strong ? 'low' : feel ? 'close' : 'medium', other = here.find((x) => x !== me);
      const hugging = l.pose === 'hug' || extra.some((a) => a.pose === 'hug' || a.move);
      if (want === 'reaction' && other) { push('medium', st, [other], { forced: true, reaction: true, shake }); push('close', p.t0 + d * 0.6, [me], { shake: false }); } else if (want) push(want, st, ['wide', 'two-shot', 'top'].includes(want) ? here : [me], { forced: true, shake });
      else if (hugging && many) push('two-shot', st, here, { shake });
      else if (!cam.length && many && !first && !hook) { push('wide', st, here, { shake }); if (d > 1.1) push(base, p.t0 + d * Math.min(0.3, 1.6 / Math.max(d, 0.1)), [me]); } else push(base, st, [me], { shake });
      if (!want && d > 6.5 && many) push('wide', p.t0 + d * 0.55, here);
    }
    if (walks) extra.forEach((a) => perform(a, p.t0, p.t1));
  });
  if (!cam.length) push(forced || (isTitle(sc) ? 'title' : who.size ? 'wide' : 'empty'), 0, ids(), { shake: sc.shake });
  cam[0].t = 0;
  // Backdrop, light and effects.
  const placeId = sc.background || 'meadow', time = sc.time || 'day', auto = sc.light && !['auto', 'day'].includes(sc.light) ? sc.light : sc.light === 'day' ? null : time === 'night' && !INDOOR.has(placeId) ? 'night' : time === 'sunset' ? 'warm' : ['underwater', 'space', 'kailash'].includes(placeId) ? 'cool' : placeId === 'cosmos' ? 'divine' : null;
  let fx = sc.fx; if (!fx) fx = time === 'night' && ['forest', 'meadow', 'ashram', 'farm'].includes(placeId) ? ['fireflies'] : ['forest', 'ashram', 'village', 'battlefield', 'desert', 'cave', 'palace', 'temple'].includes(placeId) ? ['dust'] : placeId === 'festival' ? ['sparkle'] : [];
  return { start: r3(tl.start), dur: r3(dur), chars: [...who.keys()], cam, acts, place, emo, spk, backdrop: tileId, from: prevKey && prevKey !== tileId ? prevKey : null, light: auto ? LIGHTS[auto] : null, fx, _who: who };
}

/** Stretches of a scene in which someone stays on screen: [{ t0, t1, solo }], from the shots' "see" lists. */
export function visibleRuns(plan, id) {
  const runs = [], settle = plan._who?.get(id)?.settles || 0, gone = plan._who?.get(id)?.gone ?? Infinity;
  for (let i = 0; i < plan.cam.length; i++) {
    if (!plan.cam[i].see.includes(id)) continue;
    let j = i; while (j + 1 < plan.cam.length && plan.cam[j + 1].see.includes(id)) j++;
    // One entry per cut inside the run, so a card can start on a better (closer) shot.
    for (let k = i; k <= j; k++) runs.push({ t0: Math.max(plan.cam[k].t, k === i || settle > plan.cam[k].t ? settle : 0), t1: Math.min(gone, plan.cam[j + 1]?.t ?? plan.dur), solo: plan.cam[k].see.length === 1 });
    i = j;
  }
  return runs.filter((r) => r.t1 > r.t0);
}

/**
 * Name cards: one per character with a role, at the first moment they stay on screen long enough. A shot of them alone
 * is preferred if it comes within 12 s; the opening hook and title scenes are used only when nothing else fits.
 */
function placeCards(sb, plans, cast, shown) {
  const cards = [], title = sb.scenes.findIndex(isTitle), busy = [];
  const order = [...new Set(Object.values(plans).flatMap((p) => p.chars))].map((id) => cast.get(id)).filter((e) => e.role && !shown.has(e.id));
  const fits = (T, T1) => { const lo = T + CARD.delay; let s = lo; for (const [a, b] of busy) if (s < b + CARD.gap && s + CARD.min > a - CARD.gap) s = b + CARD.gap; const hold = Math.min(CARD.hold, T1 - 0.1 - s); return hold >= CARD.min ? [s, hold] : null; };
  for (const e of order) {
    const cand = [];
    for (const [i, p] of Object.entries(plans)) for (const r of visibleRuns(p, e.id)) { const f = fits(p.start + r.t0, p.start + r.t1); if (f) cand.push({ i: +i, s: f[0], hold: f[1], solo: r.solo, weak: isTitle(sb.scenes[i]) || (title > 0 && +i < title) }); }
    const good = cand.filter((c) => !c.weak).sort((a, b) => a.s - b.s), solo = good.find((c) => c.solo && c.s - good[0].s < 12), c = solo || good[0] || cand.filter((x) => !isTitle(sb.scenes[x.i])).sort((a, b) => a.s - b.s)[0];
    if (!c) continue;
    busy.push([c.s, c.s + c.hold]); busy.sort((a, b) => a[0] - b[0]);
    cards.push({ who: e.id, name: e.name || e.id, role: e.role, scene: c.i, t0: r3(c.s - plans[c.i].start), hold: r3(c.hold) });
  }
  return cards;
}

/** The backdrop a scene uses: same place, time and description = same picture. */
export function backdropKey(sc) { return [sc.background || 'meadow', sc.time || 'day', sc.backdropImage || '', sc.backdrop || '', sc.backdropPick || ''].join('|'); }

/**
 * Plan the whole video.
 * opts.shown: ids whose name card was already shown (films); opts.cards: use these cards instead of placing new ones.
 */
export function direct(sb, timeline, { shown = [], cards } = {}) {
  const st = STAGE[sb.format] || STAGE['9:16'], asp = st.width / st.height, cast = castOf(sb), plans = {}, title = sb.scenes.findIndex(isTitle);
  let prev = null, first = true;
  sb.scenes.forEach((sc, i) => {
    if (!isStory(sc)) { prev = null; return; }
    const id = backdropKey(sc);
    plans[i] = planScene(sc, timeline.scenes[i], cast, { asp, first, hook: title > 0 && i < title, prevKey: prev, tileId: id }); prev = id; first = false;
  });
  const placed = cards || placeCards(sb, plans, cast, new Set(shown));
  for (const p of Object.values(plans)) delete p._who;
  const used = new Set(Object.values(plans).flatMap((p) => p.chars));
  return { plans, cards: placed, cast, chars: Object.fromEntries(cast.list.filter((e) => used.has(e.id)).map((e) => [e.id, e.spec])) };
}

// ---------- lip-sync ----------
/** Mouth opening from the voice itself: loudness 60 times a second, scaled, softened and gated (as in the reference). */
export function mouthEnvelope(samples, rate, from = 0, seconds = samples.length / rate - from) {
  const hop = rate / 60, n = Math.max(1, Math.floor(seconds * 60)), rms = [];
  for (let i = 0; i < n; i++) { const a = Math.max(0, Math.round((from * rate) + i * hop)), b = Math.min(samples.length, Math.round(a + hop)); let s = 0; for (let k = a; k < b; k++) s += samples[k] * samples[k]; rms.push(Math.sqrt(s / Math.max(1, b - a))); }
  const ref = [...rms].sort((a, b) => a - b)[Math.floor((n - 1) * 0.92)] || 0; if (ref < 1e-5) return { dt: 1 / 60, v: rms.map(() => 0) };
  const e = rms.map((x) => Math.pow(Math.min(1.2, x / ref), 0.7)), v = e.map((x, i) => (e[i - 1] ?? x) * 0.25 + x * 0.5 + (e[i + 1] ?? x) * 0.25);
  return { dt: 1 / 60, v: v.map((x) => (x < 0.12 ? 0 : +Math.min(1, x).toFixed(2))) };
}
/** Put a mouth track on every spoken line of the timeline (voices: synthesize() results, one per scene). */
export function addMouths(timeline, voices, rate = 48000) {
  timeline.scenes.forEach((s, i) => { const v = voices[i]; if (!v?.samples || s.voiceStart == null) return; for (const p of s.parts) if (p.kind === 'line' && p.who !== 'narrator') p.mouth = mouthEnvelope(v.samples, rate, p.start - s.voiceStart, p.end - p.start); });
  return timeline;
}
