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
    'headRX': 25.4, 'headRY': 21.0, 'headK': 0.60, 'headKB': 0.66,
    'sh': 10.2, 'hip': 16.6, 'top': 45.0, 'haunch': 13.4, 'haunchR': 6.5,
    'earScale': 1.55, 'earWide': 2.8, 'tailAngleOff': 64,
    'furAmp': 1.3, 'furCycles': 15,
}

GRID = [
    ('headRX', [23.6, 25.4, 27.2]),
    ('headRY', [19.2, 21.0, 22.8]),
    ('hip', [15.4, 16.6, 17.8]),
    ('earScale', [1.35, 1.55, 1.75]),
    ('tailAngleOff', [50, 64, 78]),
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
