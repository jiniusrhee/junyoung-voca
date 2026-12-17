"""inkruns.py <real> <ours> x0 y0 x1 y1 [thr=40] [gap=6] : 한 줄(글자 · 그림 한 줄)을 가로로 덩이지어, 덩이마다의 상자 · 가장 많은 색 · 잉크 넓이를 두 캡처에서 나란히 찍는다.
바탕은 영역 왼쪽 위 픽셀. rowink 가 줄을 잘못 묶을 때(카드 모서리 · 그림자) 한 줄만 따로 볼 때 쓴다."""
import sys, os
import numpy as np
from PIL import Image
from collections import Counter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import S
a, b = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = [int(v) for v in sys.argv[3:7]]
thr = int(sys.argv[7]) if len(sys.argv) > 7 else 40
gap = int(sys.argv[8]) if len(sys.argv) > 8 else 6


def runs(n):
    im = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(int)[y0:y1, x0:x1]
    bg = im[0, 0]
    d = np.abs(im - bg).sum(2) > thr
    cols = d.any(0); out = []; st = None
    for i, v in enumerate(cols):
        if v and st is None: st = i
        if not v and st is not None: out.append([st, i - 1]); st = None
    if st is not None: out.append([st, len(cols) - 1])
    m = []
    for s, e in out:
        if m and s - m[-1][1] <= gap: m[-1][1] = e
        else: m.append([s, e])
    res = []
    for s, e in m:
        sub = d[:, s:e + 1]; r = np.nonzero(sub.any(1))[0]
        px = im[:, s:e + 1][sub]
        c = Counter(map(tuple, px)).most_common(1)[0][0]
        res.append((s + x0, int(r[0]) + y0, e + x0, int(r[-1]) + y0, '%02x%02x%02x' % c, int(sub.sum())))
    return res, '%02x%02x%02x' % tuple(bg)


ra, bga = runs(a); rb, bgb = runs(b)
print('bg', bga, bgb)
for i in range(max(len(ra), len(rb))):
    p = ra[i] if i < len(ra) else None; q = rb[i] if i < len(rb) else None
    dd = tuple(q[k] - p[k] for k in range(4)) if p and q else None
    print(' ', p, '|', q, '| d', dd, ('w %d/%d h %d/%d' % (p[2] - p[0] + 1, q[2] - q[0] + 1, p[3] - p[1] + 1, q[3] - q[1] + 1)) if dd else '')
