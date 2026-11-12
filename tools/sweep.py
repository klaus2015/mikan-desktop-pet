"""Coordinate-descent sweep over the ragdoll's GEO numbers.

For each candidate set it rewrites the `fluff:` entry of GEO in art-cute.js,
renders a clean shot, measures the distance to the reference, and keeps the
best. Run it with no arguments for a sensible starting grid.

    python tools/sweep.py
"""
import os
import re
import json
import glob
import subprocess
import numpy as np
from PIL import Image
from scipy import ndimage

ART = os.path.join('src', 'art-cute.js')
ELECTRON = os.path.join('node_modules', '.bin', 'electron.cmd')
SHOT = os.path.join('shots', 'shot-idle-cute.png')
REF = sorted(glob.glob(os.path.join('shots', 'image_*.png')))[-1]

BASE = {
    'headRX': 25.4, 'headRY': 19.2, 'headK': 0.60, 'headKB': 0.66,
    'sh': 10.2, 'hip': 16.6, 'top': 45.0, 'haunch': 13.4, 'haunchR': 6.5,
    'earScale': 1.44, 'earWide': 2.8, 'tailAngleOff': 50,
    'furAmp': 1.85, 'furCycles': 12,
}

GRID = [
    ('furAmp', [1.3, 1.85, 2.4]),
    ('furCycles', [9, 12, 15]),
    ('headRX', [24.6, 25.4, 26.2]),
    ('hip', [15.8, 16.6, 17.4]),
]


def write_geo(p):
    src = open(ART, encoding='utf-8').read()
    body = (
        '    fluff:  { headRX: %s, headRY: %s, headK: %s, headKB: %s,\n'
        '              sh: %s, hip: %s, top: %s, haunch: %s, haunchR: %s,\n'
        '              earScale: %s, earWide: %s, tailAngleOff: %s,\n'
        '              furAmp: %s, furCycles: %s },'
    ) % (p['headRX'], p['headRY'], p['headK'], p['headKB'], p['sh'], p['hip'],
         p['top'], p['haunch'], p['haunchR'], p['earScale'], p['earWide'],
         p['tailAngleOff'], p.get('furAmp', 1.85), p.get('furCycles', 12))
    new = re.sub(r'    fluff:  \{.*?\},', body, src, count=1, flags=re.S)
    if new == src and body not in src:
        raise SystemExit('could not patch GEO')
    open(ART, 'w', encoding='utf-8').write(new)


def render():
    env = dict(os.environ)
    env.pop('ELECTRON_RUN_AS_NODE', None)
    env['ELECTRON_DISABLE_SECURITY_WARNINGS'] = '1'
    subprocess.run([ELECTRON, '.', '--shot', '--shot-clean', '--state=idle',
                    '--style=cute', '--breed=ragdoll'],
                   env=env, check=False, capture_output=True, timeout=120)


def silhouette(path, alpha=False):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im)
    if alpha and (a[:, :, 3] < 250).any():
        m = a[:, :, 3] > 40
    else:
        rgb = a[:, :, :3].astype(int)
        white = (rgb[:, :, 0] >= 246) & (rgb[:, :, 1] >= 246) & (rgb[:, :, 2] >= 246)
        lab, _ = ndimage.label(white)
        border = set(lab[0, :]) | set(lab[-1, :]) | set(lab[:, 0]) | set(lab[:, -1])
        border.discard(0)
        m = ~np.isin(lab, list(border))
    lab, n = ndimage.label(m)
    sz = ndimage.sum(m, lab, range(1, n + 1))
    return lab == (sz.argmax() + 1)


def normalise(mask, img, size=420):
    ys, xs = np.nonzero(mask)
    y0, y1 = ys.min(), ys.max() + 1
    x0, x1 = xs.min(), xs.max() + 1
    w, h = x1 - x0, y1 - y0
    s = size / max(w, h)
    tw, th = max(1, round(w * s)), max(1, round(h * s))
    # crop BOTH to the silhouette's bbox first: resizing the whole frame would
    # scale the cat differently in each image and make the numbers meaningless
    sub = mask[y0:y1, x0:x1]
    m = Image.fromarray((sub * 255).astype(np.uint8)).resize((tw, th), Image.LANCZOS)
    canvas = Image.new('L', (size, size), 0)
    canvas.paste(m, ((size - tw) // 2, (size - th) // 2))
    pic = Image.fromarray(img[y0:y1, x0:x1]).resize((tw, th), Image.LANCZOS)
    c = Image.new('RGB', (size, size), (255, 255, 255))
    c.paste(pic, ((size - tw) // 2, (size - th) // 2))
    return np.asarray(canvas) > 127, np.asarray(c).astype(float)


def on_white(path):
    """Composite an RGBA render onto white — convert('RGB') would turn the
    transparent background black and poison the comparison."""
    im = Image.open(path).convert('RGBA')
    base = Image.new('RGBA', im.size, (255, 255, 255, 255))
    return np.asarray(Image.alpha_composite(base, im).convert('RGB'))


_REF = None


def score():
    global _REF
    if _REF is None:
        _REF = normalise(silhouette(REF), on_white(REF))
    mine = normalise(silhouette(SHOT, True), on_white(SHOT))
    d = np.sqrt(((_REF[1] - mine[1]) ** 2).sum(axis=2)) / 441.67
    return float(d.mean())


def main():
    best = dict(BASE)
    best_score = None
    for name, values in GRID:
        trials = []
        for v in values:
            cand = dict(best)
            cand[name] = v
            write_geo(cand)
            render()
            s = score()
            trials.append((s, v))
            print('  %-13s %-6s -> %.2f%%' % (name, v, s * 100), flush=True)
        trials.sort()
        if best_score is None or trials[0][0] < best_score:
            best_score = trials[0][0]
            best[name] = trials[0][1]
        print('best so far: %.2f%%  %s' % (best_score * 100, json.dumps(best)), flush=True)
    write_geo(best)
    render()
    print('\nfinal %.2f%%' % (score() * 100))
    print(json.dumps(best, indent=2))


if __name__ == '__main__':
    main()
