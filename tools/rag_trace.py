"""Extract Shiratama's silhouette from the line art, properly this time.

The line art has a 1-4 px dark rim, so the flood fill is seeded after cropping a
10 px margin. Everything the exterior fill cannot reach is inside the cat.
"""
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage

CROP = 10
ART_H = 70.0
ART_TOP = 9.07

a = np.asarray(Image.open('shots1/2.png').convert('L')).astype(int)
t, b = CROP, a.shape[0] - CROP
l, r = CROP, a.shape[1] - CROP
a = a[t:b, l:r]
H, W = a.shape
print('working image %dx%d' % (W, H), ' corner value', a[0, 0])

ink = (a < 150).astype(np.uint8)

# close the small notches in the fur outline so the boundary is watertight
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
closed = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, k)

# flood the exterior from the (now white) corner
free = (closed == 0).astype(np.uint8)
ff = free.copy()
mask = np.zeros((H + 2, W + 2), np.uint8)
cv2.floodFill(ff, mask, (0, 0), 2)
outside = ff == 2
inside = ~outside
print('inside pixels: %d  (%.1f%% of the image)' % (inside.sum(), 100.0 * inside.mean()))

lab, n = ndimage.label(inside, structure=np.ones((3, 3)))
if n > 1:
    sizes = ndimage.sum(inside, lab, range(1, n + 1))
    inside = lab == (int(np.argmax(sizes)) + 1)
    print('kept the largest of %d inside components' % n)
inside = ndimage.binary_fill_holes(inside)

ys, xs = np.nonzero(inside)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
bw, bh = x1 - x0 + 1, y1 - y0 + 1
print('\nsilhouette bbox x %d..%d (w %d)  y %d..%d (h %d)  aspect %.4f'
      % (x0, x1, bw, y0, y1, bh, bw / bh))
print('sanity: the ink network spans w~1003 h~1041, so a silhouette close to that is right')

scale = ART_H / bh
cx_px = (x0 + x1) / 2.0
print('\nscale %.4f art/px -> silhouette %.1f art units wide (viewBox 90)' % (scale, bw * scale))

print('\nfracY  artY   left    right   width   (art units about the cat centre)')
for pct in range(5, 100, 5):
    y = min(y1, int(y0 + bh * pct / 100.0))
    row = np.nonzero(inside[y])[0]
    if len(row) < 2:
        continue
    print('  %3d%%  %5.1f  %+6.1f  %+6.1f  %5.1f'
          % (pct, ART_TOP + (y - y0) * scale,
             (row.min() - cx_px) * scale, (row.max() - cx_px) * scale,
             (row.max() - row.min() + 1) * scale))

sil = np.zeros((H, W), np.uint8)
sil[inside] = 255
Image.fromarray(sil).save('shots/rag-sil.png')

rgb = np.asarray(Image.open('shots1/2.png').convert('RGB'))[t:b, l:r].copy()
cnts, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
cnt = max(cnts, key=cv2.contourArea)
cv2.drawContours(rgb, [cnt], -1, (255, 0, 0), 3)
Image.fromarray(rgb).save('shots/rag-trace.png')
print('\ncontour points: %d  -> shots/rag-trace.png' % len(cnt))
np.save('shots/rag-mask.npy', inside)
print('mask saved to shots/rag-mask.npy')
