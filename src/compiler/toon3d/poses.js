// Poses of the 3D Cartoon figures (plan 20): pure functions of time that set joint angles.
// The names are listed in src/toon/schema.mjs (TOON_POSES); a test keeps the two lists equal.
export const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------------- poses ---------------- */
// pose: { sp:[x,y,z], hd:[x,y,z], arm:{L:[shx,shy,shz,el],...}, leg:{L:[th,kn,thz],R:[..]}, y, lie, wing:[open, flap] }
export function basePose(R, t, id) {
  const ph = hash(id.length * 3.7 + id.charCodeAt(0));
  const br = Math.sin(t * 1.9 + ph * 6) * 0.025;
  if (R.sp.statue) return { sp: [0, 0, 0], hd: [0, 0, 0], arm: { L: [-0.05, 0, 0.13, -0.25], R: [-0.05, 0, -0.13, -0.25] }, leg: { L: [0, 0, 0], R: [0, 0, 0] }, y: 0, lie: 0, wing: [0, 0] };
  const P = { sp: [br, Math.sin(t * 0.7 + ph) * 0.04, Math.sin(t * 0.9 + ph * 3) * 0.02], hd: [Math.sin(t * 1.1 + ph) * 0.03, Math.sin(t * 0.6 + ph * 2) * 0.08, Math.sin(t * 0.8) * 0.02],
    arm: { L: [-0.05, 0, 0.13, -0.25], R: [-0.05, 0, -0.13, -0.25] }, leg: { L: [0, 0, 0], R: [0, 0, 0] }, y: 0, lie: 0, wing: [0, 0] };
  if (R.sp.arms === 4) { P.arm.L2 = [-0.6, 0.2, 0.95, -1.5]; P.arm.R2 = [-0.6, -0.2, -0.95, -1.5]; }
  if (R.sp.female) { P.arm.L = [-0.05, 0, 0.08, -0.35]; P.arm.R = [-0.05, 0, -0.08, -0.35]; }
  if (R.sp.old) { P.sp[0] += 0.16; P.hd[0] -= 0.1; }
  if (R.sp.bent) { P.sp[0] += 0.22; P.sp[2] += 0.18; P.hd[2] -= 0.22; P.hd[0] -= 0.12; P.leg.L = [-0.25, 0.45, 0]; P.leg.R = [0.15, 0.1, 0]; P.y -= 0.05; P.arm.L = [-0.2, 0, 0.5, -0.9]; }
  if (R.sp.holdL) P.arm.L = R.sp.holdL.slice();
  if (R.sp.holdR) P.arm.R = R.sp.holdR.slice();
  return P;
}
export const POSES = {
  talk: (t, P) => { const k = Math.sin(t * 4.2), k2 = Math.sin(t * 2.3 + 1);
    P.arm.R = [-0.75 + k2 * 0.12, -0.3, -0.35 + k * 0.08, -1.25 + k * 0.2]; P.arm.L = [-0.25, 0, 0.2 + k2 * 0.05, -0.6]; P.hd[0] += Math.sin(t * 5) * 0.05; P.hd[1] += Math.sin(t * 1.7) * 0.1; },
  talk2: (t, P) => { const k = Math.sin(t * 3.6), k2 = Math.sin(t * 2.1 + 2);
    P.arm.L = [-0.8 + k2 * 0.12, 0.3, 0.4 - k * 0.08, -1.2 + k * 0.2]; P.arm.R = [-0.7 - k * 0.1, -0.3, -0.45, -1.1 - k2 * 0.15]; P.hd[0] += Math.sin(t * 4.4) * 0.05; P.hd[2] += Math.sin(t * 1.3) * 0.05; },
  point: (t, P) => { P.arm.R = [-1.45, -0.1, -0.15, -0.1]; P.sp[1] -= 0.1; },
  namaste: (t, P) => { P.arm.L = [-0.55, -0.6, -0.3, -1.85]; P.arm.R = [-0.55, 0.6, 0.3, -1.85]; P.hd[0] += 0.08; },
  bow: (t, P) => { P.arm.L = [-0.75, 0, -0.42, -1.75]; P.arm.R = [-0.75, 0, 0.42, -1.75]; P.sp[0] += 0.45; P.hd[0] += 0.2; },
  bless: (t, P) => { P.arm.R = [-0.35, -0.2, -0.45, -2.1]; P.hd[0] += 0.04; },
  shock: (t, P) => { const k = Math.sin(t * 9) * 0.04; P.arm.L = [-0.6, 0, 0.9 + k, -0.9]; P.arm.R = [-0.6, 0, -0.9 - k, -0.9]; P.sp[0] -= 0.12; P.hd[0] -= 0.15; },
  angry: (t, P) => { const k = Math.sin(t * 6) * 0.1; P.arm.R = [-1.3 + k, -0.15, -0.2, -0.2]; P.arm.L = [-0.2, 0, 0.35, -1.6]; P.sp[0] += 0.12; P.hd[0] -= 0.05; },
  curse: (t, P) => { const k = Math.sin(t * 7) * 0.08; P.arm.R = [-1.75 + k, -0.1, -0.25, -0.15]; P.arm.L = [-0.3, 0, 0.5, -1.2]; P.sp[0] += 0.16; P.hd[0] -= 0.12; },
  laugh: (t, P) => { const k = Math.sin(t * 11); P.sp[0] -= 0.12 + k * 0.04; P.hd[0] -= 0.25 + k * 0.05; P.arm.L = [-0.2, 0, 0.5, -1.3]; P.arm.R = [-0.2, 0, -0.5, -1.3]; P.mouthBias = 0.6 + k * 0.3; },
  proud: (t, P) => { P.sp[0] -= 0.1; P.hd[0] -= 0.12; P.arm.L = [-0.1, 0, 0.55, -1.9]; P.arm.R = [-0.1, 0, -0.55, -1.9]; },
  think: (t, P) => { P.arm.R = [-0.9, -0.2, -0.05, -2.3]; P.arm.L = [-0.4, 0, -0.3, -1.4]; P.hd[2] += 0.12; P.hd[0] += 0.06; },
  cry: (t, P) => { P.arm.L = [-0.9, 0, -0.15, -2.2]; P.arm.R = [-0.9, 0, 0.15, -2.2]; P.hd[0] += 0.3; P.sp[0] += 0.15 + Math.sin(t * 7) * 0.03; },
  sad: (t, P) => { P.hd[0] += 0.28; P.sp[0] += 0.12; P.arm.L = [-0.1, 0, 0.05, -0.3]; P.arm.R = [-0.1, 0, -0.05, -0.3]; },
  plead: (t, P) => { const k = Math.sin(t * 5) * 0.06; P.arm.L = [-1.0 + k, 0, -0.35, -1.3]; P.arm.R = [-1.0 + k, 0, 0.35, -1.3]; P.sp[0] += 0.18; P.hd[0] -= 0.12; },
  veena: (t, P) => { const k = Math.sin(t * 6) * 0.08; P.arm.L = [-0.5, 0.3, 0.1, -1.6]; P.arm.R = [-0.55, 0, -0.1, -1.0 + k]; },
  fly: (t, P) => { P.y = 0.25 + Math.sin(t * 2) * 0.05; P.leg.L = [-0.3, 0.5, 0]; P.leg.R = [-0.1, 0.3, 0]; P.wing = [1, 0.55]; },
  float: (t, P) => { P.y = 0.18 + Math.sin(t * 1.6) * 0.04; },
  kneel: (t, P) => { P.y = -0.33; P.leg.L = [-1.5, 1.55, 0]; P.leg.R = [-0.2, 1.75, 0]; P.arm.L = [-0.55, 0, -0.42, -1.85]; P.arm.R = [-0.55, 0, 0.42, -1.85]; },
  kneel1: (t, P) => { P.y = -0.33; P.leg.L = [-1.5, 1.55, 0]; P.leg.R = [-0.2, 1.75, 0]; },
  sit: (t, P) => { P.y = -0.6; P.leg.L = [-1.45, 2.5, 0.55]; P.leg.R = [-1.45, 2.5, -0.55]; P.arm.L = [-0.45, 0, -0.1, -0.9]; P.arm.R = [-0.45, 0, 0.1, -0.9]; P.sp[0] = 0.02; },
  tapas: (t, P) => { P.y = -0.6; P.leg.L = [-1.45, 2.5, 0.55]; P.leg.R = [-1.45, 2.5, -0.55]; P.arm.L = [-0.55, 0, -0.42, -1.85]; P.arm.R = [-0.55, 0, 0.42, -1.85]; P.sp = [0, 0, 0]; P.hd = [0.08, 0, 0]; P.eyesClosed = 1; },
  sleep: (t, P) => { P.lie = 1; P.eyesClosed = 1; P.arm.L = [-0.3, 0, 0.3, -1.2]; P.arm.R = [-0.1, 0, -0.2, -0.4]; P.leg.L = [-0.25, 0.4, 0]; P.sp[0] = Math.sin(t * 1.2) * 0.04; P.snore = 1; },
  dying: (t, P) => { P.lie = 1; P.arm.L = [-0.5, 0, 0.4, -0.8]; P.arm.R = [-0.9, 0, -0.2, -0.3]; P.hd[0] += 0.1; P.wing = [0.55, 0]; P.limp = 1; },
  dead: (t, P) => { P.lie = 1; P.eyesClosed = 1; P.wing = [0.5, 0]; P.limp = 1; P.sp = [0, 0, 0]; P.hd = [0, 0, 0]; },
  fight: (t, P) => { const k = Math.sin(t * 8), c = Math.cos(t * 8); P.arm.R = [-1.4 - k * 0.3, -0.1, -0.2, -0.2 - Math.max(0, c) * 1.2]; P.arm.L = [-1.0 + k * 0.3, 0, 0.3, -1.2 + Math.max(0, -c) * 1.0]; P.sp[0] += 0.18; P.sp[1] += k * 0.12; P.leg.L = [-0.35, 0.3, 0]; P.leg.R = [0.3, 0.1, 0]; P.y -= 0.04; P.wing = [1, 0.9]; },
  oath: (t, P) => { P.arm.R = [-2.9, 0, -0.15, -0.15]; P.sp[0] -= 0.08; P.hd[0] -= 0.15; },
  give: (t, P) => { P.arm.L = [-1.15, 0, -0.25, -0.5]; P.arm.R = [-1.15, 0, 0.25, -0.5]; P.sp[0] += 0.08; },
  hug: (t, P) => { P.arm.L = [-1.2, 0, -0.55, -1.1]; P.arm.R = [-1.2, 0, 0.55, -1.1]; P.sp[0] += 0.1; },
  fear: (t, P) => { const k = Math.sin(t * 14) * 0.02; P.arm.L = [-1.2, 0, -0.3, -1.9]; P.arm.R = [-1.2, 0, 0.3, -1.9]; P.sp[0] += 0.25 + k; P.hd[0] += 0.15; P.y -= 0.05; },
  fall: (t, P) => { P.y = -0.33; P.leg.L = [-1.5, 1.55, 0]; P.leg.R = [-0.2, 1.75, 0]; P.arm.R = [-0.9, 0, -0.2, -0.2]; P.arm.L = [-0.4, 0, 0.3, -0.5]; P.sp[0] += 0.4; P.hd[0] -= 0.25; },
  hold: (t, P) => { P.arm.L = [-0.95, 0, -0.35, -1.1]; P.arm.R = [-0.95, 0, 0.35, -1.1]; P.hd[0] += 0.18; },
  wave: (t, P) => { P.arm.R = [-2.5, 0, -0.4, -0.6 + Math.sin(t * 8) * 0.35]; },
  stop: (t, P) => { P.arm.R = [-1.5, -0.2, -0.1, -1.4]; P.sp[0] -= 0.05; },
  flute: (t, P) => { P.arm.L = [-1.1, 0.5, -0.5, -1.7]; P.arm.R = [-1.0, -0.2, 0.6, -1.9]; P.hd[2] += 0.12; },
  // Poses for stories of any era.
  cheer: (t, P) => { const k = Math.sin(t * 9); P.arm.L = [-0.4, 0, 2.55 + k * 0.12, -0.35]; P.arm.R = [-0.4, 0, -2.55 - k * 0.12, -0.35]; P.y = Math.abs(Math.sin(t * 4.5)) * 0.09; P.sp[0] -= 0.06; P.hd[0] -= 0.12; P.wing = [1, 0.7]; },
  jump: (t, P) => { const k = Math.abs(Math.sin(t * 4)); P.y = k * 0.3; P.arm.L = [-0.5, 0, 1.2 + k * 0.9, -0.4]; P.arm.R = [-0.5, 0, -1.2 - k * 0.9, -0.4]; P.leg.L = [-0.5 * k, 0.9 * k, 0.1]; P.leg.R = [-0.2 * k, 0.7 * k, -0.1]; P.wing = [1, 0.7]; },
  dance: (t, P) => { const k = Math.sin(t * 5), k2 = Math.sin(t * 2.5); P.arm.L = [-0.6, 0, 1.5 + k * 0.8, -0.9]; P.arm.R = [-0.6, 0, -1.5 + k * 0.8, -0.9]; P.sp[2] += k * 0.12; P.sp[1] += k2 * 0.3; P.hd[2] -= k * 0.14; P.leg.L = [-0.35 * Math.max(0, k), 0.7 * Math.max(0, k), 0.1]; P.leg.R = [-0.35 * Math.max(0, -k), 0.7 * Math.max(0, -k), -0.1]; P.y += Math.abs(k) * 0.04; P.wing = [1, 0.5]; },
  clap: (t, P) => { const k = Math.sin(t * 13) * 0.16; P.arm.L = [-0.9, 0, -0.18 + k, -1.35]; P.arm.R = [-0.9, 0, 0.18 - k, -1.35]; P.hd[0] -= 0.05; },
  read: (t, P) => { P.arm.L = [-0.8, 0, -0.28, -1.35]; P.arm.R = [-0.8, 0, 0.28, -1.35]; P.hd[0] += 0.26; P.hd[1] = Math.sin(t * 1.3) * 0.12; },
  shrug: (t, P) => { P.arm.L = [-0.35, 0, 0.55, -1.75]; P.arm.R = [-0.35, 0, -0.55, -1.75]; P.hd[2] += 0.16; P.sp[0] -= 0.04; },
  look: (t, P) => { P.arm.R = [-1.15, -0.1, 0.05, -2.25]; P.hd[1] += Math.sin(t * 1.4) * 0.5; P.sp[1] += Math.sin(t * 1.4) * 0.15; },
  work: (t, P) => { const k = Math.sin(t * 7); P.arm.L = [-0.85 + k * 0.1, 0, -0.1, -1.0]; P.arm.R = [-0.85 - k * 0.1, 0, 0.1, -1.0]; P.sp[0] += 0.2; P.hd[0] += 0.14; },
  eat: (t, P) => { const k = 0.5 + 0.5 * Math.sin(t * 3); P.arm.R = [-0.9 - k * 0.25, -0.1, 0.15, -1.6 - k * 0.6]; P.arm.L = [-0.6, 0, -0.2, -1.2]; P.hd[0] += 0.1; },
  phone: (t, P) => { P.arm.L = [-0.75, 0, -0.15, -1.75]; P.arm.R = [-0.6, 0, 0.1, -1.5]; P.hd[0] += 0.24; },
  aim: (t, P) => { P.arm.L = [-1.55, 0.2, 0.1, -0.05]; P.arm.R = [-1.55, -0.4, -0.2, -2.0]; P.sp[1] += 0.5; },
};
