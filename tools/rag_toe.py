"""Trace the interior detail strokes (toe lines) out of the line art.

The outer contour is the largest ink component and is already the silhouette. What
remains, fully inside the silhouette, is the interior drawing: toe lines, fur wisps,
the beard, the eye rims. This pulls out the ones in the paw band so the paws can carry
the reference's own toe lines instead of my guesses.
"""
import json
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage

ART_H, ART_TOP, ART_CX = 70.0, 9.07, 45.0
CROP = 10

a = np.asarray(Image.open('shots1/2.png').convert('L')).astype(int)
a = a[CROP:a.shape[0] - CROP, CROP:a.shape[1] - CROP]
body = np.load('shots/rag-final-body.npy')
assert body.shape == a.shape, (body.shape, a.shape)

full = np.load('shots/rag-mask.npy')
fys = np.nonzero(full)[0]
y0 = fys.min()
bh = fys.max() - y0 + 1
scale = ART_H / bh
mids = []
for pct in range(3, 41, 2):
    y = int(y0 + bh * pct / 100.0)
    row = np.nonzero(full[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
bcx = float(np.median(mids))


def art_of(px, py):
    return (ART_CX + (px - bcx) * scale, ART_TOP + (py - y0) * scale)


ink = a < 150
# erode the silhouette a little so the outline stroke itself is excluded
inner = ndimage.binary_erosion(body, np.ones((9, 9)))
lab, n = ndimage.label(ink, structure=np.ones((3, 3)))
print('ink components: %d' % n)

paw_band_top = 71.0          # art y
cands = []
for i in range(1, n + 1):
    m = lab == i
    if m.sum() < 60:
        continue
    yy, xx = np.nonzero(m)
    ax1, ay1 = art_of(xx.min(), yy.min())
    ax2, ay2 = art_of(xx.max(), yy.max())
    if ay2 < paw_band_top:
        continue
    if ay2 > 82:
        continue
    # must be inside the cat, not the outline
    if (m & ~inner).sum() > m.sum() * 0.35:
        continue
    cands.append((m.sum(), ax1, ax2, ay1, ay2, i))
print('candidate interior strokes in the paw band: %d' % len(cands))
for sz, ax1, ax2, ay1, ay2, i in sorted(cands, reverse=True)[:14]:
    print('  %4d px   art x %.1f..%.1f  y %.1f..%.1f' % (sz, ax1, ax2, ay1, ay2))

keep = [c[5] for c in cands]
mask = np.isin(lab, keep) & inner
mask = cv2.dilate(mask.astype(np.uint8), np.ones((3, 3)), iterations=1).astype(bool)

out = np.ones((*body.shape, 3), np.uint8) * 255
out[body] = (251, 241, 228)
out[mask] = (90, 65, 45)
ys, xs = np.nonzero(body)
Image.fromarray(out[ys.max() - 120:ys.max() + 6]).resize((900, 240), Image.LANCZOS).save(
    'shots/ref-toe-lines.png')
print('saved shots/ref-toe-lines.png')

# vectorise the kept strokes as centre lines (thin) - skeleton-ish: just take contours
strokes = []
cnts, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
for c in cnts:
    if cv2.contourArea(c) < 40:
        continue
    x, y, w, h = cv2.boundingRect(c)
    # a toe line is tall and narrow: take the top and bottom of the blob as a stroke
    pts = c.reshape(-1, 2)
    top = pts[pts[:, 1].argmin()]
    bot = pts[pts[:, 1].argmax()]
    strokes.append([[round(v, 2) for v in art_of(top[0], top[1])],
                    [round(v, 2) for v in art_of(bot[0], bot[1])]])
json.dump(strokes, open('shots/rag-toe.json', 'w'), indent=0)
print('\ntoe-line strokes: %d' % len(strokes))
for s in strokes:
    print('  %s -> %s' % (s[0], s[1]))
