"""assets/raw/<key>_<n>.png -> assets/img/<key>.png : coloured-pencil look on white paper with loose edges. picks.json {key: n}"""
import json, os, sys, zlib, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spec import PAGES, PROJECT
os.chdir(PROJECT); os.makedirs('assets/img', exist_ok=True)
picks = json.load(open('picks.json')) if os.path.exists('picks.json') else {}
# every picture is cut to the shape of its place on the page (never stretched); 3.5% is trimmed all round to lose fake signatures and frames
_spec = json.load(open('images.json')) if os.path.exists('images.json') else {}; ASP = {}
for p in PAGES:
    if p['type'] == 'cover' and p.get('img'): ASP[p['img']] = 780 / 440
    if p['type'] == 'hero': ASP[p['img']] = 1.0 if isinstance(_spec.get(p['img']), list) else 1.5
    for b in p.get('left', []) + p.get('right', []):
        if b[0] == 'img': ASP.setdefault(b[1], b[2] / b[3])
CROP = json.load(open('crops.json')) if os.path.exists('crops.json') else {}      # key: [left, top, right] kept, as fractions; the height follows the shape
def cut(im, k):
    h, w = im.shape[:2]; asp = ASP.get(k, w / h)
    if k in CROP: x0, y0, x1 = CROP[k]; cw = (x1 - x0) * w; ch = cw / asp; x0 *= w; y0 *= h
    else:
        cw, ch = .93 * w, .93 * h
        if cw / ch > asp: cw = ch * asp
        else: ch = cw / asp
        x0 = (w - cw) / 2; y0 = .035 * h + (.93 * h - ch) * .45
    assert y0 + ch <= h + 1, (k, y0, ch, h)
    im = im[int(y0):int(y0 + ch), int(x0):int(x0 + cw)]; f = (512 * 768) ** .5 / (im.shape[0] * im.shape[1]) ** .5
    return cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_CUBIC)
def nz(rng, wl, w, h, an=1.0):
    a = cv2.resize(rng.standard_normal((int(h / wl) + 3, int(w / (wl * an)) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); return a / a.std()
for f in sorted(os.listdir('assets/raw')):
    k, n = f[:-4].rsplit('_', 1)
    if int(n) != picks.get(k, 0): continue
    if (sys.argv[1:] and k not in sys.argv[1:]): continue
    im = cut(cv2.imread(f'assets/raw/{f}'), k).astype(np.float32) / 255; im = cv2.resize(im, None, fx=1.75, fy=1.75, interpolation=cv2.INTER_CUBIC); h, w = im.shape[:2]; rng = np.random.default_rng(zlib.crc32(k.encode()))
    # whiten old-paper tint
    lum = im.mean(2); top = im[lum > np.quantile(lum, .82)].mean(0); im = np.clip(im / np.clip(top * .985, .55, 1), 0, 1)
    g = cv2.cvtColor(im.astype(np.float32), cv2.COLOR_BGR2GRAY)
    dodge = np.clip(g / (cv2.GaussianBlur(g, (0, 0), 7) + 1e-3), 0, 1); dodge2 = np.clip(g / (cv2.GaussianBlur(g, (0, 0), 2.2) + 1e-3), 0, 1); lines = (dodge ** 1.7) * (dodge2 ** 1.6)
    col = im.copy()
    for _ in range(3): col = cv2.bilateralFilter(col, 9, .12, 7)
    hsv = cv2.cvtColor(np.clip(col, 0, 1), cv2.COLOR_BGR2HSV); hsv[..., 1] = np.clip(hsv[..., 1] * 1.45, 0, 1); col = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR); col = 1 - (1 - col) * .74
    # diagonal pencil hatching + paper tooth
    big = int(np.hypot(w, h)) + 8; ht = nz(rng, 2.6, big, big, 26); M = cv2.getRotationMatrix2D((big / 2, big / 2), 52, 1); ht = cv2.warpAffine(ht, M, (big, big))[(big - h) // 2:(big - h) // 2 + h, (big - w) // 2:(big - w) // 2 + w]
    dens = 1 - .17 * np.clip(ht, -1.4, 1.9) - .10 * np.clip(nz(rng, 1.6, w, h), 0, 2.4)
    out = 1 - (1 - col) * np.clip(dens, .25, 1.25)[..., None]; out = out * (.12 + .88 * lines[..., None])
    # loose hand-shaded edge
    Y, X = np.mgrid[0:h, 0:w]; d = np.minimum(np.minimum(X, w - X), np.minimum(Y, h - Y)).astype(np.float32); m = np.clip((d - 24 - 11 * nz(rng, 60, w, h) - 9 * ht) / 26, 0, 1)
    out = 1 - (1 - np.clip(out, 0, 1)) * m[..., None]
    cv2.imwrite(f'assets/img/{k}.png', (np.clip(out, 0, 1) * 255).astype(np.uint8)); print(k, n)
