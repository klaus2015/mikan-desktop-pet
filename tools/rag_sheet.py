"""Build the review sheet: traced contour, the outline in art space, and the palette."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont

# 1) line art + traced contour, cropped to the cat
a = np.asarray(Image.open('shots/rag-trace.png').convert('RGB'))
inside = np.load('shots/rag-mask.npy')
# rag-trace.png is already the cropped image the mask was built from
assert a.shape[:2] == inside.shape, (a.shape, inside.shape)
full = inside
ys, xs = np.nonzero(full)
pad = 24
box = (max(0, xs.min() - pad), max(0, ys.min() - pad),
       min(a.shape[1], xs.max() + pad), min(a.shape[0], ys.max() + pad))
panel1 = Image.fromarray(a[box[1]:box[3], box[0]:box[2]])

# 2) our outline alone
panel2 = Image.open('shots/rag-outline.png')

# 3) palette swatches
pal = [# (hex, name)
    ('#FBF1E4', 'body cream'),
    ('#F1E2D2', 'cream shade'),
    ('#DCBBA8', 'mask / tan'),
    ('#D5B08C', 'tail brown'),
    ('#C09B7C', 'tail shade'),
    ('#9C785E', 'outline'),
    ('#8B664B', 'outline dark'),
    ('#6D4A33', 'ear brown'),
    ('#462F20', 'eye dark'),
]

H = 520
p1 = panel1.resize((int(panel1.size[0] * H / panel1.size[1]), H), Image.LANCZOS)
p2 = panel2.resize((int(panel2.size[0] * H / panel2.size[1]), H), Image.LANCZOS)
W = p1.size[0] + p2.size[0] + 3 * 14
sheet = Image.new('RGB', (W, H + 150), (252, 252, 253))
sheet.paste(p1, (14, 10))
sheet.paste(p2, (14 + p1.size[0] + 14, 10))

dr = ImageDraw.Draw(sheet)
y = H + 26
x = 14
for hexv, name in pal:
    dr.rectangle([x, y, x + 34, y + 34], fill=hexv, outline=(120, 120, 120))
    dr.text((x + 40, y + 4), hexv, fill=(40, 40, 40))
    dr.text((x + 40, y + 19), name, fill=(110, 110, 110))
    x += 168
    if x > W - 170:
        x = 14
        y += 46

sheet.save('shots/rag-review.png')
print('saved shots/rag-review.png', sheet.size)
