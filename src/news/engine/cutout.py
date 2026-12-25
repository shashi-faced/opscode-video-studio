# Copied from trend_topic/engine/casefile/cutout.py by scripts/sync-news-engine.mjs. Do not edit here.
"""Halftone paper cut-out of a portrait: cutout.py <in> <out.png>"""
import sys, numpy as np, cv2
from PIL import Image
from rembg import remove, new_session
im = Image.open(sys.argv[1]).convert("RGB"); im.thumbnail((1000, 1180)); a = np.array(remove(im, session=new_session("u2net")))[:, :, 3]
pad = 24; rgb = cv2.copyMakeBorder(np.array(im), pad, 0, pad, pad, cv2.BORDER_CONSTANT, value=(255, 255, 255)); a = cv2.copyMakeBorder(a, pad, 0, pad, pad, cv2.BORDER_CONSTANT, value=0)
m = (a > 128).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(m); m = (lb == 1 + st[1:, 4].argmax()).astype(np.uint8)
g = cv2.createCLAHE(2.2, (8, 8)).apply(cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)).astype(float) / 255; h, w = g.shape; Y, X = np.mgrid[:h, :w]; r = np.pi / 4; f = 2 * np.pi / 6.5
dots = (np.cos((X * np.cos(r) + Y * np.sin(r)) * f) * np.cos((Y * np.cos(r) - X * np.sin(r)) * f) + 1) / 2; o = np.clip(g * .97 + (dots - .5) * .28 * (1 - abs(g - .5)), 0, 1); o = np.clip((o - .06) * 1.08, 0, 1)
c = max(cv2.findContours(cv2.dilate(m, cv2.getStructuringElement(2, (23, 23))), 0, 1)[0], key=cv2.contourArea); c = cv2.approxPolyDP(c, 5, True); e = np.zeros((h * 2, w * 2), np.uint8); cv2.fillPoly(e, [c * 2], 255); e = cv2.resize(e, (w, h), interpolation=cv2.INTER_AREA)
sm = cv2.GaussianBlur(a.astype(float) / 255 * m, (0, 0), 1)[..., None]; ink = o[..., None] * np.array([240, 235, 224]) + (1 - o[..., None]) * np.array([22, 19, 16]); out = ink * sm + np.array([251, 246, 234]) * (1 - sm)
Image.fromarray(np.dstack([out, e]).astype(np.uint8), "RGBA").save(sys.argv[2])
