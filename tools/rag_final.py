"""Emit the final ragdoll geometry.

The bottom of the silhouette is the two front legs, each ending in a rounded paw.
Only the paw cap is cut out (so it can be a separate, liftable ellipse like Mikan's);
the leg columns stay in the body, so a raised paw leaves a flat leg end rather than
a hole.
"""
import numpy as np
import cv2
from PIL import Image, ImageDraw
from scipy import ndimage

ART_H, ART_TOP, ART_CX = 70.0, 9.07, 45.0

body = np.load('shots/rag-body-mask2.npy').copy()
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


def px_of(ax, ay):
    return ((ax - ART_CX) / scale + bcx, (ay - ART_TOP) / scale + y0)


# The paw caps must sit exactly where pet.js will put them: it places the paws at
# (cx +- G.pawX, ground + G.pawY). Anything else and the hole's arc and the paw's
# arc do not coincide, which shows up as a DOUBLE outline around each front paw.
PAW_X = 7.85
PAW_L = (ART_CX - PAW_X, 77.1)
PAW_R = (ART_CX + PAW_X, 77.1)
PAW_RX, PAW_RY = 4.5, 2.75

cut = body.copy()
yy, xx = np.mgrid[0:body.shape[0], 0:body.shape[1]]
for cx_a, cy_a in (PAW_L, PAW_R):
    cx_p, cy_p = px_of(cx_a, cy_a)
    rx_p, ry_p = PAW_RX / scale, PAW_RY / scale
    cut &= ~((((xx - cx_p) / rx_p) ** 2 + ((yy - cy_p) / ry_p) ** 2) <= 1.0)

cut = ndimage.binary_opening(cut, np.ones((3, 3)))
lab, n = ndimage.label(cut, structure=np.ones((3, 3)))
sizes = ndimage.sum(cut, lab, range(1, n + 1))
cut = lab == (int(np.argmax(sizes)) + 1)
cut = ndimage.binary_fill_holes(cut)


def vectorise(mask, eps):
    m = np.zeros(mask.shape, np.uint8)
    m[mask] = 255
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea)
    ap = cv2.approxPolyDP(c, eps, True)
    return [(round(art_of(float(p[0][0]), float(p[0][1]))[0], 2),
             round(art_of(float(p[0][0]), float(p[0][1]))[1], 2)) for p in ap]


pts = vectorise(cut, 2.0)
print('body path: %d points, x %.1f..%.1f y %.1f..%.1f'
      % (len(pts), min(p[0] for p in pts), max(p[0] for p in pts),
         min(p[1] for p in pts), max(p[1] for p in pts)))
print('paws: L (%.1f, %.1f)  R (%.1f, %.1f)  rx %.1f ry %.1f'
      % (PAW_L[0], PAW_L[1], PAW_R[0], PAW_R[1], PAW_RX, PAW_RY))
print('pawX = %.1f   pawY = %.2f   (pet.js puts pawns at cx +- pawX)'
      % (-(PAW_L[0] - ART_CX), PAW_L[1] - 79.0))

flat = []
for x, y in pts:
    flat += ['%.2f' % x, '%.2f' % y]
print('\n  const BODY_PTS = [')
for i in range(0, len(flat), 14):
    print('    ' + ', '.join(flat[i:i + 14]) + ',')
print('  ];')

np.save('shots/rag-final-body.npy', cut)
with open('shots/rag-body-flat.txt', 'w', encoding='utf-8') as f:
    f.write(', '.join(flat))

SS = 8
canvas = Image.new('RGB', (90 * SS, 90 * SS), (255, 255, 255))
dr = ImageDraw.Draw(canvas)
dr.polygon([(p[0] * SS, p[1] * SS) for p in pts], fill=(253, 243, 231), outline=(120, 85, 60), width=3)
for cx_a, cy_a in (PAW_L, PAW_R):
    dr.ellipse([(cx_a - PAW_RX) * SS, (cy_a - PAW_RY) * SS,
                (cx_a + PAW_RX) * SS, (cy_a + PAW_RY) * SS],
               fill=(253, 243, 231), outline=(120, 85, 60), width=3)
canvas.save('shots/rag-final-geom.png')
print('\nsaved shots/rag-final-geom.png')
