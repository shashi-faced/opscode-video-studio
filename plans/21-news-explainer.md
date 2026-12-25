# Plan 21: the "News explainer" theme (Trend Topic style)

Status (2026-12-25): built in v0.24.0, not released. Two short test episodes rendered through the tool
(`~/Documents/Trend Topic/test_teen_chaal_short`, case file, 43.6 s; `test_up2027_infographic`, 21.5 s), with
the voices reused from Ep 12 and Ep 07, so no Sarvam credit was spent.

## Goal

The user says "make a Trend Topic video on <today's news>" and gets a finished faceless Hindi news-explainer
Short (1080×1920, under 180 s) that looks like the channel's own episodes: the video, a thumbnail with the
leaders' photos, and the YouTube title, description (with the disclaimer and the sources) and tags.

Two looks, both from the channel (`~/Videos/trend_topic`):

- **casefile** (Ep 09+, the default): one big paper world on a desk, a camera that flies from sheet to sheet with a
  red thread, halftone leader cut-outs, stamps with a thump and a shake, torn slips, word-synced captions, chapter
  folders that tick, a talking "आम वोटर" cartoon for every questioner line, kavya (1.17) + rohan (1.12), sampled
  General MIDI instruments with one mood per chapter, paper and stamp sound effects.
- **infographic** (Eps 01-08): navy grid, glowing cards, counting numbers, round photos, one scene at a time,
  shubh (1.15), a string pad with light drums, a braam on the hook and whooshes on scene changes.

## How it fits in

It is a theme like notes-lecture (plan for 0.23.0): no storyboard; one tool, `video_news_explainer`, with actions.

| Part | File |
|---|---|
| The channel's engine, copied (do not edit there) | `src/news/engine/` by `scripts/sync-news-engine.mjs` |
| Spec checks, script.json, music.json, page, thumbnail, YouTube text | `src/news/build.mjs` |
| Builds the stations / scenes and the timeline from episode.json | `src/news/page-casefile.js`, `src/news/page-infographic.js` |
| Steps: voices, page (errors, layout, sound cues), music, render, thumbnail; the background job | `src/news/pipeline.mjs`, `src/news/run.mjs` |
| Reusing voices from older episodes | `src/news/reuse.py` |
| Guide for the model; two example episodes (Ep 12 whole, and a short one) | `src/news/guide.md`, `src/news/examples/` |
| The tool | `src/newsExplainer.mjs` |

Steps: guide → write → check → cutout → preview (draft) → voices → preview → start → status.

## Decisions

- **The engine is the channel's, not a new one.** casefile.js, tt.js, voice.py, align.py, music.py, cutout.py and
  gen_audio.py are copied as they are; the sync script changes only machine-specific lines (the soundfont path, the
  tinysoundfont import, the fade line, the key file being optional when every voice is cached) and fails loudly if
  the source changed under them. A test compares the copies with the source.
- **The model writes data, not HTML.** The hand-made episodes are one HTML file each; here an episode.json lists
  lines, scenes made of rows of items (label, headline, cutout, stamp, quote, slip, number, date, tag, bars; or h1,
  h2, card, big, photo, vs, quote, chip, bars), and cues tied to spoken words ("b1:अयोध्या+0.2"). The page scripts lay
  the rows out with flexbox and shrink a row or a sheet that does not fit, and the preview reports it.
- **Every cue is checked before any voice is made**: the word must be in the line as the captions show it
  ({spoken|shown} → the shown part), so a slip is found for free, not after a paid voice run.
- **The channel's rules are checks**, not only advice: under 180 s (estimated from letters per second measured on
  Eps 07-12, then measured for real after the voices), at most 3 quotes, at least 2 sources, an end card (disclaimer,
  date, subscribe), leaders on the thumbnail; warnings for a long hook (> 8.5 s), no neutral line, no subscribe ask,
  English letters or digits in spoken text, a line that starts with a non-Hindi word (an error: the aligner needs
  one).
- **Sarvam key only from `~/.config/sarvam/key`**, read by voice.py, never passed on a command line, never printed.
  Not the agent's secrets.json. Voices are cached by text + voice; `reuse_from` copies identical lines from older
  episodes.
- **Word timings without a speech model** (align.py: pauses against punctuation, then syllable weights), as the
  channel does since Ep 10; no Whisper download.
- **Render with at most 4 workers** (an 8-core laptop), HyperFrames from the agent's own runtime, then ffmpeg puts
  the mix on. The music module (tinysoundfont) goes into the agent home (`news-pylib`) with action doctor
  install: true; the General MIDI soundfont comes from the system (timgm6mb-soundfont).
- **Upload rules** live in youtube.txt and the guide: Altered or synthetic content = No, no AI credit or label.

## Open

- Gallery tile in the Opscode app (Videos → styles) for "News explainer".
- Leader photos: the model finds and saves them; a small local photo library per channel would save time.
- The voter's bubble label ("आम वोटर") and the HUD brand are the channel's; other channels can set `channel`
  ({name1, name2, handle}) and `logo`, but the bubble label is fixed in casefile.js.
- casefile.js calls `shake` on `.shk` before the wrapper exists (as in the hand-made episodes), so stamps do not
  shake; fix it in the channel's engine first, then sync.
