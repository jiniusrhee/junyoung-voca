"""cfit.py <img> <tl|tr|bl|br> <x0> <y0> <size> <in r,g,b> : 모서리 조각(size x size, 모서리 꼭짓점이 (x0,y0))의 반지름을 맞춘다.
바깥 색은 조각 안에서 달라도 된다(픽셀마다 "안쪽 색과 얼마나 가까운가"로 덮인 비율을 어림 — 바깥 색 = 같은 칸의 조각 바깥 2px 픽셀). 반지름을 찾는 범위는 R0 · R1(기본 54 ~ 76 기기 px). 이름은 $SP/phone 기준."""
import sys, os
import numpy as np
from PIL import Image
S = os.environ['SP'].rstrip('/') + '/phone/'
n, c = sys.argv[1], sys.argv[2]
x0, y0, sz = float(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5])
ins = np.array([float(v) for v in sys.argv[6].split(',')])
im = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(float)
ix, iy = int(np.floor(x0)), int(np.floor(y0))
if c[1] == 'l': xs = np.arange(ix, ix + sz)
else: xs = np.arange(int(np.ceil(x0)) - sz, int(np.ceil(x0)))
if c[0] == 't': ys = np.arange(iy, iy + sz)
else: ys = np.arange(int(np.ceil(y0)) - sz, int(np.ceil(y0)))
P = im[np.ix_(ys, xs)]
# 바깥 색: 줄마다 꼭짓점 쪽 바깥 2px 의 색
cov = np.zeros((len(ys), len(xs)))
for j, y in enumerate(ys):
    xo = (xs[0] - 2) if c[1] == 'l' else (xs[-1] + 2)
    for i, x in enumerate(xs):
        # 바깥 색 = 같은 칸의 꼭짓점 쪽 바깥(세로) 픽셀
        yo = (ys[0] - 2) if c[0] == 't' else (ys[-1] + 2)
        A = im[yo, x]
        d = ins - A
        cov[j, i] = np.clip(((P[j, i] - A) * d).sum() / max((d * d).sum(), 1e-9), 0, 1)
SS = 8
def render(r, ex, ey):
    # 안쪽 = 꼭짓점에서 안으로 r 들어간 중심의 원 안 + 그 바깥의 곧은 부분
    out = np.zeros((len(ys), len(xs)))
    sub = (np.arange(SS) + 0.5) / SS
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            px = x + sub[None, :]; py = y + sub[:, None]
            dx = (px - ex) if c[1] == 'l' else (ex - px)
            dy = (py - ey) if c[0] == 't' else (ey - py)
            inside = (dx >= 0) & (dy >= 0) & ~((dx < r) & (dy < r) & ((dx - r) ** 2 + (dy - r) ** 2 > r * r))
            out[j, i] = inside.mean()
    return out
best = None
for r in np.arange(float(os.environ.get("R0", 54)), float(os.environ.get("R1", 76)) + 0.01, 1.0):
    e = np.sqrt(((render(r, x0, y0) - cov) ** 2).mean())
    if best is None or e < best[0]: best = (e, r)
r0 = best[1]
for r in np.arange(r0 - 1, r0 + 1.01, 0.25):
    for ex in (x0 - 0.25, x0, x0 + 0.25):
        for ey in (y0 - 0.25, y0, y0 + 0.25):
            e = np.sqrt(((render(r, ex, ey) - cov) ** 2).mean())
            if e < best[0]: best = (e, r, ex, ey)
print(n, c, 'rms %.4f r %.2f' % best[:2], best[2:])
