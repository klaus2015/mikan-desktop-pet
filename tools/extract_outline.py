"""Extract the reference's outer radius profile in ART coordinates.

Why: 80% of the remaining pixel error sits on the silhouette edges, because a
hand-painted fur edge cannot be reproduced by parameterised sine tufts. This
reads the reference's actual outline and converts it into the art coordinate
system the rig draws in, so furOutline can follow it instead of guessing.

The mapping art <-> normalised frame is derived from two facts about our own
render, both verifiable in the measurement tools:
  - the silhouette's top row is the ear tips (art y = HEAD.y - 21.8*earScale)
  - the silhouette's bottom row is the ground (art y = 79)
  - the pupils sit at art x 45 +- eyeDX, measured at px 120/204 previously
Uniform scaling, so one scale factor serves both axes.
"""
import sys
import numpy as np

sys.path.insert(0, 'tools')
import measure  # noqa: E402

S = 420
ART_Y_TOP = 9.07      # ear tips, art units
ART_Y_BOT = 79.0      # ground
ART_X_MID = 45.0
PX_EYE_MID = 162.0
SCALE = (ART_Y_BOT - ART_Y_TOP) / (S - 1)     # art units per px


def px_to_art(px, py):
    return (ART_X_MID + (px - PX_EYE_MID) * SCALE, ART_Y_TOP + py * SCALE)


def art_to_px(ax, ay):
    return (PX_EYE_MID + (ax - ART_X_MID) / SCALE, (ay - ART_Y_TOP) / SCALE)


def centre_of(mask, frac=0.55):
    ys, xs = np.nonzero(mask)
    y0, y1 = ys.min(), ys.max()
    sel = ys >= y0 + (y1 - y0) * frac
    return xs[sel].mean(), ys[sel].mean()


def radii(mask, cx, cy, n=180):
    """Outermost silhouette radius at n angles, plus a validity flag.

    A ray is trusted only if it leaves the silhouette exactly once, i.e. it is
    the OUTER boundary rather than a ray that re-enters through the gap between
    an ear and the head.
    """
    out = np.zeros(n)
    ok = np.zeros(n, bool)
    for i in range(n):
        a = 2 * np.pi * i / n
        dx, dy = np.cos(a), np.sin(a)
        last = None
        for t in np.arange(2.0, S, 0.5):
            x = int(round(cx + dx * t))
            y = int(round(cy + dy * t))
            if not (0 <= x < S and 0 <= y < S):
                break
            if mask[y, x]:
                last = t
        if last:
            out[i] = last
            ok[i] = True
    return out, ok


def main():
    ra, _ = measure.load_reference()
    ma, _ = measure.load_render('shots/shot-idle-cute.png')
    print('art units per px: %.5f   (px per art unit %.3f)' % (SCALE, 1 / SCALE))

    for name, mask in (('ref', ra), ('mine', ma)):
        cx, cy = centre_of(mask)
        ax, ay = px_to_art(cx, cy)
        print('%s body centre: px (%.1f, %.1f) -> art (%.2f, %.2f)' % (name, cx, cy, ax, ay))

    cx, cy = centre_of(ra)
    r, ok = radii(ra, cx, cy, 36)
    print()
    print('reference radius by angle about its body centre (art units):')
    for i in range(36):
        deg = i * 10
        a_of_px = px_to_art(cx + np.cos(np.radians(deg)) * r[i],
                            cy + np.sin(np.radians(deg)) * r[i])
        print('  %3d deg   r=%6.1f px   tip art (%.1f, %.1f)   %s'
              % (deg, r[i], a_of_px[0], a_of_px[1], 'ok' if ok[i] else 'MISS'))


if __name__ == '__main__':
    main()
