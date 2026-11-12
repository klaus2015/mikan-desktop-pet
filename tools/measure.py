"""The one canonical "how close is my cat to the reference" measurement.

Both diff-ref.py and sweep.py import this so the number can never drift between
tools again. Everything is done once, here:

  1. isolate the cat (alpha if present, otherwise flood fill from the border)
  2. keep the largest blob, crop to its bbox
  3. scale BOTH images by the same rule to fit a square canvas
  4. mean per-pixel colour distance over the canvas (0..1)
"""
import glob
import numpy as np
from PIL import Image
from scipy import ndimage

SIZE = 420

# There is one reference painting per breed. Picking "the last image in shots/"
# silently compared the ragdoll against the tabby's painting for a whole tuning
# pass, so the mapping is explicit now.
REFERENCES = {
    'tabby': 'shots/image_655378563997088.png',
    'ragdoll': 'shots/image_468075105331563.png',
}


def reference_path(breed=None):
    import os
    breed = breed or os.environ.get('MIKAN_REF_BREED') or 'ragdoll'
    p = REFERENCES.get(breed)
    if not p or not os.path.exists(p):
        found = sorted(glob.glob('shots/image_*.png'))
        if not found:
            raise SystemExit('no reference image in shots/')
        return found[-1]
    return p


def on_white(path):
    """Composite an RGBA render onto white. Image.convert('RGB') would turn the
    transparent background black and wreck the comparison."""
    im = Image.open(path).convert('RGBA')
    base = Image.new('RGBA', im.size, (255, 255, 255, 255))
    return np.asarray(Image.alpha_composite(base, im).convert('RGB'))


def silhouette(path, allow_alpha=True):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    if allow_alpha and (a[:, :, 3] < 250).any():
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
    return mask


def normalise(mask, rgb, size=SIZE):
    ys, xs = np.nonzero(mask)
    y0, y1 = ys.min(), ys.max() + 1
    x0, x1 = xs.min(), xs.max() + 1
    w, h = x1 - x0, y1 - y0
    s = size / max(w, h)
    tw, th = max(1, round(w * s)), max(1, round(h * s))
    m = Image.fromarray((mask[y0:y1, x0:x1] * 255).astype(np.uint8)).resize((tw, th), Image.LANCZOS)
    c = Image.new('L', (size, size), 0)
    c.paste(m, ((size - tw) // 2, (size - th) // 2))
    pic = Image.fromarray(rgb[y0:y1, x0:x1]).resize((tw, th), Image.LANCZOS)
    cc = Image.new('RGB', (size, size), (255, 255, 255))
    cc.paste(pic, ((size - tw) // 2, (size - th) // 2))
    return np.asarray(c) > 127, np.asarray(cc).astype(float)


def load_reference():
    p = reference_path()
    return normalise(silhouette(p, False), on_white(p))


def load_render(path):
    return normalise(silhouette(path, True), on_white(path))


def compare(mine_path):
    ra, rc = load_reference()
    ma, mc = load_render(mine_path)
    d = np.sqrt(((rc - mc) ** 2).sum(axis=2)) / 441.67
    both = ra & ma
    return {
        'mean': float(d.mean()),
        'over10': float((d > 0.10).mean()),
        'over25': float((d > 0.25).mean()),
        'overlap': float(both.mean()),
        'ref_area': float(ra.mean()),
        'mine_area': float(ma.mean()),
        'colour_in_overlap': float(d[both].mean()) if both.any() else 1.0,
        'flags': (ra, ma, rc, mc, d),
    }


if __name__ == '__main__':
    import sys
    path = sys.argv[1] if len(sys.argv) > 1 else 'shots/shot-idle-cute.png'
    r = compare(path)
    print('mean distance       : %.2f%%' % (r['mean'] * 100))
    print('pixels off by >10%%  : %.2f%%' % (r['over10'] * 100))
    print('pixels off by >25%%  : %.2f%%' % (r['over25'] * 100))
    print('silhouette overlap  : %.1f%%  (ref %.1f%%, mine %.1f%%)'
          % (r['overlap'] * 100, r['ref_area'] * 100, r['mine_area'] * 100))
    print('colour inside overlap: %.2f%%' % (r['colour_in_overlap'] * 100))
