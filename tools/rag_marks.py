"""Trace the tan marking (and the pink inner ear) off the colour reference.

Same approach as the silhouette: threshold the colour, clean it up, vectorise in art
coordinates. Parametric ellipses could not reproduce the shape - sampling showed the
forehead is cream at y 22 but tan at y 20, i.e. the marking is not a simple band.
"""
import numpy as np
import cv2
from PIL import Image, ImageDraw
from scipy import ndimage

ART_H, ART_TOP, ART_CX = 70.0, 9.07, 45.0
CROP = 10

body = np.load('shots/rag-final-body.npy')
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
col = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[
    CROP:CROP + body.shape[0], CROP:CROP + body.shape[1]]
R, G_, B = col[:, :, 0], col[:, :, 1], col[:, :, 2]
lum = 0.2126 * R + 0.7152 * G_ + 0.0722 * B


def art_of(px, py):
    return (ART_CX + (px - bcx) * scale, ART_TOP + (py - y0) * scale)


# --- tan: warm mid tone, clearly darker than the cream body, lighter than the line
tan = body & (lum > 165) & (lum < 212) & ((R - B) > 26) & ((R - B) < 70) & (G_ > 150) & (G_ < 205)
# --- pink inner ear
pink = body & (R > 220) & (G_ > 150) & (G_ < 200) & (B > 150) & (B < 200) & ((R - G_) > 38)
# --- the ear's dark brown edge
dark = body & (lum > 80) & (lum < 150) & ((R - B) > 30)

for name, m in (('tan', tan), ('pink', pink), ('dark', dark)):
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mm = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, k)
    mm = cv2.morphologyEx(mm, cv2.MORPH_OPEN, k)
    mm = ndimage.binary_fill_holes(mm.astype(bool))
    lab, n = ndimage.label(mm, structure=np.ones((3, 3)))
    keep = np.zeros_like(mm)
    if n:
        sizes = ndimage.sum(mm, lab, range(1, n + 1))
        order = np.argsort(sizes)[::-1]
        for i in order:
            if sizes[i] < 1500:
                continue
            keep |= lab == (i + 1)
    globals()[name + '_m'] = keep
    print('%s: %d px in %d pieces' % (name, keep.sum(), int((sizes >= 1500).sum()) if n else 0))

out = np.ones((*body.shape, 3), np.uint8) * 255
out[body] = (251, 241, 228)
out[tan_m] = (216, 187, 168)
out[dark_m] = (139, 102, 75)
out[pink_m] = (240, 179, 169)
Image.fromarray(out).save('shots/rag-marks.png')
ys, xs = np.nonzero(body)
Image.fromarray(out[ys.min():ys.min() + int((ys.max() - ys.min()) * 0.5)]).resize((640, 320),
                                                                                Image.LANCZOS).save(
    'shots/rag-marks-head.png')
print('saved shots/rag-marks-head.png')


def vectorise(mask, eps):
    m = np.zeros(mask.shape, np.uint8)
    m[mask] = 255
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in sorted(cnts, key=cv2.contourArea, reverse=True):
        if cv2.contourArea(c) < 400:
            continue
        ap = cv2.approxPolyDP(c, eps, True)
        out.append([(round(art_of(float(p[0][0]), float(p[0][1]))[0], 2),
                     round(art_of(float(p[0][0]), float(p[0][1]))[1], 2)) for p in ap])
    return out


for name, m, eps in (('TAN', tan_m, 1.6), ('PINK', pink_m, 1.4), ('DARK', dark_m, 1.4)):
    polys = vectorise(m, eps)
    print('\n  // %s: %d polygon(s)' % (name, len(polys)))
    print('  const %s_POLY = [' % name)
    for poly in polys:
        flat = []
        for x, y in poly:
            flat += ['%.2f' % x, '%.2f' % y]
        print('    [')
        for i in range(0, len(flat), 14):
            print('      ' + ', '.join(flat[i:i + 14]) + ',')
        print('    ],')
    print('  ];')
