// Lasting choices for this user's videos (channel name, end line, voice, style...), kept across
// chats in ~/.opscode/agents/video-studio/defaults.json.
import fs from 'node:fs';
import path from 'node:path';
import { HOME_DIR } from '../deps/locate.mjs';

export const DEFAULT_FIELDS = {
  channel: 'channel or brand name to show and say at the end',
  endLine: 'closing line, e.g. "Like, share and subscribe"',
  language: 'voice and text language, e.g. hi or en',
  voice: 'voice name to use for narration',
  style: 'art style id, e.g. madhubani or line-art',
  look: '2d, 3d or stickman',
  platform: 'where the user posts, e.g. youtube-short or insta-reel',
  music: 'music style, e.g. devotional',
  captions: 'caption style: pop, karaoke or line',
  notes: 'anything else to always do',
};

export const defaultsFile = (home = HOME_DIR) => path.join(home, 'defaults.json');

export function loadDefaults(home = HOME_DIR) {
  try { const j = JSON.parse(fs.readFileSync(defaultsFile(home), 'utf8')); return j && typeof j === 'object' ? j : {}; } catch { return {}; }
}

/** Merge values into the saved defaults; an empty string or null removes a field. */
export function saveDefaults(values = {}, home = HOME_DIR) {
  const cur = loadDefaults(home);
  for (const [k, v] of Object.entries(values)) {
    if (!(k in DEFAULT_FIELDS)) continue;
    if (v == null || String(v).trim() === '') delete cur[k];
    else cur[k] = String(v).slice(0, 300);
  }
  fs.mkdirSync(home, { recursive: true });
  const tmp = `${defaultsFile(home)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cur, null, 2));
  fs.renameSync(tmp, defaultsFile(home));
  return cur;
}

export function defaultsText(d) {
  const keys = Object.keys(d);
  if (!keys.length) return 'No saved defaults yet. When the user states a lasting preference (channel name, closing line, voice, style, platform), save it with video_defaults action "set".';
  return `Saved defaults for this user's videos (use them unless the user asks otherwise in this chat):\n${keys.map(k => `- ${k}: ${d[k]}`).join('\n')}`;
}
