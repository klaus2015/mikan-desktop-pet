"""Sample the reference eye properly: the gold iris, the dark pupil, the rim."""
import numpy as np
from PIL import Image
from scipy import ndimage

ART_H, ART_TOP, ART_CX = 70.0, 9.07, 45.0
CROP = 10

col = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[
    CROP:CROP + 1366, CROP:CROP + 1526] if False else None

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
img = np.asarray(Image.open('shots1/1.png').convert('RGB')).astype(int)[
    CROP:CROP + full.shape[0], CROP:CROP + full.shape[1]]
R, G_, B = img[:, :, 0], img[:, :, 1], img[:, :, 2]


def px_of(ax, ay):
    return (int(round((ax - ART_CX) / scale + bcx)), int(round((ay - ART_TOP) / scale + y0)))


# scan a horizontal line through the left eye's centre and print the colours
cy_art = 35.2
py = px_of(0, cy_art)[1]
print('horizontal scan through the left eye (art y %.1f):' % cy_art)
prev = None
for ax in np.arange(30.0, 44.0, 0.25):
    px = px_of(ax, cy_art)[0]
    r, g, b = img[py, px]
    hexv = '#%02X%02X%02X' % (r, g, b)
    if hexv != prev:
        print('  art x %5.2f  %s' % (ax, hexv))
        prev = hexv

# brightest gold and darkest brown inside the eye box
box = img[px_of(0, cy_art - 6)[1]:px_of(0, cy_art + 6)[1],
          px_of(0, 30.0)[0]:px_of(0, 44.0)[0]]
lum = 0.2126 * box[:, :, 0] + 0.7152 * box[:, :, 1] + 0.0722 * box[:, :, 2]
br, bg, bb = box[:, :, 0], box[:, :, 1], box[:, :, 2]
gold = (br > 190) & (bg > 140) & (bb < 130) & ((br - bb) > 90)
if gold.any():
    print('\ngold pixels: %d, median #%02X%02X%02X' %
          (gold.sum(), int(np.median(br[gold])), int(np.median(bg[gold])), int(np.median(bb[gold]))))
dark = lum < 70
if dark.any():
    print('dark pixels: %d, median #%02X%02X%02X' %
          (dark.sum(), int(np.median(br[dark])), int(np.median(bg[dark])), int(np.median(bb[dark]))))
