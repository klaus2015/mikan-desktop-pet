"""Final design sheet: reference vs new rig, plus the state strip."""
import os, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont

FONT = next((p for p in (r"C:\Windows\Fonts\msyh.ttc", r"C:\Windows\Fonts\simhei.ttf") if os.path.exists(p)), None)
font = lambda s: ImageFont.truetype(FONT, s) if FONT else ImageFont.load_default()

REF_CROP = (429, 297, 1127, 1103)
BG, CARD, TXT, SUB, ACC = (20, 24, 34), (30, 36, 50), (238, 240, 246), (150, 160, 180), (255, 196, 90)


def tight(path):
    """Crop a render down to the cat itself (navy background removed)."""
    im = Image.open(path).convert("RGB")
    a = np.asarray(im).astype(int)
    r, g, b = a[:, :, 0], a[:, :, 1], a[:, :, 2]
    m = ~((b > r + 8) & (b > g))
    ys, xs = np.nonzero(m)
    if len(xs) == 0:
        return im
    y0, y1 = np.percentile(ys, [0.5, 99.5]).astype(int)
    x0, x1 = np.percentile(xs, [0.5, 99.5]).astype(int)
    return im.crop((max(0, x0 - 6), max(0, y0 - 6), min(im.width, x1 + 6), min(im.height, y1 + 6)))


def card(path, size, crop=None, white=False):
    im = Image.open(path).convert("RGB")
    if crop:
        im = im.crop(crop)
    elif not white:
        im = tight(path)
    bgc = (255, 255, 255) if white else CARD
    w, h = im.size
    s = min(size / w, size / h)
    im = im.resize((int(w * s), int(h * s)), Image.LANCZOS)
    out = Image.new("RGB", (size, size), bgc)
    out.paste(im, ((size - im.width) // 2, (size - im.height) // 2))
    return out


ref = next(iter(glob.glob("shots/image_*.png")))
W, H = 1280, 1560
sheet = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(sheet)

d.text((40, 26), "外观重做：按参考图的实测比例重建", fill=TXT, font=font(32))
d.text((40, 72), "实测比例 —— 头宽 0.68×全身高 · 头占全高 64% · 眼距 0.21H · 眼睛在 0.34H · 身体宽 0.65H · 眼无描边（金环 + 黑瞳 + 双高光）", fill=SUB, font=font(15))

big = 420
x1, x2 = 40, 40 + big + 60
sheet.paste(card(ref, big, REF_CROP, True), (x1, 116))
sheet.paste(card("shots/shot-idle-cute.png", big), (x2, 116))
d.rectangle([x2, 116, x2 + big, 116 + big], outline=ACC, width=3)
d.text((x1, 116 + big + 10), "参考图", fill=TXT, font=font(20))
d.text((x2, 116 + big + 10), "现在（默认 style=cute）", fill=ACC, font=font(20))

# notes column
nx = x2 + big + 40
notes = [
    ("这一轮新增", ACC),
    ("起床四连：醒→哈欠→伸懒腰→洗脸", TXT),
    ("哈欠的嘴改成上宽下窄的楔形", TXT),
    ("洗脸含舔爪阶段，左右爪交替", TXT),
    ("伸懒腰：身体拔高、尾巴竖直", TXT),
    ("蜷睡：尾巴切到前景层绕到身前", TXT),
    ("", TXT),
    ("触发方式", SUB),
    ("睡着后任意输入 → 自动播放", TXT),
    ("拖拽 / 戳一下 / 打字 会打断", TXT),
]
ny = 130
for text, col in notes:
    d.text((nx, ny), text, fill=col, font=font(17))
    ny += 30 if text else 16

tiny = 190
states = [("pet", "摸头"), ("knead", "踩奶"), ("overheat", "过热"), ("drag", "拖拽"), ("sleep", "蜷着睡"), ("tree", "上树"),
          ("wake", "刚醒"), ("yawn", "打哈欠"), ("stretch", "伸懒腰"), ("wash", "洗脸"), ("poke", "戳一下"), ("hunt", "狩猎"),
          ("paper", "卷纸"), ("tailchase", "抓尾巴"), ("annoyed", "被戳烦"), ("idle", "发呆")]
d.text((40, 690), "全部 16 个状态", fill=TXT, font=font(24))
for i, (s, label) in enumerate(states):
    col, row = i % 6, i // 6
    x = 40 + col * (tiny + 6)
    yy = 744 + row * (tiny + 34)
    sheet.paste(card(f"shots/shot-{s}-cute.png", tiny), (x, yy))
    d.text((x + 4, yy + tiny + 4), label, fill=TXT, font=font(15))

sheet.save("shots/design-compare.png")
print("ok", sheet.size)
