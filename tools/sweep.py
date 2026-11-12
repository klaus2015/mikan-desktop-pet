"""Coordinate-descent sweep over the ragdoll's GEO numbers.

For each candidate set it rewrites the `fluff:` entry of GEO in art-cute.js,
renders a clean shot, measures the distance to the reference, and keeps the
best. Run it with no arguments for a sensible starting grid.

    python tools/sweep.py
"""
import os
import re
import json
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import measure  # noqa: E402

ART = os.path.join('src', 'art-cute.js')
ELECTRON = os.path.join('node_modules', '.bin', 'electron.cmd')
SHOT = os.path.join('shots', 'shot-idle-cute.png')

BASE = {
    'headRX': 24.5, 'headRY': 21.0, 'headK': 0.62, 'headKB': 0.82,
    'sh': 15.0, 'hip': 22.6, 'top': 44.0, 'haunch': 15.6, 'haunchR': 7.2,
    'bottomInset': 2.5,
    'earScale': 1.55, 'earWide': 2.8, 'tailAngleOff': 0,
    'furAmp': 1.3, 'furCycles': 15,
}

GRID = [
    ('earScale', [1.4, 1.55, 1.7]),
    ('earWide', [2.0, 2.8, 3.6]),
    ('haunch', [14.4, 15.6, 16.8]),
    ('top', [42.0, 44.0, 46.0]),
    ('headKB', [0.74, 0.82, 0.90]),
    ('furAmp', [1.0, 1.3, 1.7]),
]


def write_geo(p):
    src = open(ART, encoding='utf-8').read()
    body = (
        '    fluff:  { headRX: %s, headRY: %s, headK: %s, headKB: %s,\n'
        '              sh: %s, hip: %s, top: %s, haunch: %s, haunchR: %s,\n'
        '              haunchShadeX: 6.2, haunchShadeY: 5.6, bottomInset: %s,\n'
        '              earScale: %s, earWide: %s, tailAngleOff: %s,\n'
        '              furAmp: %s, furCycles: %s },'
    ) % (p['headRX'], p['headRY'], p['headK'], p['headKB'], p['sh'], p['hip'],
         p['top'], p['haunch'], p['haunchR'], p.get('bottomInset', 2.5),
         p['earScale'], p['earWide'], p['tailAngleOff'],
         p.get('furAmp', 1.3), p.get('furCycles', 15))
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


def score():
    return measure.compare(SHOT)['mean']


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
