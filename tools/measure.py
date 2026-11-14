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
    # The newer ragdoll painting: cream tail with the brown confined to the
    # tip, and a slimmer, more upright build. Select with MIKAN_REF_BREED=ragdoll2.
    'ragdoll2': 'shots/image_021163116936227.png',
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


def _apply(rgb, mask, scale, dx, dy, size=SIZE):
    """Scale about the canvas centre, then translate."""
    def t(im):
        # PIL affine: output pixel (x,y) samples input at (a*x+b*y+c, d*x+e*y+f)
        a = 1.0 / scale
        c = size / 2 - (size / 2 + dx) / scale
        f = size / 2 - (size / 2 + dy) / scale
        return im.transform((size, size), Image.AFFINE, (a, 0, c, 0, a, f),
                            resample=Image.NEAREST if im.mode == 'L' else Image.BILINEAR,
                            fillcolor=0)
    return t(rgb), np.asarray(t(mask)) > 127


def register(rc, mc, ra, ma, size=SIZE):
    """Best small scale/translation of `mine` onto the reference.

    The bounding boxes are dominated by the tail, so normalising by them leaves
    a few pixels of systematic offset that have nothing to do with how close
    the drawing is. This finds the best alignment and reports THAT distance.
    """
    best = None
    rgb_img = Image.fromarray(mc.astype(np.float32).round().clip(0, 255).astype(np.uint8))
    mask_img = Image.fromarray((ma * 255).astype(np.uint8))
    ref = rc
    ref_mask = ra
    for scale in (0.90, 0.94, 0.97, 1.0, 1.03, 1.06, 1.10):
        for dx in (-12, -8, -4, 0, 4, 8, 12):
            for dy in (-12, -8, -4, 0, 4, 8, 12):
                g, m = _apply(rgb_img, mask_img, scale, dx, dy, size)
                g = np.asarray(g).astype(float)
                d = np.sqrt(((ref - g) ** 2).sum(axis=2)) / 441.67
                # ignore the backdrop: only compare where at least one is cat
                relevant = ref_mask | m
                if not relevant.any():
                    continue
                score = float(d[relevant].mean())
                if best is None or score < best[0]:
                    best = (score, scale, dx, dy)
    return best


def compare(mine_path, do_register=False):
    ra, rc = load_reference()
    ma, mc = load_render(mine_path)
    d = np.sqrt(((rc - mc) ** 2).sum(axis=2)) / 441.67
    both = ra & ma
    out = {
        'mean': float(d.mean()),
        'over10': float((d > 0.10).mean()),
        'over25': float((d > 0.25).mean()),
        'overlap': float(both.mean()),
        'ref_area': float(ra.mean()),
        'mine_area': float(ma.mean()),
        'colour_in_overlap': float(d[both].mean()) if both.any() else 1.0,
        'flags': (ra, ma, rc, mc, d),
    }
    if do_register:
        score, scale, dx, dy = register(rc, mc, ra, ma)
        out['registered'] = score
        out['best_scale'] = scale
        out['best_shift'] = (dx, dy)
    return out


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
