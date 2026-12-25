# Study Notes guide: how to write notes.json

The notes look like a topper's notebook: ruled paper, a margin line, coloured-pencil pictures, sticky notes,
highlighter, red underlines and arrows, and a slightly shaky real hand (fonts Kalam / Patrick Hand style).
Every page is 16:9 (1600 × 900 design units), so the same pages work as a PDF, on a phone, as slides and in the video.
You write the content as JSON. The engine places it, shrinks the font to fit (28 → 22 px), draws the ink and paper.

## 1. The file <!-- pages -->

```json
{
  "meta": { "title": "…", "title_en": "…", "subtitle": "…", "series": "…", "brand": "…", "exams": "UPSC | PCS | SSC",
            "cover_list": ["7 मुख्य", "अधिनियम", "+ 40 MCQ", "+ ट्रिक्स", "+ चार्ट"], "cover_sticky": ["…", "…"],
            "index_note": "कठिन शब्द: [r पेज 3]", "language": "hi", "file_name": "Topic_Handwritten_Notes", "shuffle_answers": true },
  "images": { "key": "prompt for a picture", "key2": ["prompt for one object", 512, 512] },
  "pages": [ … ],
  "mcq": [ ["question", ["A", "B", "C", "D"], 1, "one-line why"], … ],
  "speak": { "written form": "spoken form" }
}
```

- `language`: `hi` (default, Devanagari) or `en`. All the printed labels ("परीक्षा के लिए तथ्य", "उत्तर कुंजी", …) follow it; override any of them in `meta.labels`.
- `brand` is printed on every page (top right) and on the cover. Use the user's channel or institute name. Without one, use "Study Notes".
- `title` is at most 34 characters for a clean cover (60 px font after 30 characters). `subtitle` is short (the year range or class).
- `cover_list`: up to 5 lines on the parchment at the left of the cover. `cover_sticky`: up to 3 short lines on the blue sticky (optional).
- `mcq`: the answer is an index 0–3, a letter "A"–"D" or the option text. MCQ pages (10 questions each) and answer pages (20 each) are made for you,
  placed where you put `{"type": "mcq"}` in `pages`, else just before the `final` page. `shuffle_answers` (default true) spreads the right
  letters evenly; set it false when you have balanced them yourself.
- `speak` (optional): how the voice should say a written thing, such as "Ph.D." → "पीएचडी" or "i.e." → "यानी".

## 2. Page types <!-- pages -->

A normal set: `cover`, `index`, a `std` page of hard words, a `timeline`, then one `hero` page (plus one or two `std` pages)
for each main topic, then a `table` comparison, a `tricks` page, `{"type": "mcq"}`, and a `final` 5-minute revision page.
10 to 40 pages in all. One page must never feel empty or crowded.

| type | fields | what it is |
|---|---|---|
| `cover` | `img` | title banner, big picture (780 × 440), cover_list, brand, exams |
| `index` | `items` (optional) | contents with page numbers. Leave out `items` to list every hero page + the practice questions. An item is `[no, title, sub, anchor]`; the anchor is a page's `anchor` or `mcq`. At most 14. |
| `std` | `title`, `tag`, `accent`, `left`, `right` | two columns, 22 ruled lines each (716 px wide). `tag` is a small pill at the top left ("शुरू करने से पहले"); `accent` is its colour. |
| `hero` | `act`, `en`, `img`, `scroll`, `left`, `right`, `facts`, `anchor`, `index_sub`, `no` | the main page of a topic: a title banner, a picture in the middle (462 × 308), a parchment scroll with up to 4 short lines, columns of 19 lines left (548 px) and right (482 px), and up to 5 "facts for the exam" under the picture. `en` is the English name in brackets under the title. |
| `timeline` | `title`, `items` | exactly 9 cards on a winding road: `[year, title, line, colour]`. Title ≤ 18 characters, line ≤ 30. |
| `table` | `title`, `cols`, `head`, `rows`, `foot` | one big table. `cols` are widths that add up to about 1490. 8 to 10 rows. |
| `tricks` | `title`, `items` | 9 bulb cards (3 × 3): `[title, "line 1\nline 2\nline 3", colour]`. The first line is big and red. |
| `mcq` | – | where the practice questions go |
| `final` | `title`, `items`, `line` | 9 round cards: `[label (year or 1 to 3 characters), [line, line], colour]` and one last highlighted line |

`anchor` names a page for the index (default `h1`, `h2`, … for hero pages).
Colours: `pink`, `yellow`, `cyan`, `green`, `orange`, `violet`. Change them from block to block, as a real student does.

## 3. Blocks (inside left and right) <!-- blocks -->

| block | shape | looks like |
|---|---|---|
| heading | `["h", "text", "pink"]` | a highlighter pill with a dash. Start every column with one. |
| arrows | `["b", ["line", "line"]]` | red arrow bullets. The most used block. |
| numbers | `["n", ["line", "line"], 1]` | circled numbers starting at the third value |
| ticks / crosses | `["c", [...]]` / `["x", [...]]` | blue ticks (true / do) and red crosses (wrong / not) |
| plain | `["p", "text"]` | one line of plain text |
| sticky note | `["note", "title", "text", "yellow"]` | a coloured sticky with a bold title |
| trick | `["trick", "text"]` or `["trick", "title", "text"]` | a bulb box for a memory trick (default title "याद रखने की ट्रिक") |
| box | `["box", "text"]` | one red-framed must-remember line |
| picture | `["img", "key", 330, 200, "caption"]` | a coloured-pencil picture from `images` (keep pictures ≤ 340 × 220 in a column) |
| table | `["table", [w1, w2, w3], ["head", …], [["cell", …], …], 22]` | a small table; widths add up to at most the column width (716 std) |
| flow chart | `["flow", 300, [[id, x, y, w, h, "text\nline 2", colour], …], [[from, to, "label"], …]]` | boxes and arrows inside a column (x, y inside the column; height in px) |
| figure | `["fig", w, h, [draw commands], [[x, y, w, "label", size, colour?, align?]], "caption"]` | a hand-drawn diagram. Commands: `["line", x1, y1, x2, y2, colour, width]`, `["arrow", x1, y1, x2, y2, colour, width, head]`, `["circle", x, y, r, colour, width, fill]`, `["poly", [[x, y], …], fill, colour, width]`, `["curve", [[x, y], …], colour, width, opacity]`, `["area", [[x, y], …], colour, opacity]`, `["dash", x1, y1, x2, y2, colour, width]`, `["hl", x, y, w, h, colour]`, `["star", x, y, r, colour, fill]`, `["sticky", x, y, w, h, colourName]` |
| gap | `["gap", 1]` | empty ruled lines |

Markup inside any text: `[r red]` key fact (it becomes a direct question), `[h yellow highlight]` never forget,
`[u underline]`, `[k bold]`, `[g green]`, `[b blue bold]`. Use `[r …]` on 1 to 3 words a line: names, numbers, years, terms.
Mix scripts the way a teacher does: the Hindi word with its English term in brackets, e.g. `[r पृथक निर्वाचन (Separate electorate)]`.

## 4. Writing rules <!-- pages --> <!-- blocks -->

- **Exam first.** Every line is a fact that can become a question: who, when, how many, first, last, which article or section.
  Background in 2 to 3 lines, then the provisions, then the importance or criticism, then the facts box.
- **Short lines.** 6 to 14 words, one fact a line. No paragraphs. A column holds about 16 lines of 28 px text with headings.
- **Simple language.** The way a good teacher explains to a class 10 student. Hard words get a "कठिन शब्द" page up front.
- **Tricks.** At least one trick for each main topic and one tricks page: number chains, initial letters, stories, rhymes.
- **Check facts.** Dates, numbers and names must be right. When unsure, search (web_search) or leave the fact out. Never invent a number.
- **MCQs.** 10 for each 3 to 4 notes pages (40 for a full topic). Options of the same kind and length; no "all of these" unless it is true;
  explanation one line with the deciding fact. Mix easy (60%), medium (30%) and hard (10%).
- **Pictures.** One per cover and hero page; at most 1 to 2 more. Prompts describe scenes and objects with **nobody in them**: places,
  buildings, documents, tools, maps, emblems in the style of the time, "nobody", "empty". Never real people, faces, flags of today,
  text or logos (the picture model gets them wrong). Single objects: give `[prompt, 512, 512]`.
- **Fit.** After every write, run notes_check. `OVER` means the text runs past the page: shorten lines or move blocks to the other column.
  More than 6 free lines in a column: add a useful fact, a note or a trick. Then notes_render and look at the sheet.

## 5. Practice questions <!-- mcq -->

`["question?", ["option A", "option B", "option C", "option D"], 2, "why, in one line"]`.
Questions ≤ 70 characters, options ≤ 22 characters for two columns of options (≤ 7 characters gives four in a row).

## 6. Lecture video <!-- video -->

notes_video turns the same pages into a YouTube lecture (1920 × 1080, 30 fps): every block is written by pen while the voice
explains it, the camera moves to what is being written, MCQs are read out with their four options (`"read_options": false` in video.json to skip them), get a 5-second timer, and the right option is circled with
its explanation, there is a chapter strip at the bottom and an end page with "write your score, like, share, contact, subscribe".

Narration: give a page `"say": [[blocks, text], …]` to choose exactly what is said while which blocks are written.
`blocks` are ids: `T` page title, `L1` … the left column's blocks in order (a heading counts as one, each line of a `b`/`n`/`c`/`x` list
counts as one), `R1` … the right column, `F0` the facts heading, `F1` … the facts; `I1` … cards of timeline, tricks, final and index pages;
ranges `L2-5`. `["?", ""]` is a 3-second pause for the student to think. Without `say`, the voice reads each block's text in order (fine,
but a teacher's explanation in `say` is much better: explain, give an example, then say the trick).
Spoken Hindi: write numbers as digits (they are spoken in Hindi words), years in full ("1858" → "अठारह सौ अट्ठावन"), no brackets or symbols.

Voice: choose it yourself with notes_voices. Hindi lecture for exams: `shreya` (default). Calm explanation: `ritu` or `shubh`.
Young students: `rahul` or `priya`. English: `en-IN` with any speaker. Pace 1.0 to 1.12.

Parts: a long notes set is split into parts of at most `max_minutes` (default 15), each with its own MCQs, end page, subtitles,
thumbnail and YouTube text. Use action `plan` first to see the lengths, then `start`.
End page: `outro.phone` and `outro.contact_text` for "buy the complete notes, call …" (the number is said twice, digit by digit);
`outro.subscribe` for the last line; `channel` for the channel name; `logo` for the thumbnail.

## 7. Example <!-- example -->

A complete 35-page Hindi set is in `examples/acts_1858_1947.notes.json` in the agent folder (read it with read_file to copy its style).
A small one:

```json
{"meta": {"title": "प्रकाश संश्लेषण", "title_en": "Photosynthesis", "subtitle": "कक्षा 10 विज्ञान", "brand": "Study Notes", "exams": "CBSE | NEET Foundation",
  "cover_list": ["आसान भाषा", "चित्र", "+ 10 MCQ", "+ ट्रिक्स"], "language": "hi"},
 "images": {"leaf": "a large green leaf in sunlight with water droplets, close up, botanical illustration", "chloro": ["a single chloroplast cell organelle, textbook illustration", 512, 512]},
 "pages": [
  {"type": "cover", "img": "leaf"},
  {"type": "index"},
  {"type": "hero", "act": "प्रकाश संश्लेषण", "en": "Photosynthesis", "img": "chloro", "scroll": ["6CO2", "+ 6H2O", "→ C6H12O6"],
   "left": [["h", "क्या है?", "pink"], ["b", ["पौधे [r सूर्य के प्रकाश] से भोजन बनाते हैं।", "यह [r क्लोरोप्लास्ट] में होता है।"]]],
   "right": [["h", "ज़रूरी चीज़ें", "cyan"], ["c", ["[r कार्बन डाइऑक्साइड]", "[r पानी]", "[r प्रकाश] और [r क्लोरोफिल]"]], ["trick", "C-W-L-C: CO2, Water, Light, Chlorophyll"]],
   "facts": ["गैस निकलती है: ऑक्सीजन", "भोजन: ग्लूकोज़"],
   "say": [["T", "आज हम पढ़ेंगे, प्रकाश संश्लेषण।"], ["L1 L2 L3", "पौधे सूरज की रोशनी से अपना खाना ख़ुद बनाते हैं…"]]},
  {"type": "mcq"},
  {"type": "final", "title": "आख़िरी रिवीज़न", "items": [["1", ["प्रकाश + CO2 + पानी", "= ग्लूकोज़ + O2"], "pink"]]}
 ],
 "mcq": [["प्रकाश संश्लेषण कहाँ होता है?", ["माइटोकॉन्ड्रिया", "क्लोरोप्लास्ट", "राइबोसोम", "केंद्रक"], 1, "क्लोरोफिल क्लोरोप्लास्ट में होता है।"]]}
```
