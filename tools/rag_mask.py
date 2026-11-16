"""Visualise the tan mask + the eye positions, so the marking's shape can be traced
rather than guessed."""
import numpy as np
from PIL import Image

CROP = 10
body = np.load('shots/rag-body-mask2.npy')
col = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[
    CROP:CROP + body.shape[0], CROP:CROP + body.shape[1]]
R, G_, B = col[:, :, 0], col[:, :, 1], col[:, :, 2]

# tan = warm mid tone, clearly darker than the cream body
tan = body & (R > 190) & (R < 240) & (G_ > 150) & (G_ < 210) & (B > 130) & (B < 195) & ((R - B) > 28)
dark = body & (0.2126 * R + 0.7152 * G_ + 0.0722 * B < 95)

out = np.ones((*body.shape, 3), np.uint8) * 255
out[body] = (250, 244, 234)
out[tan] = (205, 175, 145)
out[dark] = (60, 40, 28)
Image.fromarray(out).save('shots/rag-mask-shape.png')

# crops for inspection
ys, xs = np.nonzero(body)
y0, y1 = ys.min(), ys.max()
head = out[y0:y0 + int((y1 - y0) * 0.55)]
Image.fromarray(head).resize((int(head.shape[1] * 1.2), int(head.shape[0] * 1.2)),
                             Image.LANCZOS).save('shots/rag-mask-head.png')
print('saved shots/rag-mask-shape.png and rag-mask-head.png')

# report the mask's row extents, in art coords
ART_H, ART_TOP, ART_CX = 70.0, 9.07, 45.0
full = np.load('shots/rag-mask.npy')
fys = np.nonzero(full)[0]
fy0 = fys.min()
bh = fys.max() - fy0 + 1
scale = ART_H / bh
mids = []
for pct in range(3, 41, 2):
    y = int(fy0 + bh * pct / 100.0)
    row = np.nonzero(full[y])[0]
    if len(row) > 1:
        mids.append((row.min() + row.max()) / 2.0)
bcx = float(np.median(mids))
print('\nmask row extents (art):')
for py in range(y0, y0 + int((y1 - y0) * 0.55), 12):
    row = np.nonzero(tan[py])[0]
    if len(row) < 3:
        continue
    ay = ART_TOP + (py - fy0) * scale
    l = ART_CX + (row.min() - bcx) * scale
    r = ART_CX + (row.max() - bcx) * scale
    # count runs to see whether the blaze splits it
    runs, st, pr = [], row[0], row[0]
    for x in row[1:]:
        if x > pr + 3:
            runs.append((st, pr)); st = x
        pr = x
    runs.append((st, pr))
    print('  artY %5.1f  x %5.1f..%5.1f  runs %d' % (ay, l, r, len(runs)))
