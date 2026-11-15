"""Solve the tail chain so its tip lands where the reference's does.

The tail is three straight-ish segments of TAIL_LEN each, at angles
a0, a0+C0, a0+C1 (C in radians), starting from
  (G.cx + G.tailX + tailXOff, G.ground + G.tailY + tailYOff)
and a0 = (poseTailAngle + 30 + tailAngleOff) degrees, poseTailAngle = -62 in idle.

Reference tail, from tools/extract_newref.py, in art units from the body centre:
  rightmost +41.8  -> art x 86.8
  top        0.299H -> art y 30.0
"""
import math

CX, GROUND, TAILX, TAILY, POSE = 45.0, 79.0, 10.0, -11.0, -62.0


def tip(xoff, yoff, off, c0, c1, ln):
    a0 = math.radians(POSE + 30 + off)
    x = CX + TAILX + xoff
    y = GROUND + TAILY + yoff
    a = a0
    for k, c in enumerate((0.0, c0, c1)):
        a = a0 + (c0 if k >= 1 else 0.0) + (c1 if k >= 2 else 0.0)
        x += math.cos(a) * ln
        y += math.sin(a) * ln
    return x, y


print('target tip ~ (86.8, 30.0)\n')
best = None
for off in range(-6, 12, 2):
    for c0 in (-0.30, -0.20, -0.175, -0.10):
        for c1 in (-0.50, -0.40, -0.349, -0.25):
            for ln in (13.0, 14.0, 15.0):
                for yoff in (-8.0, -10.0):
                    x, y = tip(3.0, yoff, off, c0, c1, ln)
                    d = math.hypot(x - 86.8, y - 30.0)
                    if best is None or d < best[0]:
                        best = (d, off, c0, c1, ln, yoff, x, y)
d, off, c0, c1, ln, yoff, x, y = best
print('best: off=%+d c=[%.3f, %.3f] len=%.1f yoff=%.1f -> tip (%.1f, %.1f)  err %.1f' % (
    off, c0, c1, ln, yoff, x, y, d))
print('\nGEO: tailAngleOff %d, tailCurve [%.3f, %.3f], tailLen %.1f, tailYOff %.1f, tailXOff 3.0' % (
    off, c0, c1, ln, yoff))
