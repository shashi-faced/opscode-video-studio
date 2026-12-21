// Voiceover: Microsoft Edge neural voices via msedge-tts, cached on disk.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { HOME_DIR } from '../deps/locate.mjs';
import { decodeMono, trimSilenceLead, normalisePeak, SR } from './wav.mjs';
import { speechParts, PART_GAP, captionTokens, stripTags } from '../timeline.mjs';
import { KIND_INFO } from '../compiler/characters.mjs';
import { loudness, levels } from '../asr/audio.mjs';
import { quietSpans } from './visemes.mjs';
import { matchRate } from '../captions/align.mjs';
import { voiceProvider } from '../secrets.mjs';
import { library, pickModel, assignVoices, speak as elevenSpeak } from './elevenlabs.mjs';
import { sarvamCast, speakSarvamCached } from './sarvam.mjs';
import { loadSecrets } from '../secrets.mjs';

/** Built-in (Edge) voice ids look like "hi-IN-SwaraNeural"; any other voice name belongs to ElevenLabs. */
export const isEdgeVoice = (v) => /^[a-z]{2,3}-[A-Z]{2}-\w+$/.test(String(v || ''));

// Character voices follow the narrator's language; age sets pitch and speed.
const VOICE_BY_LANG = {
  'hi-IN': { f: 'hi-IN-SwaraNeural', m: 'hi-IN-MadhurNeural' },
  'en-IN': { f: 'en-IN-NeerjaNeural', m: 'en-IN-PrabhatNeural' },
  'en-US': { f: 'en-US-AvaMultilingualNeural', m: 'en-US-AndrewMultilingualNeural' },
  'en-GB': { f: 'en-GB-SoniaNeural', m: 'en-GB-RyanNeural' },
};
const AGE_PROSODY = {
  kid: { pitch: 18, rate: '+6%' }, adult: { pitch: 0, rate: '+0%' }, old: { pitch: -8, rate: '-8%' },
  big: { pitch: -16, rate: '-4%' }, robot: { pitch: -6, rate: '+0%' },
};
const pct = (n) => `${n >= 0 ? '+' : ''}${n}%`;

/** Voice settings for every cast member (and bare kinds used as "who"). */
/** Gender and age a cast member speaks with: from its kind, or from its 3D Cartoon sheet when that says otherwise. */
export function voiceInfo(c) {
  const info = KIND_INFO[c.kind] || KIND_INFO.rabbit, t = c.toon || {};
  return { ...info, gender: t.gender || info.gender, age: { child: 'kid', teen: 'kid', adult: 'adult', old: 'old' }[t.age] || info.age };
}

export function castVoices(storyboard) {
  const narrator = storyboard.voice?.voice || 'en-IN-NeerjaExpressiveNeural';
  const lang = VOICE_BY_LANG[narrator.slice(0, 5)] ? narrator.slice(0, 5) : 'en-IN';
  const map = new Map();
  const used = new Map();
  const add = (key, c) => {
    const info = voiceInfo(c);
    const pros = AGE_PROSODY[info.age] || AGE_PROSODY.adult;
    const voice = (isEdgeVoice(c.voice) && c.voice) || VOICE_BY_LANG[lang][info.gender === 'm' ? 'm' : 'f'];
    let pitch = pros.pitch;
    // Two characters with the same voice and age would sound identical: shift each a little.
    const sig = `${voice}|${pitch}`;
    const n = used.get(sig) || 0;
    used.set(sig, n + 1);
    pitch += n * (n % 2 ? 7 : -7);
    map.set(key, { voice, pitch: c.pitch || pct(pitch), rate: c.rate || pros.rate });
  };
  for (const c of storyboard.cast || []) {
    const v = { ...c };
    add(String(c.id).toLowerCase(), v);
    if (c.name) map.set(String(c.name).toLowerCase(), map.get(String(c.id).toLowerCase()));
  }
  return {
    get(who) {
      const k = String(who || '').toLowerCase();
      if (!map.has(k)) add(k, { kind: KIND_INFO[k] ? k : 'rabbit' });
      return map.get(k);
    },
  };
}

const CACHE = path.join(HOME_DIR, 'cache', 'tts');
const xmlEscape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const speakable = (s) => stripTags(s).replace(/\*/g, '');
/** Text for ElevenLabs: its newest models act on [laughs]-style tags; older ones would read them aloud. */
const elevenText = (s, model) => (/^eleven_v[3-9]/.test(model) ? String(s).replace(/\*/g, '').replace(/\s+/g, ' ').trim() : speakable(s));

/** Word timings from Edge metadata: [{ text, start, end }] in seconds from the audio start. */
export function parseWordBoundaries(raw) {
  const out = [];
  const re = /"Type":\s*"WordBoundary"[\s\S]*?"Offset":\s*(\d+),\s*"Duration":\s*(\d+)[\s\S]*?"Text":\s*("(?:[^"\\]|\\.)*")/g;
  let m;
  while ((m = re.exec(raw))) {
    let text;
    try { text = JSON.parse(m[3]); } catch { continue; }
    const start = +m[1] / 1e7;
    out.push({ text, start: +start.toFixed(3), end: +(start + +m[2] / 1e7).toFixed(3) });
  }
  return out;
}

async function speakToFile(voice, rate, text, file, pitch) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 15000, synthesisTimeoutMs: 60000 });
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, { wordBoundaryEnabled: true });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ovtts-'));
  try {
    const { audioFilePath, metadataFilePath } = await tts.toFile(dir, xmlEscape(text), { rate: rate || '+0%', ...(pitch && pitch !== '+0%' ? { pitch } : {}) });
    const words = metadataFilePath && fs.existsSync(metadataFilePath) ? parseWordBoundaries(fs.readFileSync(metadataFilePath, 'utf8')) : [];
    fs.writeFileSync(file.replace(/\.mp3$/, '.words.json'), JSON.stringify(words));
    fs.copyFileSync(audioFilePath, file);
  } finally {
    try { tts.close(); } catch {}
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function speakCached(voice, rate, pitch, text, needWords = false) {
  const key = crypto.createHash('sha1').update(JSON.stringify([voice, rate, text, pitch || ''])).digest('hex').slice(0, 16);
  const mp3 = path.join(CACHE, `${key}.mp3`);
  const wordsFile = path.join(CACHE, `${key}.words.json`);
  // Clips cached before word timings existed are spoken again once when timings are needed.
  if (!fs.existsSync(mp3) || fs.statSync(mp3).size < 500 || (needWords && !fs.existsSync(wordsFile))) {
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try { await speakToFile(voice, rate, text, mp3, pitch); lastErr = null; break; }
      catch (e) { lastErr = e; await new Promise(r => setTimeout(r, 800 * (attempt + 1))); }
    }
    if (lastErr) throw new Error(`text-to-speech failed (${lastErr.message || lastErr}). Check the internet connection or the voice name "${voice}".`);
  }
  const { samples, lead } = trimSilenceLead(decodeMono(mp3));
  let words = null;
  try {
    if (fs.existsSync(wordsFile)) words = JSON.parse(fs.readFileSync(wordsFile, 'utf8'))
      .map(w => ({ text: w.text, start: +Math.max(0, w.start - lead).toFixed(3), end: +Math.max(0, w.end - lead).toFixed(3) }));
  } catch { words = null; }
  return { samples: normalisePeak(samples), file: mp3, words: words && words.length ? words : null };
}

/**
 * ElevenLabs casting for a storyboard, or null when it is not in use. Every cast member and the
 * narrator get their own voice from the account's library, matched by gender, age and language;
 * a "voice" naming an ElevenLabs voice (on a cast member, or voice.narrator) is used as given.
 */
export async function elevenCast(storyboard, notes = []) {
  if (voiceProvider() !== 'elevenlabs') return null;
  let lib;
  try { lib = await library(); }
  catch (e) { notes.push(`ElevenLabs was not used (${e.message}); the built-in voices were used`); return null; }
  if (!lib.voices.length) { notes.push('ElevenLabs was not used (the account has no voices); the built-in voices were used'); return null; }
  const narratorEdge = storyboard.voice?.voice || 'en-IN-NeerjaExpressiveNeural';
  const lang = String(narratorEdge).slice(0, 2).toLowerCase() === 'hi' ? 'hi' : 'en';
  const maleNarrator = Object.values(VOICE_BY_LANG).some((v) => v.m === narratorEdge) || /Madhur|Prabhat|Andrew|Ryan/.test(narratorEdge);
  const parts = [{ key: '\u0000narrator', gender: maleNarrator ? 'm' : 'f', age: 'adult', lang, role: 'narrator', wanted: storyboard.voice?.narrator }];
  const keyOf = new Map();
  for (const c of storyboard.cast || []) {
    const info = voiceInfo(c);
    const key = String(c.id).toLowerCase();
    parts.push({ key, gender: info.gender === 'm' ? 'm' : 'f', age: info.age || 'adult', lang, role: 'character', wanted: c.voice && !isEdgeVoice(c.voice) ? c.voice : undefined });
    keyOf.set(key, key);
    if (c.name) keyOf.set(String(c.name).toLowerCase(), key);
  }
  const map = assignVoices(lib.voices, parts);
  const model = pickModel(lib.models, loadSecrets().voice?.model);
  const speedFor = (age) => ({ kid: 1.05, old: 0.93, big: 0.96 }[age] || 1);
  const ages = new Map(parts.map((p) => [p.key, p.age]));
  return {
    model, lang, voices: lib.voices, map,
    narrator: () => ({ voice: map.get('\u0000narrator'), speed: 1 }),
    get(who) {
      let k = keyOf.get(String(who || '').toLowerCase());
      if (!k) {
        // A speaker that is not in the cast (a bare kind such as "dog"): cast it now.
        k = String(who || '').toLowerCase();
        const info = KIND_INFO[k] || KIND_INFO.rabbit;
        const one = assignVoices(lib.voices.filter((v) => ![...map.values()].some((u) => u.id === v.id)), [{ key: k, gender: info.gender === 'm' ? 'm' : 'f', age: info.age || 'adult', lang, role: 'character' }]);
        map.set(k, one.get(k) || map.get('\u0000narrator'));
        ages.set(k, info.age || 'adult');
        keyOf.set(k, k);
      }
      return { voice: map.get(k), speed: speedFor(ages.get(k)) };
    },
    summary() {
      // Narrator first, then the cast in its own order, then speakers added later.
      const order = [...parts.map((p) => p.key), ...[...map.keys()].filter((k) => !parts.some((p) => p.key === k))];
      const names = order.filter((k) => map.has(k)).map((k) => `${k === '\u0000narrator' ? 'narrator' : k}: ${map.get(k).name}`);
      return `ElevenLabs (${model}) — ${names.join('; ')}`;
    },
  };
}

/** Speak one clip with ElevenLabs, cached on disk like the built-in voices. */
async function speakElevenCached(el, v, text, usage) {
  const key = crypto.createHash('sha1').update(JSON.stringify(['eleven', el.model, v.voice.id, v.speed, el.lang, text])).digest('hex').slice(0, 16);
  const mp3 = path.join(CACHE, `el-${key}.mp3`);
  const wordsFile = path.join(CACHE, `el-${key}.words.json`);
  if (!fs.existsSync(mp3) || fs.statSync(mp3).size < 500) {
    const r = await elevenSpeak({ voiceId: v.voice.id, text, model: el.model, language: el.lang, speed: v.speed });
    fs.writeFileSync(mp3, r.mp3);
    fs.writeFileSync(wordsFile, JSON.stringify(r.words || []));
    usage.characters += r.characters;
  } else usage.cached++;
  const { samples, lead } = trimSilenceLead(decodeMono(mp3));
  let words = null;
  try { words = JSON.parse(fs.readFileSync(wordsFile, 'utf8')).map((w) => ({ text: w.text, start: +Math.max(0, w.start - lead).toFixed(3), end: +Math.max(0, w.end - lead).toFixed(3) })); } catch { words = null; }
  return { samples: normalisePeak(samples), file: mp3, words: words && words.length ? words : null };
}

/**
 * Returns per scene: null or { samples (mono 48k, all parts joined), seconds, parts: [seconds per part], file }.
 * Narration uses the storyboard voice; each dialogue line uses its speaker's voice.
 */
export async function synthesize(storyboard, { onProgress = () => {} } = {}) {
  fs.mkdirSync(CACHE, { recursive: true });
  const { voice = 'en-IN-NeerjaExpressiveNeural', rate = '+0%' } = storyboard.voice || {};
  const voices = castVoices(storyboard);
  const out = [];
  const total = storyboard.scenes.reduce((n, sc) => n + speechParts(sc).length, 0);
  let done = 0;
  const gap = new Float32Array(Math.round(PART_GAP * SR));
  // Narration word timings drive the captions.
  const needWords = storyboard.captions !== false;
  // captions.timing: tts (voice word times only), whisper (always listen), auto (listen where the voice
  // gave no word times or they match the text badly). Listening needs the Whisper small model.
  const timing = storyboard.captions && typeof storyboard.captions === 'object' ? storyboard.captions.timing || 'auto' : 'auto';
  const lang = String(voice).slice(0, 2).toLowerCase();
  const notes = [];
  // Sarvam AI when user chose it, or ElevenLabs when user saved an ElevenLabs key
  let sarvam = await sarvamCast(storyboard, notes);
  let eleven = !sarvam ? await elevenCast(storyboard, notes) : null;
  const usage = { characters: 0, cached: 0, clips: 0 };
  let listener;   // undefined: not checked yet; null: cannot listen
  const listen = async () => {
    if (listener !== undefined) return listener;
    try {
      const { modelReady } = await import('../asr/models.mjs');
      if (!modelReady('small')) { notes.push('caption timing: the Whisper model is not installed, so the voice\'s own word times were used (video_assets install whisper-small)'); return (listener = null); }
      const { transcribe } = await import('../asr/transcribe.mjs');
      return (listener = transcribe);
    } catch (e) { notes.push(`caption timing: listening failed (${e.message}); the voice's own word times were used`); return (listener = null); }
  };
  let heardParts = 0;
  for (const sc of storyboard.scenes) {
    const parts = speechParts(sc);
    if (!parts.length) { out.push(null); continue; }
    const clips = [];
    const partWords = [];
    const partQuiet = [];
    let file = null, words = null;
    for (const p of parts) {
      const own = p.kind === 'line' && p.who !== 'narrator';   // "narrator" lines (3D Cartoon) use the narrator's voice
      const v = own ? voices.get(p.who) : { voice, rate, pitch: null };
      // Narration timings drive captions; dialogue-line timings drive the speaker's mouth (lip-sync).
      let clip = null;
      if (sarvam) {
        try {
          clip = await speakSarvamCached(sarvam, own ? sarvam.get(p.who) : sarvam.narrator(), p.text, usage);
          usage.clips++;
        } catch (e) {
          notes.push(`Sarvam AI stopped (${e.message}); built-in voices were used for the rest`);
          sarvam = null;
        }
      }
      if (!clip && eleven) {
        try { clip = await speakElevenCached(eleven, own ? eleven.get(p.who) : eleven.narrator(), elevenText(p.text, eleven.model), usage); usage.clips++; }
        catch (e) { notes.push(`ElevenLabs stopped (${e.message}); the built-in voices were used for the rest`); eleven = null; }
      }
      if (!clip) clip = await speakCached(v.voice, v.rate, v.pitch, speakable(p.text), p.kind === 'line' || needWords);
      clips.push(clip.samples);
      partWords.push(clip.words);
      // Where this clip is quiet: the speaker's mouth rests there (lip-sync), whatever the language.
      if (p.kind === 'line') { const rms = loudness(clip.samples, SR); partQuiet.push(quietSpans(rms, levels(rms).thr)); }
      else partQuiet.push(null);
      if (p.kind === 'narration') words = clip.words;
      file = file || clip.file;
      onProgress({ stage: 'voice', done: ++done, total });
    }
    const len = clips.reduce((n, c) => n + c.length, 0) + gap.length * (clips.length - 1);
    const samples = new Float32Array(len);
    let o = 0;
    clips.forEach((c, j) => { samples.set(c, o); o += c.length + (j < clips.length - 1 ? gap.length : 0); });
    // Listen to the whole scene once (Whisper pads short audio to 30 s, so one call per scene, not per line).
    const need = parts.map((p, j) => {
      if (timing === 'tts' || !(p.kind === 'line' || needWords)) return false;
      if (timing === 'whisper') return true;
      return !partWords[j] || matchRate(captionTokens(p.text), partWords[j]) < 0.8;
    });
    if (need.some(Boolean) && await listen()) {
      try {
        const pcm16 = new Float32Array(Math.floor(samples.length / 3));
        for (let k = 0; k < pcm16.length; k++) pcm16[k] = (samples[3 * k] + samples[3 * k + 1] + samples[3 * k + 2]) / 3;
        const keep = parts.flatMap(p => captionTokens(p.text).map(t => t.text));
        const heard = (await listener({ pcm: pcm16 }, { language: lang, keep })).words;
        let off = 0;
        parts.forEach((p, j) => {
          const len = clips[j].length / SR;
          if (need[j]) {
            const mine = heard.filter(w => w.start >= off - 0.05 && w.start < off + len + PART_GAP / 2)
              .map(w => ({ text: w.text, start: +Math.max(0, w.start - off).toFixed(3), end: +Math.min(len, w.end - off).toFixed(3) }));
            if (mine.length) { partWords[j] = mine; if (p.kind === 'narration') words = mine; heardParts++; }
          }
          off += len + PART_GAP;
        });
      } catch (e) { notes.push(`caption timing: listening failed (${e.message}); the voice's own word times were used`); listener = null; }
    }
    out.push({ samples, seconds: +(samples.length / SR).toFixed(3), parts: clips.map(c => +(c.length / SR).toFixed(3)), file, words, partWords, partQuiet });
  }
  if (heardParts) notes.push(`caption timing: ${heardParts} spoken part(s) timed by listening (Whisper)`);
  out.notes = notes;
  // Who spoke: shown in the render result, so the agent can tell the user which voices were used.
  if (usage.clips) {
    if (sarvam) {
      out.provider = 'sarvam';
      out.voiceSummary = `${sarvam.summary()} (${usage.characters} characters billed${usage.cached ? `, ${usage.cached} clip(s) reused from cache` : ''})`;
    } else {
      out.provider = 'elevenlabs';
      out.voiceSummary = `${(eleven || { summary: () => 'ElevenLabs' }).summary()} (${usage.characters} characters billed${usage.cached ? `, ${usage.cached} clip(s) reused from cache` : ''})`;
    }
  } else out.provider = 'edge';
  return out;
}
