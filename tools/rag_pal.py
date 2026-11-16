"""Extract the ragdoll palette from shots1/1.png, masked by the silhouette traced
from shots1/2.png (same pixel grid, so the mask transfers directly)."""
import numpy as np
import cv2
from PIL import Image

inside = np.load('shots/rag-mask.npy')
# rag_trace cropped 10 px, so pad back
inside_full = np.zeros((1376, 1536), bool)
inside_full[10:10 + inside.shape[0], 10:10 + inside.shape[1]] = inside
print('mask covers %d px' % inside_full.sum())

img = np.asarray(Image.open('shots1/1.png').convert('RGB'))
px = img[inside_full].astype(np.float32)
print('colour pixels: %d' % len(px))

# k-means over the cat's colours
K = 9
crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.5)
_, labels, centres = cv2.kmeans(px, K, None, crit, 6, cv2.KMEANS_PP_CENTERS)
counts = np.bincount(labels.flatten(), minlength=K)

# where each cluster sits, so the palette can be named
yy, xx = np.nonzero(inside_full)
lab_full = np.full(inside_full.shape, -1, int)
lab_full[inside_full] = labels.flatten()

print('\ncluster                                 share   mean position (frac of bbox)')
ys, xs = np.nonzero(inside_full)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
bh, bw = y1 - y0 + 1, x1 - x0 + 1
order = np.argsort(-counts)
for i in order:
    c = centres[i]
    hexv = '#%02X%02X%02X' % tuple(int(round(v)) for v in c)
    lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    m = lab_full == i
    my, mx = np.nonzero(m)
    print('  %s  lum %5.1f  %5.1f%%   x %.2f  y %.2f'
          % (hexv, lum, 100.0 * counts[i] / len(px),
             (mx.mean() - x0) / bw, (my.mean() - y0) / bh))
