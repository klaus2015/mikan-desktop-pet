"""Extract the reference outline, median-filter it, and patch it into art-cute.js.

Re-run any time the reference or the body centre changes:
    python tools\trace_body.py --write
Without --write it only prints what it would insert.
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
MEDWIN = 5


def px_to_art(px, py):
    return (ART_X_MID + (px - PX_EYE_MID) * SCALE, ART_Y_TOP + py * SCALE)


def centre_of(mask, frac=0.55):
    ys, xs = np.nonzero(mask)
    y0, y1 = ys.min(), ys.max()
    sel = ys >= y0 + (y1 - y0) * frac
    return xs[sel].mean(), ys[sel].mean()


def extract():
    ra, _ = measure.load_reference()
    cx, cy = centre_of(ra)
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
    # circular median filter: kills single-ray outliers (a ray that sneaks
    # between an ear and the head) without flattening real fur clumps, which
    # span several samples
    h = MEDWIN // 2
    out = np.zeros_like(arr)
    for i in range(N):
        win = [arr[(i + d) % N] for d in range(-h, h + 1)]
        out[i] = sorted(win)[h]
    ax, ay = px_to_art(cx, cy)
    return out, ax, ay


def main():
    radii, ax, ay = extract()
    rows = []
    for k in range(0, N, 10):
        rows.append('    ' + ', '.join('%.2f' % r for r in radii[k:k + 10]) + ',')
    table = '\n'.join(rows)

    block = (
        '  /* Traced from the reference by tools/trace_body.py. Radius in art\n'
        '   * units per 2 degrees about the body centre, 0 deg = +x, clockwise in\n'
        '   * screen space (y is down). A hand-painted fur edge cannot be\n'
        '   * reproduced by parameterised tufts, so where this is trustworthy the\n'
        '   * body follows it verbatim. Regenerate rather than hand-edit. */\n'
        '  const TRACED_BODY = {\n'
        '    cx: %.2f, cy: %.2f, from: 12, to: 208,\n'
        '    r: [\n%s\n    ],\n'
        '  };\n\n'
        '  function tracedRadius(tr, deg) {\n'
        '    const f = (((deg - 0) %% 360) + 360) %% 360;\n'
        '    const x = (f / 360) * tr.r.length;\n'
        '    const i0 = Math.floor(x) %% tr.r.length;\n'
        '    const i1 = (i0 + 1) %% tr.r.length;\n'
        '    const u = x - Math.floor(x);\n'
        '    return tr.r[i0] * (1 - u) + tr.r[i1] * u;\n'
        '  }\n' % (ax, ay, table)
    )

    if '--write' not in sys.argv:
        print(block)
        return

    P = 'src/art-cute.js'
    src = io.open(P, encoding='utf-8').read()
    a = src.find('  /* Traced from the reference by tools/trace_body.py.')
    b = src.find('  // ---------------------------------------------------------------- geometry')
    if b < 0:
        raise SystemExit('anchor not found')
    if a >= 0:
        src = src[:a] + block + '\n' + src[b:]
    else:
        src = src[:b] + block + '\n' + src[b:]
    io.open(P, 'w', encoding='utf-8').write(src)
    print('wrote TRACED_BODY (cx %.2f cy %.2f) into %s' % (ax, ay, P))


if __name__ == '__main__':
    main()
