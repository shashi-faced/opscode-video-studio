// "3D Cartoon" style (plan 20): the words a storyboard may use, and their repair. Everything here applies only when
// art.style is "3d-cartoon"; other styles keep the normal fields of src/schema/spec.mjs.
import { BACKGROUNDS, TIMES, POSITIONS, SIZES, NEAR_PROPS } from '../schema/spec.mjs';

export const TOON_STYLE = '3d-cartoon';
export const isToon = (sb) => sb?.art?.style === TOON_STYLE;

/** Poses the figures can act (src/compiler/toon3d/poses.js), plus idle, walk and run, which the director handles. */
export const TOON_POSES = ['idle', 'talk', 'talk2', 'walk', 'run', 'point', 'namaste', 'bow', 'bless', 'shock', 'angry', 'curse', 'laugh', 'proud', 'think', 'cry', 'sad', 'plead', 'veena', 'fly', 'float',
  'kneel', 'kneel1', 'sit', 'tapas', 'sleep', 'dying', 'dead', 'fight', 'oath', 'give', 'hug', 'fear', 'fall', 'hold', 'wave', 'stop', 'flute', 'cheer', 'jump', 'dance', 'clap', 'read', 'shrug', 'look', 'work', 'eat', 'phone', 'aim'];
export const TOON_MOODS = ['calm', 'happy', 'sad', 'angry', 'surprised', 'proud', 'worried', 'crying', 'pain', 'sleepy'];
export const TOON_SHOTS = ['auto', 'wide', 'two-shot', 'medium', 'close', 'low', 'top', 'reaction'];
export const TOON_FX = ['dust', 'embers', 'sparkle', 'petals', 'leaves', 'rain', 'snow', 'stars', 'fireflies', 'rays', 'glow', 'fog', 'lightning', 'dark', 'red', 'gold', 'blue', 'pulse'];
export const TOON_LIGHTS = ['auto', 'day', 'warm', 'night', 'cool', 'divine', 'fire', 'dark'];
export const TOON_ENTERS = ['none', 'walk-in', 'run-in', 'fly-in'];
export const TOON_PLACES = [...BACKGROUNDS, 'river', 'desert', 'farm', 'cave'];
export const TOON_PROPS = ['none', 'veena', 'trishul', 'chakra', 'shankh', 'gada', 'lotus', 'bow', 'kamandal', 'staff', 'spear', 'sword', 'flute', 'gem', 'garland', 'book', 'pot', 'vajra',
  'phone', 'laptop', 'cup', 'ball', 'umbrella', 'lantern', 'torch', 'axe', 'shield', 'scroll', 'flower', 'balloon', 'basket', 'broom', 'wand', 'briefcase', 'camera', 'guitar', 'plate', 'diya'];
export const TOON_HAIR = ['short', 'none', 'bald', 'spiky', 'curly', 'afro', 'fringe', 'bob', 'ponytail', 'braids', 'topknot', 'long', 'bun', 'flower-bun', 'very-long', 'sage-bun', 'matted-locks', 'tuft'];
export const TOON_HEADWEAR = ['none', 'crown', 'coronet', 'headband', 'turban', 'moon-crown', 'tiara', 'cap', 'beanie', 'hat', 'straw', 'helmet', 'hardhat', 'scarf', 'chef', 'wizard', 'tophat', 'party'];
export const TOON_TOPS = ['bare', 'shirt', 'tshirt', 'jacket', 'coat', 'hoodie', 'kurta', 'robe', 'armour', 'blouse', 'dress'];
export const TOON_BOTTOMS = ['dhoti', 'long-dhoti', 'trousers', 'shorts', 'skirt', 'dress', 'saree'];
export const TOON_JEWELS = ['necklace', 'pearls', 'beads', 'garland', 'sacred-thread', 'snake'];
export const TOON_ANIMALS = ['bear', 'dog', 'cat', 'fox', 'wolf', 'lion', 'tiger', 'rabbit', 'mouse', 'panda', 'elephant', 'cow', 'horse', 'deer', 'goat', 'pig', 'frog', 'monkey', 'robot'];
export const TOON_BUILDS = ['slim', 'normal', 'big', 'round', 'giant'];
export const TOON_AGES = ['child', 'teen', 'adult', 'old'];

const str = (max, extra = {}) => ({ type: 'str', max, ...extra });
const num = (min, max, extra = {}) => ({ type: 'num', min, max, ...extra });
const list = (of, max, extra = {}) => ({ type: 'list', of, max, ...extra });
const obj = (fields, extra = {}) => ({ type: 'obj', fields, ...extra });
const enm = (values, extra = {}) => ({ type: 'enum', values, ...extra });
const color = (doc) => ({ type: 'color', doc });

/** The look of one character. Every field is optional: the cast "kind" already gives a full costume. */
export const SHEET = obj({
  skin: color('skin colour'), hair: enm(TOON_HAIR), hairColor: color(),
  headwear: enm(TOON_HEADWEAR), headwearColor: color(),
  beard: enm(['none', 'short', 'long']), beardColor: color(), moustache: { type: 'bool' }, glasses: { type: 'bool' },
  top: enm(TOON_TOPS), topColor: color(), bottom: enm(TOON_BOTTOMS), bottomColor: color(),
  shoes: color('shoe colour; leave out for bare feet'), trim: color('hem and border colour'),
  sash: color('waist cloth or belt'), shawl: color('cloth over the shoulder'), cape: color(), tie: color(), apron: color(), backpack: color(),
  jewellery: list(enm(TOON_JEWELS), 4),
  holds: obj({ right: enm(TOON_PROPS), left: enm(TOON_PROPS) }, { doc: 'what is in the hands all the time' }),
  build: enm(TOON_BUILDS), age: enm(TOON_AGES), size: num(0.3, 1.8, { doc: '1 = a grown person; a child is about 0.75' }),
  gender: enm(['m', 'f']), mood: enm(TOON_MOODS, { doc: 'resting face' }),
  tilak: enm(['none', 'dot', 'vaishnav', 'shaiva', 'ash']), halo: { type: 'bool' },
  heads: num(1, 10, { doc: 'only for a figure that has many heads on purpose, e.g. ten-headed Ravana' }), faces: num(1, 4, { doc: '4 = Brahma' }), arms: num(2, 4),
  animal: enm(TOON_ANIMALS, { doc: 'an animal (or robot) head' }), legs: enm(['two', 'four'], { doc: 'four = walks on all fours' }), fur: color(), muzzle: color(),
  statue: { type: 'bool', doc: 'a stone or clay statue: does not move or talk' },
}, { doc: 'the character\'s look; see "Character sheets"' });

const act = obj({
  who: str(24, { required: true, doc: 'cast id' }), pose: enm(TOON_POSES), mood: enm(TOON_MOODS),
  move: enm([...POSITIONS, 'closer', 'away'], { doc: 'walk to this place' }), exit: enm(['left', 'right'], { doc: 'walk out of the picture' }), run: { type: 'bool' },
  at: num(0, 1, { doc: 'when it starts, as a fraction of the narration or line (0 = at once)' }),
});
const character = obj({
  who: str(24, { required: true, doc: 'cast id' }), pose: enm(TOON_POSES, { doc: 'what it does through the scene' }), mood: enm(TOON_MOODS),
  position: enm(POSITIONS), facing: enm(['left', 'right', 'camera']), enter: enm(TOON_ENTERS), size: enm(SIZES), near: enm(NEAR_PROPS),
});
const line = obj({
  who: str(24, { required: true, doc: 'cast id of the speaker, or "narrator"' }), text: str(160, { required: true, soft: 110 }),
  pose: enm(TOON_POSES, { doc: 'gesture of the speaker while talking' }), mood: enm(TOON_MOODS), shot: enm(TOON_SHOTS), shake: { type: 'bool', doc: 'camera shake on a big moment' },
  acts: list(act, 5, { doc: 'what the others do during this line' }),
});
/** Scene fields of story and dialogue templates in this style (they replace the normal ones of the same name). */
export const TOON_SCENE = {
  background: enm(TOON_PLACES, { doc: 'the place' }), time: enm(TIMES),
  backdrop: str(300, { doc: 'English description of the EMPTY place for the painted backdrop: only things that ARE there (never "no people", "without…")' }),
  backdropImage: { type: 'path', doc: 'your own background picture (no people in it)' }, backdropPick: num(1, 4, { doc: 'use another of the four painted candidates' }),
  characters: list(character, 5, { doc: '0-5 characters' }), lines: list(line, 8),
  acts: list(act, 8, { doc: 'what characters do during the narration' }), focus: str(24, { doc: 'cast id the camera goes to during a long narration' }),
  camera: enm(TOON_SHOTS, { doc: 'force one shot size for the whole scene; normally leave out' }), fx: list(enm(TOON_FX), 4), light: enm(TOON_LIGHTS),
  shake: { type: 'bool' }, narration: str(420, { soft: 300, doc: 'the narrator, before the lines' }),
};
/** Fields added to cast entries, and to the top level. */
export const TOON_CAST = { role: str(44, { soft: 34, doc: 'who the character is, for the name card, e.g. "The village potter"' }), toon: SHEET };
export const TOON_TOP = {
  thumbnail: obj({ headline: str(40, { required: true, soft: 26, doc: 'big gold line, 2-4 words' }), line2: str(40, { doc: 'second line, white' }), tag: str(24, { doc: 'small red label' }), scene: num(1, 24, { doc: 'scene number to take the picture from; default: the opening' }) }, { doc: 'words on the thumbnail' }),
  backdrops: enm(['auto', 'painted', 'drawn'], { doc: 'auto: painted by the free local SDXL-Turbo model when it is installed, otherwise drawn in code; drawn: always code' }),
};
export const TOON_LIMITS = { cast: 10, scenes: 24, perScene: 5 };

// ---------- repair of near-miss words ----------
const key = (v) => String(v ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const GUESS = {
  pose: [[/^(stand|still|none|neutral|listen)/, 'idle'], [/talk|speak|say|tell|explain|argue/, 'talk'], [/cross-?leg|meditat|pray.*sit|yoga|tapasya/, 'tapas'], [/sit|seat/, 'sit'], [/pray|folded|greet.*hand|thank/, 'namaste'], [/kneel.*(one|knee)/, 'kneel1'], [/kneel/, 'kneel'], [/bow$|bow-|salute|respect/, 'bow'],
    [/sleep|nap|lying|lie/, 'sleep'], [/dead|unconscious|faint/, 'dead'], [/dying|wounded|hurt|injur/, 'dying'], [/run|dash|chase|flee/, 'run'], [/walk|stroll|wander|march/, 'walk'], [/shock|surpris|gasp|startl/, 'shock'], [/curse/, 'curse'], [/ang|rage|shout|yell|scold/, 'angry'],
    [/laugh|giggl/, 'laugh'], [/celebrat|cheer|victory|excite/, 'cheer'], [/jump|hop|leap/, 'jump'], [/danc/, 'dance'], [/clap|applau/, 'clap'], [/cry|weep|sob/, 'cry'], [/sad|sorrow|grie|deject/, 'sad'], [/beg|plead|request|implor/, 'plead'], [/think|ponder|wonder|confus/, 'think'], [/point|show/, 'point'],
    [/hug|embrac/, 'hug'], [/fight|attack|battle|punch/, 'fight'], [/aim|shoot|arch/, 'aim'], [/oath|swear|vow|promise/, 'oath'], [/give|offer|hand-over|gift/, 'give'], [/fear|scare|afraid|trembl|hide/, 'fear'], [/fall|collaps|trip/, 'fall'], [/carry|hold/, 'hold'], [/wave|hello|bye/, 'wave'], [/stop|halt|refus/, 'stop'],
    [/bless/, 'bless'], [/proud|confident|hip/, 'proud'], [/fly|soar/, 'fly'], [/float|hover/, 'float'], [/read|study/, 'read'], [/shrug/, 'shrug'], [/look|search|gaze|watch/, 'look'], [/work|dig|cook|write|type|build|hammer|sweep/, 'work'], [/eat|drink/, 'eat'], [/phone|text/, 'phone'], [/flute/, 'flute'], [/veena|guitar|sitar/, 'veena']],
  mood: [[/cry|weep|tear/, 'crying'], [/happy|joy|excite|cheer|smil|grin|laugh|delight|love/, 'happy'], [/angry|fur|mad|rage|frustrat|annoy|stern/, 'angry'], [/surpris|shock|amaz|awe|curious/, 'surprised'], [/worr|scare|afraid|fear|nerv|anxi|confus|sweat|suspic|guilt|asham/, 'worried'], [/sad|lonely|upset|deflat|disappoint|regret|sorry/, 'sad'], [/proud|confiden|determin|brave|smug/, 'proud'], [/pain|hurt/, 'pain'], [/sleep|tired|drows|bored/, 'sleepy'], [/calm|neutral|serious|peace|thought|kind|gentle|wise/, 'calm']],
  shot: [[/react|listen/, 'reaction'], [/two|over/, 'two-shot'], [/low|hero/, 'low'], [/top|aerial|bird|crane|high/, 'top'], [/close|dolly-in|zoom-in/, 'close'], [/medium|mid|waist|follow/, 'medium'], [/wide|full|long|establish|orbit|pan|dolly-out/, 'wide'], [/auto/, 'auto']],
  fx: [[/rain|storm/, 'rain'], [/snow/, 'snow'], [/leaf|leaves|autumn/, 'leaves'], [/petal|flower/, 'petals'], [/firefl/, 'fireflies'], [/ember|fire|spark(?!le)/, 'embers'], [/sparkle|magic|glitter/, 'sparkle'], [/star/, 'stars'], [/ray|sunbeam|divine/, 'rays'], [/glow|light$/, 'glow'], [/fog|mist|smoke/, 'fog'], [/lightning|thunder/, 'lightning'], [/dust/, 'dust'], [/dark/, 'dark'], [/heart|pulse/, 'pulse']],
  light: [[/divine|holy|god/, 'divine'], [/night|moon/, 'night'], [/warm|sunset|golden|evening/, 'warm'], [/fire|torch/, 'fire'], [/cool|blue|underwater/, 'cool'], [/dark|gloom/, 'dark'], [/day|bright|normal/, 'day']],
  enter: [[/run/, 'run-in'], [/walk|enter|slide/, 'walk-in'], [/fly/, 'fly-in'], [/./, 'none']],
  hair: [[/very|waist/, 'very-long'], [/matted|jata|dread/, 'matted-locks'], [/sage/, 'sage-bun'], [/flower|gajra/, 'flower-bun'], [/top-?knot/, 'topknot'], [/bun/, 'bun'], [/pony/, 'ponytail'], [/braid|plait|pigtail/, 'braids'], [/bob|shoulder/, 'bob'], [/bang|fringe/, 'fringe'], [/curl|wavy/, 'curly'], [/afro/, 'afro'], [/spik|messy/, 'spiky'], [/bald/, 'bald'], [/tuft|shikha|choti/, 'tuft'], [/long/, 'long'], [/none|hidden/, 'none'], [/./, 'short']],
  headwear: [[/moon|crescent/, 'moon-crown'], [/small-?crown|coronet|mukut/, 'coronet'], [/crown/, 'crown'], [/hard/, 'hardhat'], [/helmet/, 'helmet'], [/turban|pagri|pagdi|safa/, 'turban'], [/tiara/, 'tiara'], [/head-?band|band/, 'headband'], [/chef|cook/, 'chef'], [/wizard|witch/, 'wizard'], [/top-?hat/, 'tophat'], [/party|birthday/, 'party'], [/straw|farmer/, 'straw'], [/beanie|wool/, 'beanie'], [/scarf|veil|hijab|dupatta|hood/, 'scarf'], [/cap/, 'cap'], [/hat/, 'hat']],
  top: [[/t-?shirt|tee/, 'tshirt'], [/hoodie|sweat/, 'hoodie'], [/lab|coat/, 'coat'], [/jacket|suit|blazer|waistcoat|vest/, 'jacket'], [/shirt/, 'shirt'], [/kurta|tunic|sherwani|achkan/, 'kurta'], [/robe|gown|cloak/, 'robe'], [/armou?r|mail/, 'armour'], [/blouse|choli/, 'blouse'], [/dress|frock/, 'dress'], [/bare|none|shirtless/, 'bare']],
  bottom: [[/long.*dhoti|ankle/, 'long-dhoti'], [/dhoti|loin/, 'dhoti'], [/lungi|robe/, 'long-dhoti'], [/short/, 'shorts'], [/pant|trouser|jean|pyjama|pajama|churidar|salwar/, 'trousers'], [/lehenga|sari|saree/, 'saree'], [/skirt/, 'skirt'], [/dress|frock|gown/, 'dress']],
  prop: [[/^(none|nothing|empty)/, 'none'], [/trident/, 'trishul'], [/mace|club/, 'gada'], [/conch/, 'shankh'], [/disc/, 'chakra'], [/stick|cane|staff|rod/, 'staff'], [/spear|lance/, 'spear'], [/sword|dagger|knife/, 'sword'], [/bow|arrow/, 'bow'], [/lamp|lantern/, 'lantern'], [/diya/, 'diya'], [/book|notebook/, 'book'], [/letter|paper|map|scroll/, 'scroll'], [/mobile|phone/, 'phone'], [/computer|laptop|tablet/, 'laptop'], [/mug|cup|tea|glass/, 'cup'], [/pot|pitcher|matka|kalash|jar/, 'pot'], [/bag|case/, 'briefcase'], [/basket/, 'basket'], [/rose|flower/, 'flower'], [/gem|jewel|diamond|crystal/, 'gem'], [/football|ball/, 'ball'], [/axe|hammer/, 'axe'], [/plate|food|thali/, 'plate'], [/guitar/, 'guitar'], [/flute/, 'flute'], [/fire|torch/, 'torch']],
  jewellery: [[/pearl/, 'pearls'], [/bead|rudraksh|mala/, 'beads'], [/garland/, 'garland'], [/thread|janeu/, 'sacred-thread'], [/snake/, 'snake'], [/necklace|chain|gold|jewel/, 'necklace']],
  build: [[/fat|round|chubby/, 'round'], [/giant|huge/, 'giant'], [/big|strong|muscular|tall/, 'big'], [/slim|thin/, 'slim'], [/./, 'normal']],
  age: [[/child|kid|boy|girl|small|young-?child/, 'child'], [/teen|young/, 'teen'], [/old|elder|senior/, 'old'], [/./, 'adult']],
};
const LISTS = { pose: TOON_POSES, mood: TOON_MOODS, shot: TOON_SHOTS, fx: TOON_FX, light: TOON_LIGHTS, enter: TOON_ENTERS, hair: TOON_HAIR, headwear: TOON_HEADWEAR, top: TOON_TOPS, bottom: TOON_BOTTOMS, prop: TOON_PROPS, jewellery: TOON_JEWELS, build: TOON_BUILDS, age: TOON_AGES };
/** The nearest allowed word, or undefined (then validation reports it with the list). */
export function nearest(kind, v) { const k = key(v); return LISTS[kind].includes(k) ? k : GUESS[kind].find(([re]) => re.test(k))?.[1]; }

const NAMED = { red: '#c62828', maroon: '#7b1e2b', crimson: '#b3122e', orange: '#e8752a', saffron: '#f08a24', yellow: '#f2c02e', gold: '#f2b533', golden: '#f2b533', green: '#3f9a4a', 'dark-green': '#1f5c35', teal: '#1f8a8a', blue: '#2f62c4', 'light-blue': '#78b4ea', 'sky-blue': '#78b4ea', navy: '#1f2f5c', indigo: '#3a3a9a', purple: '#7a3fb0', violet: '#7a3fb0', pink: '#ee7fa8', brown: '#7a4a28', tan: '#c49a6c', beige: '#e6d3ae', cream: '#f4ead2', white: '#f6f2e8', black: '#1d1a1c', grey: '#8d8f96', gray: '#8d8f96', silver: '#c8ccd8', light: '#f2c29a', fair: '#f2c8a0', medium: '#e0a878', wheat: '#e0a878', dusky: '#c08860', dark: '#8a5a3a' };
const COLOR_KEYS = Object.keys(SHEET.fields).filter((k) => SHEET.fields[k].type === 'color');

function normSheet(t, p, warn) {
  const o = { ...t };
  const al = { mustache: 'moustache', headgear: 'headwear', hat: 'headwear', crown: 'headwear', shirt: 'top', pants: 'bottom', trousers: 'bottom', lower: 'bottom', upper: 'top', jewelry: 'jewellery', jewels: 'jewellery', prop: 'holds', props: 'holds', scarf: 'shawl', emotion: 'mood', emo: 'mood', defaultMood: 'mood', scale: 'size', eyeglasses: 'glasses', furColor: 'fur', skinColor: 'skin' };
  for (const [a, b] of Object.entries(al)) if (o[a] !== undefined && !(a in SHEET.fields) && o[b] === undefined) { o[b] = o[a] === true && b === 'headwear' ? a : o[a]; delete o[a]; warn(`${p}.${a}`, `renamed to "${b}"`); }
  if (typeof o.holds === 'string') o.holds = { right: o.holds };
  if (Array.isArray(o.holds)) o.holds = { right: o.holds[0], ...(o.holds[1] ? { left: o.holds[1] } : {}) };
  if (isObj(o.holds)) { o.holds = { ...o.holds }; for (const [a, b] of [['R', 'right'], ['L', 'left'], ['rightHand', 'right'], ['leftHand', 'left']]) if (o.holds[a] !== undefined) { o.holds[b] = o.holds[a]; delete o.holds[a]; } for (const s of ['right', 'left']) if (typeof o.holds[s] === 'string') { const v = nearest('prop', o.holds[s]); if (v) o.holds[s] = v; else { warn(`${p}.holds.${s}`, `no prop called "${o.holds[s]}"; left out (have: ${TOON_PROPS.slice(1).join(', ')})`); delete o.holds[s]; } } }
  if (typeof o.jewellery === 'string') o.jewellery = o.jewellery.split(/[,;]\s*/);
  if (Array.isArray(o.jewellery)) o.jewellery = [...new Set(o.jewellery.map((j) => nearest('jewellery', j)).filter(Boolean))].slice(0, 4);
  for (const f of ['hair', 'headwear', 'top', 'bottom', 'build', 'age', 'mood']) if (typeof o[f] === 'string') {
    // "blue shirt": the garment and its colour in one phrase.
    if (f === 'top' || f === 'bottom') { const c = key(o[f]).split('-').map((w) => NAMED[w]).find(Boolean); if (c && o[`${f}Color`] === undefined) o[`${f}Color`] = c; }
    const v = nearest(f, o[f]); if (v && v !== o[f]) { warn(`${p}.${f}`, `"${o[f]}" changed to "${v}"`); o[f] = v; }
  }
  if (o.beard === true) o.beard = 'short'; if (o.beard === false) o.beard = 'none';
  if (typeof o.beard === 'string' && !['none', 'short', 'long'].includes(o.beard)) o.beard = /long|big|white/.test(o.beard) ? 'long' : /no/.test(o.beard) ? 'none' : 'short';
  if (typeof o.moustache === 'string') o.moustache = !/^(no|none|false)$/i.test(o.moustache);
  if (typeof o.animal === 'string') { const k = key(o.animal); const v = TOON_ANIMALS.find((a) => k === a) || TOON_ANIMALS.find((a) => k.includes(a)); if (v) o.animal = v; }
  if (typeof o.legs === 'number') o.legs = o.legs === 4 ? 'four' : 'two';
  for (const k of COLOR_KEYS) if (typeof o[k] === 'string' && !o[k].startsWith('#')) { const n = key(o[k]); const c = NAMED[n] || NAMED[n.split('-').at(-1)]; if (c) o[k] = c; else if (/^(none|no|bare)$/.test(n)) delete o[k]; }
  return o;
}

// Kinds outside the cast list that this style can draw: [nearest kind for the voice, sheet].
const EXTRA_KINDS = { monkey: ['vanara', { animal: 'monkey' }], ape: ['vanara', { animal: 'monkey' }], goat: ['cow', { animal: 'goat', legs: 'four', size: 0.8 }], sheep: ['cow', { animal: 'goat', legs: 'four', size: 0.75, fur: '#f1ece0' }], bull: ['cow', { animal: 'cow', legs: 'four', fur: '#4a4040' }], ox: ['cow', { animal: 'cow', legs: 'four' }], buffalo: ['cow', { animal: 'cow', legs: 'four', fur: '#3c3a40' }], donkey: ['horse', { animal: 'horse', legs: 'four', size: 0.8, fur: '#8f8a86' }], pig: ['cow', { animal: 'pig', legs: 'four', size: 0.7, fur: '#f0a8a8' }], tiger: ['lion', { animal: 'tiger', legs: 'four', fur: '#e8922e' }], wolf: ['dog', { animal: 'wolf', legs: 'four', fur: '#7f8790' }], jackal: ['fox', { animal: 'fox', legs: 'four', fur: '#a98a5e' }], frog: ['mouse', { animal: 'frog', size: 0.6, fur: '#5aa648' }],
  crow: ['parrot', { fur: '#23242c' }], eagle: ['peacock', { fur: '#6b4a30' }], vulture: ['peacock', { fur: '#5a4a40' }], sparrow: ['parrot', { fur: '#9a7650' }], pigeon: ['parrot', { fur: '#8e97a6' }], dove: ['parrot', { fur: '#f2f0ea' }], duck: ['swan', { size: 0.5 }], hen: ['swan', { size: 0.5, fur: '#c8743a' }],
  teacher: ['woman', {}], doctor: ['man', { top: 'coat', topColor: '#f4f6f8', bottom: 'trousers' }], scientist: ['man', { top: 'coat', topColor: '#f4f6f8', bottom: 'trousers', glasses: true }], farmer: ['villager', {}], chef: ['man', { headwear: 'chef', top: 'shirt', topColor: '#f6f2e8', apron: '#ffffff' }], police: ['man', { headwear: 'cap', headwearColor: '#6a4a2a', top: 'shirt', topColor: '#b79a62', bottom: 'trousers', bottomColor: '#b79a62' }], wizard: ['man', { headwear: 'wizard', top: 'robe', topColor: '#3a3f9a', beard: 'long', beardColor: '#f2f0ea' }] };

/** Storyboard repair for this style; runs inside normalise(), before the shared steps. */
export function normaliseToon(sb, warn) {
  if (sb.platform === undefined && sb.format === undefined) sb.format = '9:16';
  if (sb.type === undefined) sb.type = 'story';
  if (sb.music === undefined) sb.music = { style: /[\u0900-\u097F]|ram|krishna|shiva|purana|myth|vedic|sage|rishi/i.test(`${sb.title} ${JSON.stringify(sb.cast || '')}`) ? 'devotional' : 'playful', volume: 0.4 };
  if (sb.captions === undefined || sb.captions === true) sb.captions = {};
  if (typeof sb.captions === 'string') sb.captions = { style: sb.captions };
  if (isObj(sb.captions)) sb.captions = { style: 'karaoke', position: /^(16:9|1:1)$/.test(sb.format || '') || sb.platform === 'youtube' ? 'bottom' : 'top', lines: true, ...sb.captions };
  if (typeof sb.thumbnail === 'string') sb.thumbnail = { headline: sb.thumbnail };
  if (isObj(sb.thumbnail)) { const t = { ...sb.thumbnail }; if (t.headline === undefined) for (const k of ['title', 'text', 'line1']) if (t[k] !== undefined) { t.headline = t[k]; delete t[k]; break; } sb.thumbnail = t; }
  if (Array.isArray(sb.cast)) sb.cast = sb.cast.map((c, i) => {
    if (typeof c === 'string') c = { kind: c };
    if (!isObj(c)) return c;
    const o = { ...c }, p = `cast[${i}]`;
    for (const k of ['sheet', 'look', 'costume', 'appearance', 'toon3d']) if (isObj(o[k]) && o.toon === undefined) { o.toon = o[k]; delete o[k]; warn(`${p}.${k}`, 'renamed to "toon"'); }
    for (const k of ['title', 'relation', 'description', 'subtitle']) if (typeof o[k] === 'string' && o.role === undefined) { o.role = o[k]; delete o[k]; warn(`${p}.${k}`, 'used as "role"'); }
    // Sheet fields written directly on the cast entry.
    const loose = Object.keys(o).filter((k) => k in SHEET.fields && !['hair', 'skin'].includes(k));
    if (loose.length) { o.toon = { ...(o.toon || {}) }; for (const k of loose) { if (o.toon[k] === undefined) o.toon[k] = o[k]; delete o[k]; } warn(p, `${loose.join(', ')} moved into "toon"`); }
    if (typeof o.hair === 'string' && !o.hair.startsWith('#')) { o.toon = { hair: o.hair, ...(o.toon || {}) }; delete o.hair; }
    if (typeof o.skin === 'string' && !['light', 'medium', 'tan', 'dark'].includes(o.skin)) { o.toon = { skin: o.skin, ...(o.toon || {}) }; delete o.skin; }
    const kk = key(o.kind ?? o.type ?? o.animal), ex = EXTRA_KINDS[kk] || EXTRA_KINDS[kk.split('-').at(-1)];
    if (ex) { warn(`${p}.kind`, `"${kk}" drawn from a sheet on kind "${ex[0]}"`); o.kind = ex[0]; delete o.type; o.toon = { ...ex[1], ...(o.toon || {}) }; if (!o.id && !o.name) o.id = kk; }
    if (o.design !== undefined) { warn(`${p}.design`, 'designs are for the plain 3D look; this style uses "toon" (removed)'); delete o.design; }
    if (isObj(o.toon)) o.toon = normSheet(o.toon, `${p}.toon`, warn);
    return o;
  });
  if (Array.isArray(sb.scenes)) sb.scenes = sb.scenes.map((s, i) => {
    if (!isObj(s) || !/^(story|dialogue|scene|cartoon|title-card|conversation|dialog|narration)?$/.test(key(s.template))) return s;
    const o = { ...s }, p = `scenes[${i}]`;
    if (o.template === undefined) o.template = Array.isArray(o.lines) && o.lines.length && !o.narration ? 'dialogue' : 'story';
    const fix = (box, f, kind, path) => { if (typeof box[f] !== 'string') return; const v = nearest(kind, box[f]); if (v && v !== box[f]) { warn(`${path}.${f}`, `"${box[f]}" changed to "${v}"`); box[f] = v; } };
    const fixAct = (a, path) => { if (typeof a === 'string') { const m = a.match(/^\s*([^:]+):\s*([\w-]+)(?::([\w-]+))?/); a = m ? { who: m[1], pose: m[2], ...(m[3] ? { mood: m[3] } : {}) } : { who: a }; } if (!isObj(a)) return a; const q = { ...a }; for (const k of ['character', 'id', 'name']) if (q.who === undefined && q[k] !== undefined) { q.who = q[k]; delete q[k]; } if (q.action !== undefined && q.pose === undefined) { q.pose = q.action; delete q.action; } if (typeof q.who === 'string') q.who = key(q.who); fix(q, 'pose', 'pose', path); fix(q, 'mood', 'mood', path); return q; };
    // Old light and weather words become effects.
    const fx = [].concat(typeof o.fx === 'string' ? o.fx.split(/[,;]\s*/) : o.fx ?? o.effects ?? []); delete o.effects;
    if (o.weather && o.weather !== 'none') fx.push(o.weather); delete o.weather;
    if (o.light === 'petals' || o.light === 'sparkles') { fx.push(o.light); delete o.light; } else if (o.light === 'none') delete o.light; else if (o.light === 'divine') fx.push('rays');
    const clean = [...new Set(fx.map((f) => nearest('fx', f)).filter(Boolean))].slice(0, 4); if (clean.length) o.fx = clean; else delete o.fx;
    fix(o, 'light', 'light', p); fix(o, 'camera', 'shot', p);
    if (typeof o.background === 'string') { const b = key(o.background); const v = TOON_PLACES.includes(b) ? b : /river|lake|pond|stream|bank/.test(b) ? 'river' : /desert|dune/.test(b) ? 'desert' : /farm|crop|wheat/.test(b) ? 'farm' : /cave/.test(b) ? 'cave' : /court|throne|castle|fort/.test(b) ? 'palace' : null; if (v && v !== o.background) { warn(`${p}.background`, `"${o.background}" changed to "${v}"`); o.background = v; } }
    if (typeof o.backdrop === 'string') { const q = positivePrompt(o.backdrop); if (q !== o.backdrop) { warn(`${p}.backdrop`, 'the painter ignores "no …" and "without …", so those words were removed; describe only what is there'); o.backdrop = q; } }
    if (Array.isArray(o.characters)) o.characters = o.characters.map((c, j) => { if (typeof c === 'string') return { who: key(c) }; if (!isObj(c)) return c; const q = { ...c }, cp = `${p}.characters[${j}]`; if (q.action !== undefined && q.pose === undefined) { q.pose = q.action; delete q.action; } if (q.emotion !== undefined && q.mood === undefined) { q.mood = q.emotion; delete q.emotion; } fix(q, 'pose', 'pose', cp); fix(q, 'mood', 'mood', cp); fix(q, 'enter', 'enter', cp); return q; });
    if (Array.isArray(o.lines)) o.lines = o.lines.map((l, j) => { if (!isObj(l)) return l; const q = { ...l }, lp = `${p}.lines[${j}]`; if (q.action !== undefined && q.pose === undefined) { q.pose = q.action; delete q.action; } if (q.emotion !== undefined && q.mood === undefined) { q.mood = q.emotion; delete q.emotion; } if (q.camera !== undefined && q.shot === undefined) { q.shot = q.camera; delete q.camera; } fix(q, 'pose', 'pose', lp); fix(q, 'mood', 'mood', lp); fix(q, 'shot', 'shot', lp); if (q.acts !== undefined) q.acts = [].concat(q.acts).map((a, k) => fixAct(a, `${lp}.acts[${k}]`)); if (typeof q.who === 'string' && /^(narrator|narration|voice-?over|vo|kathavachak|सूत्रधार)$/i.test(q.who.trim())) q.who = 'narrator'; return q; });
    if (o.acts !== undefined) o.acts = [].concat(o.acts).map((a, k) => fixAct(a, `${p}.acts[${k}]`));
    if (typeof o.focus === 'string') o.focus = key(o.focus);
    return o;
  });
}

/** Image models draw the thing you say is absent, so negations are dropped: "forest, no people" -> "forest". */
export function positivePrompt(s) {
  return String(s).split(/\s*[,.;]\s*/).map((x) => x.replace(/\b(with(out| no| zero)|no|not|never|empty of|free of|excluding|avoid|except)\b.*$/i, '').trim()).filter(Boolean)
    .filter((x) => !/\b(people|person|man|woman|men|women|boy|girl|child|children|human|crowd|figure|character|king|queen|sage|god|goddess|warrior|soldier|face|animal|text|watermark|logo)s?\b/i.test(x)).join(', ');
}

/** Checks the field types cannot express; pushes { path, message, fix }. */
export function checkToon(sb, errors, warnings) {
  const ids = new Set((sb.cast || []).filter(isObj).map((c) => c.id));
  (sb.cast || []).forEach((c, i) => {
    if (!isObj(c)) return;
    if (c.id === 'narrator') errors.push({ path: `cast[${i}].id`, message: '"narrator" is the voice of the story, not a character', fix: 'use another id, e.g. "storyteller"' });
    if (['star', 'sun', 'moon', 'cloud'].includes(c.kind)) errors.push({ path: `cast[${i}].kind`, message: `the 3D Cartoon style has no figure for "${c.kind}"`, fix: c.kind === 'sun' || c.kind === 'moon' ? `use a person form, e.g. kind "surya" with headwear "${c.kind === 'moon' ? 'moon-crown' : 'crown'}"` : 'use a person, an animal, a bird or a robot' });
    if (!c.role && (sb.scenes || []).some((s) => (s?.lines || []).some((l) => l?.who === c.id))) warnings.push({ path: `cast[${i}].role`, message: `${c.name || c.id} speaks but has no "role", so no name card is shown; add e.g. "role": "The village potter"` });
  });
  const story = (sb.scenes || []).filter((s) => isObj(s) && (s.template === 'story' || s.template === 'dialogue'));
  (sb.scenes || []).forEach((s, i) => {
    if (!isObj(s) || !story.includes(s)) return;
    const here = new Set([...(s.characters || []), ...(s.lines || [])].map((c) => c?.who).filter((w) => w && w !== 'narrator'));
    const chk = (a, p) => { if (!isObj(a) || !a.who) return; if (!here.has(a.who)) errors.push({ path: `${p}.who`, message: `"${a.who}" is not in this scene`, fix: ids.has(a.who) ? `add { "who": "${a.who}" } to the scene's "characters"` : `use one of: ${[...here].join(', ') || 'the scene\'s characters'}` }); if (!a.pose && !a.mood && !a.move && !a.exit) warnings.push({ path: p, message: 'does nothing; give it a "pose", "mood", "move" or "exit"' }); };
    (s.acts || []).forEach((a, k) => chk(a, `scenes[${i}].acts[${k}]`));
    (s.lines || []).forEach((l, j) => (l?.acts || []).forEach((a, k) => chk(a, `scenes[${i}].lines[${j}].acts[${k}]`)));
    if (s.focus && !here.has(s.focus)) errors.push({ path: `scenes[${i}].focus`, message: `"${s.focus}" is not in this scene`, fix: `use one of: ${[...here].join(', ')}` });
    if (!s.narration && !s.lines?.length && !s.headline) warnings.push({ path: `scenes[${i}]`, message: 'nobody speaks in this scene, so it is a silent picture; add "narration" or "lines"' });
  });
  if (story.length > 3) {
    const t = story.findIndex((s) => s.headline);
    if (t < 0) warnings.push({ path: 'scenes', message: 'no title card: after the opening hook add a story scene with "headline"' });
    else if (t === 0) warnings.push({ path: 'scenes[0]', message: 'the video opens with the title; open with the strongest line of the story instead, then the title card' });
    if (!story.some((s) => s.lines?.some((l) => l.who !== 'narrator'))) warnings.push({ path: 'scenes', message: 'no character speaks; stories in this style need dialogue ("lines"), not only narration' });
  }
}
