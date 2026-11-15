"""Regenerate the ragdoll beziers, emitting an extra OPEN stroke path for the body.

Why: the body is drawn on top of the head, so its closed outline's top edge shows
as a horizontal line across the neck. The reference has no such line - the cheek
fur simply overlaps the chest. So the body gets:
  REF_BODY_D2      closed  - used for the FILL
  REF_BODY_STROKE  open    - left side + base + right side only, no top edge
The head keeps its closed path: its chin sits well inside the body's fill, so it
is covered and never shows.
"""
import io
import re

CX = 45.0


def catmull_to_bezier(p0, p1, p2, p3, tension=0.5):
    cp1 = (p1[0] + (p2[0] - p0[0]) / (6.0 / tension),
           p1[1] + (p2[1] - p0[1]) / (6.0 / tension))
    cp2 = (p2[0] - (p3[0] - p1[0]) / (6.0 / tension),
           p2[1] - (p3[1] - p1[1]) / (6.0 / tension))
    return cp1, cp2


def smooth_closed(points, tension=0.5):
    n = len(points)
    d = 'M%.2f %.2f' % points[0]
    for i in range(n):
        p0, p1 = points[(i - 1) % n], points[i]
        p2, p3 = points[(i + 1) % n], points[(i + 2) % n]
        cp1, cp2 = catmull_to_bezier(p0, p1, p2, p3, tension)
        d += ' C%.2f %.2f %.2f %.2f %.2f %.2f' % (
            cp1[0], cp1[1], cp2[0], cp2[1], p2[0], p2[1])
    return d + ' Z'


def smooth_open(points, tension=0.5):
    """Open smooth path. Endpoint tangents are mirrored from the first/last span."""
    n = len(points)
    d = 'M%.2f %.2f' % points[0]
    for i in range(n - 1):
        p0 = points[i - 1] if i > 0 else points[0]
        p1, p2 = points[i], points[i + 1]
        p3 = points[i + 2] if i + 2 < n else points[-1]
        if i == 0:
            p0 = (2 * p1[0] - p2[0], 2 * p1[1] - p2[1])
        if i + 2 >= n:
            p3 = (2 * p2[0] - p1[0], 2 * p2[1] - p1[1])
        cp1, cp2 = catmull_to_bezier(p0, p1, p2, p3, tension)
        d += ' C%.2f %.2f %.2f %.2f %.2f %.2f' % (
            cp1[0], cp1[1], cp2[0], cp2[1], p2[0], p2[1])
    return d


def dedupe(pts, tol=0.4):
    out = [pts[0]]
    for p in pts[1:]:
        if abs(p[0] - out[-1][0]) > tol or abs(p[1] - out[-1][1]) > tol:
            out.append(p)
    return out


HEAD_PROF = [(16.1, 18.8), (19.6, 18.9), (23.1, 18.5), (26.6, 19.1),
             (30.0, 19.9), (33.5, 21.0), (37.0, 21.7), (40.5, 19.9),
             (44.0, 17.9), (47.5, 17.3), (50.5, 17.9)]

BODY_PROF = [(44.0, 17.6), (47.5, 16.4), (51.0, 17.1), (54.5, 16.9),
             (58.0, 18.0), (61.5, 19.6), (65.0, 20.3), (68.5, 20.4), (72.0, 19.7)]


def build_head():
    pts = [(CX, 14.6), (CX + 11.0, 15.1)]
    pts += [(CX + hw, y) for y, hw in HEAD_PROF]
    pts += [(CX + 15.5, 52.5), (CX, 53.5), (CX - 15.5, 52.5)]
    pts += [(CX - hw, y) for y, hw in reversed(HEAD_PROF)]
    pts += [(CX - 11.0, 15.1)]
    pts = dedupe(pts)
    return smooth_closed(pts), pts


def build_body():
    # open stroke: left shoulder -> down the left -> base -> up the right -> right shoulder
    left = [(CX - hw, y) for y, hw in reversed(BODY_PROF)]
    right = [(CX + hw, y) for y, hw in BODY_PROF]
    base = [(CX - 19.2, 74.5), (CX - 18.4, 77.4), (CX - 14.0, 79.2), (CX, 79.5),
            (CX + 14.0, 79.2), (CX + 18.4, 77.4), (CX + 19.2, 74.5)]
    open_pts = dedupe([(CX - 12.0, 42.5)] + left + base + right + [(CX + 12.0, 42.5)])
    stroke_d = smooth_open(open_pts)
    # closed fill: same outline plus the top cap (top cap is never stroked)
    closed_pts = dedupe(open_pts + [(CX + 4.0, 41.6), (CX, 41.5), (CX - 4.0, 41.6)])
    fill_d = smooth_closed(closed_pts)
    return fill_d, stroke_d, closed_pts, open_pts


def main():
    head_d, head_pts = build_head()
    fill_d, stroke_d, cpts, opts = build_body()
    print('head closed  %d pts  %d chars' % (len(head_pts), len(head_d)))
    print('body fill    %d pts  %d chars' % (len(cpts), len(fill_d)))
    print('body stroke  %d pts  %d chars (open)' % (len(opts), len(stroke_d)))
    print('head y %.1f..%.1f   body y %.1f..%.1f' % (
        min(p[1] for p in head_pts), max(p[1] for p in head_pts),
        min(p[1] for p in cpts), max(p[1] for p in cpts)))

    p = 'src/art-cute.js'
    s = io.open(p, encoding='utf-8').read()

    block = (
        '  /* Ragdoll silhouette measured off shots/image_1794744441443_094jpc.png\n'
        '   * (tools/extract_newref.py). That reference is a clean vector illustration\n'
        '   * with one smooth outline and no fur tufts, so these are plain beziers with\n'
        '   * nothing added on top. Half-widths in art units: head widest 21.7 at\n'
        '   * y=37, neck narrowest 16.4 at y=47.5, body widest 20.4 at y=68.5.\n'
        '   * REF_HEAD_D is closed (its chin hides under the body\'s fill).\n'
        '   * REF_BODY_D2 is the closed fill; REF_BODY_STROKE is the same outline left\n'
        '   * open across the top, because the body draws over the head and a closed\n'
        '   * top edge showed as a horizontal line across the neck. */\n'
        '  const REF_HEAD_D = "%s";\n'
        '  const REF_BODY_D2 = "%s";\n'
        '  const REF_BODY_STROKE = "%s";\n\n' % (head_d, fill_d, stroke_d))

    anchor = '  function tracedRadius(tr, deg) {'
    assert anchor in s
    s = re.sub(r'  /\* Ragdoll silhouette (?:built from the measured profile|measured off).*?const REF_BODY_STROKE = "[^"]*";\n\n', '', s, flags=re.S)
    s = re.sub(r'  /\* Ragdoll silhouette (?:built from the measured profile|measured off).*?const REF_BODY_D2 = "[^"]*";\n\n', '', s, flags=re.S)
    s = s[:s.index(anchor)] + block + s[s.index(anchor):]
    io.open(p, 'w', encoding='utf-8').write(s)
    print('\nconstants written')


if __name__ == '__main__':
    main()
