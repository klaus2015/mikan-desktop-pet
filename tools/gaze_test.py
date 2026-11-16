"""Measure what actually moves when the gaze swings, with the shot-freeze's
deliberate gaze-zeroing temporarily bypassed.

Reported: which pixel bands change, and whether the tan mask moves.
"""
import io
import os
import shutil
import subprocess
import numpy as np
from PIL import Image

RENDERER = 'src/main.js'
shutil.copy(RENDERER, RENDERER + '.bak')
s = io.open(RENDERER, encoding='utf-8').read()
old = "if (FREEZE && FORCE === 'idle') {"
new = "if (FREEZE && FORCE === 'idle' && !params.get('cursor')) {"
assert old in s
s = s.replace(old, new, 1)
io.open(RENDERER, 'w', encoding='utf-8').write(s)

ENV = dict(os.environ)
ENV.pop('ELECTRON_RUN_AS_NODE', None)
ENV['ELECTRON_DISABLE_SECURITY_WARNINGS'] = '1'

try:
    for c in ('0,40', '90,40'):
        tag = c.replace(',', '_')
        subprocess.run([r'.\node_modules\.bin\electron.cmd', '.', '--shot', '--shot-clean',
                        '--state=idle', '--style=ragdoll', '--cursor=%s' % c],
                       capture_output=True, env=ENV)
        shutil.copy('shots/shot-idle-ragdoll.png', 'shots/cur-%s.png' % tag)
finally:
    shutil.move(RENDERER + '.bak', RENDERER)
    print('renderer restored')

L = np.asarray(Image.open('shots/cur-0_40.png').convert('RGBA')).astype(int)
R = np.asarray(Image.open('shots/cur-90_40.png').convert('RGBA')).astype(int)
d = np.abs(L - R).max(axis=2)
moved = d > 10
print('pixels that change when the gaze swings left -> right: %d' % moved.sum())
ys, xs = np.nonzero(moved)
if len(xs):
    print('  x %d..%d   y %d..%d' % (xs.min(), xs.max(), ys.min(), ys.max()))
    # split into connected bands by row
    rows = np.unique(ys)
    bands = []
    st = rows[0]
    pr = rows[0]
    for y in rows[1:]:
        if y > pr + 3:
            bands.append((st, pr))
            st = y
        pr = y
    bands.append((st, pr))
    print('  changing row bands:', bands)

# how much of the TAN marking moves?  sample the mask colour
ref = np.asarray(Image.open('shots/cur-0_40.png').convert('RGB')).astype(int)
tan_like = (np.abs(ref[:, :, 0] - 213) < 22) & (np.abs(ref[:, :, 1] - 184) < 22) & (np.abs(ref[:, :, 2] - 163) < 22)
if tan_like.any():
    ys2, xs2 = np.nonzero(tan_like)
    print('\ntan marking occupies x %d..%d y %d..%d' % (xs2.min(), xs2.max(), ys2.min(), ys2.max()))
    inside = moved[ys2, xs2]
    print('  tan pixels that moved: %d of %d' % (inside.sum(), len(xs2)))

bg_left = Image.new('RGBA', (360, 360), (255, 255, 255, 255))
a = Image.alpha_composite(bg_left, Image.open('shots/cur-0_40.png').convert('RGBA')).convert('RGB')
b = Image.alpha_composite(bg_left, Image.open('shots/cur-90_40.png').convert('RGBA')).convert('RGB')
sheet = Image.new('RGB', (720, 360), (250, 250, 251))
sheet.paste(a.crop((110, 110, 250, 250)).resize((350, 350), Image.LANCZOS), (5, 5))
sheet.paste(b.crop((110, 110, 250, 250)).resize((350, 350), Image.LANCZOS), (365, 5))
sheet.save('shots/rag-gaze.png')
print('\nsaved shots/rag-gaze.png (left gaze | right gaze)')
