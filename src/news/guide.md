# News explainer guide (Trend Topic theme)

Faceless Hindi news-explainer Shorts, 1080×1920, under 180 s, in the style of the Trend Topic channel
(@TrendTopicExplains). Two looks:

- **casefile** (default, Ep 09+): a paper collage on a desk. A camera flies from sheet to sheet (a red thread
  joins them); halftone leader cut-outs, stamps that thump, torn slips, big numbers, word-synced captions.
  Two Sarvam voices: **kavya** narrates (pace 1.17), **rohan** is the "आम वोटर" who asks short questions; every
  rohan line shows a talking cartoon voter with a speech bubble. Sampled-instrument music, one mood per chapter.
- **infographic** (Eps 01-08): navy grid, glowing cards, big counting numbers, round leader photos, one scene at
  a time, a single narrator **shubh** (pace 1.15), a string-pad score with light drums and whooshes.

Use casefile unless the user asks for the old / navy / infographic look.

## Rules (always)

1. **Neutral.** Never take a side. Give each side's claim with its name ("विपक्ष का आरोप है… सरकार कहती है…").
   The last line says "ट्रेंड टॉपिक, किसी पार्टी का समर्थन या विरोध नहीं करता।" and the end card shows the
   disclaimer and the date ("… तक की जानकारी").
2. **Statements: only 2-3, short, from the top leaders.** The rest of the video is deep explanation in plain
   words: what happened, why, the numbers, the history, what it means for the viewer. At most 3 `quote` items.
3. **Facts are checked** against at least 2 news sources (web search, today's date). Put the links in `sources`.
   Anything only one source says, or that is not settled, is softened: "ख़बरों के मुताबिक", "दावा है". Never invent
   a number, a date or a quote.
4. **Under 180 s.** About 11-12 Hindi letters per second for kavya. 16-20 lines are usually 150-175 s.
5. **The first ~6 s is the most surprising line** (the hook, `h1`): the strongest fact or contrast first, then
   the voter's "रुको रुको! ये क्या चल रहा है?" and the story from the start.
6. **Leader photos on the thumbnail**, all cut out and standing on one shared neutral panel; 1-4 faces.
7. **Uploading** (when the user uploads, or asks you to): "Altered or synthetic content" = **No**; no AI credit
   or AI label anywhere (title, description, video). youtube.txt says this too.
8. **Sarvam key**: only from `~/.config/sarvam/key`, never printed, never asked for in the chat. Voices are cached
   by their text: re-running costs nothing; `reuse_from` copies the same lines from older episodes.

## Steps

1. `guide` (once). Research the news (web search), then `write` the whole episode.json.
2. `check` until there are no errors (fix the warnings too, unless there is a reason).
3. Pictures: get a clear, front-facing photo of each leader (official / Wikimedia, free to use), save it, then
   `cutout` {photo, key} makes `images/<key>.png`, the halftone paper cut-out. Infographic photos can be plain jpg.
4. `preview` with `draft: true` checks the layout before any voice is made (estimated timings). Look at the
   sheet: nothing cut off, nothing overlapping a caption (captions sit at y 1466-1700 of the screen).
5. `voices` (Sarvam, about 1 min; free when cached). It says the real length: stay under 180 s.
6. `preview` again (real timings) with `times` on the key beats; fix cues that come too early or late.
7. `start` renders in the background (music, video with at most 4 workers, thumbnail, youtube.txt): a 150 s
   video takes about 10-20 min. `status` now and then. At the end give the video, thumbnail and youtube.txt.

## episode.json

```json
{
  "style": "casefile",
  "title": "तीन चालें: UP 2027",
  "topic": "UP चुनाव 2027",
  "date": "25 दिसंबर 2026",
  "sources": ["https://… news link 1", "https://… news link 2"],
  "lines": [
    {"id": "h1", "who": "n", "pre": 0.25, "text": "एक तरफ़... यात्रा! दूसरी तरफ़, दोस्त ही दोस्त को कह रहे हैं... गद्दार!"},
    {"id": "h2", "who": "v", "pre": 0.12, "text": "रुको रुको! {यू पी|UP} में ये चल क्या रहा है?"}
  ],
  "scenes": [ {"id": "open", "line": "h1", "bg": "yellow", "rows": [[ITEM, ITEM], [ITEM]]} ],
  "chapters": [{"label": "BJP", "color": "saffron", "done": "b2:दिखे"}],
  "end": {"line": "o2", "question": "किसकी चाल<br><y>सबसे मज़बूत?</y>", "stamps": ["यात्रा", "गद्दार?", "अकेले"]},
  "thumbnail": {"title": "3 चालें!", "leaders": ["modi", "akhilesh", "mayawati"], "stamps": ["यात्रा", "गद्दार?", "अकेले"],
                "strip": "दोस्त? <r>दुश्मन?</r> <y>अकेले?</y>", "tag": "UP चुनाव 2027"},
  "youtube": {"title": "…", "description": "…", "tags": ["…"], "hashtags": ["#TrendTopic", "#Shorts"]}
}
```

**lines** - the whole voice script, in order. `who`: `n` narrator, `v` the voter (casefile only). `pre`: silence
before the line (0.12 for quick questions, 0.25-0.45 between narrator lines). Write numbers and abbreviations the way
they are spoken and show the short form in the captions with `{spoken|shown}`: `{पच्चीस|25}`, `{बी जे पी|BJP}`,
`{बत्तीस फ़ीसदी|32%}`. Short sentences, commas where the voice should breathe, "..." for a dramatic pause.
Ids: `h1 h2 h3` hook, then any short ids (`b1`, `s2`, `v1` …), `o1 o2` outro.

**scenes** - one sheet each (casefile) or one screen each (infographic). `line`: the camera arrives just before it
(or set `at`). `rows`: top to bottom; the items of a row stand side by side. 2-4 rows per scene, one idea per scene,
a new scene every 1-3 lines. `bg` (casefile): yellow, kraft, paper, blue, green, dark, red, saffron, navy, teal or #hex.
`zoom` (casefile): 0.9-1.1.

**cues** (`at` of an item, `hide`, `pulse`, `chapters[].done`, `end.*_at`): the moment a word is said.
`"b1:अयोध्या"` = when अयोध्या is said in b1 (the word as it is in the captions, so for `{पच्चीस|25}` use `25`),
`"b1:तेरह#2"` = the 2nd time, `"b1@0.5"` = half-way through b1, `"b1"` = the line's start; add `+0.3` / `-0.2`
seconds at the end. Every item should have an `at` on the word that names it: things appear as they are said.

### Items, casefile style

| k | fields | default entrance |
|---|---|---|
| `label` | text, color, size (64) | slap |
| `headline` | text, color (ink / white / yellow), size (110), w | up |
| `cutout` | img, name, role, w (560 alone, 470 in a pair, 330 in three) | up / from the side |
| `stamp` | text, color (red), size (88) | stamp + shake |
| `quote` | head ("राहुल गांधी:"), text (≤ 8 words), color, size (62) | up |
| `slip` | head, text, color, size | up |
| `number` | value ("403", "32%"), caption, color (white/yellow), size (150), count: true to count up | pop |
| `date` | day ("25"), month ("दिसंबर") | slap |
| `tag` | text (a place, a party), color (saffron), size (60) | slap |
| `bars` | bars [{value, label, text, color, at}], max, h (420) | each bar grows on its own `at` |

Every item also takes `at`, `fx` (slap, up, left, right, pop, stamp, grow, none), `r` (tilt, degrees), `hide` (a cue:
it flies away, e.g. to swap two quotes in one place), `pulse` (a cue: a short bump), and `x`, `y` to place it freely on
the 1080×1240 sheet instead of in a row (for a stamp over a photo). Text may use `<br>` and colour tags
`<r>red</r> <y>yellow</y> <g>green</g> <b>blue</b> <s>saffron</s>`.

`chapters` (optional, ≤ 3): folders in the top bar that tick (✓) at `done`, for a "3 moves / 2 files" story.
`music` (optional): `{"bpm": 102, "shift": 0, "sections": [["open", "b1"], ["land", "a1"], …]}`; moods open, land
(forest/rural), think, house (parliament/politics), sir (tension), court, lift (hopeful outro). Without it a walk
through the moods follows the scenes.

### Items, infographic style

`h1` (text, size 96), `h2` (text), `card` (emoji, title, text, color hot / green / red), `big` (title, value,
caption, color, count), `photo` (img, name, role, color: a round photo), `vs`, `quote` (head, text, color),
`chip` (text), `bars` (horizontal: bars [{label, value, text, color, at}]). Same `at` / `hide` cues;
`from` sets the entrance (`{"x": -100}`, `{"scale": 0.3}`). Text tags as above plus `<grad>…</grad>`.
`end.options`: two `[emoji, text]` choices for the "आपकी राय?" end screen.

### end

`{line, question, stamps (≤ 3, casefile), options (infographic), comment}`: the end card comes with that line and
carries the question, "कमेंट में लिखिए", the disclaimer (`disclaimer`, default "यह वीडियो किसी पार्टी का समर्थन
या विरोध नहीं करता") with `date`, and the subscribe card. `channel` ({name1, name2, handle}) changes the brand
(default TREND TOPIC, @TrendTopicExplains); `logo` a path to another logo.

## A good episode

- Hook (h1, ≤ 6 s) → voter "रुको रुको!" (h2) → "चलिए, कहानी शुरू से" → 3-5 chapters, each: what happened, the
  number, why it matters, one side, the other side → "आपके लिए क्या" (a practical step) → outro question + neutral
  line + subscribe.
- One idea per sheet; big text; every number on screen as it is said; 2-3 leader cut-outs, the same person
  reused across scenes; a stamp for each turning point ("ख़बरों के मुताबिक" as a stamp on uncertain claims).
- Look at the full example: `video_news_explainer` action guide part example.
