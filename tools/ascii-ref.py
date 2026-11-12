"""Generic ASCII render of a reference picture: crops to the non-background
bbox, quantizes to a small palette, prints the palette and a char map."""
import sys
from PIL import Image

path = sys.argv[1]
cols = int(sys.argv[2]) if len(sys.argv) > 2 else 90
ncol = int(sys.argv[3]) if len(sys.argv) > 3 else 9

im = Image.open(path).convert('RGB')
W, H = im.size
px = im.load()

# background = near-white
def is_bg(c):
    return c[0] > 235 and c[1] > 235 and c[2] > 235

minx, miny, maxx, maxy = W, H, -1, -1
for y in range(0, H, 2):
    for x in range(0, W, 2):
        if not is_bg(px[x, y]):
            minx, miny = min(minx, x), min(miny, y)
            maxx, maxy = max(maxx, x), max(maxy, y)
pad = 6
crop = im.crop((max(0, minx - pad), max(0, miny - pad), min(W, maxx + pad), min(H, maxy + pad)))
cw, ch = crop.size
print(f'subject bbox: x {minx}-{maxx} ({maxx-minx+1}px)  y {miny}-{maxy} ({maxy-miny+1}px)  aspect w/h = {(maxx-minx+1)/(maxy-miny+1):.2f}')

q = crop.quantize(colors=ncol, method=Image.Quantize.MEDIANCUT)
pal = q.getpalette()
counts = dict((i, c) for c, i in q.getcolors())
order = sorted(counts, key=lambda i: -counts[i])
letters = 'ABCDEFGHIJKLMNOP'
label = {}
tot = sum(counts.values())
print('palette:')
for k, i in enumerate(order):
    r, g, b = pal[i * 3:i * 3 + 3]
    lab = ' ' if (r > 235 and g > 235 and b > 235) else letters[k]
    label[i] = lab
    print(f'  {lab!r}  #{r:02X}{g:02X}{b:02X}  {100*counts[i]/tot:5.1f}%')

qp = q.load()
cell = cw / cols
rows = int(ch / (cell * 2))
for ry in range(rows):
    line = ''
    for cx in range(cols):
        x0, x1 = int(cx * cell), max(int(cx * cell) + 1, int((cx + 1) * cell))
        y0, y1 = int(ry * cell * 2), max(int(ry * cell * 2) + 1, int((ry + 1) * cell * 2))
        tally = {}
        for y in range(y0, min(y1, ch)):
            for x in range(x0, min(x1, cw)):
                c = label[qp[x, y]]
                if c == ' ':
                    continue
                tally[c] = tally.get(c, 0) + 1
        line += max(tally, key=tally.get) if tally else ' '
    print(line)
