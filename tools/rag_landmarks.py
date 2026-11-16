"""Measure Shiratama's landmarks in art coordinates.

Art frame: traced silhouette height -> 70 units (top at y = 9.07), body centre -> x = 45.
Everything is derived from the images, not guessed:
  eyes   - dark blobs in the colour reference
  nose   - the pink patch between them
  ears   - the two peaks of the silhouette, plus the pink inner ear
  tail   - the silhouette's right protrusion
  paws   - the bottom lobes
  mask   - tan pixels on the head
"""
import numpy as np
from PIL import Image
from scipy import ndimage

ART_H = 70.0
ART_TOP = 9.07
ART_CX = 45.0

inside = np.load('shots/rag-mask.npy')            # cropped by 10 px
CROP = 10
ys, xs = np.nonzero(inside)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
bh = y1 - y0 + 1
scale = ART_H / bh

mids = []
for pct in range(3, 41, 2):
    y = int(y0 + bh * pct / 100.0)
    row = np.nonzero(inside[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
body_cx = float(np.median(mids))


def art(px, py):
    """pixel (in the cropped frame) -> art coords"""
    return (ART_CX + (px - body_cx) * scale, ART_TOP + (py - y0) * scale)


print('scale %.5f art/px   body centre px %.1f   top py %d   ground-> art y %.2f'
      % (scale, body_cx, y0, ART_TOP + bh * scale))

col = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[CROP:10 + inside.shape[0],
                                                                       CROP:10 + inside.shape[1]]
R, G_, B = col[:, :, 0], col[:, :, 1], col[:, :, 2]
lum = 0.2126 * R + 0.7152 * G_ + 0.0722 * B

# ---------------- eyes ----------------
dark = inside & (lum < 95)
lab, n = ndimage.label(dark, structure=np.ones((3, 3)))
print('\n--- eyes (dark blobs) ---')
best = []
for i in range(1, n + 1):
    m = lab == i
    if m.sum() < 1500:
        continue
    yy, xx = np.nonzero(m)
    cxx, cyy = xx.mean(), yy.mean()
    w = xx.max() - xx.min() + 1
    h = yy.max() - yy.min() + 1
    ax, ay = art(cxx, cyy)
    best.append((ax, ay, w * scale, h * scale, m.sum()))
best.sort()
for ax, ay, w, h, sz in best[:4]:
    print('  centre (x %+.2f, y %.2f)  size %.2f x %.2f  (%d px)' % (ax, ay, w, h, sz))
if len(best) >= 2:
    l, r = best[0], best[-1]
    print('  -> eyeDX %.2f   eyeDY from HEAD.y needs HEAD.y' % ((r[0] - l[0]) / 2))
    print('  -> eye midpoint y %.2f' % ((l[1] + r[1]) / 2))

# ---------------- amber iris ring ----------------
iris = inside & (R > 150) & (R < 235) & (G_ > 110) & (G_ < 190) & (B < 110) & ((R - B) > 90)
lab2, n2 = ndimage.label(iris, structure=np.ones((3, 3)))
print('\n--- amber iris ---')
for i in range(1, n2 + 1):
    m = lab2 == i
    if m.sum() < 800:
        continue
    yy, xx = np.nonzero(m)
    ax, ay = art(xx.mean(), yy.mean())
    print('  centre (x %+.2f, y %.2f)  size %.2f x %.2f  (%d px)'
          % (ax, ay, (xx.max() - xx.min() + 1) * scale, (yy.max() - yy.min() + 1) * scale, m.sum()))

# ---------------- nose ----------------
nose = inside & (R > 200) & (G_ > 120) & (G_ < 190) & (B > 120) & (B < 190) & ((R - G_) > 45)
lab3, n3 = ndimage.label(nose, structure=np.ones((3, 3)))
print('\n--- nose (pink) ---')
for i in range(1, n3 + 1):
    m = lab3 == i
    if m.sum() < 300:
        continue
    yy, xx = np.nonzero(m)
    ax, ay = art(xx.mean(), yy.mean())
    print('  centre (x %+.2f, y %.2f)  size %.2f x %.2f  (%d px)'
          % (ax, ay, (xx.max() - xx.min() + 1) * scale, (yy.max() - yy.min() + 1) * scale, m.sum()))

# ---------------- ears: silhouette peaks ----------------
print('\n--- ear tips (topmost silhouette points) ---')
rows = []
for y in range(y0, y0 + int(bh * 0.25)):
    row = np.nonzero(inside[y])[0]
    if len(row) == 0:
        continue
    runs, st, pr = [], row[0], row[0]
    for x in row[1:]:
        if x > pr + 6:
            runs.append((st, pr)); st = x
        pr = x
    runs.append((st, pr))
    rows.append((y, runs))
top = rows[0][0]
print('  first silhouette row (ear tips) py %d -> art y %.2f' % (top, art(0, top)[1]))
for y, runs in rows[:6]:
    print('  py %d: %s' % (y, ['%d..%d' % r for r in runs]))

# ---------------- tail ----------------
print('\n--- tail (right protrusion) ---')
rightmost = []
for y in range(y0, y1 + 1, 4):
    row = np.nonzero(inside[y])[0]
    if len(row) == 0:
        continue
    rightmost.append((y, row.max()))
mx = max(p[1] for p in rightmost)
tail_rows = [(y, x) for y, x in rightmost if x > mx - 30]
if tail_rows:
    ys_t = [p[0] for p in tail_rows]
    print('  rows py %d..%d  (art y %.1f..%.1f)'
          % (min(ys_t), max(ys_t), art(0, min(ys_t))[1], art(0, max(ys_t))[1]))
    ax, ay = art(mx, (min(ys_t) + max(ys_t)) / 2)
    print('  widest point x %.1f (art), y %.1f' % (ax, ay))
