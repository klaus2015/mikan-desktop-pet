"""Trace the HEAD outline (crown + ear region) and patch it in as TRACED_HEAD.

Same method as trace_body.py but about the head centre. Only the arc that is
actually the head's own boundary is trusted: from the left cheek up over the
crown and the ears to the right cheek. Below that the body takes over, so the
range stops around 200 deg on the left and 340 deg on the right.

    python tools\trace_head.py --write
"""
import io
import sys
import numpy as np

sys.path.insert(0, 'tools')
import measure  # noqa: E402

S = 420
ART_Y_TOP = 9.07
ART_Y_BOT = 79.0
ART_X_MID = 45.0
PX_EYE_MID = 162.0
SCALE = (ART_Y_BOT - ART_Y_TOP) / (S - 1)
N = 180
MEDWIN = 3

# head centre in art units, and its position in the normalized frame
HEAD_CX, HEAD_CY = 45.0, 38.5


def art_to_px(ax, ay):
    return (PX_EYE_MID + (ax - ART_X_MID) / SCALE, (ay - ART_Y_TOP) / SCALE)


def main():
    ra, _ = measure.load_reference()
    cx, cy = art_to_px(HEAD_CX, HEAD_CY)
    radii = []
    for i in range(N):
        a = 2 * np.pi * i / N
        dx, dy = np.cos(a), np.sin(a)
        last = 0.0
        for t in np.arange(2.0, S, 0.5):
            x = int(round(cx + dx * t))
            y = int(round(cy + dy * t))
            if not (0 <= x < S and 0 <= y < S):
                break
            if ra[y, x]:
                last = t
        radii.append(last * SCALE)
    arr = np.array(radii)
    h = MEDWIN // 2
    out = np.zeros_like(arr)
    for i in range(N):
        win = [arr[(i + d) % N] for d in range(-h, h + 1)]
        out[i] = sorted(win)[h]

    rows = []
    for k in range(0, N, 10):
        rows.append('    ' + ', '.join('%.2f' % r for r in out[k:k + 10]) + ',')
    table = '\n'.join(rows)

    block = (
        '  /* Traced from the reference by tools/trace_head.py - crown and ear\n'
        '   * region, radius in art units per 2 degrees about the head centre.\n'
        '   * Regenerate rather than hand-edit. */\n'
        '  const TRACED_HEAD = {\n'
        '    cx: %.2f, cy: %.2f, from: 196, to: 344,\n'
        '    r: [\n%s\n    ],\n'
        '  };\n' % (HEAD_CX, HEAD_CY, table)
    )

    if '--write' not in sys.argv:
        print(block)
        return

    P = 'src/art-cute.js'
    src = io.open(P, encoding='utf-8').read()
    a = src.find('  /* Traced from the reference by tools/trace_head.py')
    b = src.find('  const TRACED_BODY = {')
    if b < 0:
        raise SystemExit('anchor not found')
    if a >= 0:
        src = src[:a] + block + '\n' + src[b:]
    else:
        src = src[:b] + block + '\n' + src[b:]
    io.open(P, 'w', encoding='utf-8').write(src)
    print('wrote TRACED_HEAD')


if __name__ == '__main__':
    main()
