"""Dump the traced markings to JSON so the module generator can embed them."""
import json
import numpy as np
import cv2
from PIL import Image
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


def clean(m, min_area, close=5):
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (close, close))
    mm = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, k)
    mm = cv2.morphologyEx(mm, cv2.MORPH_OPEN, k)
    mm = ndimage.binary_fill_holes(mm.astype(bool))
    lab, n = ndimage.label(mm, structure=np.ones((3, 3)))
    keep = np.zeros_like(mm)
    if not n:
        return keep
    sizes = ndimage.sum(mm, lab, range(1, n + 1))
    for i in range(1, n + 1):
        if sizes[i - 1] >= min_area:
            keep |= lab == i
    return keep


tan = clean(body & (lum > 165) & (lum < 212) & ((R - B) > 26) & ((R - B) < 70) &
            (G_ > 150) & (G_ < 205), 1500)
pink = clean(body & (R > 220) & (G_ > 150) & (G_ < 200) & (B > 150) & (B < 200) &
             ((R - G_) > 38), 1200)
dark = clean(body & (lum > 80) & (lum < 150) & ((R - B) > 30), 3000)


def vectorise(mask, eps, min_area):
    m = np.zeros(mask.shape, np.uint8)
    m[mask] = 255
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in sorted(cnts, key=cv2.contourArea, reverse=True):
        if cv2.contourArea(c) < min_area:
            continue
        ap = cv2.approxPolyDP(c, eps, True)
        out.append([[round(art_of(float(p[0][0]), float(p[0][1]))[0], 2),
                     round(art_of(float(p[0][0]), float(p[0][1]))[1], 2)] for p in ap])
    return out


data = {
    'tan': vectorise(tan, 1.5, 400),
    'pink': vectorise(pink, 1.2, 300),
    'dark': vectorise(dark, 1.2, 600),
}
json.dump(data, open('shots/rag-marks.json', 'w'), indent=0)
for k, v in data.items():
    print('%-5s %d polygons, %d points total' % (k, len(v), sum(len(p) for p in v)))
