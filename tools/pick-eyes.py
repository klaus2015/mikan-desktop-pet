from PIL import Image
import numpy as np


def gold(p):
    im = np.asarray(Image.open(p).convert("RGB")).astype(int)
    r, g, b = im[:, :, 0], im[:, :, 1], im[:, :, 2]
    return int(((r > 200) & (g > 150) & (g < 215) & (b < 115)).sum())


best = {}
for tag in ("eu", "ed"):
    cands = [(gold(f"shots/{tag}{i}.png"), i) for i in range(1, 5)]
    cands.sort(reverse=True)
    best[tag] = cands[0][1]
    print(tag, "gold px per shot", cands)

a = Image.open("shots/eu%d.png" % best["eu"]).crop((120, 140, 250, 220)).resize((520, 320), Image.LANCZOS)
b = Image.open("shots/ed%d.png" % best["ed"]).crop((120, 140, 250, 220)).resize((520, 320), Image.LANCZOS)
s = Image.new("RGB", (530, 650), (250, 250, 251))
s.paste(a, (5, 5))
s.paste(b, (5, 325))
s.save("shots/eye-compare.png")
print("ok")
