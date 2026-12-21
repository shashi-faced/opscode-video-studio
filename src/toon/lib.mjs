// "3D Cartoon" style (plan 20): character sheets. A cast entry ({ kind, color, toon: {...} }) becomes the engine spec
// that src/compiler/toon3d/figures.js builds. Every kind has a complete costume, so a storyboard only says what differs.
import { KIND_INFO } from '../compiler/characters.mjs';

const GOLD = 0xf2b533, FAIR = 0xf2c29a, WHEAT = 0xe0a878, DUSK = 0xc08860, DARK = 0x8a5a3a, GREY = 0xf2f0ea, INK = 0x1a1008;
const SKIN = { light: FAIR, medium: WHEAT, tan: DUSK, dark: DARK };
const saree = (c, blouse, more = {}) => ({ female: true, skin: 0xf4c8a0, dhoti: c, hem: GOLD, top: 'blouse', topColor: blouse, pallu: c, hair: 'female', tilak: 'dot', ...more });
const royal = { skin: 0xf0c090, crown: 'kirita', dhotiLen: 'ankle', jewel: ['necklace'], hair: 'long' };
const modern = { earring: false, blush: true };
const beast = (head, fur, muzzle, more = {}) => ({ head, fur, skin: fur, muzzle, hair: 'none', earring: false, blush: false, armband: false, bangle: null, dhoti: fur, hem: fur, sash: fur, ...more });
const quad = (head, fur, muzzle, more = {}) => ({ kind: 'quad', head, fur, muzzle, hair: 'none', ...more });
const bird = (more) => ({ kind: 'bird', scale: 0.6, hover: 0.8, ...more });

/** One full costume per cast kind. */
export const SHEETS = {
  boy: { ...modern, child: true, scale: 0.78, skin: WHEAT, hair: 'spiky', bottom: 'shorts', dhoti: 0x3a5a8a, top: 'tshirt', topColor: 0xe8752a, shoes: 0xf4f0e8 },
  girl: { ...modern, child: true, female: true, scale: 0.77, skin: 0xe8b890, hair: 'braids', bottom: 'dress', dhoti: 0xe0507a, top: 'dress', topColor: 0xe0507a, trim: 0xfff0d0, shoes: 0x7a2a4a },
  man: { ...modern, skin: WHEAT, hair: 'short', bottom: 'pants', dhoti: 0x39455c, top: 'shirt', topColor: 0x4a86b8, shoes: 0x3a2618 },
  woman: { ...modern, female: true, skin: 0xe8b890, hair: 'female_long', bottom: 'pants', dhoti: 0xf0e6d0, top: 'kurta', topColor: 0x9a3a7a, uttariya: 0xf0b840, shoes: 0x8a4a2a, tilak: 'dot', earring: true },
  grandpa: { skin: 0xe0b088, old: true, hair: 'bald', hairColor: GREY, mustache: GREY, glasses: true, top: 'kurta', topColor: 0xf4ecda, dhoti: 0xf6f2e8, dhotiLen: 'ankle', hem: 0xc8a060, armband: false, bangle: 0x8a5a2a, props: { R: 'staff' }, earring: false, emo: 'happy' },
  grandma: saree(0xf2ead8, 0xa04a5a, { hem: 0xc03a3a, old: true, hairColor: GREY, glasses: true, emo: 'happy', skin: 0xe0b088 }),
  rabbit: beast('rabbit', 0xf2ece2, 0xfffaf2, { scale: 0.62, child: true, tail: 'short', bottom: 'shorts', dhoti: 0x4a86b8, emo: 'happy' }), cat: beast('cat', 0xf0a050, 0xfff0dc, { scale: 0.66, child: true, tail: 'long', bottom: 'shorts', dhoti: 0x7a4fb0, emo: 'happy' }),
  dog: beast('dog', 0xc58b4f, 0xf3dcc0, { scale: 0.72, child: true, tail: 'curl', bottom: 'shorts', dhoti: 0x3f8f6a, emo: 'happy' }), bear: beast('bear', 0x7a4e30, 0xd8b890, { scale: 1.15, belly: 1.2, handColor: 0x4a3020, tail: 'short' }),
  panda: beast('panda', 0xf6f4f0, 0xffffff, { scale: 0.82, belly: 1.2, sleeve: 0x1d1d22, forearm: 0x1d1d22, handColor: 0x1d1d22, feet: 0x1d1d22, legs: 0x1d1d22, tail: 'short', emo: 'happy' }), fox: beast('fox', 0xe87a30, 0xfff4e6, { scale: 0.85, tail: 'bushy', tailTip: 0xfff4e6, bottom: 'pants', dhoti: 0x4a3a30, top: 'jacket', topColor: 0x2f6a5a, inner: 0xfff4e6 }),
  elephant: beast('elephant', 0x9aa5b1, 0xc9d1da, { scale: 1.2, belly: 1.6, tail: 'thin' }), lion: beast('lion', 0xe8a84a, 0xfbe3b6, { scale: 1.1, tail: 'long', tailTip: 0x8a4a20, jewel: [], sash: 0xb02a2a, emo: 'proud' }), mouse: beast('mouse', 0xa7a9b4, 0xe8e4e4, { scale: 0.48, child: true, tail: 'thin', bottom: 'shorts', dhoti: 0xc0504a, emo: 'happy' }),
  owl: bird({ feather: 0x8d6b4f, tip: 0x5a4030, chest: 0xf1e3c8, ruff: 0xd8c0a0, neck: 0xb89470, capColor: 0x7a5a40, beak: 0xe0a030, beakLen: 0.35, hook: false }),
  robot: { ...modern, head: 'robot', skin: 0x9fb4c8, fur: 0x9fb4c8, hair: 'none', blush: false, bottom: 'pants', dhoti: 0x6f8296, top: 'tshirt', topColor: 0xb8c8d8, forearm: 0x6f8296, handColor: 0x5b6b7c, shoes: 0x4a5866, sash: 0x3f9ad8 },
  // People of the old stories, and the gods in their traditional forms.
  king: { ...royal, mustache: true, top: 'armor', dhoti: 0xc02020, uttariya: 0xf0c040, scale: 1.05, emo: 'proud' }, queen: saree(0xb02040, 0x701828, { crown: 'mukut', hair: 'female_long', jewel: ['necklace', 'pearls'] }),
  prince: { ...royal, crown: 'band', dhoti: 0xf6f2e8, uttariya: 0x2f8a5a, props: { L: 'bow' } }, princess: saree(0xf07aa0, 0xd03070, { crown: 'band', hair: 'female_long', jewel: ['necklace', 'pearls'], emo: 'happy' }),
  rishi: { skin: 0xe8b890, hair: 'sagebun', hairColor: GREY, beard: GREY, beardLen: 1.5, dhoti: 0xe07a20, uttariya: 0xf09a30, jewel: ['rudraksha', 'janeu'], tilak: 'ash', props: { R: 'staff' } }, rishika: saree(0xe08020, 0xb04010, { hem: 0xa02010, hair: 'sagebun', hairColor: GREY, jewel: ['rudraksha'] }),
  soldier: { skin: DUSK, crown: 'turban', turban: 0xb02020, gem: false, top: 'armor', armorColor: 0xa0a0b0, mustache: true, dhoti: 0xd0c0a0, props: { R: 'spear' }, scale: 1.05 }, villager: { skin: 0xb07850, crown: 'turban', turban: 0xe08020, gem: false, mustache: true, dhoti: 0xe8dcc0, hem: 0xa03a2a, uttariya: 0x3f8a5a, armband: false },
  'village-woman': saree(0x2f8a6a, 0xc04a30, { skin: 0xd09868, hem: 0xf0c040, anklet: true }), 'young-rishi': { child: true, scale: 0.78, skin: 0xd8a070, hair: 'shikha', dhoti: 0xe07a20, uttariya: 0xf09a30, jewel: ['rudraksha', 'janeu'], tilak: 'ash', emo: 'happy' },
  ram: { ...royal, skin: 0x4a7ad0, dhoti: 0xf6c02a, uttariya: 0xe8602a, tilak: 'vaishnav', props: { L: 'bow' }, halo: true, scale: 1.05 }, sita: saree(0xf0c020, 0xc02030, { hem: 0xc02020, hair: 'female_long', jewel: ['necklace'], anklet: true, crown: 'band' }),
  lakshman: { ...royal, dhoti: 0x3f9a5a, uttariya: 0xf0c040, tilak: 'vaishnav', props: { L: 'bow' } }, bharat: { ...royal, dhoti: 0xf6c02a, uttariya: 0xc03030, tilak: 'vaishnav' },
  hanuman: { head: 'monkey', fur: 0xd8843a, skin: 0xe0984e, muzzle: 0xf0c090, hair: 'none', crown: 'kirita', dhoti: 0xc02a20, uttariya: 0xf0c040, jewel: ['necklace', 'janeu'], props: { R: 'gada' }, tail: 'curl', scale: 1.1 },
  krishna: { ...royal, skin: 0x3f6fc0, peacock: true, dhoti: 0xf6c020, uttariya: 0xf08020, jewel: ['necklace', 'garland'], props: { R: 'flute' }, tilak: 'vaishnav', emo: 'happy' }, radha: saree(0xe85a90, 0x3a5ab0, { hair: 'female_long', crown: 'band', jewel: ['necklace'], emo: 'happy' }),
  shiva: { skin: 0x9bb8d4, hair: 'jata', tiger: true, jewel: ['rudraksha', 'snake'], tilak: 'shaiva', props: { L: 'trishul' }, scale: 1.08 }, parvati: saree(0xc02838, 0x2a7a4a, { crown: 'mukut', hair: 'female_long', jewel: ['necklace'], halo: true }),
  ganesha: { head: 'elephant', fur: 0xe8955a, skin: 0xe8955a, hair: 'none', earring: false, crown: 'kirita', belly: 2, arms: 4, dhoti: 0xf0c040, dhotiLen: 'ankle', uttariya: 0xc02a2a, jewel: ['necklace', 'janeu'], props: { L2: 'axe', R2: 'lotus' }, halo: true, emo: 'happy' },
  durga: saree(0xc8202c, 0x8a1420, { crown: 'mukut', hair: 'female_long', jewel: ['necklace'], arms: 4, props: { R: 'trishul', R2: 'sword', L2: 'chakra' }, halo: true }), vishnu: { ...royal, skin: 0x3a6fc4, arms: 4, halo: true, dhoti: 0xf6c02a, drape: true, uttariya: 0xe8602a, jewel: ['necklace', 'janeu'], props: { R2: 'chakra', L2: 'shankh', L: 'gada' }, scale: 1.1, emo: 'happy', tilak: 'vaishnav' },
  lakshmi: saree(0xe0405a, 0xb01838, { crown: 'mukut', hair: 'female_long', jewel: ['necklace', 'pearls'], arms: 4, props: { R2: 'lotus', L2: 'lotus' }, halo: true, emo: 'happy' }), brahma: { skin: 0xf0b47c, faces: 4, beard: 0xf4f0e8, beardLen: 1.35, hair: 'none', crown: 'kirita', dhoti: 0xc0302a, dhotiLen: 'ankle', drape: true, uttariya: 0xf0a020, jewel: ['necklace', 'janeu'], arms: 4, props: { L2: 'book', R2: 'lotus', L: 'kamandal' }, halo: true, scale: 1.05 },
  shani: { skin: 0x3a4668, crown: 'mukut', dhoti: 0x1a2a7a, uttariya: 0x4a5ab0, jewel: ['necklace'], props: { R: 'staff' }, halo: 0x8090c0, scale: 1.05 }, surya: { ...royal, skin: 0xf4b860, dhoti: 0xe87a20, uttariya: 0xc02a20, halo: 0xffb030, emo: 'proud' }, indra: { ...royal, top: 'armor', dhoti: 0xd04a20, uttariya: 0x3070d0, props: { R: 'vajra' }, mustache: true, scale: 1.05 },
  narada: { skin: 0xf0af84, hair: 'shikha', dhoti: 0xf08a24, uttariya: 0xf0c040, jewel: ['rudraksha', 'janeu'], tilak: 'vaishnav', bodyProp: { type: 'veena', pos: [0, 0.16, 0.2], rot: [0.15, 0, -0.62] }, holdL: [-0.75, 0, -0.5, -1.0], emo: 'happy' },
  ravana: { skin: 0xd09a70, heads: 10, crown: 'mukut', mustache: 0x1a0e08, top: 'armor', dhoti: 0x6a1a2a, jewel: ['necklace'], props: { R: 'sword' }, scale: 1.12, emo: 'angry', sash: 0xc02020 }, asura: { skin: 0x7a5a48, tusks: true, crown: 'band', hair: 'long', top: 'armor', armorColor: 0x8a8a98, dhoti: 0x5a1a1a, mustache: true, props: { R: 'gada' }, scale: 1.25, belly: 1, emo: 'angry' },
  vanara: { head: 'monkey', fur: 0x8a5a30, skin: 0xa06a3c, muzzle: 0xe6b48c, hair: 'none', dhoti: 0x3f8a4a, tail: 'curl', scale: 0.92 },
  deer: quad('deer', 0xb8793e, 0xf3dfc0, { scale: 0.85, belly: 0xf3dfc0, spots: 0xf3e2c4, tail: 'short', horns: true }), cow: quad('cow', 0xf2ece2, 0xeabfae, { spots: 0x8a5230, hornColor: 0x8a7a68 }), horse: quad('horse', 0x8a5230, 0x9a6440, { scale: 1.12, maneColor: 0x2e1a10, saddle: 0xa3202c }),
  peacock: bird({ scale: 0.72, feather: 0x1f5fae, tip: 0x1f8a6a, chest: 0x2a7ad0, ruff: 0x2a7ad0, neck: 0x2a6ac8, capColor: 0x1f5fae, beak: 0xd8b060, beakLen: 0.6, hook: false, fan: true }), parrot: bird({ scale: 0.42, feather: 0x3f9f45, tip: 0x2a7a50, chest: 0x7ac052, ruff: 0xd8404a, neck: 0x55b04a, capColor: 0x3f9f45, beak: 0xe04038, beakLen: 0.4 }), swan: bird({ scale: 0.7, feather: 0xf6f4ee, tip: 0xe6e2d8, chest: 0xffffff, ruff: 0xffffff, neck: 0xf6f4ee, capColor: 0xffffff, beak: 0xf08a30, beakLen: 0.8, hook: false, browColor: 0x9a948a }),
  fish: { kind: 'fish', fur: 0xf08a3a, muzzle: 0xffe0b0, scale: 0.7, emo: 'happy' }, snake: { kind: 'snake', fur: 0x3f8a55, muzzle: 0xe9e2a8, scale: 0.8 },
};

const HAIR = { short: undefined, 'very-long': 'female_long', 'flower-bun': 'female', 'sage-bun': 'sagebun', 'matted-locks': 'jata', tuft: 'shikha' };
const JEWEL = { beads: 'rudraksha', 'sacred-thread': 'janeu' };
const CROWN = { crown: 'kirita', coronet: 'mukut', headband: 'band', turban: 'turban', 'moon-crown': 'crescent' };
const int = (v) => (typeof v === 'string' ? parseInt(v.replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16) : v);
const dim = (c, k) => [16, 8, 0].reduce((n, s) => n | (Math.min(255, Math.round(((c >> s) & 255) * k)) << s), 0);

/** Cast entry -> engine spec for makeChar(). */
export function toSpec(c) {
  const t = c.toon || {}, info = KIND_INFO[c.kind] || {}, base = structuredClone(SHEETS[c.kind] || (info.gender === 'f' ? SHEETS.woman : SHEETS.man));
  let s = base;
  // An animal head on a person's body, or an animal on four legs.
  if (t.animal && t.animal !== s.head) {
    const src = SHEETS[t.animal === 'monkey' ? 'vanara' : t.animal], fur = int(t.fur) ?? src?.fur ?? { tiger: 0xe8922e, wolf: 0x7f8790, goat: 0xd8cbb4, pig: 0xf0a8a8, frog: 0x5aa648 }[t.animal] ?? 0xa9743f;
    s = src && !src.kind ? structuredClone(src) : beast(t.animal, fur, src?.muzzle ?? 0xf3e2cc, { scale: s.scale || 0.9, child: s.child });
  }
  const four = t.legs === 'four' || (s.kind === 'quad' && t.legs !== 'two');
  if (four && s.kind !== 'quad') s = quad(s.head && s.head !== 'monkey' && s.head !== 'robot' ? s.head : 'dog', s.fur ?? 0xa9743f, s.muzzle ?? 0xf3e2cc, { scale: s.head === 'elephant' ? 1.3 : s.head === 'mouse' || s.head === 'rabbit' ? 0.5 : s.head === 'cat' ? 0.55 : s.head === 'lion' || s.head === 'tiger' ? 1.0 : 0.75, tail: s.tail, mane: s.mane, emo: s.emo });
  if (!four && s.kind === 'quad') s = beast(s.head, s.fur, s.muzzle, { scale: s.scale });
  if (s.kind === 'quad' && s.head === 'tiger') s.stripes = 0x2a1608;
  if (four && s.head === 'cow' && t.fur) s.spots = null;
  if (t.gender) s.female = t.gender === 'f';
  // Colours given the simple way: "color" is clothes for people, fur or feathers for animals.
  const main = int(c.color), animal = s.kind || (s.head && s.head !== 'robot');
  if (main !== undefined) { if (s.kind === 'bird') { s.feather = main; s.tip = dim(main, 0.6); s.neck = dim(main, 1.15); s.chest = dim(main, 1.25); s.capColor = main; } else if (animal) { s.fur = main; s.skin = main; if (s.dhoti === base.fur) s.dhoti = s.hem = s.sash = main; } else if (s.topColor !== undefined && s.bottom) { s.topColor = main; if (s.bottom === 'dress') s.dhoti = main; } else { s.dhoti = main; if (s.female) s.pallu = main; } }
  if (c.skin && SKIN[c.skin] && !animal) s.skin = SKIN[c.skin];
  if (c.hair) s.hairColor = int(c.hair);
  const set = (k, v) => { if (v !== undefined) s[k] = v; };
  if (t.skin && !animal) s.skin = int(t.skin);
  if (t.fur) { const f = int(t.fur); if (s.kind === 'bird') { s.feather = f; s.tip = dim(f, 0.6); s.neck = dim(f, 1.15); s.chest = dim(f, 1.3); s.ruff = dim(f, 1.4); s.capColor = f; } else { if (s.dhoti === s.fur) s.dhoti = s.hem = s.sash = f; s.fur = s.skin = f; } }
  set('muzzle', int(t.muzzle)); set('hairColor', int(t.hairColor));
  if (t.hair !== undefined && !animal) s.hair = t.hair in HAIR ? HAIR[t.hair] : t.hair;
  if (t.headwear !== undefined) { delete s.crown; delete s.hat; const w = t.headwear; if (CROWN[w]) { s.crown = CROWN[w]; if (w === 'turban') s.gem = s.gem ?? false; } else if (w !== 'none') s.hat = w; }
  if (t.headwearColor) { const h = int(t.headwearColor); s.turban = h; s.hatColor = h; s.crownColor = h; }
  if (t.beard === 'none') delete s.beard; else if (t.beard) { s.beard = int(t.beardColor) ?? s.beard ?? s.hairColor ?? 0x2a1a10; s.beardLen = t.beard === 'long' ? 1.55 : 0.95; } else if (t.beardColor && s.beard) s.beard = int(t.beardColor);
  if (t.moustache !== undefined) s.mustache = t.moustache ? s.hairColor ?? INK : false;
  if (t.glasses !== undefined) s.glasses = t.glasses;
  // Clothes. A modern garment above or below switches the whole outfit to modern cut.
  const TR = { trousers: 'pants', shorts: 'shorts', skirt: 'skirt', dress: 'dress' };
  if (t.bottom) { if (TR[t.bottom]) { s.bottom = TR[t.bottom]; delete s.drape; if (s.top === 'blouse') { s.top = 'tshirt'; } delete s.jewel; delete s.tiger; } else { delete s.bottom; delete s.shoes; if (t.bottom === 'saree') { s.female = true; if (!t.top) s.top = 'blouse'; } if (t.bottom === 'dhoti' && s.female) s.drape = true; s.dhotiLen = t.bottom === 'long-dhoti' ? 'ankle' : undefined; } }
  if (t.top) { s.top = { armour: 'armor' }[t.top] || t.top; if (['shirt', 'tshirt', 'jacket', 'coat', 'hoodie', 'dress'].includes(t.top)) { if (!s.bottom) { s.bottom = t.top === 'dress' ? 'dress' : 'pants'; if (!t.bottomColor) s.dhoti = 0x39455c; } delete s.uttariya; delete s.jewel; delete s.tilak; delete s.armorColor; s.earring = !!s.female; if (s.shoes === undefined) s.shoes = 0x3a2618; } if (s.topColor === undefined) s.topColor = s.top === 'bare' ? undefined : 0x4a86b8; }
  if (t.top === 'bare') { delete s.topColor; delete s.sleeve; }
  if (t.topColor) { if (s.top === undefined || s.top === 'bare') s.top = 'kurta'; if (s.top === 'armor') s.armorColor = int(t.topColor); else s.topColor = int(t.topColor); }
  if (t.bottomColor) { s.dhoti = int(t.bottomColor); if (s.female && !s.bottom) s.pallu = s.dhoti; }
  if (s.bottom === 'dress' && (t.topColor || c.color) && !t.bottomColor) s.dhoti = s.topColor; if (s.bottom === 'dress' && t.bottomColor && !t.topColor) s.topColor = s.dhoti;
  if (t.shoes) s.shoes = int(t.shoes);
  if (t.trim) { s.hem = int(t.trim); s.trim = int(t.trim); }
  for (const k of ['sash', 'cape', 'tie', 'apron', 'backpack']) if (t[k]) s[k] = int(t[k]);
  if (t.shawl) s.uttariya = int(t.shawl); else if (['kurta', 'robe', 'armour'].includes(t.top)) delete s.uttariya;   // the kind's own shoulder cloth would poke through
  if (t.jewellery) s.jewel = t.jewellery.map((j) => JEWEL[j] || j);
  if (t.holds) { s.props = { ...(s.props || {}) }; for (const [k, h] of [['right', 'R'], ['left', 'L']]) if (t.holds[k] === 'none') delete s.props[h]; else if (t.holds[k]) s.props[h] = t.holds[k]; }
  if (t.age === 'child') { s.child = true; s.scale = t.size ?? 0.78; } else if (t.age === 'teen') { s.child = false; s.scale = 0.9; } else if (t.age === 'adult' && s.child) { s.child = false; s.scale = 1; } else if (t.age === 'old') { s.old = true; if (!t.hairColor && !c.hair) s.hairColor = GREY; if (s.beard && !t.beardColor) s.beard = GREY; if (s.mustache && !t.beardColor) s.mustache = GREY; }
  if (t.build === 'round') s.belly = 1.5; if (t.build === 'big') s.scale = (s.scale || 1) * 1.14; if (t.build === 'giant') { s.scale = (s.scale || 1) * 1.45; s.belly = s.belly || 1; } if (t.build === 'slim' || t.build === 'normal') delete s.belly;
  if (t.size) s.scale = t.size;
  if (t.tilak) s.tilak = t.tilak === 'none' ? undefined : t.tilak;
  if (t.halo !== undefined) s.halo = t.halo;
  if (t.heads) s.heads = t.heads; if (t.faces) s.faces = t.faces; if (t.arms) s.arms = t.arms >= 3 ? 4 : 2;
  if (t.mood) s.emo = t.mood;
  // Cut of the garment: sleeves cover the arm, except short ones.
  if (['tshirt', 'dress'].includes(s.top)) s.sleeve = s.topColor;
  else if (['shirt', 'jacket', 'coat', 'hoodie'].includes(s.top)) { s.sleeve = s.topColor; s.forearm = s.topColor; }
  else if (s.top === 'kurta' && s.bottom && !s.forearm) s.forearm = s.topColor;
  if (s.top === 'coat' && s.inner === undefined) s.inner = 0x8fb4d8;
  if (s.hat && !s.kind) { if (['scarf', 'helmet', 'hardhat'].includes(s.hat) && ['spiky', 'curly', 'topknot', 'sagebun', 'shikha', 'jata', 'afro'].includes(s.hair)) s.hair = undefined; if (s.hair === 'spiky' || s.hair === 'curly' || s.hair === 'topknot') s.hair = undefined; }
  if (t.statue) { const st = int(t.skin) ?? 0x9a8a78; Object.assign(s, { statue: true, talk: false, blush: false, earring: false, armband: false, skin: st, emo: 'calm' }); }
  for (const k of Object.keys(s)) if (s[k] === undefined || s[k] === null) delete s[k];
  return s;
}

/** Sizes the director frames shots with, in metres. They mirror the numbers in figures.js (a test measures them). */
export function metrics(s) {
  const k = s.scale || 1;
  if (s.kind === 'quad') {
    const fat = s.fat || (s.head === 'elephant' ? 1.45 : s.head === 'cow' ? 1.18 : s.head === 'deer' ? 0.8 : 1), leg = s.head === 'elephant' ? 0.5 : s.legLen || (['horse', 'deer'].includes(s.head) ? 0.62 : 0.5);
    const neck = { horse: 0.42, deer: 0.4, elephant: 0.12, goat: 0.28 }[s.head] ?? 0.2, back = leg + 0.14 * fat;
    return { scale: k, head: (back + 0.21 + 0.853 * neck) * k, top: 0.34 * k, half: 0.5 * k, forward: (0.28 + 0.2 * fat + 0.523 * neck) * k, lieHead: (back + 0.21 + 0.853 * neck - (back - 0.24 * fat)) * k, quad: true, view: 1.45 };
  }
  if (s.kind === 'bird') return { scale: k, head: 1.29 * k, top: (s.fan ? 0.7 : 0.24) * k, half: (s.fan ? 0.8 : 0.42) * k, forward: 0.3 * k, lieHead: 0.85 * k, hover: s.hover || 0, bird: true, view: 1.25 };
  if (s.kind === 'snake') return { scale: k, head: 1.05 * k, top: 0.25 * k, half: 0.34 * k, forward: 0.06, lieHead: 1.05 * k, creature: true, view: 1.25 };
  if (s.kind === 'fish') return { scale: k, head: 0.88 * k, top: 0.3 * k, half: 0.34 * k, forward: 0.2 * k, lieHead: 0.88 * k, creature: true, view: 1.25 };
  let h = 1.49 + (s.child ? 0.03 : 0) - (s.old ? 0.05 : 0) - (s.bent ? 0.1 : 0);
  const tall = s.crown === 'kirita' || s.hair === 'jata' || ['wizard', 'party', 'chef', 'tophat'].includes(s.hat) || ['rabbit', 'deer'].includes(s.head);
  return { scale: k, head: h * k, top: (tall ? 0.42 : 0.26) * k * (s.child ? 1.1 : 1), half: (s.heads > 1 ? 0.95 : s.belly > 1 ? 0.5 : 0.42) * k, forward: 0, lieHead: 0.3 * k, view: s.heads > 1 ? 1.6 : 1 };
}
