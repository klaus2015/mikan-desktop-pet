"""Measure the FINE roughness of both silhouettes' outlines.

The gross radial profile already matches (std 0.360 vs 0.354), so the
"fluffy vs scalloped" difference has to be in the small scale. This samples the
radius at 1 degree, subtracts a wide moving average to remove the body's overall
shape, and reports what is left: the fur itself.
"""
import sys
import numpy as np

sys.path.insert(0, 'tools')
import measure  # noqa: E402

N = 360


def centre_of(mask):
    ys, xs = np.nonzero(mask)
    y0, y1 = ys.min(), ys.max()
    sel = ys >= y0 + (y1 - y0) * 0.55
    return xs[sel].mean(), ys[sel].mean()


def radii(mask):
    cx, cy = centre_of(mask)
    S = mask.shape[0]
    out = np.zeros(N)
    for i in range(N):
        a = 2 * np.pi * i / N
        dx, dy = np.cos(a), np.sin(a)
        last = 0.0
        for t in np.arange(2.0, S, 0.5):
            x = int(round(cx + dx * t))
            y = int(round(cy + dy * t))
            if not (0 <= x < S and 0 <= y < S):
                break
            if mask[y, x]:
                last = t
        out[i] = last
    return out


def residual(r, win):
    k = np.ones(win) / win
    padded = np.concatenate([r[-win:], r, r[:win]])
    smooth = np.convolve(padded, k, mode='same')[win:win + len(r)]
    return r - smooth


def runs(d, thresh):
    """Count how many times the residual crosses the threshold: a tuft count."""
    s = d > thresh
    return int(np.sum(s & ~np.roll(s, 1)))


def main():
    ra, _ = measure.load_reference()
    ma, _ = measure.load_render('shots/shot-idle-cute.png')
    rr = radii(ra)
    rm = radii(ma)
    print('%-6s %8s %8s %8s %8s %8s' % ('scale', 'refStd', 'mineStd', 'refTufts', 'mineTufts', 'note'))
    for win, note in ((30, 'body shape removed'), (15, 'mid'), (9, 'fine fur')):
        dr = residual(rr, win)
        dm = residual(rm, win)
        print('%-6d %8.2f %8.2f %8d %8d  %s' % (win, dr.std(), dm.std(), runs(dr, 1.0), runs(dm, 1.0), note))
    print()
    print('mean radius ref %.1f  mine %.1f' % (rr.mean(), rm.mean()))
    print('coarse (30) residual ratio  (ref/mine): %.2f' % (residual(rr,30).std()/residual(rm,30).std()))


if __name__ == '__main__':
    main()
