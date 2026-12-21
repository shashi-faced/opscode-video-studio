# Plan 20: the "3D Cartoon" style

Status (2026-12-21): built, not released.

## Goal

The user picks "3D cartoon", gives a topic, and gets a finished story video: outlined 3D characters who act and lip-sync, painted backdrops, a separate voice each, automatic camera, name cards, coloured captions, a title card, a closing question and a thumbnail.

## How it fits in

It is an art style (`STYLES['3d-cartoon']`, base `3d`), so storyboards, voices, timeline, captions, films, drafts and platforms work as for any other style. Everything special is behind `isToon(sb)`.

| Part | File |
|---|---|
| Words a storyboard may use, repair, checks | `src/toon/schema.mjs` |
| Costume per cast kind; sheet to figure spec; sizes | `src/toon/lib.mjs` |
| Auto-director: places, acting, shots, name cards, mouths | `src/toon/direct.mjs` |
| Text layer and thumbnail | `src/toon/page.mjs` |
| Backdrops: own image, local SDXL-Turbo, or drawn | `src/toon/backdrops.mjs`, `paint_backdrop.py` |
| Guide for the model | `src/toon/guide.mjs` |
| Figures, poses, drawn places, renderer | `src/compiler/toon3d/` |

## Decisions

- **Characters are never AI pictures.** They are built from the sheet, so they stay the same in every shot.
- **Director output is plain data**, made from the real voice timings; the page only plays it. The same time always gives the same frame.
- **Every shot lists who is in it.** Name cards use that list: a card runs only while its character stays on screen, 1.9 s at least, never two at once.
- **Lip-sync uses loudness**, 60 values a second, gated so mouths close in pauses. It works in every language.
- **Painter prompts are positive only.** The model draws whatever is named, even after "no", so negations and people are removed from backdrop text.
- **The painter never installs or downloads** anything, runs at low priority, and is skipped when less than 14 GB of memory is free.

## Open

- App gallery tile (app repo, separate branch).
- Sound effects on title and shocks are not automatic.
