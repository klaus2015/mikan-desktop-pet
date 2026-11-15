"""Convert the new reference's measurements to art units and print the target GEO."""

H_PX = 1059.0
H_ART = 79.0 - 9.07      # 69.93
SCALE = H_ART / H_PX     # art units per px
ART_Y_TOP = 9.07

print('art units per px: %.5f   (cat height %.1f px -> %.2f art units)' % (SCALE, H_PX, H_ART))

# Body centre: midpoint of the two eyes is the most reliable anchor.
eye_l_x, eye_r_x = -0.244, -0.016      # fractions of H, relative to bbox centre
mid = (eye_l_x + eye_r_x) / 2
print('eye midpoint offset from bbox centre: %+.4f H  (= %.1f px)' % (mid, mid * H_PX))
print('body centre art offset: %+.2f art units' % (mid * H_ART))

# Left-edge profile measured from the bbox-relative fractions.
# Left edge is unaffected by the tail, so use -left - mid_offset for the half width.
prof = [
    (10, -0.399), (15, -0.400), (20, -0.394), (25, -0.403), (30, -0.415),
    (35, -0.430), (40, -0.440), (45, -0.415), (50, -0.382), (55, -0.364),
    (60, -0.374), (65, -0.371), (70, -0.387), (75, -0.410), (80, -0.421),
    (85, -0.422), (90, -0.411), (95, -0.441),
]
print('\nfracY   artY    halfW(art)')
for pct, left in prof:
    hw_frac = -left + mid          # half width as a fraction of H
    arty = ART_Y_TOP + pct / 100.0 * H_ART
    print('  %3d%%  %6.1f   %5.1f' % (pct, arty, hw_frac * H_ART))

print('\n--- readable shape ---')
vals = [(pct, (-left + mid) * H_ART) for pct, left in prof]
w = max(v for _, v in vals)
for pct, hw in vals:
    arty = ART_Y_TOP + pct / 100.0 * H_ART
    bar = '#' * int(round(hw / w * 40))
    print('  %5.1f  %5.1f  %s' % (arty, hw, bar))

# Eyes
e_dx = (eye_r_x - eye_l_x) / 2
e_size_w = 0.150
e_size_h = 0.125
e_y = 0.352
print('\n--- eyes ---')
print('  centre x +-%.1f art,  y %.1f art' % (e_dx * H_ART, ART_Y_TOP + e_y * H_ART))
print('  dark blob %.1f x %.1f art (half: %.1f x %.1f)' % (
    e_size_w * H_ART, e_size_h * H_ART, e_size_w * H_ART / 2, e_size_h * H_ART / 2))

# Ears
ear_dx = 0.213
ear_y = 0.109
print('\n--- ears (pink) ---')
print('  centre x +-%.1f art,  y %.1f art' % (ear_dx * H_ART, ART_Y_TOP + ear_y * H_ART))
print('  pink size %.1f x %.1f art' % (0.104 * H_ART, 0.166 * H_ART))

# Tail
print('\n--- tail ---')
print('  x from +%.1f to +%.1f art (from body centre)' % (
    (0.094 + mid) * -1 * -1 * H_ART if False else (0.094 + mid) * H_ART,
    (0.473 + mid) * H_ART))
print('  y from %.1f to %.1f art' % (ART_Y_TOP + 0.299 * H_ART, ART_Y_TOP + 0.990 * H_ART))
