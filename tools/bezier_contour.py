"""Generate a smooth bezier body contour from manually placed control points.

The control points are placed at key anatomical positions on the reference cat:
crown, ear bases, cheeks, shoulders, chest, waist, hips, base.
Cubic bezier curves connect them smoothly.
"""
import io

# Control points in art coordinates (clockwise from crown centre).
# These were identified by looking at the reference image and measuring
# key anatomical positions. The body is symmetric about x=45.
#
# Reference proportions (from extract_skeleton.py):
#   head widest at y~32%, half-width ~0.29*H
#   chest widest at y~40%, half-width ~0.475*H -> ~33 art units... too wide
#   Actually in art units: H_art = 79-9.07 = 69.93, so 0.475*69.93 = 33.2
#   But the cat doesn't fill the full viewBox width. Let's use measured values.
#
# From the reference at 420px, cat width ~412px, height ~420px.
# Art scale: 69.93 art units / 420 px = 0.1665 art/px
# Cat half-width at chest: ~206px * 0.1665 = 34.3 art units from centre
# But G.cx = 45, so right edge at 45+34.3 = 79.3... that's outside the 90-unit viewBox.
# Something's off. The cat is rendered at BASE_SCALE=0.72, so actual art coords
# are smaller. Let me just use the measured profile from extract_body.py:
#   chest hw = 0.475 * H_art = 0.475 * 69.93 = 33.2 -> but this is in the
#   normalised 420px frame, not art units.
#
# Simpler: use the art-unit values that worked before (hip=19.4 gave ~330px width
# at 420px screenshot). Scale factor: 420px / 90 units = 4.67 px/unit.
# So hw_art = hw_px / 4.67. Chest hw_px ~206 -> hw_art ~44... still too big.
#
# OK the issue is that the screenshot is 360px not 420px (the window is 360x360).
# measure.py normalises to 420px. So in the 420px frame, 1 art unit = 420/90 = 4.67px.
# Chest hw in 420px frame: ~206px -> 206/4.67 = 44 art units. But G.cx=45, so
# right edge at 45+44=89, left at 45-44=1. That fills the whole viewBox.
# But the actual rendered cat is much narrower (hw ~19 art units from the GEO params).
#
# The discrepancy is because the reference cat fills its frame differently than
# our rendering. Our cat is smaller relative to the viewBox.
#
# Solution: define the control points relative to what LOOKS RIGHT in our rendering,
# using the existing GEO parameters as a starting point and adjusting.

# Current working params: sh=15.2, waist=18.8, hip=19.4, baseHalf=17.5
# These give a body that's too narrow vs the reference.
# Target: match the reference's proportions but in our coordinate system.
# Reference body hw at chest / hw at shoulder = 0.475/0.388 = 1.22
# Our body: waist/sh = 18.8/15.2 = 1.24 ✓
# Reference body hw at hip / hw at chest = 0.445/0.475 = 0.94
# Our body: hip/waist = 19.4/18.8 = 1.03 (too wide at hip relative to chest)
# Reference body hw at base / hw at hip = 0.461/0.473 = 0.97
# Our body: baseHalf/hip = 17.5/19.4 = 0.90 (tucks too much)

# Adjusted targets (keeping sh=15.2 as anchor):
# waist = 15.2 * 1.22 = 18.5
# hip = 18.5 * 0.94 = 17.4  (narrower than waist! reference hips are narrower than chest)
# base = 17.4 * 0.97 = 16.9

# Wait, that doesn't match the visual. Let me re-read the reference profile:
#   0.38 hw=0.475 (chest, widest)
#   0.50 hw=0.434 (waist)
#   0.70 hw=0.445 (hip)
#   0.80 hw=0.473 (thigh, second bulge)
#   0.90 hw=0.461 (base)
# So: chest > thigh > base > hip > waist
# The body has TWO bulges: chest and thigh, with a waist dip between.

# In art units (×69.93):
#   chest: 33.2, waist: 30.3, hip: 31.1, thigh: 33.1, base: 32.2
# Ratio to sh (which maps to ~0.38 ref = 26.6 art... no, sh=15.2 is our param)
# Let's just scale everything so sh matches: ref_sh_hw = 0.388*69.93 = 27.1
# Our sh = 15.2. Scale factor = 15.2/27.1 = 0.561
# chest: 33.2 * 0.561 = 18.6
# waist: 30.3 * 0.561 = 17.0
# hip: 31.1 * 0.561 = 17.4
# thigh: 33.1 * 0.561 = 18.6
# base: 32.2 * 0.561 = 18.1

# Y positions (frac of body height, body from top=46 to ground=79, span=33):
#   chest at 0.38 -> y = 46 + 0.38*33 = 58.5... but that's below mid-body.
#   Actually the fracs are of the WHOLE cat (head to toe), not just body.
#   Cat bbox: y_min=0 (ear tips at art 9.07), y_max=420 (ground at art 79).
#   Body top (shoulders) at ~frac 0.30 -> art y = 9.07 + 0.30*69.93 = 30.0
#   But our top=46. So the mapping is different.
#
# I'm overcomplicating this. Let me just define the bezier path directly
# in art coordinates, eyeballing from the reference.

# The path goes clockwise from the crown centre.
# Format: (x, y) for on-curve points, with control points for bezier segments.
# I'll use a simple approach: define on-curve points and let the code
# generate smooth cubic beziers between them (Catmull-Rom to Bezier conversion).

POINTS = [
    # (x, y) - clockwise from crown centre
    # Adjusted to match the reference's barrel shape: wide chest, slight waist,
    # wide thighs, flat base. Coordinates in art units (viewBox 90x90).
    (45.0, 16.0),    # 0: crown centre
    (56.0, 17.5),    # 1: right ear base outer
    (64.0, 23.0),    # 2: right cheek upper
    (69.0, 31.0),    # 3: right cheek widest (eye level)
    (72.0, 39.0),    # 4: right shoulder/chest
    (73.0, 47.0),    # 5: right chest widest
    (70.0, 54.0),    # 6: right waist (inward dip)
    (72.0, 61.0),    # 7: right hip
    (73.0, 67.0),    # 8: right thigh (second bulge)
    (68.0, 73.0),    # 9: right lower thigh
    (58.0, 77.5),    # 10: right base
    (45.0, 79.0),    # 11: bottom centre
    (32.0, 77.5),    # 12: left base
    (22.0, 73.0),    # 13: left lower thigh
    (17.0, 67.0),    # 14: left thigh
    (18.0, 61.0),    # 15: left hip
    (20.0, 54.0),    # 16: left waist
    (17.0, 47.0),    # 17: left chest widest
    (18.0, 39.0),    # 18: left shoulder/chest
    (21.0, 31.0),    # 19: left cheek widest
    (26.0, 23.0),    # 20: left cheek upper
    (34.0, 17.5),    # 21: left ear base outer
]


def catmull_rom_to_bezier(p0, p1, p2, p3, tension=0.5):
    """Convert 4 Catmull-Rom points to a cubic bezier segment (p1 to p2)."""
    cp1x = p1[0] + (p2[0] - p0[0]) / (6.0 / tension)
    cp1y = p1[1] + (p2[1] - p0[1]) / (6.0 / tension)
    cp2x = p2[0] - (p3[0] - p1[0]) / (6.0 / tension)
    cp2y = p2[1] - (p3[1] - p1[1]) / (6.0 / tension)
    return (cp1x, cp1y), (cp2x, cp2y)


def build_smooth_path(points):
    """Build a smooth closed SVG path using Catmull-Rom -> cubic bezier."""
    n = len(points)
    d = 'M%.2f %.2f' % points[0]
    for i in range(n):
        p0 = points[(i - 1) % n]
        p1 = points[i]
        p2 = points[(i + 1) % n]
        p3 = points[(i + 2) % n]
        cp1, cp2 = catmull_rom_to_bezier(p0, p1, p2, p3)
        d += ' C%.2f %.2f %.2f %.2f %.2f %.2f' % (cp1[0], cp1[1], cp2[0], cp2[1], p2[0], p2[1])
    d += ' Z'
    return d


def main():
    path_d = build_smooth_path(POINTS)
    print('Path length: %d chars, %d control points' % (len(path_d), len(POINTS)))

    # Also generate sample points along the path for furOutline
    # Parse the path and evaluate the bezier at regular intervals
    import re
    # Extract all coordinate pairs from the path
    nums = [float(x) for x in re.findall(r'-?[\d.]+', path_d)]
    # Reconstruct segments
    segments = []
    idx = 2  # skip M x y
    while idx < len(nums):
        if idx + 5 < len(nums):
            cp1 = (nums[idx], nums[idx+1])
            cp2 = (nums[idx+2], nums[idx+3])
            end = (nums[idx+4], nums[idx+5])
            segments.append((cp1, cp2, end))
            idx += 6
        else:
            break

    # Evaluate bezier at regular intervals
    samples = [POINTS[0]]
    pts_per_seg = 8
    prev = POINTS[0]
    for cp1, cp2, end in segments:
        for j in range(1, pts_per_seg + 1):
            t = j / pts_per_seg
            u = 1 - t
            x = u**3 * prev[0] + 3*u**2*t * cp1[0] + 3*u*t**2 * cp2[0] + t**3 * end[0]
            y = u**3 * prev[1] + 3*u**2*t * cp1[1] + 3*u*t**2 * cp2[1] + t**3 * end[1]
            samples.append((round(x, 2), round(y, 2)))
        prev = end

    print('Sample points: %d' % len(samples))

    # Write into art-cute.js
    p = 'src/art-cute.js'
    s = io.open(p, encoding='utf-8').read()

    # Insert constants
    anchor = '  function tracedRadius(tr, deg) {'
    if 'REF_BODY_D' not in s:
        insert = ('  /* Smooth body contour defined by hand-placed control points\n'
                  '   * matched to the reference painting. Used when useRefContour is set. */\n'
                  '  const REF_BODY_D = "%s";\n'
                  '  const REF_BODY_SAMPLES = [%s];\n\n' % (
                      path_d,
                      ', '.join('[%.2f, %.2f]' % (x, y) for x, y in samples)))
        s = s[:s.index(anchor)] + insert + s[s.index(anchor):]

    # Add useRefContour to fluff GEO
    if 'useRefContour' not in s:
        s = s.replace('furAmp: 2.5, furCycles: 18,',
                       'furAmp: 2.5, furCycles: 18, useRefContour: 1,', 1)

    # Wire into headD furOutline call
    old_hf = '          : furOutline(headSamples, HEAD.x, HEAD.y, HEAD_RX, HEAD_RY,'
    new_hf = ('          : furOutline((GEO_CUR.useRefContour && typeof REF_BODY_SAMPLES !== "undefined") ? REF_BODY_SAMPLES : headSamples, '
              'GEO_CUR.useRefContour ? 45 : HEAD.x, GEO_CUR.useRefContour ? 48 : HEAD.y, '
              'GEO_CUR.useRefContour ? 23 : HEAD_RX, GEO_CUR.useRefContour ? 31 : HEAD_RY,')
    if old_hf in s:
        s = s.replace(old_hf, new_hf, 1)

    # Wire into bd furOutline call
    old_bf = '          : furOutline(bodySmp, G.cx, 64, 16, 15,'
    new_bf = ('          : furOutline((GEO_CUR.useRefContour && typeof REF_BODY_SAMPLES !== "undefined") ? REF_BODY_SAMPLES : bodySmp, '
              'GEO_CUR.useRefContour ? 45 : G.cx, GEO_CUR.useRefContour ? 48 : 64, '
              'GEO_CUR.useRefContour ? 23 : 16, GEO_CUR.useRefContour ? 31 : 15,')
    if old_bf in s:
        s = s.replace(old_bf, new_bf, 1)

    io.open(p, 'w', encoding='utf-8').write(s)
    print('Wired into art-cute.js')

    # Visual verification
    from PIL import Image, ImageDraw
    import numpy as np
    import sys
    sys.path.insert(0, 'tools')
    import measure
    ra, rc = measure.load_reference()
    img = Image.fromarray(rc.astype('uint8')).copy()
    draw = ImageDraw.Draw(img)
    S = 420
    rys, rxs = np.nonzero(ra)
    ry_min, ry_max = int(rys.min()), int(rys.max())
    rx_mid = float(rxs.min() + rxs.max()) / 2
    sc = (79.0 - 9.07) / (ry_max - ry_min)
    for pt in POINTS:
        px = int(round((pt[0] - 45.0) / sc + rx_mid))
        py = int(round((pt[1] - 9.07) / sc + ry_min))
        draw.ellipse([px-3, py-3, px+3, py+3], fill=(255, 0, 0))
    # Draw the bezier path
    for i in range(len(segments)):
        p1 = POINTS[i]
        cp1, cp2 = segments[i][0], segments[i][1]
        p2 = segments[i][2] if i < len(segments) else POINTS[0]
        # Approximate with line segments
        prev = p1
        for j in range(1, 11):
            t = j / 10
            u = 1 - t
            x = u**3*prev[0] + 3*u**2*t*cp1[0] + 3*u*t**2*cp2[0] + t**3*p2[0]
            y = u**3*prev[1] + 3*u**2*t*cp1[1] + 3*u*t**2*cp2[1] + t**3*p2[1]
            cur = (x, y)
            px1 = int(round((prev[0]-45)/sc + rx_mid))
            py1 = int(round((prev[1]-9.07)/sc + ry_min))
            px2 = int(round((cur[0]-45)/sc + rx_mid))
            py2 = int(round((cur[1]-9.07)/sc + ry_min))
            draw.line([(px1,py1),(px2,py2)], fill=(0,200,0), width=2)
            prev = cur
    img.save('shots/bezier-keypoints.png')
    print('Saved bezier-keypoints.png')


if __name__ == '__main__':
    main()
