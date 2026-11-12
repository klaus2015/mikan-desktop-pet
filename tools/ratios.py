"""Measure the same set of normalized ratios on any cat image, so reference and
render can be compared number by number.

usage: python tools/ratios.py <path> [ref|navy]
"""
import sys
import numpy as np
from PIL import Image

REF_CROP = (429, 297, 1127, 1103)


def load(path, mode):
    im = Image.open(path).convert("RGB")
    if mode == "ref":
        im = im.crop(REF_CROP)
    a = np.asarray(im).astype(int)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    if mode == "ref":
        m = ~((r > 245) & (g > 245) & (b > 245))
    else:
        m = ~((b > r + 8) & (b > g)) & ((a.max(2) - a.min(2)) > 8)
    return im, m


def ratios(path, mode):
    im, m = load(path, mode)
    ys, xs = np.nonzero(m)
    y0, y1 = np.percentile(ys, [0.3, 99.7]).astype(int)
    H = y1 - y0
    rows = {}
    for y in range(y0, y1):
        row = np.nonzero(m[y])[0]
        if len(row) > 5:
            rows[y] = (row.min(), row.max())

    def zone(a, b):
        return {y: v for y, v in rows.items() if y0 + H * a <= y < y0 + H * b}

    head = zone(0.0, 0.45)
    hy = max(head, key=lambda y: head[y][1] - head[y][0])
    hw = head[hy][1] - head[hy][0]
    hcx = (head[hy][0] + head[hy][1]) / 2

    neck = zone(0.45, 0.62)
    ny = min(neck, key=lambda y: neck[y][1] - neck[y][0])
    nw = neck[ny][1] - neck[ny][0]

    body = zone(0.70, 0.96)
    bw = max(2 * (hcx - v[0]) for v in body.values())
    # the tail is gone below the hips, so the true body width is measurable
    low = zone(0.86, 0.99)
    bw_low = max(v[1] - v[0] for v in low.values()) if low else 0

    # pupils: very dark pixels inside the head zone only
    a = np.asarray(im).astype(int)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    dark = (r < 90) & (g < 75) & (b < 75) & m
    head_band = np.zeros_like(dark)
    head_band[y0:int(y0 + H * 0.62)] = True
    dark &= head_band
    dys, dxs = np.nonzero(dark)
    out = {
        "H": H,
        "headW/H": hw / H,
        "headW_at": (hy - y0) / H,
        "neckW/H": nw / H,
        "bodyW/H": bw / H,
        "bodyLow/H": bw_low / H,
    }
    if len(dxs) > 25:
        mid = (dxs.min() + dxs.max()) / 2
        L = dxs < mid
        R = ~L
        for name, sel in (("L", L), ("R", R)):
            if sel.sum() < 10:
                continue
            out[f"eye{name}_x"] = dxs[sel].mean()
            out[f"eye{name}_y"] = dys[sel].mean()
            out[f"eye{name}_w"] = dxs[sel].max() - dxs[sel].min()
            out[f"eye{name}_h"] = dys[sel].max() - dys[sel].min()
        if "eyeL_x" in out and "eyeR_x" in out:
            out["eyeSep/H"] = (out["eyeR_x"] - out["eyeL_x"]) / H
            out["eyeY/H"] = ((out["eyeL_y"] + out["eyeR_y"]) / 2 - y0) / H
            out["pupilW/H"] = (out["eyeL_w"] + out["eyeR_w"]) / 2 / H
            out["pupilH/H"] = (out["eyeL_h"] + out["eyeR_h"]) / 2 / H
    return out


if __name__ == "__main__":
    path = sys.argv[1]
    mode = sys.argv[2] if len(sys.argv) > 2 else "navy"
    res = ratios(path, mode)
    for k in ("H", "headW/H", "headW_at", "neckW/H", "bodyW/H", "bodyLow/H",
              "eyeSep/H", "eyeY/H", "pupilW/H", "pupilH/H"):
        if k in res:
            print(f"{k:12s} {res[k]:.4f}" if k != "H" else f"{k:12s} {res[k]:.0f}")
