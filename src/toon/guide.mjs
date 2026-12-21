// The storyboard guide for the "3D Cartoon" style, returned by video_templates with look "3d-cartoon" (plan 20).
// Lists come from schema.mjs, so the guide never drifts from the validator.
import fs from 'node:fs';
import { CHARACTER_KINDS, TIMES, POSITIONS, VOICES } from '../schema/spec.mjs';
import { PLATFORMS } from '../schema/platforms.mjs';
import { TOON_POSES, TOON_MOODS, TOON_SHOTS, TOON_FX, TOON_LIGHTS, TOON_ENTERS, TOON_PLACES, TOON_TOP, TOON_LIMITS, SHEET } from './schema.mjs';

/** "3d cartoon", "3D-Cartoon", "3d_cartoon", "toon"… as a look or style name. */
export const isToonName = (v) => /^(3-?d[\s_-]*(cartoon|toon)s?([\s_-]*(style|look))?|cartoon[\s_-]*3-?d|toon([\s_-]*3-?d)?)$/i.test(String(v ?? '').trim());

export const TOON_EXAMPLE = JSON.parse(fs.readFileSync(new URL('../../examples/3d-cartoon-hindi.json', import.meta.url), 'utf8'));

const type = (f) => f.type === 'enum' ? f.values.join(' | ') : f.type === 'list' ? `list of ${type(f.of)}` : f.type === 'obj' ? `{ ${Object.entries(f.fields).map(([k, v]) => `${k}: ${type(v)}`).join('; ')} }` : f.type === 'num' ? `${f.min}–${f.max}` : f.type === 'bool' ? 'true | false' : f.type === 'color' ? 'colour "#rrggbb"' : 'text';

export function toonGuide(platform) {
  const out = [];
  out.push('# 3D Cartoon storyboard reference');
  out.push('Outlined 3D cartoon characters with big expressive faces act out a story on painted backdrops: they walk, gesture, hug, cry, blink and lip-sync, each with its own voice. You write ONE JSON file (the cast, the scenes, who says what). The engine builds the figures, directs the camera, places name cards and captions, adds voices and music, and makes the thumbnail.');
  out.push('\n## Settings');
  out.push(`- "look": "3d-cartoon" and "type": "story". Do not set theme, transitions or "art". ${platform ? `"platform": "${platform}" (${PLATFORMS[platform].label}).` : 'With no platform the video is vertical 1080×1920 (Shorts, Reels). Or set "platform": youtube, youtube-short, insta-reel, insta-post, square…'}`);
  out.push(`- voice: the narrator, in the user's language, e.g. { "provider": "edge", "voice": "hi-IN-SwaraNeural" }. Ids: ${VOICES.map((v) => v.id).join(', ')}. Characters get their own different voices by themselves.`);
  out.push('- Captions, captions colours, music, camera and name cards have good defaults: leave them out.');
  out.push(`- "thumbnail": ${type(TOON_TOP.thumbnail)}. The headline is 2-4 strong words.`);
  out.push('- "backdrops": leave out. Backdrops are painted by a free local image model when the computer has it, otherwise drawn in code.');
  out.push('\n## Story recipe (100-120 seconds unless the user says otherwise: 9-13 scenes, about 230-270 spoken words in all)');
  out.push('1. HOOK (first scene, 4-8 s): open in the middle of the story with its heaviest line, said by a character in close-up. No greeting, no title.');
  out.push('2. TITLE CARD: a story scene with "headline" (2-4 words) and one narration sentence that raises the question the story answers.');
  out.push('3. STORY: 6-10 scenes. Each scene is one beat: a short narration (who, where, what happens) and then 1-3 spoken lines. More dialogue than narration. Every scene changes something: a place, a decision, a feeling.');
  out.push('4. TURN and MEANING: the twist, then the lesson in one line, said by a character if possible.');
  out.push('5. CLOSING QUESTION: a "cta" scene with "headline", "subline" and narration: one question viewers can answer in a comment, with the channel name if it is known.');
  out.push('- Lines are short spoken sentences (6-16 words) in the user\'s language. Put *stars* on 1-2 key words in a narration.');
  out.push('- Known tales (mythology, history): keep to the known events and say which version you follow when versions differ. Do not invent quotes from scripture.');
  out.push('\n## Cast: every character with "id", "kind", "name", "role"');
  out.push(`- kind: ${CHARACTER_KINDS.filter((k) => !['star', 'sun', 'moon', 'cloud'].includes(k)).join(', ')}. Also understood: monkey, goat, bull, crow, eagle, duck, hen, teacher, doctor, scientist, farmer, chef, police and similar. The kind already gives a full costume and voice.`);
  out.push('- role: who they are, e.g. "The village potter". It is shown on the name card the first time they are on screen long enough. Leave it out for extras.');
  out.push(`- At most ${TOON_LIMITS.cast} characters, ${TOON_LIMITS.perScene} in one scene (1-3 look best).`);
  out.push('- "toon" is the character sheet: only what differs from the kind. Dress people for their time and place (a farmer, a queen and an office worker do not dress alike) and give each character its own colours, so they are told apart at a glance.');
  for (const [k, f] of Object.entries(SHEET.fields)) out.push(`  - ${k}: ${type(f)}${f.doc ? ` (${f.doc})` : ''}`);
  out.push('- Never describe a picture of a character: characters are always built from this sheet, never from an image.');
  out.push('\n## Scenes: "story" and "dialogue" have the same fields');
  out.push(`- background: ${TOON_PLACES.join(', ')} · time: ${TIMES.join(', ')}`);
  out.push('- backdrop: an English description of the EMPTY place for the painter, e.g. "ancient stone palace hall, carved pillars, oil lamps, moonlight". Say only what IS there: the painter draws whatever you name, so never write "no people" or "without…", and name no persons or animals. Use the same words again to return to the same place.');
  out.push(`- characters: [{ who, position: ${POSITIONS.join(' | ')}, pose, mood, enter: ${TOON_ENTERS.join(' | ')}, facing: left | right | camera }]`);
  out.push('- narration: the narrator speaks first. Then "lines": [{ who, text, pose, mood, shot, shake, acts }], up to 8; who may also be "narrator".');
  out.push('- acts: what others do meanwhile: [{ who, pose, mood, move: left | right | center | closer | away, exit: left | right, at: 0–1 }]. On the scene they play during the narration, on a line during that line. Give listeners a reaction on big lines.');
  out.push(`- pose: ${TOON_POSES.join(', ')}`);
  out.push(`- mood: ${TOON_MOODS.join(', ')}. Give every line a mood.`);
  out.push(`- fx: up to 4 of ${TOON_FX.join(', ')} · light: ${TOON_LIGHTS.join(', ')}`);
  out.push(`- The camera directs itself: wide to set the place, medium and close on whoever speaks, low for powerful lines. Only for a special moment set "shot" on a line: ${TOON_SHOTS.join(', ')}; "shake": true on a shock.`);
  out.push('- Title card scene: add "headline" (and "kicker", a small line above it).');
  out.push('- "cta" scene: { "template": "cta", "headline", "subline", "narration" }. Do not set "duration" anywhere; it comes from the voice.');
  out.push('\n## Complete example (a short one, about 35 s; a normal video has more story scenes)');
  out.push(JSON.stringify(TOON_EXAMPLE));
  return out.join('\n');
}
