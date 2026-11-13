"""Extract the outline radius-vs-angle profile of both silhouettes.

Run:  python tools/outline_profile.py
Prints the relative radial profile (r / mean r) at 36 angles for the reference
and for the current render, so the tuft character can be compared numerically
instead of by eye.
"""
import sys
import numpy as np

sys.path.insert(0, 'tools')
import measure  # noqa: E402

N = 36


def centre_of(mask):
    """Centre of mass of the lower 45% of the silhouette (a body proxy)."""
    ys, xs = np.nonzero(mask)
    y0, y1 = ys.min(), ys.max()
    cut = y0 + (y1 - y0) * 0.55
    sel = ys >= cut
    return xs[sel].mean(), ys[sel].mean()


def profile(mask):
    cx, cy = centre_of(mask)
    S = mask.shape[0]
    out = []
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
        out.append(last)
    return np.array(out), (cx, cy)


def main():
    ra, _ = measure.load_reference()
    ma, _ = measure.load_render('shots/shot-idle-cute.png')
    pr, cr = profile(ra)
    pm, cm = profile(ma)
    print('body centre  ref (%.0f, %.0f)   mine (%.0f, %.0f)' % (cr[0], cr[1], cm[0], cm[1]))
    print()
    print('ang  ref_r  mine_r   ref/mean  mine/mean')
    rn = pr / pr.mean()
    mn = pm / pm.mean()
    for i in range(N):
        deg = i * (360 // N)
        print('%3d  %5.1f  %5.1f      %5.2f      %5.2f' % (deg, pr[i], pm[i], rn[i], mn[i]))
    print()
    print('ref  relative profile min %.2f max %.2f std %.3f' % (rn.min(), rn.max(), rn.std()))
    print('mine relative profile min %.2f max %.2f std %.3f' % (mn.min(), mn.max(), mn.std()))


if __name__ == '__main__':
    main()
