#!/usr/bin/env node
// Copies the handwritten-notes engine from the Study Notes agent (../opscode-study-notes) into
// src/notes/, so Video Studio's "handwritten notes lecture" makes exactly the same video.
// Run after changing the Study Notes engine:  node scripts/sync-notes-engine.mjs [path-to-study-notes]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(process.argv[2] || path.join(ROOT, '..', 'opscode-study-notes'));
const DST = path.join(ROOT, 'src', 'notes');
if (!fs.existsSync(path.join(SRC, 'engine', 'build.py'))) { console.error(`No Study Notes engine at ${SRC}`); process.exit(1); }
fs.rmSync(DST, { recursive: true, force: true });
const skip = (p) => /__pycache__|\.pyc$/.test(p);
fs.cpSync(path.join(SRC, 'engine'), path.join(DST, 'engine'), { recursive: true, filter: (p) => !skip(p) });
fs.mkdirSync(path.join(DST, 'agent'), { recursive: true });
fs.copyFileSync(path.join(SRC, 'agent', 'notes-guide.md'), path.join(DST, 'agent', 'notes-guide.md'));
fs.cpSync(path.join(SRC, 'examples'), path.join(DST, 'examples'), { recursive: true });
// lib.mjs lives in src/notes/, next to engine/ and agent/ (in Study Notes it is one folder down, in src/).
let lib = fs.readFileSync(path.join(SRC, 'src', 'index.mjs'), 'utf8');
const from = "const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');";
if (!lib.includes(from)) { console.error('src/index.mjs changed: update sync-notes-engine.mjs'); process.exit(1); }
lib = lib.replace(from, "const ROOT = path.dirname(fileURLToPath(import.meta.url));");
lib = `// Copied from opscode-study-notes/src/index.mjs by scripts/sync-notes-engine.mjs. Do not edit here.\n${lib}`;
fs.writeFileSync(path.join(DST, 'lib.mjs'), lib);
const ver = JSON.parse(fs.readFileSync(path.join(SRC, 'package.json'), 'utf8')).version;
fs.writeFileSync(path.join(DST, 'VERSION'), `opscode-study-notes ${ver}\n`);
console.log(`Synced the notes engine ${ver} from ${SRC} into src/notes/`);
