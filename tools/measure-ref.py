"""Measure the reference cat's features precisely, normalized so the numbers
can be mapped straight onto the rig's art units."""
import glob
import numpy as np
from PIL import Image
from collections import deque

path = next(iter(glob.glob("shots/image_*.png")))
im = Image.open(path).convert("RGB")
a = np.asarray(im).astype(int)
H, W, _ = a.shape
r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]

subject = ~((r > 245) & (g > 245) & (b > 245))

# largest connected component (downsampled flood fill for speed)
step = 3
small = subject[::step, ::step]
seen = np.zeros_like(small, dtype=bool)
sh, sw = small.shape
best = None
for y0 in range(sh):
    for x0 in range(sw):
        if not small[y0, x0] or seen[y0, x0]:
            continue
        q = deque([(y0, x0)])
        seen[y0, x0] = True
        cells = []
        while q:
            y, x = q.popleft()
            cells.append((y, x))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = y + dy, x + dx
                if 0 <= ny < sh and 0 <= nx < sw and small[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    q.append((ny, nx))
        if best is None or len(cells) > len(best):
            best = cells

cat = np.zeros_like(subject)
for y, x in best:
    cat[y * step:(y + 1) * step, x * step:(x + 1) * step] = True

ys, xs = np.nonzero(cat)
y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
Hc = y1 - y0
print(f"cat bbox  x {x0}-{x1} ({x1-x0})   y {y0}-{y1} ({Hc})")


def report(mask, name):
    ys, xs = np.nonzero(mask & cat)
    if len(xs) < 20:
        print(f"  {name}: none")
        return None
    bx = (xs.min(), xs.max(), ys.min(), ys.max())
    print(f"  {name:9s} x {bx[0]:4d}-{bx[1]:4d}  y {bx[2]:4d}-{bx[3]:4d}   "
          f"w {bx[1]-bx[0]:3d} h {bx[3]-bx[2]:3d}   "
          f"rel-y {(bx[2]-y0)/Hc:.3f}-{(bx[3]-y0)/Hc:.3f}")
    return bx


print("features (rel-y measured from the top of the cat):")
pupil = (r < 100) & (g < 85) & (b < 85)
report(pupil, "pupils")

# split pupils left / right
ys, xs = np.nonzero(pupil & cat)
cx = (xs.min() + xs.max()) / 2
left = pupil & cat.copy()
left[:, int(cx):] = False
right = pupil & cat.copy()
right[:, :int(cx)] = False
bl = report(left, "pupil.L")
br = report(right, "pupil.R")
if bl and br:
    dxl = (bl[0] + bl[1]) / 2
    dxr = (br[0] + br[1]) / 2
    print(f"  eye separation {dxr-dxl:.0f}px  ({(dxr-dxl)/Hc:.3f} of height)")

cream = (r > 246) & (g > 234) & (b > 212) & ((r - b) > 8) & cat
report(cream, "cream(all)")

pink = (r > 225) & (g > 130) & (g < 205) & (b > 130) & (b < 205) & ((r - g) > 40) & cat
report(pink, "pink")

# head: widest row in the top 55%, and the neck = narrowest row between 55-75%
rows = {}
for y in range(y0, y1 + 1):
    row = np.nonzero(cat[y])[0]
    if len(row) > 3:
        rows[y] = (row.min(), row.max(), row.max() - row.min())
head_zone = {y: v for y, v in rows.items() if y < y0 + Hc * 0.55}
hy = max(head_zone, key=lambda y: head_zone[y][2])
print(f"  head widest at y={hy} (rel {(hy-y0)/Hc:.3f})  width {head_zone[hy][2]} ({(head_zone[hy][2])/Hc:.3f} of H)")
neck_zone = {y: v for y, v in rows.items() if y0 + Hc * 0.5 < y < y0 + Hc * 0.72}
ny = min(neck_zone, key=lambda y: neck_zone[y][2])
print(f"  narrowest neck at y={ny} (rel {(ny-y0)/Hc:.3f})  width {neck_zone[ny][2]}")
body_zone = {y: v for y, v in rows.items() if y0 + Hc * 0.72 < y}
by = max(body_zone, key=lambda y: body_zone[y][2])
print(f"  body widest at y={by} (rel {(by-y0)/Hc:.3f})  width {body_zone[by][2]} ({(body_zone[by][2])/Hc:.3f} of H)")

# head top: first row with a wide run
for y in range(y0, y1):
    if y in rows and rows[y][2] > head_zone[hy][2] * 0.5:
        print(f"  head 'top' (half max width) at y={y} (rel {(y-y0)/Hc:.3f})")
        break
