// Read a document the user attached (PDF, image or text) for a video: the text layer when there is
// one, otherwise OCR (EasyOCR, Hindi and English by default) page by page. Scanned PDFs are common
// for scripts and production guides; without this the agent spent 45 minutes trying tools.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { HOME_DIR } from '../deps/locate.mjs';
import { thermalPacer } from '../render/load.mjs';

const IMAGE_RE = /\.(png|jpe?g|webp|bmp|tiff?)$/i;
const TEXT_RE = /\.(txt|md|json|srt|vtt|csv)$/i;
const has = (cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' }).status === 0;
const sha = (...p) => { const h = crypto.createHash('sha256'); for (const x of p) h.update(String(x)); return h.digest('hex').slice(0, 24); };

/** "1-3,5" -> [1,2,3,5] within 1..max. */
export function parsePages(spec, max) {
  if (!spec) return Array.from({ length: max }, (_, i) => i + 1);
  const out = new Set();
  for (const part of String(spec).split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) continue;
    const a = +m[1], b = m[2] ? +m[2] : a;
    for (let i = Math.max(1, a); i <= Math.min(max, b); i++) out.add(i);
  }
  return [...out].sort((x, y) => x - y);
}

function pdfPageCount(file) {
  const r = spawnSync('pdfinfo', [file], { encoding: 'utf8' });
  const m = /Pages:\s+(\d+)/.exec(r.stdout || '');
  return m ? +m[1] : 0;
}

/** Text layer of each page ('' for scanned pages). */
function pdfText(file, pages) {
  return pages.map((p) => {
    const r = spawnSync('pdftotext', ['-layout', '-f', String(p), '-l', String(p), file, '-'], { encoding: 'utf8', maxBuffer: 32 << 20 });
    return (r.stdout || '').replace(/\f/g, '').trim();
  });
}

const OCR_PY = `
import sys, json, os
os.environ.setdefault('OMP_NUM_THREADS', '2')
import warnings; warnings.filterwarnings('ignore')
try:
    import torch; torch.set_num_threads(2)
except Exception: pass
import easyocr
reader = easyocr.Reader(sys.argv[1].split(','), gpu=False, verbose=False)
print(json.dumps({'ready': True}), flush=True)
for line in sys.stdin:
    p = line.strip()
    if not p: continue
    try:
        res = reader.readtext(p, detail=0, paragraph=True)
        print(json.dumps({'file': p, 'text': '\\n'.join(res)}, ensure_ascii=False), flush=True)
    except Exception as e:
        print(json.dumps({'file': p, 'error': str(e)}), flush=True)
`;

export function ocrAvailable() {
  if (!has('python3')) return false;
  return spawnSync('python3', ['-c', 'import easyocr'], { encoding: 'utf8' }).status === 0;
}

/** OCR image files one at a time (pausing when the computer is hot). Returns texts in order. */
async function ocrImages(images, langs, onProgress) {
  const cmd = has('nice') ? 'nice' : 'python3';
  const args = cmd === 'nice' ? ['-n', '10', 'python3', '-c', OCR_PY, langs.join(',')] : ['-c', OCR_PY, langs.join(',')];
  const py = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, OMP_NUM_THREADS: '2', PYTHONWARNINGS: 'ignore' } });
  let buf = '', err = '';
  const waiters = [];
  py.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      try { const j = JSON.parse(line); waiters.shift()?.(j); } catch { /* library noise */ }
    }
  });
  py.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  const next = () => new Promise((res, rej) => {
    waiters.push(res);
    py.once('close', (code) => rej(new Error(`OCR stopped (exit ${code}): ${err.trim().split('\n').slice(-3).join(' | ')}`)));
  });
  const pacer = thermalPacer({ onPause: (st) => onProgress({ stage: 'cooling', sensor: st.sensor, temp: st.temp }) });
  try {
    await next(); // model loaded
    const out = [];
    for (let k = 0; k < images.length; k++) {
      await pacer.pace();
      onProgress({ stage: 'ocr', page: k + 1, total: images.length });
      py.stdin.write(images[k] + '\n');
      const r = await next();
      out.push(r.error ? '' : (r.text || ''));
    }
    return out;
  } finally {
    py.stdin.end();
    py.kill();
  }
}

/**
 * Read a document. Returns { file, pages: [{ page, text, ocr }], method, textFile, chars }.
 * opts.pages "1-3"; opts.langs ['hi','en']; opts.ocr 'auto' | 'always' | 'never'.
 */
export async function readDocument(file, { pages, langs = ['hi', 'en'], ocr = 'auto', home = HOME_DIR, onProgress = () => {} } = {}) {
  if (!fs.existsSync(file)) throw Object.assign(new Error(`File not found: ${file}`), { fix: 'check the path the user gave' });
  const st = fs.statSync(file);
  const key = sha(path.resolve(file), st.size, st.mtimeMs, pages || '', langs.join(','), ocr);
  const cacheDir = path.join(home, 'cache', 'documents');
  const cacheFile = path.join(cacheDir, `${key}.json`);
  try { return { ...JSON.parse(fs.readFileSync(cacheFile, 'utf8')), cached: true }; } catch { /* not cached */ }

  let result;
  if (TEXT_RE.test(file)) {
    result = { method: 'text', pages: [{ page: 1, text: fs.readFileSync(file, 'utf8'), ocr: false }] };
  } else if (IMAGE_RE.test(file)) {
    if (!ocrAvailable()) throw Object.assign(new Error('Reading text from images needs EasyOCR, which is not installed.'), { fix: 'ask the user to run: pip install easyocr (or paste the text)' });
    const [text] = await ocrImages([path.resolve(file)], langs, onProgress);
    result = { method: 'ocr', pages: [{ page: 1, text, ocr: true }] };
  } else if (/\.pdf$/i.test(file)) {
    if (!has('pdftotext')) throw Object.assign(new Error('pdftotext is not installed.'), { fix: 'ask the user to install poppler-utils' });
    const count = pdfPageCount(file);
    const list = parsePages(pages, count || 1);
    const texts = ocr === 'always' ? list.map(() => '') : pdfText(file, list);
    const scanned = list.filter((_, i) => texts[i].replace(/\s/g, '').length < 40);
    if (scanned.length && ocr !== 'never') {
      if (!ocrAvailable()) throw Object.assign(new Error(`Pages ${scanned.join(', ')} are scanned images and EasyOCR is not installed.`), { fix: 'ask the user to run: pip install easyocr (or paste the text)' });
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vs-doc-'));
      try {
        const imgs = scanned.map((p) => {
          const base = path.join(tmp, `p${p}`);
          spawnSync('pdftoppm', ['-r', '150', '-png', '-singlefile', '-f', String(p), '-l', String(p), file, base]);
          return `${base}.png`;
        });
        const ocrTexts = await ocrImages(imgs, langs, onProgress);
        scanned.forEach((p, k) => { texts[list.indexOf(p)] = ocrTexts[k]; });
      } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    }
    result = { method: scanned.length ? (scanned.length === list.length ? 'ocr' : 'text+ocr') : 'text', pageCount: count, pages: list.map((p, i) => ({ page: p, text: texts[i], ocr: scanned.includes(p) })) };
  } else {
    throw Object.assign(new Error(`Cannot read ${path.extname(file) || 'this'} files.`), { fix: 'use a PDF, an image, or a text file' });
  }
  const all = result.pages.map((p) => (result.pages.length > 1 ? `--- page ${p.page} ---\n` : '') + p.text).join('\n\n');
  fs.mkdirSync(cacheDir, { recursive: true });
  const textFile = path.join(cacheDir, `${key}.txt`);
  fs.writeFileSync(textFile, all);
  const out = { file: path.resolve(file), ...result, textFile, chars: all.length };
  fs.writeFileSync(cacheFile, JSON.stringify(out));
  return out;
}

/** Text for the model: the document, cut to maxChars, with where the full text is. */
export function documentText(r, maxChars = 24000) {
  const all = r.pages.map((p) => (r.pages.length > 1 ? `--- page ${p.page}${p.ocr ? ' (OCR)' : ''} ---\n` : '') + p.text).join('\n\n');
  const cut = all.length > maxChars ? `${all.slice(0, maxChars)}\n…[${(all.length - maxChars).toLocaleString()} more characters: read_file ${r.textFile}]` : all;
  const note = r.method === 'text' ? '' : ' OCR may misread some words: fix names and spellings from context.';
  return `Read ${r.file} (${r.pages.length} page(s), ${r.method}${r.cached ? ', from cache' : ''}).${note} Full text: ${r.textFile}\n\n${cut}`;
}
