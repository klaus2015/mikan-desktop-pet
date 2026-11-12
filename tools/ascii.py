"""ASCII render + sanity metrics for a cat screenshot, so the drawing can be
checked without an image-capable model.

usage: python tools/ascii.py shots/shot-idle.png [cols]
"""
import sys
from PIL import Image

PALETTE = {
    'o': (247, 168, 79),   # fur
    'd': (228, 134, 44),   # fur dark
    's': (217, 116, 42),   # stripe
    '#': (163, 81, 31),    # outline
    '.': (255, 246, 234),  # cream
    'p': (242, 141, 141),  # nose / pink
    'E': (245, 185, 66),   # amber iris
    'e': (210, 140, 30),   # iris dark
    '@': (43, 27, 18),     # pupil / dark
    'W': (255, 255, 255),  # white
    'g': (127, 189, 92),   # leaf
    'G': (95, 155, 67),    # leaf dark
    'b': (156, 107, 69),   # bark
    'B': (123, 81, 51),    # bark dark
    'r': (255, 59, 31),    # tint red
    'k': (58, 63, 74),     # key
    'z': (138, 155, 181),  # zzz
    'h': (247, 160, 180),  # heart pink
    'y': (255, 211, 77),   # emote yellow
    'R': (242, 82, 92),    # anger red
}

# the shot background (bg=1) is a navy gradient; treat anything bluish-dark as empty
def is_bg(rgb, a):
    if a < 40:
        return True
    r, g, b = rgb
    return b > r + 10 and b > g and r < 110


def nearest(rgb):
    best, bd = ' ', 1e9
    for ch, c in PALETTE.items():
        d = sum((a - b) ** 2 for a, b in zip(rgb, c))
        if d < bd:
            best, bd = ch, d
    return best


def main():
    path = sys.argv[1]
    cols = int(sys.argv[2]) if len(sys.argv) > 2 else 72
    im = Image.open(path).convert('RGBA')
    W, H = im.size
    cell = W / cols
    rows = int(H / (cell * 2))  # chars are ~2x tall
    px = im.load()

    counts = {}
    minx, miny, maxx, maxy = W, H, -1, -1
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            if is_bg((r, g, b), a):
                continue
            minx, miny = min(minx, x), min(miny, y)
            maxx, maxy = max(maxx, x), max(maxy, y)
            ch = nearest((r, g, b))
            counts[ch] = counts.get(ch, 0) + 1

    lines = []
    for ry in range(rows):
        line = ''
        for cx in range(cols):
            x0, x1 = int(cx * cell), int((cx + 1) * cell)
            y0, y1 = int(ry * cell * 2), int((ry + 1) * cell * 2)
            tally = {}
            for y in range(y0, min(y1, H)):
                for x in range(x0, min(x1, W)):
                    r, g, b, a = px[x, y]
                    if is_bg((r, g, b), a):
                        continue
                    ch = nearest((r, g, b))
                    tally[ch] = tally.get(ch, 0) + 1
            if not tally:
                line += ' '
            else:
                line += max(tally, key=tally.get)
        lines.append(line)

    # symmetry: compare left/right halves of the silhouette about the bbox centre
    cxm = (minx + maxx) / 2
    sym_hits = sym_total = 0
    for y in range(miny, maxy + 1, 3):
        for x in range(minx, int(cxm), 3):
            mx = int(2 * cxm - x)
            if mx >= W:
                continue
            a1 = not is_bg(px[x, y][:3], px[x, y][3])
            a2 = not is_bg(px[mx, y][:3], px[mx, y][3])
            sym_total += 1
            sym_hits += a1 == a2

    total = sum(counts.values()) or 1
    print('\n'.join(lines))
    print('-' * cols)
    print(f'bbox x {minx}-{maxx} ({maxx - minx + 1}px)  y {miny}-{maxy} ({maxy - miny + 1}px)  of {W}x{H}')
    print(f'silhouette symmetry: {100 * sym_hits / max(1, sym_total):.1f}%')
    top = sorted(counts.items(), key=lambda kv: -kv[1])[:10]
    print('colour share: ' + '  '.join(f'{k}:{100 * v / total:.1f}%' for k, v in top))


if __name__ == '__main__':
    main()
