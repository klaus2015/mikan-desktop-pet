"""Trace the interior fur wisps out of the line art.

Earlier attempts grouped by connected ink component, which failed because the wisps
are attached to the outline and therefore part of the largest component. This instead
takes the ink and clips it to an eroded copy of the silhouette, which cuts every wisp
free of the outline regardless of connectivity.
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
body = np.load('shots/rag-body-mask2.npy')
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
inner = ndimage.binary_erosion(body, np.ones((11, 11)))
wisps = ink & inner

# keep the fur only: drop the face box (eyes/nose/mouth are drawn parametrically) and
# the ears (already traced) and the paw band
mask = np.zeros_like(wisps)


def art_box(m):
    yy, xx = np.nonzero(m)
    return (art_of(xx.min(), yy.min())[0], art_of(xx.min(), yy.min())[1],
            art_of(xx.max(), yy.max())[0], art_of(xx.max(), yy.max())[1])


lab, n = ndimage.label(wisps, structure=np.ones((3, 3)))
print('wisp components: %d' % n)
strokes = []
for i in range(1, n + 1):
    m = lab == i
    sz = m.sum()
    if sz < 45:
        continue
    x1, y1, x2, y2 = art_box(m)
    cx = (x1 + x2) / 2
    cy = (y1 + y2) / 2
    # skip the face (eyes/nose/mouth are drawn parametrically) and the empty corners
    if 26 < cx < 64 and 18 < cy < 45:
        continue
    # vectorise as the component's own outline, then take its long axis as a stroke
    mm = np.zeros_like(wisps, np.uint8)
    mm[m] = 255
    cnts, _ = cv2.findContours(mm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cnts:
        continue
    c = max(cnts, key=cv2.contourArea).reshape(-1, 2)
    if len(c) < 3:
        continue
    ap = cv2.approxPolyDP(c.reshape(-1, 1, 2), 1.6, False).reshape(-1, 2)
    pts = [list(art_of(float(p[0]), float(p[1]))) for p in ap]
    # a thin blob traced round its edge is a loop; use it as a filled shape instead
    strokes.append({'pts': [[round(x, 2), round(y, 2)] for x, y in pts], 'area': int(sz)})

print('kept wisp shapes: %d' % len(strokes))
json.dump(strokes, open('shots/rag-wisps.json', 'w'))
for s in strokes[:12]:
    xs = [p[0] for p in s['pts']]
    ys = [p[1] for p in s['pts']]
    print('  %4d px  art x %.1f..%.1f  y %.1f..%.1f  (%d pts)'
          % (s['area'], min(xs), max(xs), min(ys), max(ys), len(s['pts'])))

out = np.ones((*body.shape, 3), np.uint8) * 255
out[body] = (251, 241, 228)
for s in strokes:
    print('', end='')
m2 = np.zeros_like(wisps)
for i in range(1, n + 1):
    m = lab == i
    if m.sum() < 45:
        continue
    x1, y1, x2, y2 = art_box(m)
    if 26 < (x1 + x2) / 2 < 64 and 18 < (y1 + y2) / 2 < 45:
        continue
    m2 |= m
out[m2] = (180, 140, 110)
ys, xs = np.nonzero(body)
Image.fromarray(out).save('shots/rag-wisps.png')
print('saved shots/rag-wisps.png')
