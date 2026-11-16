"""Sample specific art-space points in the colour reference, to pin the last few
palette entries (ear inner, nose, eye ring, eye dark, muzzle)."""
import numpy as np
from PIL import Image

ART_H = 70.0
ART_TOP = 9.07
ART_CX = 45.0
CROP = 10

full = np.load('shots/rag-mask.npy')
ys = np.nonzero(full)[0]
y0 = ys.min()
bh = ys.max() - y0 + 1
scale = ART_H / bh
mids = []
for pct in range(3, 41, 2):
    y = int(y0 + bh * pct / 100.0)
    row = np.nonzero(full[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
body_cx = float(np.median(mids))
col = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[
    CROP:CROP + full.shape[0], CROP:CROP + full.shape[1]]


def sample(ax, ay, r=8, label=''):
    px = int(round((ax - ART_CX) / scale + body_cx))
    py = int(round((ay - ART_TOP) / scale + y0))
    patch = col[py - r:py + r, px - r:px + r].reshape(-1, 3)
    med = np.median(patch, axis=0)
    print('  %-18s art (%5.1f, %4.1f)  #%02X%02X%02X'
          % (label, ax, ay, int(med[0]), int(med[1]), int(med[2])))
    return med


print('sampling:')
sample(29.6, 16.6, 6, 'ear inner (L)')
sample(60.1, 16.6, 6, 'ear inner (R)')
sample(30.0, 13.0, 5, 'ear edge dark')
sample(45.0, 31.0, 3, 'nose area')
sample(45.0, 28.5, 3, 'above nose')
sample(45.0, 33.0, 3, 'below nose')
sample(36.3, 34.0, 4, 'eye L iris')
sample(33.4, 32.0, 3, 'eye L ring')
sample(45.0, 40.0, 5, 'muzzle centre')
sample(45.0, 25.0, 5, 'forehead centre')
sample(38.0, 24.0, 5, 'mask over L eye')
sample(50.0, 20.0, 5, 'mask upper R')
sample(37.7, 77.0, 4, 'front paw L')
sample(60.0, 70.0, 6, 'body lower right')
