// Orchestrates: validate -> voice -> timeline -> compile -> (check | render).
import fs from 'node:fs';
import path from 'node:path';
import { validateFile } from './schema/validate.mjs';
import { buildTimeline } from './timeline.mjs';
import { compile } from './compiler/compile.mjs';
import { UserError } from './render/browser.mjs';
import { isToon } from './toon/schema.mjs';
import { addMouths } from './toon/direct.mjs';
import { prepareBackdrops } from './toon/backdrops.mjs';

// File name from a title. Letters of any script are kept (a Hindi title gives a Hindi file name, not "video").
export const slug = (s) => [...String(s || 'video').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/(^-|-$)/g, '')].slice(0, 60).join('').replace(/-$/, '') || 'video';

export function outDirFor(storyboardFile, storyboard) {
  return path.join(path.dirname(path.resolve(storyboardFile)), 'out', slug(storyboard.title));
}

/**
 * @param opts.voice  'auto' | 'skip'  — skip uses estimated timings (fast, offline)
 * @param opts.onProgress fn(obj)
 */
export async function prepare(storyboardFile, { voice = 'auto', onProgress = () => {}, synthesize } = {}) {
  const v = validateFile(storyboardFile);
  if (!v.ok) {
    const e = new UserError(`The storyboard has ${v.errors.length} error(s).`, 'fix each item in "errors" and validate again');
    e.details = { errors: v.errors, warnings: v.warnings };
    throw e;
  }
  const storyboard = v.storyboard;
  const baseDir = path.dirname(path.resolve(storyboardFile));
  const outDir = outDirFor(storyboardFile, storyboard);
  const buildDir = path.join(outDir, 'build');
  fs.mkdirSync(buildDir, { recursive: true });

  let voices = storyboard.scenes.map(() => null);
  let voiceNote = null, timingNote = null;
  if (voice !== 'skip' && storyboard.voice?.provider !== 'none' && synthesize) {
    try {
      voices = await synthesize(storyboard, { onProgress });
      if (voices.notes?.length) { timingNote = voices.notes.join('; '); for (const n of voices.notes) onProgress({ stage: 'voice', note: n }); }
    } catch (e) {
      voiceNote = `voice skipped: ${e.message}`;
      onProgress({ stage: 'voice', warning: voiceNote });
      voices = storyboard.scenes.map(() => null);
    }
  }
  const timeline = buildTimeline(storyboard, voices.map(x => x?.seconds ?? null), voices.map(x => x?.parts ?? null), voices.map(x => x?.words ?? null), voices.map(x => x?.partWords ?? null), voices.map(x => x?.partQuiet ?? null));
  // 3D Cartoon: mouths follow the loudness of each voice; places get a painted backdrop when the local painter is there.
  let toon, backdropNote = null;
  if (isToon(storyboard)) {
    addMouths(timeline, voices);
    const b = await prepareBackdrops(storyboard, { baseDir, paint: voice !== 'skip', onProgress });
    toon = { backdrops: b.files }; backdropNote = b.note;
    if (b.note) onProgress({ stage: 'backdrops', warning: b.note });
  }
  fs.writeFileSync(path.join(buildDir, 'timeline.json'), JSON.stringify(timeline, null, 2));
  const build = compile(storyboard, timeline, { baseDir, buildDir, toon });
  return { storyboard, warnings: backdropNote ? [...v.warnings, { path: 'backdrops', message: backdropNote }] : v.warnings, baseDir, outDir, buildDir, timeline, build, voices, voiceNote, timingNote };
}
