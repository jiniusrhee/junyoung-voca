"""cen.py <real> <ours> x0 y0 x1 y1 [gap=3] [thr=40] : 덩이마다 상자 + 잉크 무게중심(소수 px) + 잉크 양을 두 캡처에서 나란히 찍는다.
무게중심의 차는 1px 보다 작은 어긋남(0.33px 단위)을 알려 준다. 이름은 $SP/phone 기준."""
import sys, os
import numpy as np
from PIL import Image
S = os.environ['SP'].rstrip('/') + '/phone/'
a, b = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = [int(v) for v in sys.argv[3:7]]
gap = int(sys.argv[7]) if len(sys.argv) > 7 else 3
thr = int(sys.argv[8]) if len(sys.argv) > 8 else 40

def runs(n):
    im = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(float)[y0:y1, x0:x1]
    bg = im[0, 0]
    w = np.abs(im - bg).sum(2)
    d = w > thr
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
        sub = w[:, max(0, s - 2):e + 3]
        r = np.nonzero(d[:, s:e + 1].any(1))[0]
        ys, xs = np.mgrid[0:sub.shape[0], 0:sub.shape[1]]
        tot = sub.sum()
        cx = (sub * xs).sum() / tot + max(0, s - 2) + x0
        cy = (sub * ys).sum() / tot + y0
        res.append((s + x0, int(r[0]) + y0, e + x0, int(r[-1]) + y0, cx, cy, tot / w.max()))
    return res

ra, rb = runs(a), runs(b)
for i in range(max(len(ra), len(rb))):
    p = ra[i] if i < len(ra) else None; q = rb[i] if i < len(rb) else None
    f = lambda t: '(%d,%d,%d,%d) c %.2f,%.2f ink %.0f' % t if t else '-'
    d = ' | d c %+.2f,%+.2f ink %+.1f%%' % (q[4] - p[4], q[5] - p[5], (q[6] / p[6] - 1) * 100) if p and q else ''
    print(f(p), '|', f(q), d)
