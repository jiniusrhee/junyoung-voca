"""arcfit.py <캡처 이름> x0 y0 x1 y1 [bg r,g,b] [track r,g,b] [fill r,g,b] : 시작 창의 고리(끝이 둥근 호)에 가운데 · 반지름 · 굵기 · 시작각 · 벌린 각을 맞춘다.
바탕 띠 + 채운 띠를 한 덩어리로 보고, 8배로 잘게 그린 본과 픽셀의 덮임이 가장 잘 맞는 값을 찾는다(좌표는 기기 px, 각은 시계 방향 · 3시가 0도).
이름은 $SP/phone 기준. 2026-12-18 어휘 창: 가운데 (539.6, 1393.3) · 반지름 303.9 · 굵기 22.8/1080."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw
S = os.environ['SP'].rstrip('/') + '/phone/'
n = sys.argv[1]
X0, Y0, X1, Y1 = [int(v) for v in sys.argv[2:6]]
col = lambda i, d: np.array([float(v) for v in sys.argv[i].split(',')]) if len(sys.argv) > i else np.array(d, float)
bg, track, fill = col(6, [36, 38, 41]), col(7, [30, 31, 33]), col(8, [223, 160, 74])
im = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(float)[Y0:Y1, X0:X1]
ct = np.clip(((im - bg) @ (track - bg)) / ((track - bg) @ (track - bg)), 0, 1)
cf = np.clip(((im - bg) @ (fill - bg)) / ((fill - bg) @ (fill - bg)), 0, 1)
# 금색에 가까운 픽셀은 채운 띠, 나머지는 바탕 띠의 덮임으로 본다
isf = np.abs(im - fill).sum(2) < np.abs(im - track).sum(2)
real = np.where(isf, cf, ct)
# 고리 밖의 것(글자 · 알약 · 캐릭터)은 뺀다: 본을 그린 뒤 고리 둘레 ±14px 띠만 견준다
SS = 4

def render(p, grow=0.0):
    cx, cy, R, w, a0, sw = p
    W, H = (X1 - X0) * SS, (Y1 - Y0) * SS
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    pts = []
    N = 720
    ro, ri = R + w / 2 + grow, R - w / 2 - grow
    for i in range(N + 1):
        a = math.radians(a0 + sw * i / N)
        pts.append((cx + ro * math.cos(a), cy + ro * math.sin(a)))
    a1 = math.radians(a0 + sw)
    ex, ey = cx + R * math.cos(a1), cy + R * math.sin(a1)
    for i in range(1, 24):
        a = a1 + math.pi * i / 24
        pts.append((ex + (w / 2 + grow) * math.cos(a), ey + (w / 2 + grow) * math.sin(a)))
    for i in range(N + 1):
        a = math.radians(a0 + sw * (N - i) / N)
        pts.append((cx + ri * math.cos(a), cy + ri * math.sin(a)))
    a0r = math.radians(a0)
    sx, sy = cx + R * math.cos(a0r), cy + R * math.sin(a0r)
    for i in range(1, 24):
        a = a0r + math.pi + math.pi * i / 24
        pts.append((sx + (w / 2 + grow) * math.cos(a), sy + (w / 2 + grow) * math.sin(a)))
    d.polygon([((x - X0) * SS, (y - Y0) * SS) for x, y in pts], fill=255)
    return np.asarray(m).reshape(Y1 - Y0, SS, X1 - X0, SS).mean((1, 3)) / 255

p = [float(v) for v in os.environ.get('P0', '540,1393.5,304.5,22,90,320').split(',')]
band = render(p, grow=14) > 0

def err(q):
    return float((((render(q) - real) ** 2) * band).sum())

steps = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]
e = err(p)
for it in range(80):
    imp = False
    for i in range(6):
        for s in (steps[i], -steps[i]):
            q = list(p); q[i] += s
            e2 = err(q)
            if e2 < e - 1e-6: p, e = q, e2; imp = True
    if not imp:
        steps = [s / 2 for s in steps]
        if steps[0] < 0.02: break
cx, cy, R, w, a0, sw = p
print('%s: 가운데 %.2f, %.2f  반지름 %.2f  굵기 %.2f  시작각 %.2f  벌림 %.2f  (끝각 %.2f)   err %.1f' % (n, cx, cy, R, w, a0, sw, a0 + sw, e))
print('  css: 가운데 %.3f, %.3f  반지름 %.3f  굵기 %.3f  바깥 지름 %.3f' % (cx / 3, cy / 3, R / 3, w / 3, (2 * R + w) / 3))
