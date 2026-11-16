"""Turn the traced silhouette into a clean vector outline in art coordinates and
render it on its own, so the shape can be reviewed without the line art behind it.

Art frame matches Mikan's, so both cats sit the same size on screen:
  cat height  -> 70 art units, top at y = 9.07
  body centre -> art x = 45
The body centre is found from the head's symmetry (the tail pulls the bounding box
to the right, so the bbox centre is NOT the body centre).
"""
import numpy as np
import cv2
from PIL import Image, ImageDraw

ART_H = 70.0
ART_TOP = 9.07
ART_CX = 45.0

inside = np.load('shots/rag-mask.npy')
ys, xs = np.nonzero(inside)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
bh = y1 - y0 + 1
scale = ART_H / bh

# body centre from the head's symmetry (rows above the tail's reach)
mids = []
for pct in range(3, 41, 2):
    y = int(y0 + bh * pct / 100.0)
    row = np.nonzero(inside[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
body_cx_px = float(np.median(mids))
print('bbox centre x %.1f  body centre x %.1f  (head is %.1f px left of the bbox centre)'
      % ((x0 + x1) / 2.0, body_cx_px, (x0 + x1) / 2.0 - body_cx_px))

def to_art(px, py):
    return (ART_CX + (px - body_cx_px) * scale, ART_TOP + (py - y0) * scale)

# trace and simplify
sil = np.zeros(inside.shape, np.uint8)
sil[inside] = 255
cnts, _ = cv2.findContours(sil, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
cnt = max(cnts, key=cv2.contourArea)
print('\nraw contour: %d points' % len(cnt))
for eps in (1.5, 2.5, 4.0, 6.0):
    ap = cv2.approxPolyDP(cnt, eps, True)
    print('  epsilon %4.1f -> %3d points' % (eps, len(ap)))

ap = cv2.approxPolyDP(cnt, 2.5, True)
pts = [to_art(float(p[0][0]), float(p[0][1])) for p in ap]
print('\nchosen: epsilon 2.5 -> %d points' % len(pts))
print('  x range %.1f .. %.1f   y range %.1f .. %.1f'
      % (min(p[0] for p in pts), max(p[0] for p in pts),
         min(p[1] for p in pts), max(p[1] for p in pts)))

d = 'M%.2f %.2f' % pts[0] + ''.join(' L%.2f %.2f' % p for p in pts[1:]) + ' Z'
print('  path length %d chars' % len(d))

# ---- render the outline alone, twice the art size, so it can be inspected ----
SS = 8
W = int(90 * SS)
canvas = Image.new('RGB', (W, W), (255, 255, 255))
dr = ImageDraw.Draw(canvas)
poly = [(p[0] * SS, p[1] * SS) for p in pts]
dr.polygon(poly, fill=(253, 243, 231), outline=(138, 98, 72), width=3)
canvas.save('shots/rag-outline.png')

# and a version with only the line, no fill
canvas2 = Image.new('RGB', (W, W), (255, 255, 255))
dr2 = ImageDraw.Draw(canvas2)
dr2.line(poly + [poly[0]], fill=(60, 40, 30), width=3, joint='curve')
canvas2.save('shots/rag-outline-only.png')

# also overlay our art-space polygon back onto the line art, to prove the mapping
src = Image.open('shots1/2.png').convert('RGB')
ov = np.asarray(src).copy()
back = np.array([[(p[0] - ART_CX) / scale + body_cx_px + 10,
                  (p[1] - ART_TOP) / scale + y0 + 10] for p in pts], np.int32)
cv2.polylines(ov, [back], True, (255, 0, 0), 3)
Image.fromarray(ov).save('shots/rag-outline-check.png')
print('\nsaved shots/rag-outline.png, rag-outline-only.png, rag-outline-check.png')

with open('shots/rag-path.txt', 'w', encoding='utf-8') as f:
    f.write(d)
print('path written to shots/rag-path.txt')
