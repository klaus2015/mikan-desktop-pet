"""Verify Mikan is byte-identical after removing Shiratama.

Screenshots are now deterministic: main.js uses a fixed dt in FREEZE mode, so two
runs of the same code produce exactly the same image (verified: 0 px differences
across three runs of idle, hunt and yawn). The baseline in _baseline/ was taken
from commit bf1f805 (the pre-removal code) with the same determinism fix.

Therefore the gate is exact: zero differing pixels.
"""
import os
import subprocess
import sys

import numpy as np
from PIL import Image

ENV = dict(os.environ)
ENV.pop('ELECTRON_RUN_AS_NODE', None)
ENV['ELECTRON_DISABLE_SECURITY_WARNINGS'] = '1'

STATES = ['idle', 'sleep', 'wash', 'pet', 'yawn', 'hunt']
fails = []
print('%-6s %8s %8s' % ('state', 'px diff', 'max chan'))
for st in STATES:
    subprocess.run([r'.\node_modules\.bin\electron.cmd', '.', '--shot', '--shot-clean',
                    '--state=%s' % st, '--style=cute', '--breed=tabby'],
                   capture_output=True, env=ENV)
    src = 'shots/shot-%s-cute.png' % st
    base = '_baseline/tabby-%s.png' % st
    if not (os.path.exists(src) and os.path.exists(base)):
        fails.append('%s missing' % st)
        print('%-6s   MISSING' % st)
        continue
    a = np.asarray(Image.open(base).convert('RGBA')).astype(int)
    b = np.asarray(Image.open(src).convert('RGBA')).astype(int)
    d = int((np.abs(a - b).sum(2) > 0).sum())
    mx = int(np.abs(a - b).max()) if d else 0
    ok = d == 0
    print('%-6s %8d %8d  %s' % (st, d, mx, 'OK' if ok else 'FAIL'))
    if not ok:
        fails.append('%s=%dpx' % (st, d))

print()
if fails:
    print('FAILED: ' + '; '.join(fails))
    sys.exit(1)
print('Mikan is byte-identical to the pre-removal build in all six states')

tiles = []
for st in STATES:
    base = Image.open('_baseline/tabby-%s.png' % st).convert('RGBA')
    now = Image.open('shots/shot-%s-cute.png' % st).convert('RGBA')
    bg = Image.new('RGBA', base.size, (250, 250, 251, 255))
    a = Image.alpha_composite(bg, base).convert('RGB').crop((40, 40, 320, 330))
    b = Image.alpha_composite(bg, now).convert('RGB').crop((40, 40, 320, 330))
    tiles.append((st, a, b))
w, h = tiles[0][1].size
sheet = Image.new('RGB', (w * len(tiles) + 6 * (len(tiles) + 1), h * 2 + 24), (250, 250, 251))
for i, (st, a, b) in enumerate(tiles):
    x = 6 + i * (w + 6)
    sheet.paste(a, (x, 6))
    sheet.paste(b, (x, h + 18))
sheet.save('shots/tabby-before-after.png')
print('sheet -> shots/tabby-before-after.png (top before, bottom after)')
