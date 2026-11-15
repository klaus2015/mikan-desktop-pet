"""Regression check: is Mikan still exactly the approved design?

Screenshots are deterministic (main.js uses a fixed dt under FREEZE and suppresses
the random particles), so two runs of the same code produce identical images.
_baseline/ holds the approved renders for all six states; any difference means the
drawing changed.

When a change to Mikan is intended, re-render _baseline/ in the same commit, so the
next run compares against the new approved state.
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
    print('%-6s %8d %8d  %s' % (st, d, mx, 'OK' if d == 0 else 'FAIL'))
    if d:
        fails.append('%s=%dpx' % (st, d))

print()
if fails:
    print('FAILED: ' + '; '.join(fails))
    sys.exit(1)
print('Mikan matches the approved baseline in all six states')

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
