"""Extract geometry and colours from the new reference (image_1794744441443_094jpc.png).

This reference is a clean vector-style illustration: smooth silhouette, uniform
outline stroke, no fur tufts. Much easier to reproduce than the painted ones.

Outputs (all normalised to the cat's own bbox so they transfer to any canvas):
- bbox + aspect
- width profile every 5%
- key colours (body cream, outline, mask tan, ear pink, tail brown, nose pink)
- eye blob positions and sizes
- ear pink regions
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, 'tools')
import measure

PATH = 'shots/image_1794744441443_094jpc.png'


def load():
    im = Image.open(PATH).convert('RGB')
    a = np.asarray(im).astype(int)
    # background is near-white; also drop the watermark in the corner
    bg = (a[:, :, 0] > 246) & (a[:, :, 1] > 246) & (a[:, :, 2] > 246)
    sil = ~bg
    lab, n = ndimage.label(sil, structure=np.ones((3, 3)))
    if n > 1:
        sizes = ndimage.sum(sil, lab, range(1, n + 1))
        keep = int(np.argmax(sizes)) + 1
        sil = lab == keep
    return a, sil


def main():
    a, sil = load()
    ys, xs = np.nonzero(sil)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    H = y1 - y0 + 1
    W = x1 - x0 + 1
    cx = (x0 + x1) / 2
    print('cat bbox  x %d-%d (w %d)  y %d-%d (h %d)  aspect %.4f' % (x0, x1, W, y0, y1, H, W / H))
    print('all x below are fractions of H, centred on the cat\n')

    print('fracY  bodyLeft  bodyRight  bodyW   (frac of H, from centre)')
    for p in range(0, 101, 5):
        y = int(y0 + H * p / 100)
        if y > y1:
            y = y1
        r = np.nonzero(sil[y])[0]
        if len(r) < 2:
            continue
        # split into runs: body is the one containing the centre
        runs = []
        st = r[0]; pr = r[0]
        for x in r[1:]:
            if x > pr + 10:
                runs.append((st, pr)); st = x
            pr = x
        runs.append((st, pr))
        body = None
        for rn in runs:
            if rn[0] <= cx <= rn[1]:
                body = rn; break
        if body is None:
            body = max(runs, key=lambda q: q[1] - q[0])
        print('  %3d%%  %+.3f     %+.3f    %.3f   %s' % (
            p, (body[0] - cx) / H, (body[1] - cx) / H,
            (body[1] - body[0]) / H,
            ('runs=%d' % len(runs))))

    # ---- colours ----
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]

    def sample(name, msk):
        if msk.sum() < 30:
            print('%s: too few px' % name)
            return None
        col = (int(r[msk].mean()), int(g[msk].mean()), int(b[msk].mean()))
        print('%-12s #%02X%02X%02X  (%d px)  mean y %.3f' % (
            name, col[0], col[1], col[2], msk.sum(),
            (np.nonzero(msk)[0].mean() - y0) / H))
        return col

    print('\n--- colours ---')
    # body cream: bright, low saturation
    sample('body cream', sil & (r > 238) & (g > 230) & (b > 215))
    # outline: dark brown, thin
    sample('outline', sil & (r < 150) & (r > 80) & (g < 120) & (g > 50) & (b < 110))
    # mask tan: mid-tone warm grey-brown
    sample('mask tan', sil & (r > 165) & (r < 215) & (g > 150) & (g < 190) & (b > 135) & (b < 180) & ((r - b) > 15))
    # ear pink
    sample('ear pink', sil & (r > 215) & (g > 140) & (g < 195) & (b > 140) & (b < 195) & ((r - g) > 40))
    # tail brown (right half, mid-lower)
    tailzone = sil.copy()
    tailzone[:, :int(cx + W * 0.12)] = False
    sample('tail brown', tailzone & (r > 175) & (r < 215) & (g > 140) & (g < 180) & (b > 105) & (b < 155) & ((r - b) > 40))
    # nose pink
    sample('nose pink', sil & (r > 200) & (g > 110) & (g < 165) & (b > 110) & (b < 165) & ((r - g) > 60))

    # ---- eyes: dark blobs in the upper third ----
    print('\n--- eye blobs (dark) ---')
    dark = sil & (r < 100) & (g < 80) & (b < 70)
    elab, en = ndimage.label(dark, structure=np.ones((3, 3)))
    blobs = []
    for i in range(1, en + 1):
        yy, xx = np.nonzero(elab == i)
        if len(yy) < 500:
            continue
        blobs.append((len(yy), (yy.mean() - y0) / H, (xx.mean() - cx) / H,
                      (yy.max() - yy.min() + 1) / H, (xx.max() - xx.min() + 1) / H))
    blobs.sort(reverse=True)
    for sz, fy, fx, bh, bw in blobs[:4]:
        print('  %6d px  centre (x %+.3f, y %.3f)  size %.3f x %.3f' % (sz, fx, fy, bw, bh))

    # ---- tail bbox ----
    print('\n--- tail ---')
    tz = np.zeros_like(sil)
    tz[:, int(cx + W * 0.10):] = True
    tz[:int(y0 + H * 0.30), :] = False
    tail = sil & tz
    if tail.sum() > 100:
        ty, tx = np.nonzero(tail)
        print('  bbox x %+.3f..%+.3f  y %.3f..%.3f  (%d px)' % (
            (tx.min() - cx) / H, (tx.max() - cx) / H,
            (ty.min() - y0) / H, (ty.max() - y0) / H, tail.sum()))

    # ---- ear pink bboxes ----
    print('\n--- ears (pink inner) ---')
    epink = sil & (r > 215) & (g > 140) & (g < 195) & (b > 140) & (b < 195) & ((r - g) > 40)
    plab, pn = ndimage.label(epink, structure=np.ones((3, 3)))
    pblobs = []
    for i in range(1, pn + 1):
        yy, xx = np.nonzero(plab == i)
        if len(yy) < 200:
            continue
        pblobs.append((len(yy), (yy.mean() - y0) / H, (xx.mean() - cx) / H,
                       (yy.max() - yy.min() + 1) / H, (xx.max() - xx.min() + 1) / H))
    pblobs.sort(key=lambda t: t[2])
    for sz, fy, fx, bh, bw in pblobs[:4]:
        print('  %5d px  centre (x %+.3f, y %.3f)  size %.3f x %.3f' % (sz, fx, fy, bw, bh))


if __name__ == '__main__':
    main()
