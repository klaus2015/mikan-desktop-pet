"""Final landmark pass: nose, muzzle, mask (tan), paws, and the ring pattern of the tail."""
import numpy as np
from PIL import Image
from scipy import ndimage

ART_H = 70.0
ART_TOP = 9.07
ART_CX = 45.0
CROP = 10

body = np.load('shots/rag-body-mask2.npy')
tail = np.load('shots/rag-tail-mask2.npy')
ys, xs = np.nonzero(body)
by0, by1 = ys.min(), ys.max()
bh = by1 - by0 + 1
# recompute the same frame as before
full_inside = np.load('shots/rag-mask.npy')
fys = np.nonzero(full_inside)[0]
y0 = fys.min()
bh_full = fys.max() - y0 + 1
scale = ART_H / bh_full
mids = []
for pct in range(3, 41, 2):
    y = int(y0 + bh_full * pct / 100.0)
    row = np.nonzero(full_inside[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
body_cx = float(np.median(mids))


def art_of(px, py):
    return (ART_CX + (px - body_cx) * scale, ART_TOP + (py - y0) * scale)


col = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[
    CROP:CROP + body.shape[0], CROP:CROP + body.shape[1]]
R, G_, B = col[:, :, 0], col[:, :, 1], col[:, :, 2]

# ---------- nose: pink, near the centre ----------
pink = (R > 195) & (G_ > 110) & (G_ < 185) & (B > 110) & (B < 185) & ((R - G_) > 40) & body
lab, n = ndimage.label(pink, structure=np.ones((3, 3)))
print('--- pink patches near the face centre ---')
for i in range(1, n + 1):
    m = lab == i
    if m.sum() < 200:
        continue
    yy, xx = np.nonzero(m)
    ax, ay = art_of(xx.mean(), yy.mean())
    if abs(ax - 45) > 12 or ay > 40:
        continue
    print('  centre (x %+.2f, y %.2f)  size %.2f x %.2f  (%d px)'
          % (ax - 45, ay, (xx.max() - xx.min() + 1) * scale,
             (yy.max() - yy.min() + 1) * scale, m.sum()))

# ---------- mask: the tan band ----------
tan = (abs(R - 220) < 26) & (abs(G_ - 187) < 26) & (abs(B - 168) < 26) & body
lab2, n2 = ndimage.label(tan, structure=np.ones((3, 3)))
print('\n--- tan (mask) patches ---')
areas = []
for i in range(1, n2 + 1):
    m = lab2 == i
    if m.sum() < 3000:
        continue
    yy, xx = np.nonzero(m)
    ax1, ay1 = art_of(xx.min(), yy.min())
    ax2, ay2 = art_of(xx.max(), yy.max())
    areas.append((m.sum(), ax1, ax2, ay1, ay2))
areas.sort(reverse=True)
for sz, ax1, ax2, ay1, ay2 in areas[:6]:
    print('  %6d px   art x %.1f..%.1f  y %.1f..%.1f' % (sz, ax1, ax2, ay1, ay2))
if areas:
    ax1 = min(a[1] for a in areas[:4]); ax2 = max(a[2] for a in areas[:4])
    ay1 = min(a[3] for a in areas[:4]); ay2 = max(a[4] for a in areas[:4])
    print('  combined mask extent: x %.1f..%.1f  y %.1f..%.1f' % (ax1, ax2, ay1, ay2))

# ---------- paws: lobes along the bottom ----------
print('\n--- bottom lobes (paws) ---')
for py in range(by1 - 6, by1 + 1):
    row = np.nonzero(body[py])[0]
    if len(row) < 2:
        continue
    runs, st, pr = [], row[0], row[0]
    for x in row[1:]:
        if x > pr + 2:
            runs.append((st, pr)); st = x
        pr = x
    runs.append((st, pr))
    if len(runs) >= 2:
        _, ay = art_of(0, py)
        print('  artY %.1f : %s' % (ay, ['%.1f..%.1f' % (art_of(a, 0)[0], art_of(b, 0)[0]) for a, b in runs]))
        break

# ---------- tail: stripes / colour split along its centreline ----------
print('\n--- tail colour along its length ---')
tys, txs = np.nonzero(tail)
step = max(1, int(3.0 / scale / 4))
for py in range(tys.min(), tys.max() + 1, step):
    row = np.nonzero(tail[py])[0]
    if len(row) < 4:
        continue
    cx = int(row.mean())
    r, g, b = col[py, cx]
    ax, ay = art_of(cx, py)
    print('  art (%.1f, %.1f)  #%02X%02X%02X' % (ax, ay, r, g, b))
