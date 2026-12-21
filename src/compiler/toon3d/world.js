// 3D Cartoon world (plan 20): draws toon figures over a painted backdrop, one frame at a time.
// Everything is a pure function of (scene, time), so frames can be rendered in any order. The shot list, staging,
// gestures, emotions and mouth levels are planned beforehand by src/toon/direct.mjs; this module only plays them.
// It exposes the same interface as world3d.js: { seek, plan, composite, renderer, scenes }.
import * as THREE from 'three';
import { initMaterials, makeChar } from './figures.js';
import { basePose, POSES, sm, lerp, hash, clamp } from './poses.js';
import { paintPlace } from './places.js';

const SPEC = JSON.parse(document.getElementById('world3d').textContent);
const W = SPEC.width, H = SPEC.height, U = H / 1920 * (W > H ? 1.5 : 1);
const LOWRES = new URLSearchParams(location.search).has('lowres');
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('w3d'), antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(LOWRES ? 2 / 3 : 1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
renderer.shadowMap.enabled = !LOWRES;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const gl = renderer.getContext();
const px1 = new Uint8Array(4);

// ---------- stage: lights, shadow-catching ground, figures ----------
initMaterials();
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100);
const DAY = [0xfff1dc, 0xfff0d8, 2.9, 0xbcd4ff];
const hemi = new THREE.HemisphereLight(DAY[0], 0x4a3a2a, 1.25); scene.add(hemi);
const key = new THREE.DirectionalLight(DAY[1], DAY[2]); key.position.set(2.5, 5, 4); key.castShadow = true;
key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 0.5, far: 20 }); key.shadow.radius = 4; scene.add(key);
const rim = new THREE.DirectionalLight(DAY[3], 1.6); rim.position.set(-3, 3, -4); scene.add(rim);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.38 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const C = {};
for (const [id, sp] of Object.entries(SPEC.chars)) {
  const R = makeChar(sp); R.id = id; scene.add(R.root); C[id] = R;
  const blob = new THREE.Mesh(new THREE.CircleGeometry(sp.kind === 'quad' ? 0.55 : 0.34, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.005; scene.add(blob); R.blob = blob;
}

// ---------- speech ----------
const SHAPE = { X: 0, A: 0.02, B: 0.28, C: 0.5, D: 0.95, E: 0.75, F: 0.4, G: 0.22, H: 0.35 };
const talking = (S, id, t) => S.spk.find((l) => l.who === id && t >= l.t0 - 0.02 && t <= l.t1 + 0.05);
function lip(S, id, t) {
  const l = talking(S, id, t);
  if (!l) return 0;
  if (l.mouth) return l.mouth.v[clamp(Math.floor((t - l.t0) / l.mouth.dt), 0, l.mouth.v.length - 1)] || 0;
  let v = 0; for (const [vt, s] of l.vis || []) { if (vt <= t) v = SHAPE[s] ?? 0.3; else break; }   // no voice: mouth shapes from the text
  return v;
}
function curSpeaker(S, t) { const l = S.spk.find((x) => t >= x.t0 - 0.1 && t <= x.t1 + 0.3 && S.chars.includes(x.who)); return l || null; }
const at = (list, t) => { let cur = null; for (const e of list || []) if (e.t <= t) cur = e; return cur; };
const POS = {};
const copy = (P) => JSON.parse(JSON.stringify(P));

function blend(P, Q, w) {
  const mix = (a, b) => a.map((v, i) => lerp(v, b[i] === undefined ? v : b[i], w));
  P.sp = mix(P.sp, Q.sp); P.hd = mix(P.hd, Q.hd); P.y = lerp(P.y, Q.y, w); P.lie = lerp(P.lie, Q.lie, w); P.wing = mix(P.wing, Q.wing);
  for (const k in Q.arm) P.arm[k] = P.arm[k] ? mix(P.arm[k], Q.arm[k]) : Q.arm[k];
  for (const k in Q.leg) P.leg[k] = mix(P.leg[k], Q.leg[k]);
  for (const k of ['mouthBias', 'eyesClosed', 'snore', 'limp']) if (Q[k]) P[k] = Math.max(P[k] || 0, Q[k] * (w > 0.5 ? 1 : w * 2));
}
function blinkAt(t, id) { const per = 3.1 + hash(id.length) * 1.5, off = hash(id.charCodeAt(0) + id.length * 3) * per, u = (t + off) % per; return u < 0.14 ? Math.sin((u / 0.14) * Math.PI) : 0; }
// Brow angle and height per mood.
const BROWS = { calm: [0, 0], happy: [-0.1, 0.012], angry: [-0.45, -0.012], sad: [0.4, -0.004], crying: [0.48, -0.002], surprised: [0, 0.018], proud: [0.1, 0.01], pain: [0.35, -0.006], sleepy: [0, -0.004], worried: [0.34, 0.008] };
const FROWN = new Set(['sad', 'crying', 'angry', 'pain', 'worried']);

/** S: scene plan, t: seconds from the scene start, T: seconds from the video start (idle motion runs across cuts). */
function poseChar(R, S, t, T) {
  const id = R.id, sp = R.sp, acts = S.acts[id] || [];
  const P = basePose(R, T, id);
  const pl = at(S.place[id], t) || { x: 0, z: 0, face: 0, t: 0 };
  let x = pl.x, z = pl.z, face = pl.face || 0, walkW = 0, walkPh = 0;
  for (const a of acts) {
    if (a.a === 'walk' && t >= a.t0) {
      const k = sm(a.t0, a.t1, t);
      x = lerp(a.from[0], a.to[0], k); z = lerp(a.from[1], a.to[1], k);
      if (t < a.t1) face = Math.atan2(a.to[0] - a.from[0], a.to[1] - a.from[1]);
      if (t < a.t1 + 0.25) { walkW = Math.min(sm(a.t0, a.t0 + 0.2, t), 1 - sm(a.t1 - 0.1, a.t1 + 0.25, t)); walkPh = (t - a.t0) * (a.run ? 11 : 7.5); }
      if (t >= a.t1 && a.end !== undefined) face = a.end;
    }
    if (a.a === 'turn' && t >= a.t0) face = lerp(a.from, a.to, sm(a.t0, a.t1, t));
  }
  POS[id] = [x, z];
  let anyAct = false;
  for (const a of acts) {
    if (!POSES[a.a]) continue;
    const fi = a.fi ?? 0.25, fo = a.fo ?? 0.3;
    const w = sm(a.t0 - fi, a.t0 + 0.12, t) * (1 - sm(a.t1 - 0.12, a.t1 + fo, t));
    if (w <= 0) continue;
    if (!a.bg) anyAct = true;
    const Q = copy(P); POSES[a.a](T, Q); blend(P, Q, w);
  }
  const line = talking(S, id, t);
  if (!anyAct && line && !sp.quad) { const Q = copy(P); POSES[hash(Math.floor(T / 4) + id.length) > 0.5 ? 'talk' : 'talk2'](T, Q); blend(P, Q, P.lie > 0.5 ? 0.2 : 0.85); }
  if (walkW > 0) {
    const s = Math.sin(walkPh), c = Math.cos(walkPh);
    P.leg.L = [lerp(P.leg.L[0], s * 0.55, walkW), lerp(P.leg.L[1], Math.max(0, -c) * 0.9, walkW), P.leg.L[2] * (1 - walkW)];
    P.leg.R = [lerp(P.leg.R[0], -s * 0.55, walkW), lerp(P.leg.R[1], Math.max(0, c) * 0.9, walkW), P.leg.R[2] * (1 - walkW)];
    P.arm.L[0] = lerp(P.arm.L[0], -s * 0.35, walkW * 0.8); P.arm.R[0] = lerp(P.arm.R[0], s * 0.35, walkW * 0.8);
    P.y += Math.abs(c) * 0.035 * walkW; P.sp[0] += 0.05 * walkW;
  }
  // Listeners look at whoever is talking.
  const spk = curSpeaker(S, t);
  if (spk && spk.who !== id && POS[spk.who] && P.lie < 0.5 && !sp.statue && !P.eyesClosed) {
    const [sx, sz] = POS[spk.who]; let yaw = Math.atan2(sx - x, sz - z) - face; while (yaw > Math.PI) yaw -= 2 * Math.PI; while (yaw < -Math.PI) yaw += 2 * Math.PI;
    const w = sm(spk.t0 - 0.1, spk.t0 + 0.35, t) * (1 - sm(spk.t1, spk.t1 + 0.4, t));
    P.hd[1] += clamp(yaw, -0.7, 0.7) * 0.75 * w; P.sp[1] += clamp(yaw, -0.7, 0.7) * 0.25 * w * (sp.quad ? 0 : 1);
  }
  const Hs = sp.scale || 1;
  const fly = R.bird && sp.hover ? sp.hover * clamp(P.y / 0.25, 0, 1.15) : 0;
  if (R.quad) quadBody(R, P, x, z, face, Hs, walkW, walkPh, T);
  else if (R.bird) { R.root.position.set(x, P.y * Hs + fly - P.lie * 0.4 * Hs, z); R.root.rotation.set(0, face, 0); }
  else { R.root.position.set(x, P.y * Hs + P.lie * 0.13 * Hs, z); R.root.rotation.set(-P.lie * Math.PI / 2, face * (1 - P.lie), 0); }
  R.blob.position.set(x, 0.005, z); R.blob.scale.setScalar(Hs * (1 - Math.max(0, Math.min(0.9, P.y)) * 0.8) * (1 + P.lie * 0.6)); R.blob.material.opacity = 0.28 * (1 - clamp(P.y + fly * 0.5, 0, 0.8));
  if (!R.quad) R.spine.rotation.set(P.sp[0], P.sp[1], P.sp[2]);
  R.head.rotation.set(P.hd[0], P.hd[1], P.hd[2]);
  if (R.creature) {
    if (R.creature === 'fish') { R.spine.rotation.set(P.sp[0] * 0.3, Math.sin(T * 3) * 0.08, 0); R.root.position.y += Math.sin(T * 1.7) * 0.05 * Hs; R.tailG.rotation.y = Math.sin(T * 7) * 0.45; for (const { w, s } of R.wings) w.rotation.z = s * (-0.3 + Math.sin(T * 6) * 0.3); }
    else R.spine.rotation.set(P.sp[0], 0, Math.sin(T * 1.6) * 0.06);
  } else if (R.bird) {
    const open = P.wing[0], fl = P.wing[1], fp = Math.sin(T * 7.5) * fl;
    for (const { w, s } of R.wings) w.rotation.set(P.limp ? 0.1 : 0, lerp(s * 1.5, s * 0.15, open), lerp(-s * 0.12, s * (0.15 + fp), open) - s * 0.55 * P.lie);
    R.spine.rotation.x += lerp(0, 0.25, open) * (P.y > 0.1 ? 1 : 0.4) + P.lie * 0.45; R.head.rotation.x -= P.lie * 0.3; R.head.rotation.z += P.lie * 0.35;
    for (const Lg of R.legs) Lg.th.visible = P.lie < 0.5;
  } else for (const A of R.arms) { const v = P.arm[A.key]; if (!v) continue; A.sh.rotation.set(v[0], v[1], v[2]); A.el.rotation.x = v[3]; }
  if (!R.quad) for (const Lg of R.legs) { const v = P.leg[Lg.s > 0 ? 'L' : 'R']; Lg.th.rotation.set(v[0], 0, (v[2] || 0)); Lg.kn.rotation.x = v[1]; }
  if (R.pleat) { const sw = (P.leg.L[0] + P.leg.R[0]) * 0.5; R.pleat.rotation.x = -Math.abs(sw) * 0.4; R.pleat.visible = P.y > -0.5; }
  for (const k of ['propL', 'propR', 'propL2', 'propR2']) if (R[k] && R[k].userData.spin) R[k].rotation.z = T * 4;
  face3(R, S, P, t, T);
}

/** Four-legged animals: diagonal walk, lying down, a hop, and a wagging tail. */
function quadBody(R, P, x, z, face, Hs, walkW, walkPh, T) {
  const rest = P.lie > 0.5 || P.y < -0.4 ? 1 : 0, hop = Math.max(0, P.y);
  const drop = rest ? (R.quadTop - 0.24 * (R.sp.fat || 1)) : 0;
  R.root.position.set(x, hop * Hs - drop * Hs, z); R.root.rotation.set(0, face, P.limp ? 0.5 : 0);
  R.spine.rotation.set(P.sp[0] * 0.4, 0, P.sp[2] * 0.5);
  for (const Lg of R.legs) {
    const ph = walkPh + ((Lg.front ? 1 : -1) * Lg.s > 0 ? 0 : Math.PI);
    if (rest) { Lg.th.rotation.set(Lg.front ? -1.45 : 1.2, 0, 0.12 * Lg.s); Lg.kn.rotation.x = Lg.front ? 0.35 : -2.2; Lg.th.position.y = R.quadTop - 0.1; }
    else { Lg.th.rotation.set(Math.sin(ph) * 0.5 * walkW + hop * (Lg.front ? -1.2 : 0.8), 0, 0); Lg.kn.rotation.x = Math.max(0, -Math.cos(ph)) * 0.8 * walkW + hop * 1.2; Lg.th.position.y = R.quadTop - 0.11 * (R.sp.fat || 1); }
  }
  if (R.tailG) R.tailG.rotation.set(0, Math.sin(T * (R.sp.head === 'dog' ? 9 : 2.2)) * 0.35, 0);
}

/** Lids, pupils, brows, mouth and tears. */
function face3(R, S, P, t, T) {
  const sp = R.sp, id = R.id;
  let e = sp.emo || 'calm';
  for (const q of S.emo[id] || []) if (t >= q.t0 && t <= q.t1) e = q.e;
  const closed = P.eyesClosed ? 1 : 0;
  const bl = sp.statue ? 0 : Math.max(blinkAt(T, id), closed, e === 'pain' ? 0.45 : e === 'sleepy' ? 0.58 + 0.12 * Math.sin(T * 0.9) : 0);
  for (const { lid, s, main } of R.lids) {
    const v = sp.oneEye && s < 0 && main ? 1 : bl;
    lid.rotation.x = lerp(-0.55, Math.PI / 2 - 0.05, v) - (e === 'surprised' ? 0.3 : 0) + (e === 'angry' ? 0.25 : 0);
  }
  const look = Math.sin(T * 0.5 + id.length) * 0.006;
  for (const p of R.pupils) p.position.set(look, e === 'sad' || e === 'crying' ? -0.006 : 0, 0);
  const BR = BROWS[e] || [0, 0];
  for (const { b, s, y0 } of R.brows) { b.rotation.z = BR[0] * s; b.position.y = y0 + BR[1]; }
  for (const [k, q] of (R.tears || []).entries()) { q.d.visible = e === 'crying'; const f = (T * 0.8 + k * 0.45) % 1; q.d.position.y = q.y0 - f * 0.1; q.d.scale.setScalar(0.6 + 0.5 * Math.min(1, f * 4)); }
  let mo = lip(S, id, t);
  if (P.mouthBias) mo = Math.max(mo, P.mouthBias);
  if (P.snore) mo = Math.max(mo, 0.15 + 0.15 * Math.sin(T * 1.2));
  if (e === 'surprised' && !mo) mo = 0.35;
  if (R.beakLo) { R.beakLo.rotation.x = mo * 0.45; return; }
  if (!R.mm) return;
  R.mm.scale.y = 0.12 + mo * 0.95; R.mm.scale.x = 1.4 - mo * 0.25; R.mm.visible = mo > 0.04;
  R.teeth.visible = mo > 0.25; R.smile.visible = mo <= 0.04;
  // A closed mouth smiles, or turns down for the hard feelings.
  const frown = FROWN.has(e);
  if (sp.head !== 'robot') { R.smile.rotation.z = frown ? 0 : Math.PI; R.smile.position.y = frown ? -0.016 : 0.012; }
  R.smile.scale.set(e === 'happy' || e === 'proud' ? 1.15 : 0.8, e === 'happy' ? 1.2 : frown ? 0.45 : 0.6, 1);
}

// ---------- flat layers: backdrop behind the figures, effects in front ----------
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const quad = (material) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); return { s, m, u: material.uniforms }; };
const flatCam = new THREE.Camera();
const back = quad(new THREE.ShaderMaterial({ vertexShader: VERT, depthTest: false, depthWrite: false, transparent: true,
  uniforms: { map: { value: null }, zoom: { value: 1 }, org: { value: new THREE.Vector2(0.5, 0.5) }, off: { value: new THREE.Vector2() }, alpha: { value: 1 } },
  fragmentShader: 'uniform sampler2D map; uniform float zoom, alpha; uniform vec2 org, off; varying vec2 vUv; void main(){ vec2 p = org + (vUv - org) / zoom + off; gl_FragColor = vec4(texture2D(map, clamp(p, 0.001, 0.999)).rgb, alpha); }' }));

/** One backdrop: the picture (or the code-drawn place) cropped to the frame, plus blurred copies for closer shots. */
async function makeBackdrop(b) {
  const base = document.createElement('canvas'); base.width = W; base.height = H; const g = base.getContext('2d');
  if (b.img) {
    const im = new Image(); im.src = b.img; await im.decode();
    const k = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
  } else paintPlace(g, W, H, b);
  const tex = {};
  const level = (r) => {
    const q = r < 0.6 ? 0 : r < 1.8 ? 1.2 : r < 3 ? 2.4 : 3.4;
    if (tex[q]) return tex[q];
    let c = base;
    if (q) { c = document.createElement('canvas'); c.width = Math.round(W / 2); c.height = Math.round(H / 2); const x = c.getContext('2d'); x.filter = `blur(${(q * U / 2).toFixed(2)}px)`; x.drawImage(base, -6, -6, c.width + 12, c.height + 12); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return (tex[q] = t);
  };
  return { level };
}

const RAYS = `float rays(vec2 p){ vec2 d = p - vec2(0.5 + rayX, 1.12); float a = atan(d.x, -d.y); float r = length(d); float s = sin(a*19.0 + time*0.12)*0.5 + sin(a*33.0 - time*0.09)*0.3 + sin(a*7.0+1.3)*0.4; return smoothstep(0.15, 1.1, s) * smoothstep(1.35, 0.1, r); }`;
const post = quad(new THREE.ShaderMaterial({ vertexShader: VERT, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { time: { value: 0 }, asp: { value: W / H }, ray: { value: 0 }, rayX: { value: 0.1 }, rayC: { value: new THREE.Color(1, 0.93, 0.7) }, glow: { value: 0 }, fog: { value: 0 }, dark: { value: 0 }, flash: { value: 0 }, wash: { value: new THREE.Vector4() }, edge: { value: new THREE.Vector4() }, top: { value: H > W ? 0.72 : 0.3 }, bot: { value: H > W ? 0.55 : 0.72 } },
  fragmentShader: `uniform float time, asp, ray, rayX, glow, fog, dark, flash, top, bot; uniform vec3 rayC; uniform vec4 wash, edge; varying vec2 vUv;
  float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  ${RAYS}
  void over(inout vec4 c, vec3 rgb, float a){ c.rgb = rgb*a + c.rgb*(1.0-a); c.a = a + c.a*(1.0-a); }
  void main(){ vec4 c = vec4(0.0); vec2 q = vUv; float y = 1.0 - q.y;
    if (fog > 0.0) { float f = n2(vec2(q.x*3.0*asp + time*0.06, q.y*6.0))*0.6 + n2(vec2(q.x*7.0*asp - time*0.05, q.y*13.0))*0.4; over(c, vec3(0.88, 0.92, 0.97), fog * f * smoothstep(0.62, 0.05, q.y) * 0.75); }
    if (wash.a > 0.0) over(c, wash.rgb, wash.a);
    if (dark > 0.0) over(c, vec3(0.01, 0.01, 0.04), dark);
    if (edge.a > 0.0) { vec2 d = (q - 0.5) * vec2(1.0, 0.8); over(c, edge.rgb, edge.a * smoothstep(0.24, 0.62, length(d))); }
    if (top > 0.0) over(c, vec3(0.0), top * mix(0.583 * clamp((0.375 - y) / 0.206, 0.0, 1.0), 1.0, clamp((0.169 - y) / 0.169, 0.0, 1.0) * 1.0));
    over(c, vec3(0.0), bot * clamp(1.0 - q.y/(asp > 1.0 ? 0.4 : 0.27), 0.0, 1.0));
    { vec2 d = (q - vec2(0.5, 0.54)) * vec2(1.0, 0.92); over(c, vec3(0.0), 0.55 * smoothstep(0.42, 0.86, length(d))); }
    float r = ray > 0.0 ? rays(q) * ray : 0.0; float g = glow > 0.0 ? glow * smoothstep(0.62, 0.0, length((q - vec2(0.5, 0.56)) * vec2(1.0, 0.62/max(asp, 0.5)))) : 0.0;
    c.rgb += rayC * (r * 0.42 + g * 0.34);
    float gr = h2(gl_FragCoord.xy + floor(time * 12.0) * 17.0) - 0.5; over(c, vec3(step(0.0, gr)), abs(gr) * 0.075);
    if (flash > 0.0) c.rgb = c.rgb * (1.0 + flash * 1.5) + vec3(0.16, 0.18, 0.24) * flash;
    gl_FragColor = c; }` }));

// Particles: one point cloud; each effect moves its points as a function of time.
const MAXP = 260;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 4), pAtt = new Float32Array(MAXP * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('col', new THREE.BufferAttribute(pCol, 4)); pGeo.setAttribute('att', new THREE.BufferAttribute(pAtt, 3));
const pMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { pr: { value: LOWRES ? 2 / 3 : 1 } },
  vertexShader: 'attribute vec4 col; attribute vec3 att; uniform float pr; varying vec4 vC; varying vec3 vA; void main(){ vC = col; vA = att; gl_Position = vec4(position.xy, 0.0, 1.0); gl_PointSize = att.x * pr; }',
  fragmentShader: `varying vec4 vC; varying vec3 vA; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float c = cos(vA.z), s = sin(vA.z); p = vec2(c*p.x - s*p.y, s*p.x + c*p.y); float a;
    if (vA.y < 0.5) { float r = length(p); a = smoothstep(1.0, 0.0, r); a = a*a*0.55 + smoothstep(0.42, 0.3, r); }            // glowing dot
    else if (vA.y < 1.5) a = smoothstep(1.0, 0.86, length(p * vec2(1.0, 1.9)) + 0.25*p.x);                                     // petal, leaf
    else if (vA.y < 2.5) a = smoothstep(0.09, 0.02, abs(p.x)) * smoothstep(1.0, 0.4, abs(p.y));                                 // rain
    else if (vA.y < 3.5) { float d = abs(p.x)*abs(p.y); a = smoothstep(0.035, 0.0, d) * smoothstep(1.0, 0.1, length(p)); }     // sparkle
    else a = smoothstep(1.0, 0.75, length(p));                                                                                  // snow, soft dot
    gl_FragColor = vec4(vC.rgb, vC.a * min(1.0, a)); }` });
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; const pScene = new THREE.Scene(); pScene.add(points);
const FX = {
  dust: { n: 30, shape: 0, size: [6, 16], rgb: () => [1, 0.94, 0.8], a: 0.5, v: [0.02, 0.03] },
  embers: { n: 38, shape: 0, size: [10, 24], rgb: (r) => [1, 0.45 + r * 0.3, 0.12], a: 0.9, v: [0.03, 0.2] },
  sparkle: { n: 40, shape: 3, size: [16, 44], rgb: (r) => [1, 0.92, 0.55 + r * 0.4], a: 1, v: [0.01, 0.05], tw: 3 },
  petals: { n: 26, shape: 1, size: [24, 46], rgb: (r) => [1, 0.5 + r * 0.25, 0.64 + r * 0.2], a: 0.95, v: [0.05, -0.12], spin: 1.6 },
  leaves: { n: 24, shape: 1, size: [26, 48], rgb: (r) => [0.86 - r * 0.2, 0.5 + r * 0.25, 0.16], a: 0.95, v: [0.09, -0.11], spin: 1.8 },
  rain: { n: 120, shape: 2, size: [90, 130], rgb: () => [0.8, 0.88, 1], a: 0.55, v: [-0.12, -1.5], rot: 0.08 },
  snow: { n: 80, shape: 4, size: [8, 20], rgb: () => [1, 1, 1], a: 0.9, v: [0.03, -0.09], sway: 0.02 },
  stars: { n: 46, shape: 3, size: [10, 26], rgb: () => [1, 1, 1], a: 0.95, v: [0, 0], tw: 2, top: 0.55 },
  fireflies: { n: 26, shape: 0, size: [16, 30], rgb: () => [0.85, 1, 0.45], a: 0.95, v: [0.02, 0.02], tw: 1.4, sway: 0.03 },
};
const WASH = { red: [0.55, 0.02, 0.0, 0.2], blue: [0.05, 0.12, 0.42, 0.3], gold: [1, 0.72, 0.2, 0.12], night: [0.03, 0.05, 0.2, 0.32] };
function drawFx(S, t, T) {
  const u = post.u, fx = S.fx || [], fade = sm(0, 0.8, t);
  u.time.value = T; u.ray.value = fx.includes('rays') ? fade : 0; u.rayX.value = Math.sin(T * 0.05) * 0.15 + 0.1;
  u.glow.value = fx.includes('glow') ? 0.45 + 0.3 * Math.sin(T * 1.95) : 0; u.fog.value = fx.includes('fog') ? fade : 0; u.dark.value = fx.includes('dark') ? 0.34 * fade : 0;
  let fl = 0; if (fx.includes('lightning')) for (const [o, k] of [[0.4, 0.5], [0.55, 0.3], [2.6, 0.5], [2.72, 0.3], [6.1, 0.45]]) if (t >= o && t < o + 0.18) fl = Math.max(fl, k * (1 - (t - o) / 0.18)); u.flash.value = fl;
  const w = Object.keys(WASH).find((k) => fx.includes(k)); u.wash.value.set(...(w ? WASH[w] : [0, 0, 0, 0])); u.wash.value.w *= fade;
  const heart = fx.includes('pulse') ? 0.5 * (0.5 + 0.5 * Math.sin(T * 9)) : 0; u.edge.value.set(0.47, 0, 0, heart);
  renderer.render(post.s, flatCam);
  let n = 0;
  for (const name of fx) {
    const F = FX[name]; if (!F) continue;
    for (let k = 0; k < F.n && n < MAXP; k++, n++) {
      const r1 = hash(k * 3.1 + F.n), r2 = hash(k * 7.7 + F.n * 2), r3 = hash(k * 11.3 + 5), r4 = hash(k * 5.9 + 9);
      let x = r1 + F.v[0] * T * (0.5 + r3) * (name === 'dust' || name === 'sparkle' || name === 'embers' ? (r4 > 0.5 ? 1 : -1) : 1) + Math.sin(T * (0.8 + r3) + k) * (F.sway || 0.012), y = r2 + F.v[1] * T * (0.6 + r4 * 0.8);
      x = ((x % 1.1) + 1.1) % 1.1 - 0.05; y = ((y % 1.1) + 1.1) % 1.1 - 0.05; if (F.top) y = 1 - r2 * F.top;
      const tw = F.tw ? Math.pow(0.5 + 0.5 * Math.sin(T * F.tw * (0.7 + r3) + k * 2.1), 1.6) : 1;
      pPos.set([x * 2 - 1, y * 2 - 1, 0], n * 3); pCol.set([...F.rgb(r3), F.a * fade * tw * (0.55 + 0.45 * r4)], n * 4);
      pAtt.set([(F.size[0] + (F.size[1] - F.size[0]) * r3) * U, F.shape, F.rot ?? (F.spin ? T * F.spin * (r1 - 0.5) * 2 + k : 0)], n * 3);
    }
  }
  if (n) { pGeo.setDrawRange(0, n); for (const a of ['position', 'col', 'att']) pGeo.attributes[a].needsUpdate = true; renderer.render(pScene, flatCam); }
}

// ---------- seek ----------
const drops = {};
function drawBackdrop(key, sh, zoomK, alpha, shake) {
  const u = back.u; u.map.value = drops[key].level(sh.blur || 0); u.zoom.value = (sh.bg || 1) * zoomK * (shake ? 1.04 : 1); u.org.value.set(sh.bgx ?? 0.5, 0.45); u.off.value.set(shake ? shake[0] * 0.05 : 0, shake ? shake[1] * 0.05 : 0); u.alpha.value = alpha;
  renderer.render(back.s, flatCam);
}
const v4 = new THREE.Vector3();
function seek(i, localMs) {
  const S = SPEC.scenes[i];
  if (!S) return null;
  const t = localMs / 1000, T = S.start + t;
  for (const [id, R] of Object.entries(C)) { const on = S.chars.includes(id); R.root.visible = on; R.blob.visible = on; }
  // Two passes: the first settles where everyone stands, so listeners can look at the speaker.
  for (let pass = 0; pass < 2; pass++) for (const id of S.chars) if (C[id]) poseChar(C[id], S, t, T);
  const sh = at(S.cam, t) || S.cam[0], nx = S.cam[S.cam.indexOf(sh) + 1], end = nx ? nx.t : S.dur, k = sm(sh.t, end, t);
  const mv = (a, b) => (b ? a.map((v, q) => lerp(v, b[q], k)) : a);
  const p = mv(sh.pos, sh.pos2), l = mv(sh.look, sh.look2);
  let shake = null; if (sh.shake && t - sh.t < 0.8) { const a = (0.8 - (t - sh.t)) * 0.05 * sh.shake; shake = [Math.sin(T * 90) * a, Math.cos(T * 77) * a]; }
  cam.position.set(p[0] + (shake ? shake[0] : 0), p[1] + (shake ? shake[1] : 0), p[2]); cam.fov = sh.fov || 32; cam.updateProjectionMatrix(); cam.lookAt(l[0], l[1], l[2]); cam.updateMatrixWorld();
  const L = S.light || DAY; hemi.color.setHex(L[0]); key.color.setHex(L[1]); key.intensity = L[2]; rim.color.setHex(L[3]);
  const drift = 1.02 + 0.045 * Math.min(1, t / Math.max(6, S.dur));
  renderer.setRenderTarget(null); renderer.clear(true, true, true);
  // A new place fades in over the old one.
  const fade = S.from ? sm(0, 0.45, t) : 1;
  if (fade < 1) drawBackdrop(S.from, sh, 1.065, 1, shake);
  drawBackdrop(S.backdrop, sh, drift, fade, shake);
  renderer.clearDepth();
  renderer.render(scene, cam);
  renderer.clearDepth();
  drawFx(S, t, T);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px1);   // wait for the GPU
  const heads = {};
  for (const id of S.chars) if (C[id]) { C[id].head.getWorldPosition(v4).project(cam); heads[id] = { x: (v4.x + 1) * 50, y: (1 - v4.y) / 2 * H, onScreen: v4.z < 1 && Math.abs(v4.x) <= 1.02 && Math.abs(v4.y) <= 1.02 }; }
  return heads;
}

// ---------- fast capture: the HTML text layer drawn over the frame ----------
const ovTex = new THREE.Texture(); ovTex.flipY = false; ovTex.colorSpace = THREE.NoColorSpace; ovTex.generateMipmaps = false; ovTex.minFilter = ovTex.magFilter = THREE.LinearFilter;
const ov = quad(new THREE.ShaderMaterial({ vertexShader: VERT, depthTest: false, depthWrite: false, transparent: true, uniforms: { map: { value: ovTex } }, fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vec2(vUv.x, 1.0 - vUv.y)); }' }));
let ovImage = null;
/** bars: progress-bar fills (this style shows none, but the runtime passes them for every 3D world). */
function composite(bitmap, bars, q) {
  if (bitmap) { if (bitmap !== ovImage) { ovTex.image = bitmap; ovTex.needsUpdate = true; ovImage = bitmap; } renderer.render(ov.s, flatCam); }
  for (const b of bars) if (b.w > 0) { renderer.setScissorTest(true); renderer.setScissor(b.x, H - b.y - b.h, b.w, b.h); renderer.setClearColor(b.color, 1); renderer.clear(true, false, false); renderer.setScissorTest(false); renderer.setClearColor(0x000000, 0); }
  return renderer.domElement.toDataURL('image/jpeg', q).slice(23);
}

(async () => {
  try {
    for (const b of SPEC.backdrops) drops[b.key] = await makeBackdrop(b);
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    const plan = (i) => { const S = SPEC.scenes[i]; return S ? S.cam.map((c, k) => ({ type: c.type, start: c.t, end: S.cam[k + 1]?.t ?? S.dur, subject: c.see.length === 1 ? c.see[0] : null, see: c.see, reaction: !!c.reaction })) : null; };
    window.__world3d = { C, cam, scene, THREE, SPEC };
    window.__worldResolve({ seek, plan, composite: LOWRES ? null : composite, renderer: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown', scenes: Object.keys(SPEC.scenes).length });
  } catch (e) { window.__worldReject(e); }
})();
