"""Compare reference vs render by matching HEAD WIDTH, which is the most
reliable landmark in both images."""
import sys, glob, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT = next((p for p in (r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf") if os.path.exists(p)), None)
font = lambda s: ImageFont.truetype(FONT, s) if FONT else ImageFont.load_default()

shot = sys.argv[1] if len(sys.argv) > 1 else "shots/shot-idle-cute.png"
ref = next(iter(glob.glob("shots/image_*.png")))


REF_CROP = (429, 297, 1127, 1103)   # the cat only: excludes the AI watermark


def mask_of(path, ref_mode):
    im = Image.open(path).convert("RGB")
    if ref_mode:
        im = im.crop(REF_CROP)
    a = np.asarray(im).astype(int)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    if ref_mode:
        m = ~((r > 245) & (g > 245) & (b > 245))
    else:
        m = ~((b > r + 8) & (b > g)) & ((a.max(2) - a.min(2)) > 18)
    return im, m


def landmarks(path, ref_mode):
    im, m = mask_of(path, ref_mode)
    ys, xs = np.nonzero(m)
    y0, y1 = np.percentile(ys, [0.2, 99.8]).astype(int)
    rows = {}
    for y in range(y0, y1):
        row = np.nonzero(m[y])[0]
        if len(row) > 5:
            rows[y] = (row.min(), row.max(), row.max() - row.min())
    H = y1 - y0
    head_zone = {y: v for y, v in rows.items() if y < y0 + H * 0.45}
    hy = max(head_zone, key=lambda y: head_zone[y][2])
    hw = head_zone[hy][2]
    hcx = (head_zone[hy][0] + head_zone[hy][1]) / 2
    return im, rows, y0, y1, H, hw, hcx, hy


ri, rrows, ry0, ry1, rH, rhw, rcx, rhy = landmarks(ref, True)
si, srows, sy0, sy1, sH, shw, scx, shy = landmarks(shot, False)
print(f"reference: H={rH} headW={rhw} ({rhw/rH:.3f}H) headW-at-rel {(rhy-ry0)/rH:.2f}")
print(f"render   : H={sH} headW={shw} ({shw/sH:.3f}H) headW-at-rel {(shy-sy0)/sH:.2f}")

TARGET_HEAD_W = 380
rs = TARGET_HEAD_W / rhw
ss = TARGET_HEAD_W / shw
print(f"scales: ref x{rs:.3f}  render x{ss:.3f}")

CW, CH = 640, 760
sheet = Image.new("RGB", (CW * 2 + 60, CH + 90), (250, 250, 251))
d = ImageDraw.Draw(sheet)

for idx, (im, s, y0, cx, label) in enumerate([
        (ri, rs, ry0, rcx, "参考图"),
        (si, ss, sy0, scx, "当前实现")]):
    w = int(im.width * s)
    h = int(im.height * s)
    big = im.resize((w, h), Image.LANCZOS)
    # place so the head centre lands at a fixed point in the panel
    ox = int(cx * s) - CW // 2
    oy = int(y0 * s) - 60
    panel = Image.new("RGB", (CW, CH), (255, 255, 255))
    panel.paste(big, (-ox, -oy))
    x = 30 + idx * (CW + 20)
    sheet.paste(panel, (x, 60))
    d.rectangle([x, 60, x + CW, 60 + CH], outline=(220, 224, 232))
    d.text((x, 24), label, fill=(25, 25, 35), font=font(22))
    # guide lines: head centre and ground
    d.line([x, 60 + 60, x + CW, 60 + 60], fill=(255, 120, 120), width=1)

sheet.save("shots/side-by-side.png")
print("ok", sheet.size)
