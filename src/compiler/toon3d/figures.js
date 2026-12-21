// 3D Cartoon figures (plan 20): every limb and face is built in code from a spec, so a character can never get an
// accidental extra face or hand (many-headed figures are built on purpose with "heads" / "faces"). Cel shading with a
// four-step ramp, dark outlines, big heads and eyes. The specs come from src/toon/lib.mjs.
import * as THREE from 'three';

/* ---------------- materials ---------------- */
let GRAD;
function gradTex() {
  const d = new Uint8Array([78, 78, 78, 255, 150, 150, 150, 255, 212, 212, 212, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
const MATS = {};
function mat(color, o = {}) {
  const k = color + "|" + (o.em || 0) + (o.side || "");
  if (!MATS[k]) MATS[k] = new THREE.MeshToonMaterial({ color, gradientMap: GRAD, emissive: o.em ? new THREE.Color(color).multiplyScalar(o.em) : 0x000000, side: o.side === "d" ? THREE.DoubleSide : THREE.FrontSide });
  return MATS[k];
}
const BASIC = {};
function flat(color, o = {}) { const k = color + "|" + (o.op || 1); if (!BASIC[k]) BASIC[k] = new THREE.MeshBasicMaterial({ color, transparent: !!o.op, opacity: o.op || 1, depthWrite: !o.op }); return BASIC[k]; }
let OL;
/** Shared materials; call once before building any figure. */
export function initMaterials() { GRAD = gradTex(); OL = new THREE.MeshBasicMaterial({ color: 0x1a0c05, side: THREE.BackSide }); }
function part(geo, color, o = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geo, mat(color, o)); m.castShadow = o.shadow !== false; g.add(m);
  if (o.ol !== false) {
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const bs = geo.boundingSphere, k = 1 + (o.thick || 0.0075) / Math.max(0.01, bs.radius);
    const l = new THREE.Mesh(geo, OL); l.scale.setScalar(k); l.position.copy(bs.center).multiplyScalar(1 - k); g.add(l);
  }
  return g;
}
const S = (r, w = 28, h = 20) => new THREE.SphereGeometry(r, w, h);
const CAP = (r, len) => new THREE.CapsuleGeometry(r, len, 8, 18);
const CYL = (r1, r2, h, n = 24) => new THREE.CylinderGeometry(r1, r2, h, n);
const BOX = (x, y, z) => new THREE.BoxGeometry(x, y, z);
function TAPER(r1, r2, len) {
  const pts = [], N = 8;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * (i / N); pts.push(new THREE.Vector2(r2 * Math.cos(a), -len + r2 * Math.sin(a))); }
  for (let i = 1; i <= N; i++) { const a = (Math.PI / 2) * (i / N); pts.push(new THREE.Vector2(Math.max(1e-4, r1 * Math.cos(a)), r1 * Math.sin(a))); }
  return new THREE.LatheGeometry(pts, 22);
}
function LATHE(pr, n = 40) { return new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), n); }

/* ---------------- props ---------------- */
const GOLD = 0xf2b533, WOOD = 0x7a4a24, STEEL = 0xc8ccd8;
const put = (g, m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); g.add(m); return m; };
// Props for stories of any era (the older ones, from veena to vajra, are in prop() below).
const MODERN_PROPS = {
  phone(g) { put(g, part(BOX(0.07, 0.135, 0.014), 0x20242c, { thick: 0.004 }), 0, 0.05); put(g, new THREE.Mesh(BOX(0.058, 0.115, 0.004), flat(0x9fd8ff)), 0, 0.05, 0.01); },
  laptop(g) { put(g, part(BOX(0.3, 0.014, 0.2), 0x9aa3b0, { thick: 0.004 }), 0.05, 0, 0.06); const s = put(g, part(BOX(0.3, 0.2, 0.012), 0x59616e, { thick: 0.004 }), 0.05, 0.1, 0.17); s.rotation.x = 0.25; },
  cup(g) { put(g, part(CYL(0.042, 0.034, 0.09), 0xf6f1e6, { thick: 0.004 }), 0, 0.05, 0.02); const h = put(g, part(new THREE.TorusGeometry(0.024, 0.007, 8, 16), 0xf6f1e6, { ol: false }), 0.05, 0.05, 0.02); h.scale.y = 1.2; },
  ball(g) { put(g, part(S(0.11), 0xe5483b), 0, -0.1, 0.02); const b = put(g, part(new THREE.TorusGeometry(0.111, 0.012, 8, 30), 0xffffff, { ol: false }), 0, -0.1, 0.02); b.rotation.x = 1.2; },
  umbrella(g) { put(g, part(CYL(0.01, 0.01, 0.95, 10), 0x4a3426), 0, 0.42); const c = put(g, part(new THREE.SphereGeometry(0.42, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), 0xd6453d, { side: 'd' }), 0, 0.62); c.scale.y = 0.75; },
  lantern(g) { put(g, part(CYL(0.05, 0.06, 0.03), 0x5a3a20), 0, -0.24); put(g, part(CYL(0.055, 0.07, 0.03), 0x5a3a20), 0, -0.08); put(g, new THREE.Mesh(CYL(0.045, 0.045, 0.13), flat(0xffd070)), 0, -0.16);
    put(g, new THREE.Mesh(S(0.16, 16, 12), flat(0xffb040, { op: 0.22 })), 0, -0.16); put(g, part(new THREE.TorusGeometry(0.045, 0.006, 8, 20, Math.PI), 0x5a3a20, { ol: false }), 0, -0.065); },
  torch(g) { put(g, part(CYL(0.026, 0.018, 0.5), WOOD), 0, 0.14); for (const [s, c, y] of [[0.075, 0xff7a20, 0.46], [0.05, 0xffd050, 0.45]]) { const f = put(g, new THREE.Mesh(new THREE.ConeGeometry(s, s * 3, 14), flat(c)), 0, y, s === 0.05 ? 0.04 : 0); f.userData.flame = true; } put(g, new THREE.Mesh(S(0.19, 16, 12), flat(0xffa040, { op: 0.2 })), 0, 0.45); },
  axe(g) { put(g, part(CYL(0.016, 0.018, 0.7), WOOD), 0, 0.2); const h = put(g, part(CYL(0.11, 0.05, 0.022, 20), STEEL), 0.07, 0.48); h.rotation.x = Math.PI / 2; h.scale.set(0.8, 1, 1.15); },
  shield(g) { const d = put(g, part(S(0.24, 30, 16), 0x9a5a2a), 0, 0, 0.05); d.scale.z = 0.22; const r = put(g, part(new THREE.TorusGeometry(0.235, 0.018, 8, 36), GOLD), 0, 0, 0.05); r.rotation.z = 0; put(g, part(S(0.05), GOLD), 0, 0, 0.11); },
  scroll(g) { const r = put(g, part(CYL(0.03, 0.03, 0.26), 0xf0e0b8), 0, 0.03, 0.02); r.rotation.z = Math.PI / 2; for (const x of [-0.14, 0.14]) { const e = put(g, part(S(0.026), 0x8a3a1a, { thick: 0.003 }), x, 0.03, 0.02); e.scale.x = 0.8; } },
  flower(g) { put(g, part(CYL(0.007, 0.007, 0.22, 8), 0x3f9a45, { thick: 0.003 }), 0, 0.08); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const q = put(g, part(S(0.028, 12, 10), 0xff6f91, { thick: 0.003 }), Math.cos(a) * 0.036, 0.2 + Math.sin(a) * 0.036); q.scale.z = 0.5; } put(g, new THREE.Mesh(S(0.022, 12, 10), flat(0xffd23f)), 0, 0.2, 0.014); },
  balloon(g) { put(g, new THREE.Mesh(CYL(0.003, 0.003, 0.7, 5), flat(0xf4f4f4)), 0, 0.34); const b = put(g, part(S(0.17), 0xff5e6c), 0, 0.86); b.scale.y = 1.18; },
  basket(g) { put(g, part(CYL(0.13, 0.095, 0.13), 0xb9813f), 0, -0.12, 0.05); const h = put(g, part(new THREE.TorusGeometry(0.115, 0.01, 8, 26, Math.PI), 0x8a5a2a, { thick: 0.004 }), 0, -0.06, 0.05); h.scale.y = 1.0; for (const [x, c] of [[-0.05, 0xe5483b], [0.04, 0xf2a541], [0, 0x6fae4a]]) put(g, part(S(0.042), c, { thick: 0.003 }), x, -0.045, 0.05 + (x ? 0.02 : -0.03)); },
  broom(g) { put(g, part(CYL(0.013, 0.013, 0.95), WOOD), 0, 0.05); const b = put(g, part(new THREE.ConeGeometry(0.09, 0.28, 16), 0xd8b050), 0, -0.52); b.scale.z = 0.5; },
  wand(g) { put(g, part(CYL(0.01, 0.014, 0.34, 10), 0x4a2a18), 0, 0.14); put(g, new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), flat(0xffe27a)), 0, 0.34); g.userData.spin = false; },
  briefcase(g) { put(g, part(BOX(0.3, 0.21, 0.075), 0x6b3f22), 0, -0.17); put(g, part(new THREE.TorusGeometry(0.04, 0.009, 8, 16, Math.PI), 0x3a2414, { ol: false }), 0, -0.06); put(g, new THREE.Mesh(BOX(0.05, 0.03, 0.01), flat(GOLD)), 0, -0.12, 0.04); },
  camera(g) { put(g, part(BOX(0.15, 0.1, 0.06), 0x2a2d34), 0, 0.04, 0.03); const l = put(g, part(CYL(0.034, 0.04, 0.06), 0x15171b), 0, 0.04, 0.08); l.rotation.x = Math.PI / 2; },
  guitar(g) { const a = put(g, part(S(0.15), 0xc9772f), 0, -0.3, 0.02); a.scale.z = 0.35; const b = put(g, part(S(0.11), 0xc9772f), 0, -0.12, 0.02); b.scale.z = 0.4; put(g, new THREE.Mesh(CYL(0.04, 0.04, 0.005), flat(0x3a2010)), 0, -0.2, 0.075).rotation.x = Math.PI / 2; put(g, part(BOX(0.035, 0.55, 0.02), 0x5a3018), 0, 0.22, 0.04); put(g, part(BOX(0.06, 0.11, 0.022), 0x3a2010), 0, 0.53, 0.04); },
  plate(g) { const p = put(g, part(CYL(0.13, 0.1, 0.02), 0xe9ecf2, { thick: 0.004 }), 0, 0.03, 0.05); p.userData = {}; for (const [x, z, c] of [[-0.04, 0.03, 0xf2c14e], [0.05, 0.05, 0xd97a3a], [0, 0.09, 0x7fb24a]]) put(g, part(S(0.036), c, { thick: 0.003 }), x, 0.055, z).scale.y = 0.7; },
  diya(g) { const b = put(g, part(S(0.06), 0xb5562a), 0, 0.02, 0.03); b.scale.y = 0.5; put(g, new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 12), flat(0xffc040)), 0, 0.08, 0.06).userData.flame = true; put(g, new THREE.Mesh(S(0.1, 14, 10), flat(0xffb040, { op: 0.22 })), 0, 0.08, 0.06); },
};
function prop(type) {
  const g = new THREE.Group();
  if (type === "veena") {
    const n = part(CYL(0.018, 0.022, 1.0), WOOD); g.add(n);
    const a = part(S(0.11), 0xb07030); a.position.y = -0.48; g.add(a);
    const b = part(S(0.075), 0xb07030); b.position.y = 0.42; g.add(b);
    const top = part(new THREE.ConeGeometry(0.03, 0.1, 12), GOLD); top.position.y = 0.54; g.add(top);
  } else if (type === "trishul") {
    const s = part(CYL(0.016, 0.016, 1.9), 0x9a9aa8); s.position.y = 0.35; g.add(s);
    for (const x of [-0.09, 0, 0.09]) { const p = part(new THREE.ConeGeometry(0.025, x ? 0.2 : 0.26, 10), 0xd8d8e0); p.position.set(x, 1.38 + (x ? 0 : 0.03), 0); g.add(p); }
    const bar = part(new THREE.TorusGeometry(0.09, 0.014, 8, 20, Math.PI), 0xd8d8e0); bar.rotation.z = Math.PI; bar.position.y = 1.3; g.add(bar);
    const d = part(CYL(0.05, 0.05, 0.08), 0xc89a5a); d.rotation.z = Math.PI / 2; d.position.y = 1.08; g.add(d);
  } else if (type === "chakra") {
    const r = part(new THREE.TorusGeometry(0.11, 0.022, 10, 32), GOLD, { em: 0.35 }); g.add(r);
    for (let i = 0; i < 8; i++) { const sp = part(BOX(0.008, 0.2, 0.01), GOLD, { ol: false }); sp.rotation.z = i * Math.PI / 8; g.add(sp); }
    g.position.y = 0.16; g.userData.spin = true;
  } else if (type === "shankh") {
    const pts = []; for (let i = 0; i <= 12; i++) { const y = i / 12; pts.push(new THREE.Vector2(0.01 + Math.sin(y * Math.PI) * 0.06 * (1 - y * 0.4), y * 0.2)); }
    const c = part(new THREE.LatheGeometry(pts, 18), 0xfaf4e6); c.rotation.z = -0.5; c.position.y = 0.02; g.add(c);
  } else if (type === "gada") {
    const s = part(CYL(0.02, 0.025, 0.7), GOLD); s.position.y = 0.2; g.add(s);
    const h = part(S(0.1), GOLD, { em: 0.15 }); h.position.y = 0.6; g.add(h);
  } else if (type === "lotus") {
    for (let i = 0; i < 7; i++) { const p = part(S(0.04, 10, 8), 0xf58fb4, { thick: 0.004 }); p.scale.set(0.6, 1.4, 0.4); p.position.set(Math.sin(i) * 0.04, 0.06, Math.cos(i) * 0.04); p.rotation.set(Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5); g.add(p); }
  } else if (type === "bow") {
    const a = part(new THREE.TorusGeometry(0.55, 0.018, 8, 40, Math.PI * 0.9), WOOD); a.rotation.z = Math.PI / 2 + 0.16; a.position.x = -0.38; g.add(a);
    const st = new THREE.Mesh(CYL(0.003, 0.003, 1.1, 4), flat(0xeeeeee)); g.add(st);
  } else if (type === "kamandal") {
    const b = part(S(0.07), 0x9a5a2a); b.scale.y = 0.85; g.add(b);
    const n = part(CYL(0.02, 0.03, 0.06), 0x9a5a2a); n.position.y = 0.07; g.add(n);
  } else if (type === "staff") {
    const s = part(CYL(0.018, 0.022, 1.6), WOOD); s.position.y = 0.3; g.add(s);
  } else if (type === "spear") {
    const s = part(CYL(0.016, 0.018, 1.9), WOOD); s.position.y = 0.35; g.add(s);
    const p = part(new THREE.ConeGeometry(0.04, 0.2, 10), STEEL); p.position.y = 1.4; g.add(p);
  } else if (type === "sword") {
    const b = part(BOX(0.05, 0.75, 0.012), STEEL); b.position.y = 0.42; g.add(b);
    const gu = part(BOX(0.16, 0.025, 0.04), GOLD); gu.position.y = 0.04; g.add(gu);
    const h = part(CYL(0.018, 0.018, 0.1), 0x5a2a12); h.position.y = -0.02; g.add(h);
  } else if (type === "flute") {
    const f = part(CYL(0.014, 0.014, 0.5, 12), 0x8a5a2a); f.rotation.z = Math.PI / 2; f.position.x = -0.2; g.add(f);
    for (const x of [-0.05, -0.35]) { const b = part(CYL(0.016, 0.016, 0.02, 12), GOLD, { ol: false }); b.rotation.z = Math.PI / 2; b.position.x = x; g.add(b); }
  } else if (type === "gem") {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), new THREE.MeshToonMaterial({ color: 0xff6a20, emissive: 0xff4a10, emissiveIntensity: 0.9, gradientMap: GRAD }));
    m.position.y = 0.06; g.add(m);
    const gl = new THREE.Mesh(S(0.13, 16, 12), flat(0xffb040, { op: 0.25 })); gl.position.y = 0.06; g.add(gl); g.userData.spin = true;
  } else if (type === "garland") {
    const r = part(new THREE.TorusGeometry(0.14, 0.024, 8, 26), 0xff7aa0, { thick: 0.004 }); r.scale.set(1, 1.5, 1); r.position.y = -0.12; g.add(r);
  } else if (type === "book") {
    const b = part(BOX(0.16, 0.04, 0.12), 0xb02020); b.rotation.x = 0.6; g.add(b);
  } else if (type === "pot") {
    const b = part(S(0.08), 0xc8a040); b.scale.y = 0.8; b.position.y = 0.04; g.add(b);
  } else if (type === "vajra") {
    const s = part(CYL(0.02, 0.02, 0.3), GOLD, { em: 0.2 }); s.position.y = 0.08; g.add(s);
    for (const y of [-0.08, 0.24]) { const c = part(S(0.05), GOLD, { em: 0.2 }); c.scale.y = 1.3; c.position.y = y; g.add(c); }
  } else if (MODERN_PROPS[type]) MODERN_PROPS[type](g);
  return g;
}

/* ---------------- head (one per call; extra heads are built deliberately) ---------------- */
// Animal heads. "bear" and "monkey" are the reference heads; the rest share the bear layout with their own ears,
// muzzle and extras. er/ex/ey: eye size and place; mz: muzzle scale and place [sx, sy, sz, y, z].
const ANIMALS = {
  bear: { ears: 'round', er: 0.03, ex: 0.07, ey: 0.05, mz: [1, 0.78, 1.1, -0.06, 0.15] },
  dog: { ears: 'flop', er: 0.034, ex: 0.066, ey: 0.045, mz: [0.95, 0.75, 1.25, -0.065, 0.16] },
  cat: { ears: 'point', er: 0.038, ex: 0.068, ey: 0.03, mz: [0.78, 0.55, 0.7, -0.065, 0.145], whiskers: true, nose: 0xe58a92 },
  fox: { ears: 'point', er: 0.033, ex: 0.066, ey: 0.035, mz: [0.72, 0.6, 1.35, -0.065, 0.165] },
  wolf: { ears: 'point', er: 0.029, ex: 0.066, ey: 0.05, mz: [0.85, 0.7, 1.4, -0.06, 0.165] },
  lion: { ears: 'round', er: 0.032, ex: 0.066, ey: 0.045, mz: [1.0, 0.74, 1.0, -0.065, 0.15], mane: true, nose: 0x5a2a20 },
  tiger: { ears: 'round', er: 0.032, ex: 0.066, ey: 0.045, mz: [1.0, 0.74, 1.0, -0.065, 0.15], stripes: true, whiskers: true, nose: 0x5a2a20 },
  rabbit: { ears: 'long', er: 0.038, ex: 0.066, ey: 0.03, mz: [0.72, 0.55, 0.65, -0.065, 0.145], nose: 0xe58a92, teeth: true, whiskers: true },
  mouse: { ears: 'big', er: 0.036, ex: 0.064, ey: 0.03, mz: [0.6, 0.55, 1.1, -0.06, 0.15], nose: 0xe58a92, whiskers: true },
  panda: { ears: 'round', er: 0.032, ex: 0.066, ey: 0.035, mz: [0.85, 0.62, 0.8, -0.065, 0.145], patches: true, earColor: 0x1d1d22 },
  elephant: { ears: 'elephant', er: 0.03, ex: 0.078, ey: 0.045, mz: null, trunk: true },
  cow: { ears: 'side', er: 0.032, ex: 0.074, ey: 0.055, mz: [1.15, 0.8, 1.15, -0.075, 0.155], horns: 'short', nostrils: true },
  horse: { ears: 'point', er: 0.031, ex: 0.08, ey: 0.055, mz: [0.92, 0.95, 1.75, -0.095, 0.17], nostrils: true, forelock: true },
  deer: { ears: 'side', er: 0.036, ex: 0.076, ey: 0.04, mz: [0.72, 0.66, 1.3, -0.07, 0.16], horns: 'antlers' },
  goat: { ears: 'side', er: 0.031, ex: 0.074, ey: 0.045, mz: [0.78, 0.8, 1.3, -0.08, 0.16], horns: 'back', goatee: true },
  pig: { ears: 'point', er: 0.031, ex: 0.07, ey: 0.045, mz: [0.68, 0.6, 1.0, -0.05, 0.17], nostrils: true },
  frog: { ears: 'none', er: 0.046, ex: 0.085, ey: 0.12, mz: null, wide: true },
};
export const ANIMAL_HEADS = Object.keys(ANIMALS).concat('monkey', 'robot');
function animalExtras(head, A, sp, fur) {
  const muz = sp.muzzle || 0xf3e2cc, inner = sp.earInner || 0xe9a7a0;
  const both = (fn) => { for (const s of [1, -1]) fn(s); };
  const ec = A.earColor || fur;
  if (A.ears === 'round') both((s) => { const e = part(S(0.058), ec); e.scale.set(1, 1, 0.55); put(head, e, 0.12 * s, 0.15, -0.02); const i = new THREE.Mesh(S(0.034, 12, 10), flat(A.earColor || sp.earInner || 0x6a4030)); i.scale.set(1, 1, 0.3); put(head, i, 0.12 * s, 0.15, 0.012); });
  if (A.ears === 'big') both((s) => { const e = part(S(0.092), ec); e.scale.set(1, 1, 0.3); put(head, e, 0.15 * s, 0.17, -0.02); const i = new THREE.Mesh(S(0.066, 16, 12), flat(inner)); i.scale.set(1, 1, 0.2); put(head, i, 0.15 * s, 0.17, 0.008); });
  if (A.ears === 'point') both((s) => { const e = part(new THREE.ConeGeometry(0.056, 0.14, 4), ec); e.rotation.set(0, Math.PI / 4, -0.28 * s); e.scale.z = 0.7; put(head, e, 0.105 * s, 0.2, -0.01); const i = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.085, 4), flat(inner)); i.rotation.set(0, Math.PI / 4, -0.28 * s); put(head, i, 0.104 * s, 0.19, 0.022); });
  if (A.ears === 'flop') both((s) => { const e = part(CAP(0.045, 0.12), sp.earColor || shadeHex(fur, 0.72)); e.scale.z = 0.45; e.rotation.z = 0.32 * s; put(head, e, 0.172 * s, 0.03, 0.0); });
  if (A.ears === 'long') both((s) => { const e = part(CAP(0.036, 0.2), ec); e.scale.z = 0.55; e.rotation.z = -0.14 * s; put(head, e, 0.07 * s, 0.31, -0.02); const i = new THREE.Mesh(CAP(0.02, 0.16), flat(inner)); i.scale.z = 0.3; i.rotation.z = -0.14 * s; put(head, i, 0.07 * s, 0.31, 0.002); });
  if (A.ears === 'side') both((s) => { const e = part(S(0.05), ec); e.scale.set(1.55, 0.72, 0.4); e.rotation.z = -0.25 * s; put(head, e, 0.2 * s, 0.07, -0.02); const i = new THREE.Mesh(S(0.03, 12, 10), flat(inner)); i.scale.set(1.5, 0.6, 0.3); i.rotation.z = -0.25 * s; put(head, i, 0.205 * s, 0.07, 0.0); });
  if (A.ears === 'elephant') both((s) => { const e = part(S(0.15), ec); e.scale.set(0.95, 1.15, 0.2); e.rotation.y = 0.35 * s; put(head, e, 0.255 * s, 0.0, -0.05); const i = new THREE.Mesh(S(0.11, 18, 14), flat(sp.earInner || 0xe3b3ac)); i.scale.set(0.9, 1.1, 0.12); i.rotation.y = 0.35 * s; put(head, i, 0.262 * s, -0.005, -0.022); });
  if (A.mz) {
    const [sx, sy, sz, y, z] = A.mz; const m = part(S(0.09), muz); m.scale.set(sx, sy, sz); put(head, m, 0, y, z);
    const nz = z + 0.09 * sz * 0.93;
    if (A.nostrils) both((s) => { const n = new THREE.Mesh(S(0.012, 8, 6), flat(0x3a2018)); put(head, n, 0.03 * s, y + 0.018, nz + 0.0); });
    else { const n = part(S(A.nose ? 0.02 : 0.03), A.nose || 0x1a1210, { thick: 0.003 }); n.scale.set(1.3, 0.85, 0.9); put(head, n, 0, y + 0.036, nz - 0.004); }
    head.userData.mouth = [0, y - 0.045 * sy - 0.005, nz - 0.018];
    if (A.whiskers) both((s) => { for (const k of [-1, 0, 1]) { const w = new THREE.Mesh(BOX(0.1, 0.0035, 0.0035), flat(0x4a3a34)); w.rotation.z = 0.16 * k * s; w.rotation.y = -0.35 * s; put(head, w, 0.115 * s, y + 0.008 + k * 0.016, z + 0.045); } });
    if (A.teeth) { const t = new THREE.Mesh(BOX(0.024, 0.024, 0.008), flat(0xffffff)); put(head, t, 0, y - 0.04, nz - 0.012); }
    if (A.goatee) { const g = part(new THREE.ConeGeometry(0.03, 0.12, 12), 0xf4efe6); g.rotation.x = Math.PI; put(head, g, 0, y - 0.13, z + 0.03); }
  } else head.userData.mouth = A.wide ? [0, -0.05, 0.16] : [0, -0.135, 0.135];
  if (A.trunk) { const pts = [[0, -0.02, 0.15], [0, -0.09, 0.225], [0, -0.21, 0.235], [0, -0.33, 0.215], [0, -0.38, 0.27]].map((v) => new THREE.Vector3(...v));
    const c = new THREE.CatmullRomCurve3(pts); for (let i = 0; i < 11; i++) { const q = c.getPoint(i / 10); put(head, part(S(0.052 - i * 0.0023, 18, 14), fur, { thick: i % 2 ? 0.004 : 0.0075 }), q.x, q.y, q.z); }
    if (sp.tusks !== false) both((s) => { const t = part(new THREE.ConeGeometry(0.017, 0.13, 10), 0xfff8e8, { thick: 0.004 }); t.rotation.x = 2.2; put(head, t, 0.072 * s, -0.135, 0.185); }); }
  if (A.mane && sp.mane !== false) { const mc = sp.mane || 0xa8602a; for (let i = 0; i < 17; i++) { const a = (i / 17) * Math.PI * 2; const m = part(S(0.075, 16, 12), mc); m.scale.set(0.95, 1.2, 0.8); m.rotation.z = a - Math.PI / 2; put(head, m, Math.cos(a) * 0.185, Math.sin(a) * 0.2 + 0.0, -0.045); } }
  if (A.patches) both((s) => { const p = new THREE.Mesh(S(0.052, 18, 14), mat(0x1d1d22)); p.scale.set(1, 1.2, 0.45); p.rotation.z = -0.4 * s; put(head, p, 0.07 * s, 0.028, 0.125); });
  if (A.stripes) both((s) => { for (const [x, y, z, r] of [[0.05, 0.155, 0.075, 0.5], [0.095, 0.12, 0.09, 0.7], [0.15, 0.0, 0.06, 1.35], [0.148, -0.045, 0.06, 1.5]]) { const b = new THREE.Mesh(BOX(0.012, 0.055, 0.012), flat(0x2a1608)); b.rotation.z = -r * s; put(head, b, x * s, y, z); } });
  if (A.horns && sp.horns !== false) both((s) => {
    const hc = sp.hornColor || 0xe8dcc0;
    if (A.horns === 'short') { const h = part(new THREE.ConeGeometry(0.024, 0.13, 12), hc); h.rotation.z = -0.75 * s; put(head, h, 0.12 * s, 0.2, -0.01); }
    else if (A.horns === 'back') { const h = part(new THREE.TorusGeometry(0.09, 0.02, 10, 20, Math.PI * 0.8), hc); h.rotation.y = Math.PI / 2 + 0.25 * s; put(head, h, 0.06 * s, 0.2, -0.09); }
    else { const c = 0x9a7048; const st = part(CYL(0.012, 0.018, 0.24, 10), c); st.rotation.z = -0.35 * s; put(head, st, 0.1 * s, 0.28, -0.02); for (const [dx, dy, r] of [[0.02, 0.05, 0.6], [0.05, 0.09, -0.9]]) { const t = part(CYL(0.008, 0.012, 0.12, 8), c, { thick: 0.004 }); t.rotation.z = r * s; put(head, t, (0.1 + dx) * s, 0.28 + dy, -0.02); } }
  });
  if (A.forelock) for (let i = 0; i < 3; i++) { const f = part(CAP(0.02, 0.07), sp.maneColor || 0x3a2414, { thick: 0.004 }); f.rotation.z = (i - 1) * 0.35; put(head, f, (i - 1) * 0.03, 0.17, 0.09); }
}
/** Darker or lighter version of a 0xRRGGBB colour. */
function shadeHex(c, k) { const q = new THREE.Color(c); return q.multiplyScalar(k).getHex(); }
function buildHead(sp, R, main) {
  const skin = sp.skin || 0xd9a77c, dark = 0x22140c, head = new THREE.Group();
  const kind = sp.head || "human", fur = sp.fur || skin, A = ANIMALS[kind];
  if (kind === "robot") return robotHead(sp, R, main);
  const skull = part(S(0.165, 36, 28), kind !== "human" ? fur : skin); skull.scale.set(0.96, 1.08, 0.97); head.add(skull);
  if (kind === "human") { const jaw = part(S(0.125, 32, 24), skin); jaw.scale.set(1.0, 0.82, 0.98); jaw.position.set(0, -0.07, 0.025); head.add(jaw); }
  // ears
  if (A) { if (A.wide) skull.scale.set(1.2, 0.92, 1.0); animalExtras(head, A, sp, fur); }
  else for (const s of [1, -1]) { const e = part(S(0.035), kind === "monkey" ? sp.muzzle || 0xd8a888 : skin); e.scale.set(0.6, 1, 0.8); if (kind === "monkey") e.scale.multiplyScalar(1.7); e.position.set(0.165 * s, 0, -0.01); head.add(e);
    if (sp.earring !== false && kind === "human") { const r = part(new THREE.TorusGeometry(0.022, 0.007, 6, 16), GOLD, { ol: false }); r.position.set(0.17 * s, -0.05, 0); r.rotation.y = Math.PI / 2; head.add(r); } }
  // face plate for monkey
  if (kind === "monkey") { const fp = part(S(0.13, 28, 20), sp.muzzle || 0xd8a888, { thick: 0.004 }); fp.scale.set(1.0, 1.0, 0.55); fp.position.set(0, -0.01, 0.1); head.add(fp);
    const mz = part(S(0.085), sp.muzzle || 0xd8a888); mz.scale.set(1.15, 0.78, 0.85); mz.position.set(0, -0.08, 0.15); head.add(mz); }
  // eyes with lids
  const ey = A ? A.ey : 0.015, er = A ? A.er : 0.036, ex = A ? A.ex : 0.062;
  for (const s of [1, -1]) {
    const eg = new THREE.Group(); eg.position.set(ex * s, ey, A ? (A.wide ? 0.075 : 0.142) : 0.138); head.add(eg);
    const w = part(S(er, 20, 16), 0xffffff, { thick: 0.004 }); w.scale.set(1, 1.12, 0.6); eg.add(w);
    const pg = new THREE.Group(); eg.add(pg);
    const p = new THREE.Mesh(S(er * 0.58, 16, 12), flat(sp.eyeColor || 0x2a1608)); p.position.z = er * 0.45; p.scale.z = 0.6; pg.add(p);
    const hl = new THREE.Mesh(S(er * 0.17, 8, 6), flat(0xffffff)); hl.position.set(er * 0.2, er * 0.22, er * 0.85); pg.add(hl);
    const lidCol = A ? (A.patches ? 0x1d1d22 : fur) : kind === "monkey" ? sp.muzzle || 0xd8a888 : skin;
    const lid = new THREE.Mesh(new THREE.SphereGeometry(er * 1.08, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(lidCol)); lid.scale.set(1, 1.12, 0.65); eg.add(lid);
    R.lids.push({ lid, s, main }); R.pupils.push(pg);
    if (sp.female) { const lash = new THREE.Mesh(BOX(0.05, 0.007, 0.01), flat(dark)); lash.position.set(0.006 * s, er * 1.05, er * 0.4); lash.rotation.z = -0.25 * s; eg.add(lash); }
  }
  const bw = sp.female ? 0.06 : 0.072, bh = sp.female ? 0.011 : 0.02;
  for (const s of [1, -1]) { const b = part(BOX(bw, bh, 0.02), sp.browColor || (A ? 0x3a2414 : dark), { ol: false }); b.position.set(ex * s, ey + (A?.wide ? 0.06 : 0.07), A ? (A.wide ? 0.1 : 0.148) : 0.153); head.add(b); R.brows.push({ b, s, y0: b.position.y }); }
  if (kind === "human") { const nose = part(S(0.018), skin, { thick: 0.004 }); nose.scale.set(0.9, 1.15, 1); nose.position.set(0, -0.025, 0.168); head.add(nose); }
  if (kind === "monkey") for (const s of [1, -1]) { const n = new THREE.Mesh(S(0.009, 8, 6), flat(0x3a2018)); n.position.set(0.016 * s, -0.05, 0.225); head.add(n); }
  // mouth
  const mouth = new THREE.Group(); head.add(mouth);
  if (A) mouth.position.set(...head.userData.mouth); else if (kind === "monkey") mouth.position.set(0, -0.105, 0.215); else mouth.position.set(0, -0.085, 0.148);
  const mm = new THREE.Mesh(S(0.03, 20, 12), flat(0x5a1414)); mm.scale.set(1.4, 0.15, 0.5); mouth.add(mm);
  const teeth = new THREE.Mesh(BOX(0.05, 0.012, 0.01), flat(0xffffff)); teeth.position.set(0, 0.01, 0.012); mouth.add(teeth);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.005, 6, 20, Math.PI), flat(sp.female ? 0xb02838 : 0x5a1414)); smile.rotation.z = Math.PI; smile.position.y = 0.012; mouth.add(smile);
  if (main) { R.mouth = mouth; R.mm = mm; R.teeth = teeth; R.smile = smile; } else { mm.visible = false; teeth.visible = false; }
  if (sp.tusks) for (const s of [1, -1]) { const tk = part(new THREE.ConeGeometry(0.014, 0.06, 8), 0xfff8e8, { thick: 0.003 }); tk.position.set(0.032 * s, 0.005, 0.012); mouth.add(tk); }
  if (sp.blush !== false && kind === "human") for (const s of [1, -1]) { const c = new THREE.Mesh(S(0.025, 12, 8), flat(0xff8a80, { op: 0.35 })); c.scale.set(1.3, 0.7, 0.3); c.position.set(0.1 * s, -0.04, 0.135); head.add(c); }
  // tilak
  if (sp.tilak === "vaishnav") { for (const x of [-0.012, 0.012]) { const t = new THREE.Mesh(BOX(0.007, 0.05, 0.005), flat(0xffffff)); t.position.set(x, 0.13, 0.158); t.rotation.x = -0.35; head.add(t); }
    const r = new THREE.Mesh(BOX(0.007, 0.045, 0.005), flat(0xd01010)); r.position.set(0, 0.13, 0.16); r.rotation.x = -0.35; head.add(r); }
  if (sp.tilak === "shaiva") { for (const y of [0.105, 0.12, 0.135]) { const t = new THREE.Mesh(BOX(0.08, 0.006, 0.005), flat(0xf4f0e8)); t.position.set(0, y, 0.162 - (y - 0.105) * 0.35); t.rotation.x = -0.35; head.add(t); }
    const e = new THREE.Mesh(S(0.011, 10, 8), flat(0xc01818)); e.scale.set(0.6, 1.4, 0.4); e.position.set(0, 0.145, 0.15); head.add(e); }
  if (sp.tilak === "dot") { const t = new THREE.Mesh(S(0.012, 10, 8), flat(0xc01010)); t.scale.z = 0.3; t.position.set(0, 0.1, 0.163); head.add(t); }
  if (sp.tilak === "ash") { const t = new THREE.Mesh(BOX(0.07, 0.012, 0.005), flat(0xf4f0e8)); t.position.set(0, 0.115, 0.158); t.rotation.x = -0.35; head.add(t); }
  // hair
  const hc = sp.hairColor || 0x1a1008;
  if (kind === "human" && sp.hair !== "none" && sp.hair !== "bald") {
    const top = part(new THREE.SphereGeometry(0.178, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.36), hc); top.scale.set(1, 1.07, 0.98); head.add(top);
    const back = part(new THREE.SphereGeometry(0.18, 32, 16, Math.PI, Math.PI, 0, Math.PI * 0.72), hc); back.scale.set(1.02, 1.08, 1); head.add(back);
  }
  if (sp.hair === "bald") { const sk = part(new THREE.SphereGeometry(0.168, 32, 12, Math.PI, Math.PI, Math.PI * 0.45, Math.PI * 0.25), hc); head.add(sk); }
  if (sp.hair === "shikha" || sp.hair === "bun") { const b = part(S(0.07), hc); b.position.set(0, 0.19, -0.04); head.add(b); }
  if (sp.hair === "female") { const b = part(S(0.085), hc); b.position.set(0, -0.0, -0.2); head.add(b);
    const fl = new THREE.Mesh(S(0.02, 8, 6), flat(0xfff4f0)); for (let i = 0; i < 5; i++) { const f = fl.clone(); const a = (i - 2) * 0.5; f.position.set(Math.sin(a) * 0.09, 0.05, -0.2 + Math.cos(a) * 0.04 - 0.04); head.add(f); }
    const pt = new THREE.Mesh(BOX(0.006, 0.006, 0.17), flat(0xd01818)); pt.position.set(0, 0.185, 0.03); pt.rotation.x = -0.4; head.add(pt); }
  if (sp.hair === "long" || sp.hair === "jata" || sp.hair === "female_long") { const l = part(CAP(0.13, sp.hair === "female_long" ? 0.4 : 0.22), hc); l.scale.set(1.15, 1, 0.45); l.position.set(0, sp.hair === "female_long" ? -0.3 : -0.2, -0.11); head.add(l); }
  if (sp.hair === "jata") {
    const j = part(LATHE([[0.0, 0.12], [0.1, 0.15], [0.105, 0.24], [0.085, 0.34], [0.05, 0.41], [0.0, 0.43]]), hc); j.position.z = -0.02; head.add(j);
    for (let i = 0; i < 3; i++) { const lp = part(new THREE.TorusGeometry(0.05, 0.016, 8, 18), hc, { thick: 0.004 }); lp.position.set((i - 1) * 0.06, 0.3 + (i % 2) * 0.05, -0.02); lp.rotation.y = Math.PI / 2; head.add(lp); }
    const rb = part(new THREE.TorusGeometry(0.1, 0.013, 8, 26), 0x6a3a1a); rb.rotation.x = Math.PI / 2; rb.position.set(0, 0.17, -0.02); head.add(rb);
    if (sp.moon !== false) { const moon = part(new THREE.TorusGeometry(0.05, 0.012, 8, 24, Math.PI * 1.15), 0xf6f2dc, { em: 0.6, thick: 0.004 }); moon.position.set(0.085, 0.29, 0.04); moon.rotation.set(0, -0.4, -0.8); head.add(moon); }
  }
  if (sp.hair === "sagebun") { const j = part(LATHE([[0.0, 0.12], [0.085, 0.15], [0.09, 0.22], [0.06, 0.29], [0.0, 0.31]]), hc); j.position.z = -0.02; head.add(j); }
  if (sp.beard) {
    const bl = sp.beardLen || 1.2;
    const bd = part(S(0.13), sp.beard); bd.scale.set(1.05, bl, 0.75); bd.position.set(0, -0.12 - bl * 0.04, 0.06); head.add(bd);
    if (main) { mouth.position.z = 0.17; mouth.position.y = -0.07; }
    const mu = part(CAP(0.018, 0.08), sp.beard, { thick: 0.004 }); mu.rotation.z = Math.PI / 2; mu.position.set(0, -0.045, 0.165); head.add(mu);
  } else if (sp.mustache) { const mu = part(CAP(0.013, 0.07), sp.mustache === true ? dark : sp.mustache, { thick: 0.004 }); mu.rotation.z = Math.PI / 2; mu.position.set(0, -0.048, 0.165); head.add(mu); }
  if (kind === "human") hairStyles(head, sp, hc);
  if (sp.glasses) { const gc = sp.glasses === true ? 0x22252b : sp.glasses; for (const s of [1, -1]) { const g = part(new THREE.TorusGeometry(0.05, 0.007, 8, 26), gc, { ol: false }); put(head, g, ex * s, ey, 0.172); const t = part(BOX(0.006, 0.006, 0.17), gc, { ol: false }); put(head, t, 0.128 * s, ey + 0.01, 0.09).rotation.y = 0.28 * s; } put(head, part(BOX(0.03, 0.007, 0.007), gc, { ol: false }), 0, ey + 0.012, 0.178); }
  if (main) { R.tears = []; for (const s of [1, -1]) { const d = new THREE.Mesh(S(0.012, 10, 8), flat(0x8fd4ff, { op: 0.9 })); d.scale.y = 1.5; d.visible = false; put(head, d, ex * s * 1.1, ey - 0.05, 0.17); R.tears.push({ d, y0: ey - 0.045 }); } }
  // headgear
  hats(head, sp, main);
  const cr = main ? sp.crown : sp.crown2 || sp.crown;
  if (cr === "kirita") {
    const c = part(LATHE([[0.17, 0.1], [0.168, 0.15], [0.13, 0.23], [0.1, 0.3], [0.075, 0.33], [0.05, 0.36], [0.0, 0.41]]), GOLD, { em: 0.1 }); head.add(c);
    const bd = part(new THREE.TorusGeometry(0.168, 0.016, 8, 32), GOLD, { em: 0.2 }); bd.rotation.x = Math.PI / 2; bd.position.y = 0.12; head.add(bd);
    const b2 = part(new THREE.TorusGeometry(0.105, 0.012, 8, 28), GOLD, { em: 0.2 }); b2.rotation.x = Math.PI / 2; b2.position.y = 0.28; head.add(b2);
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; const pt = part(new THREE.ConeGeometry(0.022, 0.07, 8), GOLD, { thick: 0.003 }); pt.position.set(Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.15); pt.rotation.x = Math.cos(a) * 0.35; pt.rotation.z = -Math.sin(a) * 0.35; head.add(pt); }
    const gem = new THREE.Mesh(S(0.022, 12, 10), flat(sp.gem || 0xff2050)); gem.position.set(0, 0.2, 0.158); head.add(gem);
    const g2 = new THREE.Mesh(S(0.012, 10, 8), flat(0x2fd27a)); g2.position.set(0, 0.29, 0.1); head.add(g2);
    if (sp.peacock) { const f = part(S(0.04), 0x1b8a6b); f.scale.set(0.7, 2.6, 0.25); f.position.set(0.11, 0.42, 0.02); f.rotation.z = -0.55; head.add(f);
      const e1 = new THREE.Mesh(S(0.022, 12, 10), flat(0xd8a020)); e1.scale.set(1, 1.2, 0.3); e1.position.set(0.15, 0.48, 0.035); head.add(e1);
      const e = new THREE.Mesh(S(0.013, 10, 8), flat(0x1a3aa0)); e.scale.z = 0.3; e.position.set(0.15, 0.48, 0.042); head.add(e); }
  } else if (cr === "mukut") {
    const bd = part(CYL(0.16, 0.175, 0.1, 24), sp.crownColor || GOLD, { em: 0.1 }); bd.position.y = 0.15; head.add(bd);
    for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; const sp1 = part(new THREE.ConeGeometry(0.026, 0.08, 8), sp.crownColor || GOLD); sp1.position.set(Math.sin(a) * 0.165, 0.235, Math.cos(a) * 0.165); head.add(sp1); }
    const gem = new THREE.Mesh(S(0.025, 12, 10), flat(sp.gem || 0x20c060)); gem.position.set(0, 0.16, 0.178); head.add(gem);
  } else if (cr === "band") {
    const bd = part(new THREE.TorusGeometry(0.168, 0.016, 8, 30), GOLD); bd.rotation.x = Math.PI / 2 - 0.15; bd.position.y = 0.1; head.add(bd);
    const gm = new THREE.Mesh(S(0.016, 10, 8), flat(sp.gem || 0xff2050)); gm.position.set(0, 0.125, 0.17); head.add(gm);
  } else if (cr === "turban") {
    const tc = sp.turban || 0xe8e0d0;
    const t = part(S(0.185, 28, 18), tc); t.scale.set(1.04, 0.62, 1.04); t.position.y = 0.13; head.add(t);
    for (let i = 0; i < 3; i++) { const r = part(new THREE.TorusGeometry(0.17 - i * 0.02, 0.022, 8, 28), tc, { thick: 0.004 }); r.rotation.x = Math.PI / 2 - 0.25 + i * 0.25; r.position.y = 0.1 + i * 0.05; head.add(r); }
    if (sp.gem !== false) { const gm = new THREE.Mesh(S(0.02, 10, 8), flat(sp.gem || 0xff2050)); gm.position.set(0, 0.16, 0.18); head.add(gm); }
  } else if (cr === "crescent") { // Chandra: crescent moon crown
    const bd = part(new THREE.TorusGeometry(0.168, 0.016, 8, 30), 0xe8ecf4, { em: 0.3 }); bd.rotation.x = Math.PI / 2 - 0.15; bd.position.y = 0.1; head.add(bd);
    const m = part(new THREE.TorusGeometry(0.11, 0.03, 10, 30, Math.PI), 0xfafcff, { em: 0.7 }); m.position.set(0, 0.2, -0.02); m.rotation.z = Math.PI; head.add(m); R.moonCrown = m;
  }
  if (main && sp.halo) { const h = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.275, 64), new THREE.MeshBasicMaterial({ color: sp.halo === true ? 0xffd76a : sp.halo, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    h.position.set(0, 0.12, -0.24); head.add(h); const h2 = new THREE.Mesh(new THREE.CircleGeometry(0.25, 64), flat(0xfff0b0, { op: 0.18 })); h2.position.set(0, 0.12, -0.25); head.add(h2); R.halo = h; }
  return head;
}

/** Hair for stories of any era; the base cap of hair is made in buildHead. */
function hairStyles(head, sp, hc) {
  const h = sp.hair, add = (m, x, y, z) => put(head, m, x, y, z);
  if (h === "spiky") for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; const c = part(new THREE.ConeGeometry(0.045, 0.12, 8), hc); c.rotation.set(0.25 - Math.abs(a) * 0.1, 0, -a * 0.8); add(c, Math.sin(a) * 0.13, 0.17 + Math.cos(a) * 0.035, 0.05 - (i % 2) * 0.07); }
  if (h === "curly") for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / 26) * 0.17; add(part(S(0.052, 14, 10), hc), Math.cos(a) * r, 0.2 - r * r * 3.2, Math.sin(a) * r * 0.95 - 0.02); }
  if (h === "afro") { const s = part(S(0.255, 32, 24), hc); s.scale.set(1, 0.95, 0.8); add(s, 0, 0.09, -0.09); }
  if (h === "fringe" || h === "bob" || h === "braids" || h === "ponytail") for (let i = 0; i < 5; i++) { const f = part(CAP(0.026, 0.05), hc, { thick: 0.004 }); f.rotation.z = (i - 2) * 0.26; f.rotation.x = -0.2; add(f, (i - 2) * 0.046, 0.125 - Math.abs(i - 2) * 0.008, 0.138 - Math.abs(i - 2) * 0.012); }
  if (h === "bob") { const b = part(CAP(0.14, 0.1), hc); b.scale.set(1.28, 1, 0.62); add(b, 0, -0.07, -0.07); }
  if (h === "ponytail") { const b = part(CAP(0.05, 0.22), hc); b.rotation.x = 0.35; add(b, 0, -0.02, -0.25); add(part(new THREE.TorusGeometry(0.035, 0.014, 8, 18), sp.ribbon || 0xe5483b, { thick: 0.004 }), 0, 0.12, -0.19); }
  if (h === "braids") for (const s of [1, -1]) { for (let i = 0; i < 5; i++) add(part(S(0.042 - i * 0.003, 14, 10), hc), (0.165 + i * 0.006) * s, -0.06 - i * 0.056, -0.01); const r = part(S(0.03), sp.ribbon || 0xe5483b); r.scale.set(1.5, 0.7, 0.7); add(r, 0.19 * s, -0.33, -0.005); }
  if (h === "topknot") { add(part(S(0.05), hc), 0, 0.215, -0.02); }
}
/** Hats that are not crowns or turbans (those are the reference headgear, below). */
function hats(head, sp, main) {
  const t = main ? sp.hat : null; if (!t) return;
  const c = sp.hatColor || { cap: 0xd6453d, beanie: 0x3d6fd6, hat: 0xb98a4a, straw: 0xe2c06a, helmet: 0x9aa3b0, scarf: 0x7a4fb0, chef: 0xffffff, wizard: 0x3a3f9a, tophat: 0x22242c, party: 0xff5e8a, hardhat: 0xf6b91e, tiara: GOLD }[t] || 0x888888;
  const add = (m, x, y, z) => put(head, m, x, y, z);
  const dome = (r, sy, y, th = 0.5) => { const d = part(new THREE.SphereGeometry(r, 32, 14, 0, Math.PI * 2, 0, Math.PI * th), c, { side: "d" }); d.scale.y = sy; add(d, 0, y, -0.005); return d; };
  const ring = (r, w, y, col = c) => { const q = part(new THREE.TorusGeometry(r, w, 8, 34), col); q.rotation.x = Math.PI / 2; add(q, 0, y, 0); return q; };
  if (t === "cap") { dome(0.188, 0.85, 0.07); const v = part(CYL(0.12, 0.12, 0.016, 28), shadeHex(c, 0.8)); v.scale.z = 1.05; v.rotation.x = 0.12; add(v, 0, 0.085, 0.15); add(part(S(0.014), c, { ol: false }), 0, 0.232, 0); }
  if (t === "beanie") { dome(0.19, 0.95, 0.06); ring(0.178, 0.024, 0.075, shadeHex(c, 0.75)); add(part(S(0.04), 0xffffff), 0, 0.26, 0); }
  if (t === "hat" || t === "straw") { add(part(CYL(0.13, 0.168, 0.15, 30), c), 0, 0.19, 0); add(part(CYL(0.31, 0.32, 0.018, 36), c), 0, 0.118, 0); ring(0.168, 0.014, 0.135, t === "straw" ? 0xc0392b : 0x4a2f18); }
  if (t === "helmet" || t === "hardhat") { dome(0.195, 1, 0.045); ring(0.192, 0.016, 0.05, t === "helmet" ? GOLD : c); if (t === "helmet") add(part(new THREE.ConeGeometry(0.025, 0.1, 12), GOLD), 0, 0.285, 0); else { const r = part(BOX(0.03, 0.02, 0.3), c); add(r, 0, 0.235, 0); } }
  if (t === "scarf") { const d = part(new THREE.SphereGeometry(0.197, 32, 18, Math.PI * 0.02, Math.PI * 1.96, 0, Math.PI * 0.42), c, { side: "d" }); d.rotation.x = -0.35; add(d, 0, 0.012, -0.012); const b = part(new THREE.SphereGeometry(0.2, 30, 18, Math.PI, Math.PI, 0, Math.PI * 0.86), c, { side: "d" }); b.scale.set(1.0, 1.12, 1.02); add(b, 0, -0.01, 0.0); const n = part(CAP(0.07, 0.12), c); n.rotation.z = Math.PI / 2; add(n, 0, -0.2, -0.015); }
  if (t === "chef") { add(part(CYL(0.165, 0.165, 0.09, 30), c), 0, 0.15, 0); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(part(S(0.082), c), Math.cos(a) * 0.09, 0.25, Math.sin(a) * 0.09); } add(part(S(0.1), c), 0, 0.29, 0); }
  if (t === "wizard" || t === "party") { const w = t === "wizard"; if (w) add(part(CYL(0.29, 0.3, 0.016, 36), c), 0, 0.12, 0); add(part(new THREE.ConeGeometry(w ? 0.17 : 0.11, w ? 0.4 : 0.26, 28), c), 0, w ? 0.32 : 0.29, 0); const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), flat(0xffe27a)); add(st, 0, w ? 0.27 : 0.43, w ? 0.115 : 0); }
  if (t === "tophat") { add(part(CYL(0.15, 0.14, 0.24, 30), c), 0, 0.24, 0); add(part(CYL(0.235, 0.24, 0.016, 34), c), 0, 0.125, 0); ring(0.145, 0.014, 0.15, 0xb02a2a); }
  if (t === "tiara") { const b = ring(0.168, 0.01, 0.12); b.rotation.x = Math.PI / 2 - 0.2; for (let i = -2; i <= 2; i++) add(part(new THREE.ConeGeometry(0.018, 0.075 - Math.abs(i) * 0.014, 8), c, { thick: 0.003 }), Math.sin(i * 0.28) * 0.165, 0.18 - Math.abs(i) * 0.005, Math.cos(i * 0.28) * 0.165); add(new THREE.Mesh(S(0.015, 10, 8), flat(sp.gem || 0x59c1ff)), 0, 0.15, 0.17); }
}
/** Robot head: a rounded box with screen eyes; it opens a light bar when it talks. */
function robotHead(sp, R, main) {
  const c = sp.fur || sp.skin || 0x9fb4c8, head = new THREE.Group(), er = 0.036;
  const box = part(new THREE.CapsuleGeometry(0.15, 0.1, 8, 26), c); box.rotation.z = Math.PI / 2; box.scale.set(1, 1, 0.95); head.add(box);
  const face = part(new THREE.CapsuleGeometry(0.095, 0.1, 8, 24), 0x1c2836, { thick: 0.004 }); face.rotation.z = Math.PI / 2; face.scale.z = 0.5; put(head, face, 0, 0.0, 0.105);
  for (const s of [1, -1]) { const eg = new THREE.Group(); put(head, eg, 0.062 * s, 0.025, 0.142); const pg = new THREE.Group(); eg.add(pg); const p = new THREE.Mesh(S(er, 18, 14), flat(sp.eyeColor || 0x6ff0ff)); p.scale.z = 0.4; pg.add(p);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(er * 1.12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x1c2836)); lid.scale.z = 0.55; eg.add(lid); R.lids.push({ lid, s, main }); R.pupils.push(pg);
    const b = part(BOX(0.06, 0.012, 0.01), 0x6ff0ff, { ol: false }); put(head, b, 0.062 * s, 0.082, 0.147); R.brows.push({ b, s, y0: 0.082 });
    const ear = part(CYL(0.045, 0.045, 0.04), 0x5b6b7c); ear.rotation.z = Math.PI / 2; put(head, ear, 0.215 * s, 0, 0); }
  put(head, part(CYL(0.007, 0.007, 0.1, 8), 0x5b6b7c, { thick: 0.003 }), 0, 0.2, 0); put(head, part(S(0.026), 0xff5e5e, { em: 0.3 }), 0, 0.26, 0);
  const mouth = new THREE.Group(); put(head, mouth, 0, -0.052, 0.147); const mm = new THREE.Mesh(BOX(0.09, 0.03, 0.006), flat(0x6ff0ff)); mouth.add(mm);
  const smile = new THREE.Mesh(BOX(0.075, 0.007, 0.006), flat(0x6ff0ff)); mouth.add(smile); const teeth = new THREE.Group(); mouth.add(teeth);
  if (main) { R.mouth = mouth; R.mm = mm; R.smile = smile; R.teeth = teeth; }
  return head;
}

/* ---------------- humanoid ---------------- */
export function makeChar(sp) {
  if (sp.kind === "bird") return makeBird(sp);
  if (sp.kind === "quad") return makeQuad(sp);
  if (sp.kind === "snake" || sp.kind === "fish") return makeCreature(sp);
  const H = sp.scale || 1, skin = sp.skin || 0xd9a77c;
  const root = new THREE.Group();
  const body = new THREE.Group(); body.scale.setScalar(H); root.add(body);
  const R = { root, body, sp, arms: [], legs: [], lids: [], pupils: [], brows: [] };
  const HIP = 0.77, fem = !!sp.female;
  // bottom: trousers, shorts, skirt or dress; without it the lower body is the traditional dhoti or saree.
  const mod = sp.bottom, bare = mod === "skirt" || mod === "dress";
  const hips = new THREE.Group(); hips.position.y = HIP; body.add(hips); R.hips = hips;
  const cloth = sp.dhoti || 0xf0c040, ankle = mod ? mod === "pants" : sp.dhotiLen === "ankle" || fem || sp.drape, hem = sp.hem || GOLD;
  const thighCol = sp.tiger ? 0xe0902a : bare ? sp.legs || skin : cloth;
  for (const s of [1, -1]) {
    const th = new THREE.Group(); th.position.set((fem ? 0.08 : 0.09) * s, 0, 0); hips.add(th);
    th.add(part(TAPER(0.085, 0.07, 0.36), thighCol));
    const kn = new THREE.Group(); kn.position.y = -0.38; th.add(kn);
    kn.add(part(TAPER(ankle ? 0.075 : 0.055, ankle ? 0.07 : 0.045, ankle ? 0.27 : 0.31), ankle ? cloth : bare ? sp.legs || skin : skin));
    if (mod) { if (mod === "pants") kn.add(put(new THREE.Group(), part(CYL(0.074, 0.076, 0.03), cloth), 0, -0.28)); if (mod === "shorts") kn.add(put(new THREE.Group(), part(CYL(0.076, 0.082, 0.06), cloth), 0, 0.02)); }
    else if (ankle) { const hb = part(CYL(0.072, 0.074, 0.03), hem); hb.position.y = -0.3; kn.add(hb); const an = part(TAPER(0.045, 0.045, 0.04), skin); an.position.y = -0.3; kn.add(an); }
    else { const hb = part(CYL(0.074, 0.076, 0.025), hem); kn.add(hb); }
    const ft = part(S(sp.shoes ? 0.067 : 0.06), sp.shoes || sp.feet || skin); ft.scale.set(0.85, 0.48, 1.75); ft.position.set(0, -0.36, 0.05); kn.add(ft);
    if (sp.anklet) { const a = part(new THREE.TorusGeometry(0.05, 0.008, 6, 16), GOLD, { ol: false }); a.rotation.x = Math.PI / 2; a.position.y = -0.32; kn.add(a); }
    R.legs.push({ th, kn, s });
  }
  const hw = sp.belly ? 0.2 + sp.belly * 0.04 : fem ? 0.17 : 0.18;
  const wrap = part(LATHE([[0.17, -0.2], [hw + 0.01, -0.1], [hw, 0.0], [hw - 0.02, 0.07]]), sp.tiger ? thighCol : cloth); hips.add(wrap);
  if (bare) { const L = sp.skirtLen || 0.42; hips.add(part(LATHE([[0.255, -L], [0.235, -L * 0.6], [hw + 0.02, -0.1], [hw + 0.004, 0.05]], 40), cloth, { side: "d" })); if (sp.trim) { const tr = part(new THREE.TorusGeometry(0.253, 0.012, 8, 40), sp.trim); tr.rotation.x = Math.PI / 2; put(hips, tr, 0, -L + 0.012); } }
  if (sp.tail) tail(hips, sp);
  if (!fem && !mod) { const pleat = part(BOX(0.075, ankle ? 0.62 : 0.42, 0.025), sp.tiger ? 0xe0902a : cloth); pleat.position.set(0, ankle ? -0.32 : -0.24, hw - 0.005); hips.add(pleat); R.pleat = pleat;
    const pb = part(BOX(0.08, 0.02, 0.03), hem, { ol: false }); pb.position.set(0, ankle ? -0.63 : -0.45, hw); hips.add(pb); }
  if (sp.tiger) for (let i = 0; i < 10; i++) { const st = new THREE.Mesh(BOX(0.018, 0.07, 0.01), flat(0x2a1608)); const a = (i - 4.5) * 0.55; st.position.set(Math.sin(a) * (hw + 0.008), -0.06 - (i % 3) * 0.05, Math.cos(a) * (hw + 0.008)); st.rotation.y = a; st.rotation.z = 0.3; hips.add(st); }
  if ((sp.drape || fem) && !mod) { const r0 = fem ? 0.25 : 0.27; const dr = part(LATHE([[r0, -0.66], [r0 - 0.02, -0.5], [r0 - 0.05, -0.3], [hw + 0.012, -0.08], [hw + 0.004, 0.06]], 40), cloth, { side: "d" }); hips.add(dr);
    const dh = part(new THREE.TorusGeometry(r0 - 0.002, 0.014, 8, 40), hem); dh.rotation.x = Math.PI / 2; dh.position.y = -0.655; hips.add(dh);
    if (fem) { const pl = part(BOX(0.12, 0.5, 0.02), sp.pallu || cloth); pl.position.set(-0.06, -0.33, r0 - 0.035); pl.rotation.set(0.08, 0, 0.05); hips.add(pl); } }
  if (mod ? sp.sash || mod !== "dress" : !fem || sp.sash) { const sash = part(new THREE.TorusGeometry(hw - 0.01, mod && !sp.sash ? 0.012 : 0.02, 10, 32), sp.sash || (mod ? 0x3a2a20 : GOLD)); sash.rotation.x = Math.PI / 2; sash.position.y = 0.04; hips.add(sash); }

  const spine = new THREE.Group(); spine.position.y = 0.04; hips.add(spine); R.spine = spine;
  const tcol = sp.top && sp.top !== "bare" && sp.top !== "blouse" ? sp.topColor : skin;
  const bw = sp.belly ? 0.02 + sp.belly * 0.06 : 0;
  const shW = fem ? 0.165 : 0.19;
  const torso = part(LATHE([[0.0, -0.02], [(fem ? 0.14 : 0.155) + bw, 0.0], [(fem ? 0.13 : 0.16) + bw * 1.2, 0.1], [(fem ? 0.15 : 0.175) + bw * 0.6, 0.22], [shW, 0.32], [shW - 0.02, 0.4], [0.1, 0.45], [0.0, 0.46]]), tcol);
  torso.scale.set(1.08, 1, 0.72); spine.add(torso);
  if (sp.belly) { const b = part(S(0.15), sp.pregnant ? sp.topColor || skin : tcol); b.scale.set(1.05, 0.9, 0.85); b.position.set(0, 0.1, 0.04 + sp.belly * 0.04); spine.add(b); }
  if (sp.top === "armor") { const a = part(LATHE([[0.16, 0.12], [0.19, 0.25], [0.2, 0.34], [0.17, 0.41], [0.0, 0.43]]), sp.armorColor || GOLD); a.scale.set(1.1, 1, 0.78); spine.add(a); }
  if (sp.top === "kurta" || sp.top === "robe") { const L = sp.top === "robe"; const a = part(LATHE([[L ? 0.24 : 0.19, L ? -0.42 : -0.2], [0.18, L ? -0.2 : 0.0], [0.17, 0.0], [0.18, 0.2], [0.195, 0.32], [0.172, 0.41], [0.0, 0.47]]), sp.topColor); a.scale.set(1.1, 1, 0.75); spine.add(a); }
  if (sp.top === "blouse") { const a = part(LATHE([[0.15, 0.18], [0.16, 0.26], [shW + 0.005, 0.32], [shW - 0.015, 0.4], [0.1, 0.45], [0.0, 0.46]]), sp.topColor || 0xc02040); a.scale.set(1.1, 1, 0.76); spine.add(a); }
  if (mod || sp.collar) garment(spine, sp, shW);
  const chest = new THREE.Group(); chest.position.y = 0.38; spine.add(chest); R.chest = chest;
  if (sp.uttariya || (fem && !mod && !sp.noPallu)) { const uc = sp.uttariya || sp.pallu || cloth, wd = fem ? 0.05 : 0.03;
    const u = part(CAP(wd, 0.46), uc); u.rotation.z = fem ? -0.75 : 0.8; u.position.set(0.0, -0.16, 0.118); u.scale.z = 0.4; chest.add(u);
    const u2 = part(CAP(wd, 0.4), uc); u2.rotation.z = fem ? 0.6 : -0.8; u2.position.set(fem ? 0.06 : 0.0, -0.12, -0.11); u2.scale.z = 0.4; chest.add(u2); }
  for (const j of sp.jewel || []) {
    if (j === "necklace") { const n = part(new THREE.TorusGeometry(0.1, 0.013, 8, 28), GOLD, { em: 0.15 }); n.rotation.x = 1.3; n.position.set(0, 0.02, 0.04); chest.add(n);
      const n2 = part(new THREE.TorusGeometry(0.125, 0.011, 8, 28), GOLD); n2.rotation.x = 1.2; n2.position.set(0, -0.03, 0.04); chest.add(n2);
      const pd = new THREE.Mesh(S(0.02, 12, 10), flat(0xff2a50)); pd.position.set(0, -0.11, 0.125); chest.add(pd); }
    if (j === "rudraksha") { for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const b = new THREE.Mesh(S(0.016, 8, 6), mat(0x5a2a10)); b.position.set(Math.cos(a) * 0.115, 0.0, Math.sin(a) * 0.115 * 0.85); const gr = new THREE.Group(); gr.add(b); gr.rotation.x = 0.35; gr.position.set(0, -0.02, 0.02); chest.add(gr); } }
    if (j === "snake") { const n = part(new THREE.TorusGeometry(0.105, 0.024, 10, 30, Math.PI * 1.7), 0x2f9a4f); n.rotation.set(1.3, 0, 0.5); n.position.set(0, 0.03, 0.02); chest.add(n);
      const hd = part(S(0.04), 0x2f9a4f); hd.scale.set(1.5, 0.6, 1.2); hd.position.set(0.09, 0.12, 0.07); chest.add(hd);
      const hood = part(S(0.05), 0x2f9a4f); hood.scale.set(1.4, 1.2, 0.35); hood.position.set(0.1, 0.15, 0.04); chest.add(hood);
      for (const s of [1, -1]) { const e = new THREE.Mesh(S(0.006, 6, 6), flat(0xffe040)); e.position.set(0.1 + s * 0.022, 0.15, 0.065); chest.add(e); } }
    if (j === "janeu") { const n = part(new THREE.TorusGeometry(0.21, 0.005, 6, 36), 0xfff6e0, { ol: false }); n.rotation.set(0.15, 0, 0.85); n.position.set(0, -0.17, 0.0); n.scale.z = 0.62; chest.add(n); }
    if (j === "garland") { const n = part(new THREE.TorusGeometry(0.15, 0.03, 8, 30), 0xff7aa0, { thick: 0.004 }); n.rotation.x = 1.25; n.scale.set(1, 1.7, 1); n.position.set(0, -0.1, 0.07); chest.add(n); }
    if (j === "pearls") { const n = part(new THREE.TorusGeometry(0.095, 0.01, 8, 28), 0xfaf4e8); n.rotation.x = 1.3; n.position.set(0, 0.02, 0.04); chest.add(n); }
  }
  const armDef = [{ s: 1, y: 0, z: 0 }, { s: -1, y: 0, z: 0 }];
  if (sp.arms === 4) armDef.push({ s: 1, y: -0.04, z: -0.07, extra: true }, { s: -1, y: -0.04, z: -0.07, extra: true });
  armDef.forEach((d) => {
    const sh = new THREE.Group(); sh.position.set((shW + 0.01) * d.s, d.y, d.z); chest.add(sh);
    const sl = sp.sleeve || (sp.top === "kurta" || sp.top === "robe" ? sp.topColor : skin);
    sh.add(part(TAPER(fem ? 0.05 : 0.058, fem ? 0.04 : 0.046, 0.25), sl));
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    el.add(part(TAPER(fem ? 0.04 : 0.046, fem ? 0.032 : 0.037, 0.23), sp.forearm || skin));
    if (!mod || sp.bangle) { const band = part(new THREE.TorusGeometry(fem ? 0.036 : 0.041, fem ? 0.008 : 0.011, 8, 18), sp.bangle || GOLD); band.rotation.x = Math.PI / 2; band.position.y = -0.2; el.add(band); }
    if (sp.armband !== false && !mod) { const ab = part(new THREE.TorusGeometry(fem ? 0.046 : 0.052, 0.01, 8, 18), GOLD); ab.rotation.x = Math.PI / 2; ab.position.y = -0.06; sh.add(ab); }
    const hand = new THREE.Group(); hand.position.y = -0.28; el.add(hand);
    const hcol = sp.handColor || skin;
    const hm = part(S(fem ? 0.042 : 0.048), hcol); hm.scale.set(0.82, 1.08, 0.58); hm.position.y = -0.01; hand.add(hm);
    const th = part(S(fem ? 0.017 : 0.02), hcol); th.scale.set(0.8, 1.3, 0.8); th.position.set(-0.036 * d.s, 0.0, 0.018); hand.add(th);
    const key = (d.s > 0 ? "L" : "R") + (d.extra ? "2" : "");
    if (sp.props && sp.props[key]) { const p = prop(sp.props[key]); p.position.y = -0.02; const pr = (sp.propRot || {})[key]; if (pr) p.rotation.set(pr[0], pr[1], pr[2]); hand.add(p); R["prop" + key] = p; }
    R.arms.push({ sh, el, hand, s: d.s, extra: !!d.extra, key });
  });
  if (sp.bodyProp) { const bp = prop(sp.bodyProp.type); const q = sp.bodyProp; bp.position.set(q.pos[0], q.pos[1], q.pos[2]); bp.rotation.set(q.rot[0], q.rot[1], q.rot[2]); spine.add(bp); }
  const neck = part(CYL(fem ? 0.045 : 0.052, fem ? 0.052 : 0.06, 0.12), skin); neck.position.y = 0.08; chest.add(neck);
  const head = buildHead(sp, R, true); head.position.y = 0.3; chest.add(head); R.head = head;
  if (sp.child) head.scale.setScalar(1.16);
  // deliberate extra heads: Ravana (heads:10 → 4 left + 5 right), Brahma (faces:4 → two side faces visible, one hidden behind)
  if (sp.heads > 1) { const n = sp.heads - 1, L = Math.floor(n / 2), Rr = n - L;
    const sides = []; for (let i = 1; i <= Rr; i++) sides.push(i); for (let i = 1; i <= L; i++) sides.push(-i);
    for (const i of sides) { const h = buildHead(sp, R, false); h.scale.setScalar(0.7); h.position.set(i * 0.2, 0.3 - Math.abs(i) * 0.012, -0.05 - Math.abs(i) * 0.03); h.rotation.y = i * 0.12; chest.add(h); } }
  if (sp.faces > 1) for (const s of [1, -1]) { const h = buildHead(sp, R, false); h.scale.setScalar(0.88); h.position.set(0.17 * s, 0.3, -0.07); h.rotation.y = s * 1.05; chest.add(h); }
  if (sp.seat === "lotus") { const L = new THREE.Group(); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + r * 0.26; const p = part(S(0.12, 14, 10), r ? 0xfab0c8 : 0xf27aa0, { thick: 0.005 }); p.scale.set(0.5, 0.22, 1.1); p.position.set(Math.sin(a) * (0.3 - r * 0.1), 0.05 + r * 0.05, Math.cos(a) * (0.3 - r * 0.1)); p.rotation.set(-0.5 * Math.cos(a) * (r ? 1.4 : 0.6), a, 0); L.add(p); }
    const c = part(CYL(0.16, 0.12, 0.08, 24), 0xf6d050); c.position.y = 0.06; L.add(c); L.scale.setScalar(H); root.add(L); R.seat = L; }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o.material !== OL && o.castShadow; if (sp.statue && o.material !== OL) o.material = mat(sp.skin); } });
  return R;
}

/** Shirts, jackets and coats: collar, buttons, open front, tie, backpack. */
function garment(spine, sp, shW) {
  const c = sp.topColor || 0x5b8def, top = sp.top;
  const add = (m, x, y, z) => put(spine, m, x, y, z);
  if (top === "shirt" || top === "coat" || top === "jacket" || sp.collar) for (const s of [1, -1]) { const k = part(BOX(0.075, 0.035, 0.02), sp.collar || shadeHex(c, 1.12), { thick: 0.004 }); k.rotation.set(-0.5, 0, 0.55 * s); add(k, 0.045 * s, 0.425, 0.095); }
  if (top === "shirt") for (let i = 0; i < 4; i++) add(new THREE.Mesh(S(0.009, 8, 6), flat(0xf6f1e6)), 0, 0.35 - i * 0.09, 0.133 - Math.abs(i - 0.5) * 0.006);
  if (top === "jacket" || top === "coat") { const v = part(CAP(0.045, 0.3), sp.inner || 0xf4f1ea, { thick: 0.003 }); v.scale.z = 0.3; add(v, 0, 0.2, 0.118); if (sp.tie) { const t = part(BOX(0.034, 0.24, 0.01), sp.tie, { thick: 0.003 }); add(t, 0, 0.24, 0.138); } }
  else if (sp.tie) add(part(BOX(0.036, 0.26, 0.012), sp.tie, { thick: 0.003 }), 0, 0.24, 0.142);
  if (top === "coat") { const k = part(LATHE([[0.235, -0.44], [0.215, -0.2], [0.185, 0.02]], 36), c, { side: "d" }); k.scale.set(1.06, 1, 0.82); add(k, 0, 0, 0); }
  if (top === "hoodie") { const h = part(new THREE.TorusGeometry(0.1, 0.042, 10, 26), shadeHex(c, 0.9)); h.rotation.x = 1.25; add(h, 0, 0.43, -0.025); for (const s of [1, -1]) add(part(CYL(0.005, 0.005, 0.1, 6), 0xffffff, { ol: false }), 0.032 * s, 0.33, 0.137); const p = part(BOX(0.17, 0.09, 0.016), shadeHex(c, 0.88), { thick: 0.004 }); add(p, 0, 0.09, 0.118); }
  if (sp.stripe) for (const y of [0.13, 0.25]) { const r = part(new THREE.TorusGeometry(y > 0.2 ? 0.184 : 0.168, 0.013, 8, 36), sp.stripe, { ol: false }); r.rotation.x = Math.PI / 2; r.scale.set(1.08, 0.74, 1); add(r, 0, y, 0); }
  if (sp.apron) { const a = part(BOX(0.22, 0.5, 0.012), sp.apron, { thick: 0.004 }); add(a, 0, -0.02, 0.17); }
  if (sp.backpack) { const b = part(BOX(0.27, 0.34, 0.14), sp.backpack); add(b, 0, 0.23, -0.2); for (const s of [1, -1]) { const st = part(BOX(0.03, 0.3, 0.012), shadeHex(sp.backpack, 0.75), { thick: 0.003 }); st.rotation.z = 0.08 * s; add(st, 0.115 * s, 0.27, 0.13); } }
  if (sp.cape) { const k = part(LATHE([[0.3, -0.72], [0.25, -0.3], [0.2, 0.2], [0.14, 0.42]], 30), sp.cape, { side: "d" }); k.children.forEach((m) => { m.geometry = new THREE.LatheGeometry([[0.3, -0.72], [0.25, -0.3], [0.2, 0.2], [0.14, 0.42]].map(([r, y]) => new THREE.Vector2(r, y)), 22, Math.PI * 0.55, Math.PI * 0.9); }); k.scale.z = 0.8; add(k, 0, 0, -0.02); }
}
function tail(hips, sp) {
  const c = sp.fur || sp.skin, t = sp.tail, g = new THREE.Group(); put(hips, g, 0, -0.02, -0.16);
  if (t === "short") put(g, part(S(0.055), sp.tailColor || c), 0, 0, -0.03);
  else { const curl = t === "curl" ? 0.5 : 0; const pts = [[0, 0, 0], [0.05, -0.12, -0.16], [0.16, -0.12 + curl * 0.3, -0.26], [0.26, 0.04 + curl * 0.5, -0.26], [0.26 - curl * 0.1, 0.2 + curl * 0.5, -0.2]].map((v) => new THREE.Vector3(...v)); const cv = new THREE.CatmullRomCurve3(pts);
    const w = t === "bushy" ? 0.06 : 0.024; for (let i = 0; i <= 12; i++) { const q = cv.getPoint(i / 12); const r = t === "bushy" ? w * (0.45 + Math.sin((i / 12) * Math.PI * 0.85) * 0.9) : w; put(g, part(S(r, 12, 10), i > 10 && t !== "thin" ? sp.tailTip || c : c, { thick: 0.005 }), q.x, q.y, q.z); } }
}

/* ---------------- four-legged animals ---------------- */
function makeQuad(sp) {
  const H = sp.scale || 1, fur = sp.fur || 0xa9743f, A = sp.head || "dog";
  const root = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(H); root.add(body);
  const R = { root, body, sp, quad: true, arms: [], legs: [], lids: [], pupils: [], brows: [] };
  const big = A === "elephant", hoof = ["horse", "cow", "deer", "goat", "pig"].includes(A), fat = sp.fat || (big ? 1.45 : A === "cow" ? 1.18 : A === "deer" ? 0.8 : 1);
  const legL = big ? 0.5 : sp.legLen || (A === "horse" || A === "deer" ? 0.62 : 0.5), top = legL + 0.14 * fat;
  const spine = new THREE.Group(); put(body, spine, 0, top, 0); R.spine = spine; R.quadTop = top;
  const barrel = part(new THREE.CapsuleGeometry(0.2 * fat, 0.42, 10, 28), fur); barrel.rotation.x = Math.PI / 2; put(spine, barrel, 0, 0, -0.12);
  const belly = part(new THREE.CapsuleGeometry(0.17 * fat, 0.34, 10, 24), sp.belly || fur, { ol: false }); belly.rotation.x = Math.PI / 2; put(spine, belly, 0, -0.045 * fat, -0.1);
  if (sp.spots) for (const [x, y, z, s] of [[0.15, 0.09, -0.02, 1], [-0.16, 0.07, -0.2, 1.2], [0.13, 0.12, -0.34, 1.1], [-0.12, 0.13, 0.05, 0.8]]) { const d = part(S(0.075 * s, 14, 10), sp.spots, { ol: false }); d.scale.set(0.7, 0.9, 1.1); put(spine, d, x * fat, y * fat, z); }
  if (sp.stripes) for (let i = 0; i < 6; i++) { const r = part(new THREE.TorusGeometry(0.203 * fat, 0.011, 6, 26, Math.PI * 0.9), sp.stripes, { ol: false }); r.rotation.z = Math.PI * 0.05; put(spine, r, 0, 0, 0.06 - i * 0.075); }
  if (sp.saddle) { const s = part(CYL(0.212 * fat, 0.212 * fat, 0.26, 28), sp.saddle, { thick: 0.004 }); s.rotation.x = Math.PI / 2; put(spine, s, 0, 0.008, -0.12); }
  for (const [z, front] of [[0.12, true], [-0.36, false]]) for (const s of [1, -1]) {
    const th = new THREE.Group(); put(body, th, 0.115 * fat * s, legL + 0.03, z); const w = big ? 1.6 : hoof ? 0.82 : 1;
    th.add(part(TAPER(0.075 * w, 0.055 * w, legL * 0.46), fur)); const kn = new THREE.Group(); put(th, kn, 0, -legL * 0.5, 0);
    kn.add(part(TAPER(0.052 * w, 0.042 * w, legL * 0.4), sp.legs || fur)); const ft = part(hoof ? CYL(0.045, 0.055, 0.07) : S(0.06 * (big ? 1.35 : 1)), hoof ? 0x3a2a20 : sp.paws || fur); if (!hoof) ft.scale.set(1, 0.6, 1.25); put(kn, ft, 0, -legL * 0.5 + 0.03, hoof ? 0 : 0.02);
    R.legs.push({ th, kn, s, front });
  }
  const nl = A === "horse" ? 0.42 : A === "deer" ? 0.4 : A === "elephant" ? 0.12 : A === "goat" ? 0.28 : 0.2;
  const neckG = new THREE.Group(); put(spine, neckG, 0, 0.08, 0.2 * fat + 0.02); R.chest = neckG;
  const nk = part(TAPER(0.09 * fat, 0.12 * fat, nl), fur); nk.rotation.x = Math.PI + 0.5; nk.rotation.x = 0.0; const ng = new THREE.Group(); ng.rotation.x = 0.55; neckG.add(ng); put(ng, nk, 0, nl, 0);
  if (sp.maneColor) for (let i = 0; i < 6; i++) put(ng, part(S(0.055, 12, 10), sp.maneColor), 0, 0.06 + i * nl * 0.19, -0.1);
  const head = new THREE.Group(); put(neckG, head, 0, Math.cos(0.55) * nl + 0.13, Math.sin(0.55) * nl + 0.06); const hd = buildHead({ ...sp, earring: false }, R, true); hd.scale.setScalar(sp.headScale || (big ? 1.35 : 1.12)); head.add(hd); R.head = head;
  const tg = new THREE.Group(); put(spine, tg, 0, 0.08, -0.33 - 0.19 * fat); R.tailG = tg; const tl = part(CAP(sp.tail === "bushy" ? 0.05 : A === "horse" ? 0.045 : 0.018, sp.tail === "short" ? 0.03 : 0.3), sp.maneColor || (A === "deer" ? 0xf6efe0 : fur)); tl.rotation.x = 0.35; put(tg, tl, 0, sp.tail === "short" ? 0 : -0.14, -0.06);
  if (A === "lion" || A === "cow" || A === "elephant") put(tg, part(S(0.035), sp.mane || 0x4a2f1c), 0, -0.32, -0.12);
  if (sp.crown || sp.hat) hats(hd, sp, true);
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.material !== OL && o.castShadow; });
  return R;
}

/* ---------------- snake and fish ---------------- */
function makeCreature(sp) {
  const H = sp.scale || 1, c = sp.fur || 0x3f9a55, belly = sp.muzzle || 0xe9e2a8, snake = sp.kind === "snake";
  const root = new THREE.Group(), body = new THREE.Group(); body.scale.setScalar(H); root.add(body);
  const R = { root, body, sp, bird: true, creature: sp.kind, arms: [], legs: [], lids: [], pupils: [], brows: [], wings: [] };
  const spine = new THREE.Group(); body.add(spine); R.spine = spine; const chest = new THREE.Group(); spine.add(chest); R.chest = chest;
  const head = new THREE.Group(); R.head = head;
  const eyes = (x, y, z, er, turn) => { for (const s of [1, -1]) { const eg = new THREE.Group(); put(head, eg, x * s, y, z); eg.rotation.y = turn * s; const w = part(S(er, 18, 14), 0xffffff, { thick: 0.004 }); w.scale.z = 0.6; eg.add(w); const pg = new THREE.Group(); eg.add(pg); const p = new THREE.Mesh(S(er * 0.56, 14, 10), flat(sp.eyeColor || 0x1c120a)); p.position.z = er * 0.48; p.scale.z = 0.6; pg.add(p); const hl = new THREE.Mesh(S(er * 0.17, 8, 6), flat(0xffffff)); hl.position.set(er * 0.2, er * 0.22, er * 0.88); pg.add(hl);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(er * 1.08, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(c)); lid.scale.z = 0.65; eg.add(lid); R.lids.push({ lid, s, main: true }); R.pupils.push(pg); const br = part(BOX(er * 1.7, 0.012, 0.014), shadeHex(c, 0.45), { ol: false }); put(head, br, x * s, y + er * 1.55, z + 0.012); R.brows.push({ b: br, s, y0: y + er * 1.55 }); } };
  if (snake) {
    for (let r = 0; r < 3; r++) { const t = part(new THREE.TorusGeometry(0.27 - r * 0.055, 0.075 - r * 0.006, 12, 40), r % 2 ? shadeHex(c, 0.88) : c); t.rotation.x = Math.PI / 2; put(body, t, 0, 0.075 + r * 0.115, 0); }
    const cv = new THREE.CatmullRomCurve3([[0, 0.3, -0.08], [0, 0.5, -0.12], [0, 0.72, -0.04], [0, 0.92, 0.03]].map((v) => new THREE.Vector3(...v))); for (let i = 0; i <= 14; i++) { const q = cv.getPoint(i / 14); put(spine, part(S(0.082 - i * 0.0012, 18, 14), c, { thick: i % 3 ? 0.003 : 0.0075 }), q.x, q.y, q.z); if (i > 2) put(spine, part(S(0.06, 14, 10), belly, { ol: false }), q.x, q.y, q.z + 0.035); }
    if (sp.hood !== false) { const h = part(S(0.2, 26, 20), c); h.scale.set(1, 1.15, 0.28); put(chest, h, 0, 0.95, -0.03); const hi = part(S(0.15, 22, 16), belly, { ol: false }); hi.scale.set(0.9, 1.1, 0.2); put(chest, hi, 0, 0.93, 0.02); }
    put(chest, head, 0, 1.05, 0.06); const sk = part(S(0.12, 28, 20), c); sk.scale.set(1.05, 0.8, 1.25); head.add(sk); eyes(0.068, 0.045, 0.085, 0.034, 0.25);
    const lo = new THREE.Group(); put(head, lo, 0, -0.045, 0.03); const j = part(S(0.09, 20, 14), belly); j.scale.set(1, 0.4, 1.25); put(lo, j, 0, 0, 0.03); R.beakLo = lo;
    const tg = part(BOX(0.012, 0.004, 0.11), 0xd8303a, { ol: false }); put(head, tg, 0, -0.035, 0.19);
  } else {
    put(body, spine, 0, 0.85, 0); const b = part(S(0.26, 32, 24), c); b.scale.set(0.72, 0.92, 1.2); spine.add(b); const bl = part(S(0.23, 26, 18), belly, { ol: false }); bl.scale.set(0.7, 0.8, 1.14); put(spine, bl, 0, -0.05, 0.035);
    const t = new THREE.Group(); put(spine, t, 0, 0, -0.3); for (const s of [1, -1]) { const f = part(S(0.11, 16, 12), sp.fin || shadeHex(c, 0.8)); f.scale.set(0.14, 1.15, 0.8); f.rotation.x = -0.7 * s; put(t, f, 0, 0.08 * s, -0.08); } R.tailG = t;
    for (const s of [1, -1]) { const w = new THREE.Group(); put(spine, w, 0.17 * s, -0.04, 0.05); const f = part(S(0.09, 16, 12), sp.fin || shadeHex(c, 0.8)); f.scale.set(1.15, 0.2, 0.75); put(w, f, 0.075 * s, 0, 0); R.wings.push({ w, s }); }
    const d = part(S(0.13, 18, 12), sp.fin || shadeHex(c, 0.8)); d.scale.set(0.14, 0.75, 1); put(spine, d, 0, 0.25, -0.04);
    put(chest, head, 0, 0.03, 0.2); eyes(0.105, 0.05, 0.055, 0.05, 0.55); const lo = new THREE.Group(); put(head, lo, 0, -0.06, 0.06); const m = part(S(0.05, 16, 12), 0xd8716a, { thick: 0.004 }); m.scale.set(1, 0.5, 0.8); put(lo, m, 0, 0, 0.03); R.beakLo = lo;
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.material !== OL && o.castShadow; });
  return R;
}

/* ---------------- bird ---------------- */
function makeBird(sp) {
  const H = sp.scale || 1, fe = sp.feather || 0x6b4a30, tip = sp.tip || 0x3a281c, ruff = sp.ruff || 0xf2ece0, beakC = sp.beak || 0xf0c048;
  const root = new THREE.Group(); const body = new THREE.Group(); body.scale.setScalar(H); root.add(body);
  const R = { root, body, sp, bird: true, arms: [], legs: [], lids: [], pupils: [], brows: [], wings: [] };
  const torso = new THREE.Group(); torso.position.y = 0.82; body.add(torso); R.spine = torso;
  const b = part(S(0.3, 32, 24), fe); b.scale.set(0.95, 1.05, 1.35); b.rotation.x = 0.5; torso.add(b);
  const chestF = part(S(0.22, 28, 20), sp.chest || 0x8a6a4a); chestF.scale.set(0.95, 1.1, 0.7); chestF.position.set(0, 0.05, 0.2); torso.add(chestF);
  const tail = new THREE.Group(); tail.position.set(0, -0.12, -0.36); torso.add(tail);
  for (let i = -2; i <= 2; i++) { const f = part(BOX(0.08, 0.02, 0.42), i % 2 ? tip : fe, { thick: 0.004 }); f.position.set(i * 0.06, 0, -0.18); f.rotation.set(0.35, i * 0.18, 0); tail.add(f); }
  for (const s of [1, -1]) {
    const w = new THREE.Group(); w.position.set(0.2 * s, 0.14, 0.02); torso.add(w);
    const arm = part(BOX(0.62, 0.07, 0.26), fe); arm.position.set(0.3 * s, 0, -0.04); w.add(arm);
    for (let i = 0; i < 7; i++) { const L = 0.62 - i * 0.035; const f = part(BOX(0.11, 0.025, L), i < 3 ? tip : fe, { thick: 0.004 }); f.position.set((0.1 + i * 0.1) * s, -0.01, -0.12 - L / 2); f.rotation.y = -s * (0.1 + i * 0.05); w.add(f); }
    const pr = part(BOX(0.12, 0.022, 0.5), tip, { thick: 0.004 }); pr.position.set(0.72 * s, -0.01, -0.12); pr.rotation.y = -s * 0.8; w.add(pr);
    R.wings.push({ w, s });
  }
  // Peacock fan: feathers with an eye, spread behind the body.
  if (sp.fan) for (let i = 0; i < 13; i++) { const a = (i - 6) * 0.2; const f = part(S(0.075, 12, 10), i % 2 ? 0x1f8f6a : 0x24a37a, { thick: 0.004 }); f.scale.set(0.75, 4.6, 0.18); f.rotation.z = -a; put(torso, f, Math.sin(a) * 0.42, 0.18 + Math.cos(a) * 0.42, -0.34); const L = 0.72; const e1 = new THREE.Mesh(S(0.05, 12, 10), flat(0xe0b030)); e1.scale.z = 0.3; put(torso, e1, Math.sin(a) * L, 0.18 + Math.cos(a) * L, -0.315); const e2 = new THREE.Mesh(S(0.028, 12, 10), flat(0x1c3fae)); e2.scale.z = 0.3; put(torso, e2, Math.sin(a) * L, 0.18 + Math.cos(a) * L, -0.3); }
  // legs
  for (const s of [1, -1]) {
    const th = new THREE.Group(); th.position.set(0.11 * s, 0.58, 0.05); body.add(th);
    const fth = part(TAPER(0.07, 0.05, 0.2), fe); th.add(fth);
    const kn = new THREE.Group(); kn.position.y = -0.22; th.add(kn);
    kn.add(part(CYL(0.022, 0.022, 0.34, 10), 0xd8b060)); kn.children[0].position.y = -0.17;
    for (const a of [-0.5, 0, 0.5]) { const tl = part(new THREE.ConeGeometry(0.018, 0.12, 8), 0xd8b060, { thick: 0.003 }); tl.rotation.set(Math.PI / 2, 0, 0); tl.rotation.z = a; tl.position.set(Math.sin(a) * 0.05, -0.34, 0.05 + Math.cos(a) * 0.02); kn.add(tl); }
    R.legs.push({ th, kn, s });
  }
  // neck + head
  const neckG = new THREE.Group(); neckG.position.set(0, 0.22, 0.25); torso.add(neckG); R.chest = neckG;
  const rf = part(S(0.15, 24, 16), ruff); rf.scale.set(1.15, 0.7, 1.0); neckG.add(rf);
  const nk = part(CYL(0.07, 0.09, 0.16), sp.neck || 0xc89a88); nk.position.set(0, 0.1, 0.05); nk.rotation.x = 0.3; neckG.add(nk);
  const head = new THREE.Group(); head.position.set(0, 0.24, 0.1); neckG.add(head); R.head = head;
  const sk = part(S(0.135, 28, 20), sp.neck || 0xc89a88); sk.scale.set(0.95, 1, 1.08); head.add(sk);
  const cap = part(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), sp.capColor || 0xeee6d8); cap.position.y = 0.005; head.add(cap);
  const bl = sp.beakLen || 1; const up = part(new THREE.CylinderGeometry(0.022, 0.06, 0.2, 14), beakC); up.rotation.x = Math.PI / 2; up.scale.y = bl; up.position.set(0, -0.02, 0.1 + 0.1 * bl); head.add(up);
  const hook = part(new THREE.ConeGeometry(0.03, 0.09, 10), 0x5a4020, { thick: 0.003 }); hook.rotation.x = Math.PI; hook.position.set(0, -0.045, 0.19 + 0.1 * bl); if (sp.hook !== false) head.add(hook);
  const lo = new THREE.Group(); lo.position.set(0, -0.055, 0.12); head.add(lo);
  const lb = part(new THREE.CylinderGeometry(0.016, 0.04, 0.15, 12), sp.beak ? shadeHex(sp.beak, 0.85) : 0xd8a838); lb.rotation.x = Math.PI / 2; lb.scale.y = bl; lb.position.set(0, 0, 0.07 * bl); lo.add(lb); R.beakLo = lo;
  for (const s of [1, -1]) {
    const eg = new THREE.Group(); eg.position.set(0.075 * s, 0.04, 0.095); eg.rotation.y = 0.45 * s; head.add(eg);
    const w = part(S(0.03, 18, 14), 0xffffff, { thick: 0.004 }); w.scale.set(1, 1.05, 0.6); eg.add(w);
    const pg = new THREE.Group(); eg.add(pg); const p = new THREE.Mesh(S(0.017, 14, 10), flat(0x2a1608)); p.position.z = 0.014; p.scale.z = 0.6; pg.add(p);
    const hl = new THREE.Mesh(S(0.005, 8, 6), flat(0xffffff)); hl.position.set(0.006, 0.007, 0.026); pg.add(hl);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.033, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(sp.neck || 0xc89a88)); lid.scale.set(1, 1.05, 0.65); eg.add(lid);
    R.lids.push({ lid, s, main: true }); R.pupils.push(pg);
    const br = part(BOX(0.05, 0.014, 0.02), sp.browColor || 0xf2ece0, { ol: false }); br.position.set(0.07 * s, 0.085, 0.1); br.rotation.y = 0.5 * s; head.add(br); R.brows.push({ b: br, s, y0: 0.085 });
  }
  if (sp.crown) { const c = part(CYL(0.08, 0.095, 0.06, 18), GOLD, { em: 0.15 }); c.position.y = 0.12; head.add(c); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; const s1 = part(new THREE.ConeGeometry(0.018, 0.06, 8), GOLD, { thick: 0.003 }); s1.position.set(Math.sin(a) * 0.085, 0.17, Math.cos(a) * 0.085); head.add(s1); } }
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.material !== OL && o.castShadow; });
  return R;
}
