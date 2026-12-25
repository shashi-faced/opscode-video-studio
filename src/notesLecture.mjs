// Handwritten notes lecture: the theme in which a pen writes notebook pages in time with a Sarvam
// teacher's voice (MCQs with a 5 s timer, chapter strip, end page with contact and subscribe,
// parts of at most 15 min, thumbnail, subtitles, YouTube text). Same engine as the Study Notes
// agent (src/notes/, copied by scripts/sync-notes-engine.mjs), so the videos are the same.
import { runTool as notesTool } from './notes/lib.mjs';

const ACTIONS = {
  guide: ['notes_guide'], write: ['notes_write'], read: ['notes_read'], check: ['notes_check'],
  images: ['notes_images'], render_pages: ['notes_render'], preview: ['notes_preview'], export: ['notes_export'],
  voices: ['notes_voices'], voice_sample: ['notes_voice_sample'], list: ['notes_list'],
  plan: ['notes_video', 'plan'], start: ['notes_video', 'start'], status: ['notes_video', 'status'], stop: ['notes_video', 'stop'],
};

export const NOTES_LECTURE_DEF = {
  name: 'video_notes_lecture',
  description: 'Theme "handwritten notes lecture" (type notes-lecture): a YouTube lecture (1920×1080) in which a pen writes handwritten notebook pages while a Sarvam teacher voice explains them; MCQs with a 5 s timer and the answer circled, chapter strip, end page with contact number and subscribe line, parts of at most 15 minutes, thumbnail with the channel logo, subtitles and YouTube text. No storyboard: the notes are a notes.json spec. Steps: guide (read once) → write (the whole spec, with a teacher\'s "say" narration per page) → check (fix OVER) → images (action images, images_action start/status/pick) → render_pages → preview → voices (choose the voice yourself) → plan (voice + length of each part) → start (background, 20-60 min) → status (files at the end). export gives the notes as PDF too.',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: Object.keys(ACTIONS) },
      project: { type: 'string', description: 'Project folder (absolute, or a name under ~/Documents/Study Notes). Omit for the last one used.' },
      name: { type: 'string', description: 'write: folder name for a new project.' },
      spec: { type: 'object', description: 'write: the whole notes.json {meta, images, pages, mcq}.' },
      part: { type: 'string', enum: ['all', 'pages', 'blocks', 'mcq', 'video', 'example'], description: 'guide: which part.' },
      page: { type: 'number', description: 'read: one page.' },
      pages: { type: 'array', items: { type: 'number' }, description: 'check / render_pages / preview: these pages.' },
      jobs: { type: 'number', description: 'render_pages: parallel processes (default 4).' },
      images_action: { type: 'string', enum: ['start', 'status', 'pick', 'list', 'stop'], description: 'images: what to do.' },
      keys: { type: 'array', items: { type: 'string' } }, versions: { type: 'number' }, picks: { type: 'object' }, sheet: { type: 'boolean' },
      formats: { type: 'string', description: 'export: pdf (default), pdf-print, jpg, png, pptx, docx, html.' },
      speaker: { type: 'string', description: 'voice_sample: Sarvam speaker.' }, text: { type: 'string' }, lang: { type: 'string' }, pace: { type: 'number' },
      voice: { type: 'object', description: 'plan/start: {speaker, pace (0.9-1.2, default 1.08), lang (hi-IN), model}' },
      max_minutes: { type: 'number', description: 'plan/start: longest part (default 15).' },
      parts: { type: 'array', items: { type: 'array', items: { type: 'number' } }, description: 'plan/start: pages of each part, to set them yourself.' },
      outro: { type: 'object', description: 'plan/start: {phone, contact_text, contact_title, say_contact, subscribe, contact_line}' },
      channel: { type: 'string' }, logo: { type: 'string', description: 'Path to the channel logo for the thumbnail.' },
      thumb: { type: 'object', description: '{title, range, parts: {"1": [line1, line2]}, badge}' }, youtube: { type: 'object', description: '{titles, tags, hashtags}' },
    },
    required: ['action'],
  },
};

export async function notesLecture(params = {}, ctx = {}) {
  const { action, images_action, ...rest } = params || {};
  const m = ACTIONS[action];
  if (!m) return { ok: false, text: `Unknown action "${action}". Use one of: ${Object.keys(ACTIONS).join(', ')}.` };
  const [tool, sub] = m;
  const p = { ...rest };
  if (sub) p.action = sub;
  if (tool === 'notes_images') p.action = images_action || 'status';
  const r = await notesTool(tool, p, ctx);
  return { ...r, text: inVideoStudio(r.text) };
}

// The engine's texts name the Study Notes tools; here they are actions of video_notes_lecture.
const NAMES = { notes_guide: 'guide', notes_write: 'write', notes_read: 'read', notes_check: 'check', notes_render: 'render_pages', notes_preview: 'preview',
  notes_export: 'export', notes_voices: 'voices', notes_voice_sample: 'voice_sample', notes_list: 'list', notes_doctor: 'guide' };
export function inVideoStudio(text = '') {
  return String(text)
    .replace(/notes_video (status|plan|start|stop)/g, 'video_notes_lecture action $1')
    .replace(/notes_video/g, 'video_notes_lecture (action plan / start / status)')
    .replace(/notes_images (start|status|pick|list|stop)/g, 'video_notes_lecture action images, images_action $1')
    .replace(/notes_images/g, 'video_notes_lecture action images')
    .replace(/\bnotes_[a-z_]+\b/g, (n) => (NAMES[n] ? `video_notes_lecture action ${NAMES[n]}` : n));
}
