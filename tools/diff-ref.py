"""Report how far a Mikan render is from its reference painting.

Thin wrapper over tools/measure.py — the canonical implementation lives there
so every tool and every report quotes the same number.

    python tools/diff-ref.py                       # latest shot vs reference
    python tools/diff-ref.py shots/shot-idle-cute.png
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from measure import compare  # noqa: E402


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else 'shots/shot-idle-cute.png'
    if not os.path.exists(path):
        print('missing', path)
        return
    r = compare(path)
    print('%-34s %.2f%%' % ('mean distance', r['mean'] * 100))
    print('%-34s %.2f%%' % ('pixels off by >10%', r['over10'] * 100))
    print('%-34s %.2f%%' % ('pixels off by >25%', r['over25'] * 100))
    print('%-34s %.1f%% (ref %.1f%%, mine %.1f%%)'
          % ('silhouette overlap', r['overlap'] * 100, r['ref_area'] * 100, r['mine_area'] * 100))
    print('%-34s %.2f%%' % ('colour inside the overlap', r['colour_in_overlap'] * 100))


if __name__ == '__main__':
    main()
