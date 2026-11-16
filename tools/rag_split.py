"""Split the silhouette into a symmetric BODY plus a TAIL.

Per row this works on the RUNS of the silhouette, not on min..max: the gap between
the ears must stay empty, and the tail (which only exists on the right) is clipped
away by mirroring the left edge.
"""
import numpy as np
import cv2
from PIL import Image, ImageDraw
from scipy import ndimage

ART_H = 70.0
ART_TOP = 9.07
ART_CX = 45.0
MARGIN_ART = 1.5

inside = np.load('shots/rag-mask.npy')
ys, xs = np.nonzero(inside)
y0, y1 = ys.min(), ys.max()
bh = y1 - y0 + 1
scale = ART_H / bh
mids = []
for pct in range(3, 41, 2):
    y = int(y0 + bh * pct / 100.0)
    row = np.nonzero(inside[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
body_cx = float(np.median(mids))


def art_of(px, py):
    return (ART_CX + (px - body_cx) * scale, ART_TOP + (py - y0) * scale)


def runs_of(row):
    if len(row) == 0:
        return []
    out, st, pr = [], row[0], row[0]
    for x in row[1:]:
        if x > pr + 1:
            out.append((st, pr)); st = x
        pr = x
    out.append((st, pr))
    return out


margin_px = MARGIN_ART / scale
body = np.zeros_like(inside)
for y in range(y0, y1 + 1):
    row = np.nonzero(inside[y])[0]
    if len(row) == 0:
        continue
    # ONE envelope per row, mirrored from the leftmost point of the row. Using each
    # run's own start instead would clip the right ear away, because for a run on
    # the right the mirror of its start lands back on the left of the centre.
    env_right = 2 * body_cx - row.min() + margin_px
    for (st, pr) in runs_of(row):
        keep = min(pr, env_right)
        if keep >= st:
            body[y, int(st):int(keep) + 1] = True

body = ndimage.binary_fill_holes(body)
tail = inside & ~body
tail = ndimage.binary_opening(tail, np.ones((3, 3)))
lab, n = ndimage.label(tail, structure=np.ones((3, 3)))
if n > 1:
    sizes = ndimage.sum(tail, lab, range(1, n + 1))
    tail = lab == (int(np.argmax(sizes)) + 1)

bys, bxs = np.nonzero(body)
tys, txs = np.nonzero(tail)
print('body %d px  art x %.1f..%.1f y %.1f..%.1f'
      % (body.sum(), art_of(bxs.min(), 0)[0], art_of(bxs.max(), 0)[0],
         art_of(0, bys.min())[1], art_of(0, bys.max())[1]))
print('tail %d px  art x %.1f..%.1f y %.1f..%.1f'
      % (tail.sum(), art_of(txs.min(), 0)[0], art_of(txs.max(), 0)[0],
         art_of(0, tys.min())[1], art_of(0, tys.max())[1]))


def vectorise(mask, eps):
    m = np.zeros(mask.shape, np.uint8)
    m[mask] = 255
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea)
    ap = cv2.approxPolyDP(c, eps, True)
    return [(round(art_of(float(p[0][0]), float(p[0][1]))[0], 2),
             round(art_of(float(p[0][0]), float(p[0][1]))[1], 2)) for p in ap]


body_pts = vectorise(body, 2.2)
tail_pts = vectorise(tail, 2.0)
print('\nbody %d points   tail %d points' % (len(body_pts), len(tail_pts)))

# tail centreline + radius, sampled every ~4 art units of y
print('\n  artY   centre x   radius')
cent = []
step = max(1, int(4.0 / scale / 6))
for py in range(tys.min(), tys.max() + 1, step):
    row = np.nonzero(tail[py])[0]
    if len(row) < 4:
        continue
    ax1, ay = art_of(row.min(), py)
    ax2, _ = art_of(row.max(), py)
    cent.append(((ax1 + ax2) / 2, ay, (ax2 - ax1) / 2))
    print('  %5.1f   %7.1f   %6.2f' % (ay, (ax1 + ax2) / 2, (ax2 - ax1) / 2))

np.save('shots/rag-body-mask2.npy', body)
np.save('shots/rag-tail-mask2.npy', tail)
with open('shots/rag-body-path.txt', 'w', encoding='utf-8') as f:
    f.write('M%.2f %.2f' % body_pts[0] + ''.join(' L%.2f %.2f' % p for p in body_pts[1:]) + ' Z')
with open('shots/rag-tail-path.txt', 'w', encoding='utf-8') as f:
    f.write('M%.2f %.2f' % tail_pts[0] + ''.join(' L%.2f %.2f' % p for p in tail_pts[1:]) + ' Z')

SS = 8
canvas = Image.new('RGB', (90 * SS, 90 * SS), (255, 255, 255))
dr = ImageDraw.Draw(canvas)
dr.polygon([(p[0] * SS, p[1] * SS) for p in body_pts], fill=(253, 243, 231), outline=(120, 85, 60), width=3)
dr.polygon([(p[0] * SS, p[1] * SS) for p in tail_pts], fill=(213, 176, 140), outline=(120, 85, 60), width=3)
canvas.save('shots/rag-split3.png')
print('\nsaved shots/rag-split3.png')
