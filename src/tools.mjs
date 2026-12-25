// Agent tool handlers. Each returns { ok, text, image?, data } where `text` is what
// the model reads: short, concrete, and always says what to do next.
import fs from 'node:fs';
import { HF_TOOL_DEFS, isHfTool, runHfTool } from './hyperframes/tools.mjs';
import path from 'node:path';
import { validateFile } from './schema/validate.mjs';
import { prepare } from './pipeline.mjs';
import { runCheck } from './qa/check.mjs';
import { render } from './render/render.mjs';
import { doctor } from './deps/doctor.mjs';
import { isToonName, TOON_EXAMPLE } from './toon/guide.mjs';
import { templatesDoc, EXAMPLE, STORY_EXAMPLE, STORY_EXAMPLE_3D, STICK_EXAMPLE, resolveType } from './docs.mjs';
import { capture } from './render/capture.mjs';

// FFmpeg Editing Suite handlers
import { trimVideo } from './edit/trim.mjs';
import { concatVideos } from './edit/concat.mjs';
import { audioMix } from './edit/mixAudio.mjs';
import { reframeVideo } from './edit/reframe.mjs';
import { videoToGif } from './edit/gif.mjs';
import { inspectMedia } from './edit/ffmpegCore.mjs';
import { validateFilmFile, isFilm } from './film/film.mjs';
import { loadStoryboard } from './schema/validate.mjs';
import { NOTES_LECTURE_DEF, notesLecture } from './notesLecture.mjs';
import { NEWS_EXPLAINER_DEF, newsExplainer } from './newsExplainer.mjs';

// scenes[3] is scene number 4 for video_storyboard set_scene: say both.
const scenePath = (p) => String(p || '').replace(/^scenes\[(\d+)\]/, (m, n) => `${m} (scene ${+n + 1})`);
const fmtErrors = (errs) => errs.map((e, i) => `${i + 1}. ${scenePath(e.path) || '(file)'}: ${e.message}${e.fix ? ` → FIX: ${e.fix}` : ''}`).join('\n');
const fmtWarn = (w) => w.length ? `\nAuto-corrected / notes:\n${w.slice(0, 12).map(x => `- ${x.path}: ${x.message}`).join('\n')}` : '';
const needFile = (p) => {
  if (!p) return { ok: false, text: 'Missing parameter "storyboard" (path to storyboard.json).' };
  if (!fs.existsSync(p)) return { ok: false, text: `File not found: ${p}. Start the storyboard with video_storyboard (action "start") first.` };
  return null;
};
const imageData = (file) => fs.existsSync(file) ? `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}` : undefined;

export const TOOL_DEFS = [
  NOTES_LECTURE_DEF,
  NEWS_EXPLAINER_DEF,
  { name: 'video_templates', description: 'Get the storyboard reference for one kind of video: its scene recipe, templates, fields, characters, voices and a complete example. Call once before writing a storyboard.', parameters: { type: 'object', properties: { type: { type: 'string', enum: ['ad', 'demo', 'explainer', 'story', 'reel', 'howto', 'greeting', 'announcement'], description: 'kind of video: ad, demo (app walkthrough), explainer (teach an idea), story (kids story / cartoon with characters), reel (short vertical), howto (steps), greeting (festival or birthday wishes), announcement' }, platform: { type: 'string', enum: ['youtube', 'youtube-short', 'insta-reel', 'insta-post', 'insta-story', 'whatsapp-status', 'tiktok', 'square', 'linkedin'], description: 'where the video will be posted (optional)' }, look: { type: 'string', enum: ['2d', '3d', '3d-cartoon', 'stickman'], description: '3d-cartoon when the user says "3D cartoon" (outlined toon characters, painted backdrops, story videos); 3d for a 3D cartoon (adds the 3D guide); stickman for hand-drawn stick figures in an art style (adds the stickman guide: styles, faces, props)' }, format: { type: 'string', enum: ['countdown', 'facts', 'myth', 'quiz', 'poll', 'chat', 'post', 'beforeafter', 'data', 'documentary', 'news'], description: 'how the video is told: countdown (Top N), facts (rapid-fire), myth (myth vs truth), quiz, poll (would you rather), chat (chat story), post (post story / POV), beforeafter (before and after), data (charts), documentary (map and timeline), news (news update). Adds its recipe and example' } }, required: [] } },
  { name: 'video_validate', description: 'Validate a storyboard JSON file. Returns errors, each with an exact fix.', parameters: { type: 'object', properties: { storyboard: { type: 'string', description: 'path to storyboard.json' } }, required: ['storyboard'] } },
  { name: 'video_preview', description: 'Build the video without rendering and run layout checks. Returns problems with fixes and a contact sheet image of every scene. Run before video_render.', parameters: { type: 'object', properties: { storyboard: { type: 'string', description: 'path to storyboard.json' } }, required: ['storyboard'] } },
  { name: 'video_render', description: 'Render the final MP4 with voiceover, music and captions. Takes 1-3 minutes.', parameters: { type: 'object', properties: { draft: { type: 'boolean', description: 'quick look first: 8 frames/s at half size, written to draft.mp4 in a few seconds; then render without draft for the real video' }, storyboard: { type: 'string', description: 'path to storyboard.json' }, out: { type: 'string', description: 'optional output .mp4 path' }, fps: { type: 'number', description: 'optional, default 30' } }, required: ['storyboard'] } },
  { name: 'video_film_render', description: 'Render a long video (film) made of sequences of short shots: { "title", ...storyboard fields, "sequences": [ { "id", "title", "music": { "style" }, "shots": [ <scene with optional "id">, ... ] } ] }. Shots render in parallel and are cached, so changing one shot re-renders only that shot. Also accepts a normal storyboard. Can take several minutes for long films.', parameters: { type: 'object', properties: { film: { type: 'string', description: 'path to film.json (or storyboard.json)' }, workers: { type: 'number', description: 'parallel render workers (default and maximum: 1 on computers with up to 8 CPU threads, 2 on bigger ones, 1 on battery, so the computer does not overheat; OPSCODE_VIDEO_LOAD=full lifts the limit)' }, only: { type: 'array', items: { type: 'string' }, description: 'optional: render only these shot ids' }, force: { type: 'boolean', description: 'ignore the cache and render every shot again' }, out: { type: 'string', description: 'optional output .mp4 path' } }, required: ['film'] } },
  { name: 'video_film_status', description: 'Show a film project: sequences, shots done / failed / not rendered yet, last render. Use it to resume a long render.', parameters: { type: 'object', properties: { film: { type: 'string', description: 'path to film.json' } }, required: ['film'] } },
  { name: 'video_assets', description: 'Manage downloads: the 3D packs used by "look": "3d" (characters 5.8 MB, CC0 by Quaternius; world scenery 2.2 MB, CC0 by Kenney), and the Whisper speech models that hear words for word-by-word captions (whisper-small 240 MB, all languages incl. Hindi; whisper-base 76 MB, English; plus a ~100 MB speech engine on first install). action: list, install (download and verify), remove; optional set (default: both 3D packs). Ask the user before installing a speech model.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'install', 'remove'] }, set: { type: 'string', enum: ['3d-starter', '3d-world', 'whisper-small', 'whisper-base'] } }, required: ['action'] } },
  { name: 'video_character', description: 'Designed 3D characters (cast "design"). action sheet: render a turnaround sheet (front, 3/4, side, back, moods, walk) of cast member "id" from the storyboard and return it as an image to check; save: store that design in the character library so any video can use "design": "library:<id>"; list: show saved characters.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['sheet', 'save', 'list'] }, storyboard: { type: 'string' }, id: { type: 'string', description: 'cast id' } }, required: ['action'] } },
  { name: 'video_capture', description: 'Screenshot a web page or local app URL into a PNG for use in a storyboard. Optional crop in pixels.', parameters: { type: 'object', properties: { url: { type: 'string' }, out: { type: 'string', description: 'output .png path' }, width: { type: 'number' }, height: { type: 'number' }, crop: { type: 'string', description: 'x,y,w,h in pixels (optional)' }, waitMs: { type: 'number' } }, required: ['url', 'out'] } },
  { name: 'video_doctor', description: 'Check that Chrome, ffmpeg and voices work. Use install=true to download a missing browser.', parameters: { type: 'object', properties: { install: { type: 'boolean' } }, required: [] } },

  { name: 'video_captions', description: 'Add word-by-word captions to ANY video file (recorded, uploaded, or cut with the editing tools): Whisper hears every word and when it is said, then the captions are burned into a new MP4 and saved as .srt/.vtt subtitles plus an editable .words.json. Works in English, Hindi and other languages (detected automatically). Needs the speech model once (video_assets install whisper-small, 240 MB; ask the user first). Videos made with video_render already have captions; use this for other videos.', parameters: { type: 'object', properties: {
    input: { type: 'string', description: 'video file to caption' },
    style: { type: 'string', enum: ['pop', 'karaoke', 'line'], description: 'pop: 1-3 big words at a time (reels, shorts); karaoke: a line with the spoken word lit up; line: classic subtitles. Default: from platform, else pop for vertical and karaoke for wide videos' },
    position: { type: 'string', enum: ['bottom', 'middle', 'top'] },
    language: { type: 'string', description: 'auto (default), or e.g. en, hi, Hindi' },
    quality: { type: 'string', enum: ['balanced', 'fast'], description: 'balanced (default, small model, all languages); fast (base model, English only)' },
    script: { type: 'string', description: 'optional: the exact words that are spoken (text, or a .txt path). Captions then use this spelling (names, brands, Hindi in Devanagari) with the heard timing. *stars* highlight words' },
    words: { type: 'string', description: 'optional: an edited .words.json from an earlier call; burns again without listening' },
    platform: { type: 'string', enum: ['youtube', 'youtube-short', 'insta-reel', 'insta-post', 'insta-story', 'whatsapp-status', 'tiktok', 'square', 'linkedin'], description: 'keeps captions clear of the app\'s buttons and picks the style' },
    highlight: { type: 'string', description: 'colour of the spoken word, e.g. #ffd23f' },
    burn: { type: 'boolean', description: 'false: only write the .srt/.vtt/.words.json files (default true)' },
    out: { type: 'string', description: 'output .mp4 path (default: <input>-captions.mp4)' },
  }, required: ['input'] } },

  // FFmpeg Video Editing Suite tools
  {
    name: 'video_trim',
    description: 'Cut, shorten, or trim a video between start and end timestamps. Supports frame-accurate re-encoding or fast lossless cut.',
    parameters: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'path to input video file (e.g. video/demo.mp4)' },
        start: { type: 'string', description: 'start time in seconds (e.g. 5.5) or timestamp ("00:00:05.5")' },
        end: { type: 'string', description: 'end time in seconds (e.g. 20.0) or timestamp ("00:00:20")' },
        duration: { type: 'number', description: 'optional cut duration in seconds (alternative to end)' },
        mode: { type: 'string', enum: ['exact', 'fast'], description: 'cut mode: "exact" (frame-accurate re-encode, default) or "fast" (lossless stream copy)' },
        out: { type: 'string', description: 'optional output .mp4 path' },
      },
      required: ['input'],
    },
  },
  {
    name: 'video_concat',
    description: 'Merge or splice multiple video clips sequentially into a single video file. Normalizes resolutions and audio tracks automatically.',
    parameters: {
      type: 'object',
      properties: {
        inputs: {
          type: 'array',
          items: { type: 'string' },
          description: 'ordered list of video file paths to merge',
        },
        mode: { type: 'string', enum: ['auto', 'copy', 'reencode'], description: 'concat mode: "auto" (default), "copy" (lossless if formats match), or "reencode"' },
        out: { type: 'string', description: 'optional output .mp4 path' },
      },
      required: ['inputs'],
    },
  },
  {
    name: 'video_audio_mix',
    description: 'Mix background music (BGM) with video narration, replace audio track, or adjust volume balance.',
    parameters: {
      type: 'object',
      properties: {
        video: { type: 'string', description: 'path to video file' },
        audio: { type: 'string', description: 'path to audio/music file (MP3, WAV, AAC, M4A)' },
        mode: { type: 'string', enum: ['mix', 'replace'], description: '"mix" overlays audio onto existing video audio (default); "replace" swaps audio entirely' },
        audioVolume: { type: 'number', description: 'volume factor for added audio track (0.0 to 2.0, default 0.3 for BGM)' },
        originalVolume: { type: 'number', description: 'volume factor for original video audio (default 1.0)' },
        loopAudio: { type: 'boolean', description: 'loop audio to cover entire video length if audio is shorter (default true)' },
        out: { type: 'string', description: 'optional output .mp4 path' },
      },
      required: ['video', 'audio'],
    },
  },
  {
    name: 'video_reframe',
    description: 'Change video aspect ratio between landscape 16:9, vertical 9:16 (Instagram Reel / YouTube Shorts / TikTok), and 1:1 Square. Uses smart blurred background padding, center crop, or letterbox.',
    parameters: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'path to input video file' },
        format: { type: 'string', enum: ['9:16', '16:9', '1:1', '4:5'], description: 'target aspect ratio: "9:16" (Reels/Shorts), "16:9" (YouTube/landscape), "1:1" (Square), "4:5" (Portrait feed)' },
        style: { type: 'string', enum: ['blur_pad', 'crop', 'fit'], description: 'reframing style: "blur_pad" (blurred zoomed video background, default), "crop" (center-crop to fill), "fit" (letterboxed with black padding)' },
        out: { type: 'string', description: 'optional output .mp4 path' },
      },
      required: ['input', 'format'],
    },
  },
  {
    name: 'video_inspect',
    description: 'Inspect a video or audio file and return detailed metadata: duration, resolution, fps, bitrate, audio channels, codecs, and size.',
    parameters: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'path to video or audio file to inspect' },
      },
      required: ['input'],
    },
  },
  {
    name: 'video_to_gif',
    description: 'Convert a video or trimmed segment into a high-quality animated GIF with 256-color palette optimization.',
    parameters: {
      type: 'object',
      properties: {
        input: { type: 'string', description: 'path to input video file' },
        start: { type: 'string', description: 'start time in seconds or timestamp (default 0)' },
        duration: { type: 'number', description: 'GIF duration in seconds (default 5, max 30)' },
        fps: { type: 'number', description: 'frames per second (default 15, max 30)' },
        width: { type: 'number', description: 'max pixel width (default 480)' },
        out: { type: 'string', description: 'optional output .gif path' },
      },
      required: ['input'],
    },
  },
  { name: 'video_voices', description: 'Voices for narration and characters. status: which voice service is in use (built-in, or ElevenLabs when the user connected it) and credits left. list: ElevenLabs voices to choose from, best match first, filtered by gender, age, language or a search word. test: speak one short line with a voice (costs a few characters).', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['status', 'list', 'test'] }, gender: { type: 'string', enum: ['male', 'female'] }, age: { type: 'string', enum: ['kid', 'adult', 'old'] }, language: { type: 'string', description: 'hi or en' }, role: { type: 'string', enum: ['narrator', 'character'] }, search: { type: 'string', description: 'e.g. "deep", "cartoon", "calm"' }, voice: { type: 'string', description: 'test: the voice name' }, text: { type: 'string', description: 'test: what to say (short)' } }, required: [] } },
  { name: 'video_status', description: 'Where the video projects in this workspace stand, read from the files on disk: each storyboard.json / film.json, whether it is valid, the finished MP4 and the next step. Call it first when the user says continue / resume, after a revert, in a new chat about an earlier video, or whenever you are not sure a file exists. Never claim a file was written or is missing without a tool result.', parameters: { type: 'object', properties: { path: { type: 'string', description: 'optional: a storyboard/film path or a project folder; default: the whole workspace' } }, required: [] } },
  { name: 'video_defaults', description: 'The user\'s lasting video preferences, kept across chats: channel name, closing line, language, voice, art style, look, platform, music, caption style, notes. action "get" at the start of a new video (use them unless the user asks otherwise); action "set" with values when the user states a lasting preference ("always end with my channel name X"); an empty value removes it.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['get', 'set'] }, values: { type: 'object', properties: { channel: { type: 'string' }, endLine: { type: 'string' }, language: { type: 'string' }, voice: { type: 'string' }, style: { type: 'string' }, look: { type: 'string' }, platform: { type: 'string' }, music: { type: 'string' }, captions: { type: 'string' }, notes: { type: 'string' } } } }, required: ['action'] } },
  { name: 'video_read_document', description: 'Read a document the user attached for a video: PDF (also scanned PDFs, read with OCR), image (PNG/JPEG with text) or text file. Hindi and English by default. Use it instead of pdftotext, Python or OCR commands. Results are cached, so reading again is instant.', parameters: { type: 'object', properties: { path: { type: 'string', description: 'the file' }, pages: { type: 'string', description: 'optional pages, e.g. "1-3,5"' }, languages: { type: 'array', items: { type: 'string' }, description: 'OCR languages, default ["hi","en"]' } }, required: ['path'] } },
  { name: 'video_storyboard', description: 'Write and change the storyboard in small steps (long write_file calls get cut off). action "start": fields = top-level settings (title, type, platform, voice, cast, look, art, music, captions); it is saved as video/<name>/storyboard.json. action "add_scenes": scenes = 1-4 scene objects, appended in order (or after scene number "after"). action "set_scene": scene = number (1 = first), fields = only the fields to change (null removes one; replace: true replaces the whole scene). action "remove_scene": scene = number. action "set": change top-level settings. action "show": outline of all scenes. action "to_film": turn a storyboard with more than 16 scenes into film.json.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['start', 'add_scenes', 'set_scene', 'remove_scene', 'set', 'show', 'to_film'] }, path: { type: 'string', description: 'the storyboard file or project folder (start: optional; the project is named from the title)' }, fields: { type: 'object', description: 'start/set: top-level settings; set_scene: fields of that scene' }, scenes: { type: 'array', items: { type: 'object' }, description: 'add_scenes: 1-4 scenes' }, scene: { type: 'number', description: 'set_scene/remove_scene: scene number, 1 = first' }, after: { type: 'number', description: 'add_scenes: insert after this scene number (0 = at the start); default: at the end' }, replace: { type: 'boolean' }, overwrite: { type: 'boolean', description: 'start: replace an existing storyboard' } }, required: ['action'] } },
  ...HF_TOOL_DEFS,
];

/** Speed of a render, and a hint when 3D could not use the graphics card. */
export function speedText(r) {
  const load = r.loadNotes?.length ? `\nComputer load: ${r.loadNotes.join('; ')}.` : '';
  if (!r.has3d) return load;
  return load + (r.gpu
    ? `\n3D speed: ${r.renderFps} frames/s on the graphics card (GPU), ${r.workers} worker(s).`
    : `\n3D speed: ${r.renderFps} frames/s on the CPU (no GPU found; 3D drawn at 2/3 resolution). Tell the user: rendering is faster with working graphics drivers (run video_doctor).`);
}

function extrasText(x = {}) {
  const out = [];
  if (x.srt) out.push(`Subtitles: ${x.srt} and ${x.vtt} (upload with the video)`);
  if (x.thumbnail) out.push(`YouTube thumbnail: ${x.thumbnail}`);
  if (x.description) out.push(`Title/description${x.chapters ? ` with ${x.chapters} chapters` : ''}: ${x.description}`);
  if (x.cover) out.push(`Cover image: ${x.cover}`);
  if (x.coverGrid) out.push(`Profile-grid cover (3:4): ${x.coverGrid}`);
  if (x.parts?.length) out.push(`Split into ${x.parts.length} parts for WhatsApp status: ${x.parts.join(', ')}`);
  if (x.error) out.push(x.error);
  return out.length ? '\n' + out.join('\n') : '';
}

/** video_assets for the Whisper speech engine and models (plan 13). */
async function speechAssets(act, set, onProgress) {
  const { runtimeStatus, installRuntime, removeRuntime } = await import('./asr/runtime.mjs');
  const { modelStatus, installModel, removeModel, MODEL_DIR } = await import('./asr/models.mjs');
  const id = set ? set.replace(/^whisper-/, '') : null;
  let ok = true, note = '';
  try {
    if (act === 'install' && id) {
      const rt = await installRuntime({ onProgress });
      await installModel(id, { onProgress });
      note = rt.already ? '' : `Speech engine installed (${rt.sizeMB} MB${rt.freedMB ? `, trimmed ${rt.freedMB} MB not needed on this computer` : ''}).`;
    } else if (act === 'remove' && id) {
      removeModel(id);
      if (!modelStatus().some(m => m.installed)) { removeRuntime(); note = 'No speech model left, so the speech engine was removed too.'; }
    }
  } catch (e) { ok = false; note = `Failed: ${e.message}${e.fix ? ` → ${e.fix}` : ''}`; }
  const rt = runtimeStatus(), models = modelStatus();
  const lines = models.map(m => `  ${m.installed ? '✓' : '·'} ${m.set}: ${m.label}, ${m.sizeMB} MB`);
  const text = `Speech models for word-by-word captions (Whisper, MIT licence): engine ${rt.installed ? `installed (${rt.sizeMB} MB)` : 'not installed (~100 MB, installed with the first model)'}\n${lines.join('\n')}${note ? `\n${note}` : ''}\nFolder: ${MODEL_DIR}`;
  return { ok, text, data: { runtime: rt, models } };
}

export async function runTool(name, params = {}, { cwd = process.cwd(), onProgress = () => {} } = {}) {
  if (isHfTool(name)) return runHfTool(name, params, { cwd, onProgress });
  if (name === 'video_notes_lecture') return notesLecture(params, { cwd, onProgress });
  if (name === 'video_news_explainer') return newsExplainer(params, { cwd, onProgress });
  if (name === 'video_voices') { const { runVoicesTool } = await import('./audio/voices-tool.mjs'); return runVoicesTool(params, { cwd }); }
  const abs = (p) => (p ? path.resolve(cwd, String(p)) : p);
  switch (name) {
    case 'video_read_document': {
      const { readDocument, documentText } = await import('./input/readDocument.mjs');
      try {
        const r = await readDocument(abs(params.path), { pages: params.pages, langs: Array.isArray(params.languages) && params.languages.length ? params.languages : undefined, onProgress });
        return { ok: true, text: documentText(r), data: { file: r.file, method: r.method, pages: r.pages.length, textFile: r.textFile, chars: r.chars } };
      } catch (e) { return { ok: false, text: `Could not read the document: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}` }; }
    }

    case 'video_storyboard': {
      const { storyboardTool } = await import('./project/storyboard.mjs');
      return storyboardTool(params, { cwd });
    }

    case 'video_status': {
      const { projectStatus, statusText } = await import('./project/status.mjs');
      const rows = projectStatus(cwd, params.path);
      return { ok: true, text: statusText(rows, cwd, params.path), data: { projects: rows } };
    }

    case 'video_defaults': {
      const { loadDefaults, saveDefaults, defaultsText } = await import('./project/defaults.mjs');
      const d = params.action === 'set' ? saveDefaults(params.values || {}) : loadDefaults();
      return { ok: true, text: (params.action === 'set' ? 'Saved. ' : '') + defaultsText(d), data: d };
    }

    case 'video_templates':
      return { ok: true, text: templatesDoc(params.type, params.platform, params.look, params.format), data: { type: resolveType(params.type), example: isToonName(params.look) ? TOON_EXAMPLE : /^(stick|line[ -]?art)/i.test(String(params.look || '')) ? STICK_EXAMPLE : resolveType(params.type) === 'story' ? (/3d|cgi|pixar/i.test(String(params.look || '')) ? STORY_EXAMPLE_3D : STORY_EXAMPLE) : EXAMPLE } };

    case 'video_validate': {
      const file = abs(params.storyboard); const miss = needFile(file); if (miss) return miss;
      let raw = null; try { raw = loadStoryboard(file); } catch { /* reported by validateFile */ }
      if (isFilm(raw)) {
        const f = validateFilmFile(file);
        if (f.ok) return { ok: true, text: `Film is valid: ${f.sequences.length} sequence(s), ${f.shots.length} shot(s). Next: call video_film_render.${fmtWarn(f.warnings)}`, data: { warnings: f.warnings, sequences: f.sequences } };
        return { ok: false, text: `Film has ${f.errors.length} error(s). Fix each one, then call video_validate again:\n${fmtErrors(f.errors)}${fmtWarn(f.warnings)}`, data: { errors: f.errors, warnings: f.warnings } };
      }
      const v = validateFile(file);
      // Values the validator repaired (e.g. "rate": 5 -> "+5%", a hex skin colour -> "light") are saved,
      // so later edits and renders see the corrected file.
      const fixed = (v.warnings || []).filter(w => w.autoFixed);
      if (fixed.length && v.storyboard) { try { fs.writeFileSync(file, JSON.stringify(v.storyboard, null, 2) + '\n'); } catch { /* read-only: the fixes still apply when rendering */ } }
      if (v.ok) return { ok: true, text: `Storyboard is valid (${v.storyboard.scenes.length} scenes, format ${v.storyboard.format}). Next: call video_preview.${fmtWarn(v.warnings)}`, data: { warnings: v.warnings } };
      return { ok: false, text: `Storyboard has ${v.errors.length} error(s). Fix each one with video_storyboard (set_scene with the scene number, or set for settings), then call video_validate again:\n${fmtErrors(v.errors)}${fmtWarn(v.warnings)}`, data: { errors: v.errors, warnings: v.warnings } };
    }

    case 'video_preview': {
      const file = abs(params.storyboard); const miss = needFile(file); if (miss) return miss;
      let p;
      try { p = await prepare(file, { voice: 'skip', onProgress }); }
      catch (e) { if (e.details) return { ok: false, text: `Storyboard is not valid yet:\n${fmtErrors(e.details.errors)}`, data: e.details }; throw e; }
      const r = await runCheck({ build: p.build, storyboard: p.storyboard, outDir: p.outDir });
      const lines = r.issues.map((i, k) => `${k + 1}. [${i.severity}] scene ${i.scene} (${i.template}): ${i.message} → FIX: ${i.fix}`);
      const head = r.errors ? `Found ${r.errors} layout error(s) and ${r.warnings} warning(s). Fix the errors, then call video_preview again.`
        : r.warnings ? `No layout errors. ${r.warnings} warning(s) you may fix. When happy, call video_render with draft: true for a quick look (about 15 s), show it, then video_render for the real video.`
        : 'Layout looks clean. Next: video_render with draft: true for a quick look (about 15 s), show it to the user, then video_render for the real video.';
      return {
        ok: r.ok,
        text: `${head}\nEstimated length: ${Math.round(r.duration)} s (final length follows the voice).\nPreview page: ${p.build.file}\nContact sheet: ${r.contactSheet}${lines.length ? '\n' + lines.join('\n') : ''}`,
        image: imageData(r.contactSheet),
        imageFile: r.contactSheet,
        data: { issues: r.issues, contactSheet: r.contactSheet, preview: p.build.file },
      };
    }

    case 'video_render': {
      const file = abs(params.storyboard); const miss = needFile(file); if (miss) return miss;
      try {
        const r = await render(file, { out: abs(params.out), fps: params.fps ? Number(params.fps) : undefined, workers: params.workers ? Number(params.workers) : undefined, draft: !!params.draft, onProgress });
        if (!r.file || !fs.existsSync(r.file) || fs.statSync(r.file).size < 1024) return { ok: false, text: `Render finished but the video file is missing or empty: ${r.file}. Call video_render again.` };
        // Saved defaults (channel name, closing line) the video does not contain: say so, once, so the agent offers the fix.
        let defaultsNote = '';
        try {
          const { loadDefaults } = await import('./project/defaults.mjs');
          const d = loadDefaults();
          const text = fs.readFileSync(file, 'utf8');
          const missing = ['channel', 'endLine'].filter(k => d[k] && !text.includes(d[k]));
          if (missing.length && !params.draft) defaultsNote = `\nNot in this video yet: ${missing.map(k => `${k === 'channel' ? 'your channel name' : 'your closing line'} "${d[k]}"`).join(' and ')}. Offer to add it to the last scene.`;
        } catch { /* no defaults */ }
        return {
          ok: true,
          text: `Video rendered: ${r.file}\n${r.width}×${r.height} ${r.format}${r.platform ? ` for ${r.platform}` : ''}, ${r.duration.toFixed(1)} s, ${r.sizeMB} MB, voice: ${r.voice}, music: ${r.music}, captions: ${r.captions}. Took ${r.seconds} s.${r.draft ? ' This is a DRAFT (8 frames/s, half size) to check the look: show it to the user and render without draft for the real video.' : ''}${r.reusedSegments ? ` Resumed: reused ${r.reusedSegments} part(s) finished by an earlier render.` : ''}${speedText(r)}\nPoster frame: ${r.poster}${extrasText(r.extras)}${r.lengthNote ? `\nNote: ${r.lengthNote}` : ''}${r.captionTiming ? `\nCaption timing: ${r.captionTiming}` : ''}\nTell the user where the file is${r.extras && Object.keys(r.extras).length ? ' and list the extra files' : ''}.${defaultsNote}`,
          image: r.poster ? imageData(r.poster) : undefined,
          imageFile: r.poster || undefined,
          data: r,
        };
      } catch (e) {
        if (e.details) return { ok: false, text: `Storyboard is not valid:\n${fmtErrors(e.details.errors)}`, data: e.details };
        return { ok: false, text: `Render failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}` };
      }
    }

    case 'video_film_render': {
      const file = abs(params.film || params.storyboard); const miss = needFile(file); if (miss) return miss;
      try {
        const { renderFilm } = await import('./film/renderFilm.mjs');
        const r = await renderFilm(file, { out: abs(params.out), workers: params.workers ? Number(params.workers) : undefined, only: params.only, force: !!params.force, onProgress });
        if (!r.ok) return { ok: false, text: `Film not finished: ${r.error}.\n${r.failures.map(f => `- shot ${f.shot}: ${f.error}`).join('\n')}${r.notRendered.length ? `\nNot rendered: ${r.notRendered.join(', ')}` : ''}\nFIX: ${r.fix}`, data: r };
        const mins = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);
        return {
          ok: true,
          text: `Film rendered: ${r.file}\n${r.width}×${r.height}, ${mins(r.duration)}, ${r.sequences} sequence(s), ${r.shots} shots (${r.rendered} rendered, ${r.cached} reused), ${r.workers} workers, ${r.sizeMB} MB. Took ${mins(r.seconds)}.${r.loadNotes?.length ? `\nComputer load: ${r.loadNotes.join('; ')}.` : ''}${r.srt ? `\nSubtitles: ${r.srt}${r.vtt ? ` and ${r.vtt}` : ''}` : ''}${r.chapters ? `\nChapters: ${r.chapters}` : ''}${r.captionTiming ? `\nCaption timing: ${r.captionTiming}` : ''}\nProject folder: ${r.project}\nTell the user where the file is.`,
          image: r.poster ? imageData(r.poster) : undefined,
          imageFile: r.poster || undefined,
          data: r,
        };
      } catch (e) {
        if (e.details) return { ok: false, text: `Film is not valid:\n${fmtErrors(e.details.errors)}`, data: e.details };
        return { ok: false, text: `Film render failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}` };
      }
    }

    case 'video_film_status': {
      const file = abs(params.film || params.storyboard); const miss = needFile(file); if (miss) return miss;
      const { filmStatus } = await import('./film/renderFilm.mjs');
      const s = filmStatus(file);
      if (!s.project) return { ok: false, text: `Film is not valid:\n${fmtErrors(s.errors)}`, data: s };
      const failed = s.rows.filter(r => r.status === 'failed').map(r => `- ${r.id}: ${r.error}`);
      return { ok: true, text: `"${s.title}": ${s.shots} shots in ${s.sequences.length} sequence(s). Done ${s.done}, failed ${s.failed}, waiting ${s.queued}, never rendered ${s.new}.${s.lastRender ? `\nLast film: ${s.lastRender.file} (${Math.round(s.lastRender.duration)} s)` : ''}${failed.length ? `\nFailed:\n${failed.join('\n')}` : ''}\nCall video_film_render to finish (finished shots are reused).`, data: s };
    }

    case 'video_assets': {
      const { assetStatus, installAssets, removeAssets, SETS } = await import('./assets/assets.mjs');
      const act = params.action || 'list';
      let speechText = '', speechData = null;
      if (/^whisper-/.test(params.set || '') || act === 'list') {
        const speech = await speechAssets(act, params.set, onProgress);
        if (params.set) return speech;
        speechText = speech.text; speechData = speech.data;
      }
      const sets = params.set && SETS[params.set] ? [params.set] : Object.keys(SETS);
      const parts = [];
      let ok = true;
      const data = {};
      for (const set of sets) {
        const st = act === 'install' ? await installAssets(set, { onProgress }) : act === 'remove' ? removeAssets(set) : assetStatus(set);
        data[set] = st;
        if (st.failed?.length) ok = false;
        const lines = set === '3d-starter' ? st.models.map(m => `  ${m.installed ? '✓' : '·'} ${m.kind}: ${m.name} (${m.sizeKB} KB)`) : [`  ${st.models.filter(m => m.installed).length} props: ${st.models.map(m => m.name).join(', ')}`];
        parts.push(`${st.title}: ${st.installed}/${st.total} installed (${st.sizeMB} MB)\n${lines.join('\n')}${st.failed?.length ? `\n  Failed: ${st.failed.map(f => `${f.kind || f.name}: ${f.error}`).join('; ')}` : ''}\n  Credit: ${st.credit}`);
      }
      if (speechData) data.speech = speechData;
      return { ok, text: `${parts.join('\n')}\nFolder: ${Object.values(data)[0].dir}\n${act === 'list' ? 'Run with action "install" to download (one time). Without them, 3D characters and places are built in code.' : 'Installed packs are used automatically in 3D videos.'}${speechText ? `\n\n${speechText}` : ''}`, data };
    }

    case 'video_character': {
      const act = params.action || 'list';
      if (act === 'list') {
        const { listLibrary, LIBRARY_DIR } = await import('./characters/library.mjs');
        const all = listLibrary();
        return { ok: true, text: all.length ? `${all.length} saved character(s) in ${LIBRARY_DIR}:\n${all.map(c => `- ${c.id}: ${c.name} (${c.design?.plan || c.kind})`).join('\n')}\nUse one with "design": "library:<id>" in a cast entry.` : 'No saved characters yet. Design one in "cast" (design), check it with action sheet, then action save.', data: all };
      }
      const file = abs(params.storyboard); const miss = needFile(file); if (miss) return miss;
      if (!params.id) return { ok: false, text: 'Missing "id" (the cast id of the character).' };
      if (act === 'save') {
        const v = validateFile(file);
        const entry = (v.storyboard?.cast || []).find(c => c.id === String(params.id).toLowerCase());
        if (!entry || !entry.design) return { ok: false, text: `Cast member "${params.id}" has no "design" to save.` };
        const { saveLibraryCharacter, LIBRARY_DIR } = await import('./characters/library.mjs');
        const rec = saveLibraryCharacter(entry);
        // Thumbnail for galleries: the front view of the turnaround sheet (rendered now if there is none).
        try {
          let sheet = path.join(path.dirname(file), 'out', `character-${entry.id}.png`);
          if (!fs.existsSync(sheet)) { const { characterSheet } = await import('./characters/sheet.mjs'); sheet = (await characterSheet(file, entry.id)).file; }
          const { findFfmpeg } = await import('./deps/locate.mjs');
          const { execFileSync } = await import('node:child_process');
          execFileSync(findFfmpeg(), ['-y', '-loglevel', 'error', '-i', sheet, '-vf', 'crop=360:360:0:0,scale=192:192', '-q:v', '4', path.join(LIBRARY_DIR, `${rec.id}.jpg`)]);
        } catch { /* the character is saved; only the picture is missing */ }
        return { ok: true, text: `Saved "${rec.name}" to the character library (${rec.file}). Any video can now use: { "id": "${rec.id}", "design": "library:${rec.id}" }.`, data: rec };
      }
      try {
        const { characterSheet } = await import('./characters/sheet.mjs');
        const r = await characterSheet(file, params.id, { out: abs(params.out) });
        return { ok: true, text: `Character sheet for ${r.name}: ${r.file} (${r.views.join(', ')}). Check it: does it look like the description? If not, change the design fields and run sheet again. When it is right, run action save.`, image: `data:image/png;base64,${fs.readFileSync(r.file).toString('base64')}`, imageFile: r.file, data: r };
      } catch (e) { return { ok: false, text: `Character sheet failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}` }; }
    }

    case 'video_capture': {
      try {
        const r = await capture({ url: String(params.url), out: abs(params.out), width: params.width, height: params.height, crop: params.crop, waitMs: params.waitMs });
        return { ok: true, text: `Saved ${r.out} (${r.width}×${r.height}). Use it as "image" in a scene (path relative to the storyboard).`, image: `data:image/png;base64,${fs.readFileSync(r.out).toString('base64')}`, imageFile: r.out, data: r };
      } catch (e) { return { ok: false, text: `Capture failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}` }; }
    }

    case 'video_doctor': {
      const r = await doctor({ install: !!params.install });
      const lines = r.items.map(i => `${i.ok ? '✓' : '✗'} ${i.name}: ${i.detail}${i.fix ? ` → ${i.fix}` : ''}`);
      return { ok: r.ok, text: `${r.ok ? 'Ready to make videos.' : 'Something is missing.'}\n${lines.join('\n')}`, data: r };
    }

    case 'video_captions': {
      try {
        const { videoCaptions } = await import('./captions/tool.mjs');
        const r = await videoCaptions(params, { cwd, onProgress });
        return { ...r, image: r.imageFile ? imageData(r.imageFile) : undefined };
      } catch (e) {
        const model = /speech (model|engine).*not installed/.test(e.message);
        return { ok: false, text: `Captions failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}${model ? '\nAsk the user first: it is a one-time download of about 340 MB (engine + model), then captions work offline.' : ''}`, data: { error: e.message, needsModel: model } };
      }
    }

    // FFmpeg Editing Suite Tool Cases
    case 'video_trim': {
      try {
        const r = await trimVideo(params, { cwd, onProgress });
        return {
          ok: true,
          videoFile: r.file,
          text: `Video trimmed successfully: ${r.file}\nDuration: ${r.duration.toFixed(1)} s (${r.formattedDuration}), ${r.width}×${r.height}, ${r.sizeMB} MB (mode: ${r.mode}, cut from ${r.start}s to ${r.end}s).`,
          image: r.poster ? imageData(r.poster) : undefined,
          imageFile: r.poster,
          data: r,
        };
      } catch (e) {
        return { ok: false, text: `Trim failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}`, data: { error: e.message } };
      }
    }

    case 'video_concat': {
      try {
        const r = await concatVideos(params, { cwd, onProgress });
        return {
          ok: true,
          videoFile: r.file,
          text: `Merged ${r.clipsCount} clips into: ${r.file}\nTotal duration: ${r.duration.toFixed(1)} s (${r.formattedDuration}), ${r.width}×${r.height}, ${r.sizeMB} MB.`,
          image: r.poster ? imageData(r.poster) : undefined,
          imageFile: r.poster,
          data: r,
        };
      } catch (e) {
        return { ok: false, text: `Concat failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}`, data: { error: e.message } };
      }
    }

    case 'video_audio_mix': {
      try {
        const r = await audioMix(params, { cwd, onProgress });
        return {
          ok: true,
          videoFile: r.file,
          text: `Audio ${r.mode} successful: ${r.file}\nDuration: ${r.duration.toFixed(1)} s, ${r.width}×${r.height}, ${r.sizeMB} MB (audio vol: ${r.audioVolume}, original vol: ${r.originalVolume}).`,
          image: r.poster ? imageData(r.poster) : undefined,
          imageFile: r.poster,
          data: r,
        };
      } catch (e) {
        return { ok: false, text: `Audio mix failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}`, data: { error: e.message } };
      }
    }

    case 'video_reframe': {
      try {
        const r = await reframeVideo(params, { cwd, onProgress });
        return {
          ok: true,
          videoFile: r.file,
          text: `Video reframed to ${r.format} (${r.formatDescription}): ${r.file}\nResolution: ${r.width}×${r.height}, style: ${r.style}, duration: ${r.duration.toFixed(1)} s, ${r.sizeMB} MB.`,
          image: r.poster ? imageData(r.poster) : undefined,
          imageFile: r.poster,
          data: r,
        };
      } catch (e) {
        return { ok: false, text: `Reframe failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}`, data: { error: e.message } };
      }
    }

    case 'video_inspect': {
      try {
        const r = await inspectMedia(params.input, { cwd });
        const summary = [
          `File: ${r.file} (${r.sizeMB} MB)`,
          `Duration: ${r.formattedDuration} (${r.duration} s)`,
          r.hasVideo ? `Video: ${r.width}×${r.height} (${r.aspectRatio}), ${r.fps} fps, codec: ${r.videoCodec}` : 'Video: None',
          r.hasAudio ? `Audio: codec ${r.audioCodec}` : 'Audio: None',
          r.bitrateKbps ? `Bitrate: ${r.bitrateKbps} kbps` : '',
        ].filter(Boolean).join('\n');
        return {
          ok: true,
          text: summary,
          data: r,
        };
      } catch (e) {
        return { ok: false, text: `Inspect failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}`, data: { error: e.message } };
      }
    }

    case 'video_to_gif': {
      try {
        const r = await videoToGif(params, { cwd, onProgress });
        return {
          ok: true,
          text: `Animated GIF created: ${r.file}\nWidth: ${r.width}px, ${r.fps} fps, length: ${r.duration}s, size: ${r.sizeMB} MB.`,
          image: `data:image/gif;base64,${fs.readFileSync(r.file).toString('base64')}`,
          imageFile: r.file,
          data: r,
        };
      } catch (e) {
        return { ok: false, text: `GIF creation failed: ${e.message}${e.fix ? `\nFIX: ${e.fix}` : ''}`, data: { error: e.message } };
      }
    }

    default:
      return { ok: false, text: `Unknown tool "${name}". Available: ${TOOL_DEFS.map(t => t.name).join(', ')}` };
  }
}
