"""Measure how far a Mikan render is from a reference painting.

Both images are trimmed to the cat's own silhouette, scaled so the cats are the
same size, and then compared pixel by pixel. Prints a single "distance" number
so successive art passes can be judged instead of eyeballed.

    python tools/diff-ref.py shots/shot-idle-cute.png shots/image_*.png
"""
import sys
import glob
import numpy as np
from PIL import Image

SIZE = 420  # both cats get normalised onto this square


def trim(im):
    """Crop to the cat itself.

    Uses flood fill from the border on near-white to find the background, then
    keeps the largest connected blob. A plain colour threshold is not enough:
    the reference's cream fur is within 25/255 of its white backdrop, and the
    watermark + drop shadow would otherwise inflate the bounding box and make
    the whole comparison too forgiving.
    """
    from scipy import ndimage

    a = np.asarray(im.convert('RGBA'))
    if (a[:, :, 3] < 250).any():
        mask = a[:, :, 3] > 40
    else:
        rgb = a[:, :, :3].astype(int)
        white = (rgb[:, :, 0] >= 246) & (rgb[:, :, 1] >= 246) & (rgb[:, :, 2] >= 246)
        lab, _ = ndimage.label(white)
        border = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
        border.discard(0)
        mask = ~np.isin(lab, list(border))
    lab, n = ndimage.label(mask)
    if n > 1:
        sizes = ndimage.sum(mask, lab, range(1, n + 1))
        mask = lab == (sizes.argmax() + 1)
    ys, xs = np.nonzero(mask)
    return im.convert('RGBA').crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def flatten(im, bg=(255, 255, 255)):
    base = Image.new('RGBA', im.size, bg + (255,))
    return Image.alpha_composite(base, im).convert('RGB')


def normalise(im):
    """Trim, then fit into SIZE x SIZE preserving aspect, centred."""
    t = trim(im)
    w, h = t.size
    scale = SIZE / max(w, h)
    t = t.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    canvas = Image.new('RGBA', (SIZE, SIZE), (255, 255, 255, 0))
    canvas.paste(t, ((SIZE - t.size[0]) // 2, (SIZE - t.size[1]) // 2), t)
    return canvas


def distance(a, b):
    """Mean colour distance plus the share of pixels that are clearly off."""
    x = np.asarray(flatten(normalise(a))).astype(np.float32)
    y = np.asarray(flatten(normalise(b))).astype(np.float32)
    d = np.sqrt(((x - y) ** 2).sum(axis=2)) / 441.67  # 0..1, 441 = max RGB distance
    return {
        'mean': float(d.mean()),
        'over10': float((d > 0.10).mean()),
        'over25': float((d > 0.25).mean()),
    }


def main():
    args = sys.argv[1:]
    if len(args) < 2:
        mine = sorted(glob.glob('shots/shot-idle-cute.png'))[-1]
        refs = sorted(glob.glob('shots/image_*.png'))
        if not refs:
            print('no reference image found')
            return
        args = [mine, refs[0]]
    mine, ref = Image.open(args[0]), Image.open(args[1])
    r = distance(mine, ref)
    print('%-28s size %s' % (args[0].split('\\')[-1], mine.size))
    print('mean distance      : %.2f%%' % (r['mean'] * 100))
    print('pixels off by >10%% : %.2f%%' % (r['over10'] * 100))
    print('pixels off by >25%% : %.2f%%' % (r['over25'] * 100))
    return r


if __name__ == '__main__':
    main()
