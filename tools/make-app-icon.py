"""Build the Windows app icon from the app's own render.

The bbox centre is not the body centre - the tail pulls the bounding box to the right - so
the head is located by taking the horizontal centre of the top 40% of the cat and cropping
a square around that.
"""
import os
import subprocess
from PIL import Image

ENV = dict(os.environ)
ENV.pop('ELECTRON_RUN_AS_NODE', None)
ENV['ELECTRON_DISABLE_SECURITY_WARNINGS'] = '1'

OUT = 'build'
os.makedirs(OUT, exist_ok=True)

render = 'shots/shot-idle-cute.png'
subprocess.run([r'.\node_modules\.bin\electron.cmd', '.', '--shot', '--shot-clean',
                '--state=idle', '--style=cute'], capture_output=True, env=ENV)
im = Image.open(render).convert('RGBA')
w, h = im.size
bbox = im.getbbox()
bx0, by0, bx1, by1 = bbox
cat_h = by1 - by0

alpha = im.split()[3]
# horizontal centre of the head: the top 40% of the cat
top_end = by0 + int(cat_h * 0.40)
xs = []
for y in range(by0, top_end):
    row = [x for x in range(w) if alpha.getpixel((x, y)) > 40]
    if row:
        xs.append((min(row) + max(row)) / 2)
hx = sum(xs) / len(xs)

side = int(cat_h * 0.72)
left = int(hx - side * 0.54)
top = by0 - int(side * 0.10)
box = (max(0, left), max(0, top), min(w, left + side), min(h, top + side))
print('head crop', box, 'side', side)
head = im.crop(box)

# square, with a hair of margin
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
sq.paste(head, ((side - head.size[0]) // 2, (side - head.size[1]) // 2))
pad = int(side * 0.05)
canvas = Image.new('RGBA', (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
canvas.paste(sq, (pad, pad))
canvas.save(os.path.join(OUT, 'icon-1024.png'))

big = canvas.resize((1024, 1024), Image.LANCZOS)
big.save(os.path.join(OUT, 'icon.ico'), format='ICO',
         sizes=[(s, s) for s in (256, 128, 64, 48, 32, 16)])
big.resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, 'icon.png'))
print('wrote build/icon.ico and build/icon.png')
