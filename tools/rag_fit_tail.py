"""Fit the tail radius profile so the rendered tail's row widths match the reference's.

Renders the ribbon geometry in Python (straight-segment approximation of the same
centreline and radii pet.js uses) and iteratively scales the radius knots until the
horizontal widths at the reference's rows line up.
"""
import math

cx, ground = 45.0, 79.0
TAIL_X, TAIL_Y = 21.0, -11.5
L, OFF = 10.4, -2
C = (0.03, 0.08)
N = 18
angle0 = -62 + math.sin(3.3) * 6

rootX, rootY = cx + TAIL_X, ground + TAIL_Y
a0 = math.radians(angle0 + OFF)
a1 = a0 + C[0]
a2 = a1 + C[1]
x1 = rootX + math.cos(a0) * L
y1 = rootY + math.sin(a0) * L
cxp = x1 + math.cos(a1) * L
cyp = y1 + math.sin(a1) * L
x2 = cxp + math.cos(a2) * L
y2 = cyp + math.sin(a2) * L

# reference horizontal half-widths, by art y (from tools/rag_reftail.py)
TARGET = {44: 6.75, 46: 7.6, 48: 7.55, 50: 7.7, 52: 5.85, 54: 5.1,
          56: 5.3, 58: 5.45, 60: 4.55, 62: 3.45, 64: 3.35, 66: 2.2}

KN = 13
ts = [i / (KN - 1) for i in range(KN)]
r = [3.0 + 3.5 * math.sin(math.pi * min(1.0, t * 0.95)) for t in ts]


def sample_centre():
    pts = []
    for i in range(N):
        t = i / (N - 1)
        it = 1 - t
        x = it * it * rootX + 2 * it * t * cxp + t * t * x2
        y = it * it * rootY + 2 * it * t * cyp + t * t * y2
        pts.append((x, y, t))
    return pts


def radius(t):
    for j in range(1, KN):
        if t <= ts[j]:
            f = (t - ts[j - 1]) / (ts[j] - ts[j - 1])
            return r[j - 1] + (r[j] - r[j - 1]) * f
    return r[-1]


def outline():
    pts = sample_centre()
    left, right = [], []
    for i, (x, y, t) in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        tx, ty = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(tx, ty) or 1
        tx /= ln
        ty /= ln
        rr = radius(t)
        left.append((x + ty * rr, y - tx * rr))
        right.append((x - ty * rr, y + tx * rr))
    return left + right[::-1]


def width_at(poly, ay, tol=0.35):
    xs = [p[0] for p in poly if abs(p[1] - ay) < tol]
    # the polygon is coarse in y; interpolate along the edges instead
    xs = []
    for i in range(len(poly)):
        p1 = poly[i]
        p2 = poly[(i + 1) % len(poly)]
        if (p1[1] - ay) * (p2[1] - ay) <= 0 and abs(p1[1] - p2[1]) > 1e-6:
            f = (ay - p1[1]) / (p2[1] - p1[1])
            xs.append(p1[0] + (p2[0] - p1[0]) * f)
    if not xs:
        return None
    return (max(xs) - min(xs)) / 2


for it in range(28):
    poly = outline()
    err = 0.0
    for ay, target in TARGET.items():
        w = width_at(poly, ay)
        if w is None or w < 0.01:
            continue
        # which knot does this row correspond to?
        t = (rootY - ay) / (rootY - y2)
        if t < 0 or t > 1:
            continue
        j = min(KN - 2, max(0, int(t * (KN - 1))))
        f = t * (KN - 1) - j
        k = 1.0 - 0.55 * it / 28
        factor = 1 + (target / w - 1) * 0.5 * k
        r[j] *= 1 + (factor - 1) * (1 - f)
        r[j + 1] *= 1 + (factor - 1) * f
        err += abs(w - target)
    for j in range(KN):
        r[j] = min(8.5, max(0.8, r[j]))

poly = outline()
print('fitted radius knots:')
print('  t:  ' + ' '.join('%.2f' % t for t in ts))
print('  r:  ' + ' '.join('%.2f' % v for v in r))
print('\nrow   target   fitted')
for ay in sorted(TARGET):
    w = width_at(poly, ay)
    print('  %3d  %6.2f  %6.2f%s' % (ay, TARGET[ay], w if w else 0,
                                    '' if w and abs(w - TARGET[ay]) < 0.6 else '   <<'))
print('\n  const TAIL_R = [')
print(',\n'.join('    [%.2f, %.2f]' % (t, v) for t, v in zip(ts, r)))
print('  ];')
