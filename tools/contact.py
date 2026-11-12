from PIL import Image, ImageDraw
import os
names = ["idle","pet","knead","overheat","hunt","paper","drag","sleep","tailchase","tree","poke","annoyed"]
cell = 300
cols, rows = 3, 4
sheet = Image.new("RGB", (cols*cell, rows*cell), (18,22,32))
d = ImageDraw.Draw(sheet)
for i, n in enumerate(names):
    p = f"shots/shot-{n}.png"
    x, y = (i % cols)*cell, (i // cols)*cell
    if os.path.exists(p):
        im = Image.open(p).convert("RGBA")
        bg = Image.new("RGBA", im.size, (18,22,32,255))
        im = Image.alpha_composite(bg, im).convert("RGB").resize((cell-8, cell-8))
        sheet.paste(im, (x+4, y+4))
    d.text((x+12, y+12), n, fill=(255,220,120))
sheet.save("shots/contact-sheet.png")
print("ok", sheet.size)
