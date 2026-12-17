"""trifit.py : 실제 캡처의 ▲ (u7_xpop 170..242 x 1804..1848)에 '모서리가 둥근 직각 이등변 세모'를 맞춘다.
변수: 가운데 x, 가상 꼭짓점 y(옆변이 만나는 곳), 밑변 y, 꼭짓점 둥글기 rt, 밑 모서리 둥글기 rb, 옆변 기울기 k(가로/세로)."""
import os, math, itertools
import numpy as np
from PIL import Image, ImageDraw
S = os.environ['SP'] + '/phone/'
X0, Y0, X1, Y1 = 170, 1804, 242, 1848
im = np.asarray(Image.open(S + 'u7_xpop.png').convert('RGB')).astype(float)[Y0:Y1, X0:X1]
bg = np.array([36, 38, 41.0]); fg = np.array([112, 119, 124.0])
real = np.clip(((im - bg) @ (fg - bg)) / ((fg - bg) @ (fg - bg)), 0, 1)
SS = 8

def outline(cx, ya, yb, rt, rb, k):
    # 옆변: x = cx ∓ k (y − ya). 꼭짓점의 반각 a = atan(k)
    a = math.atan(k)
    pts = []
    # 꼭짓점 둥글기: 중심 (cx, ya + rt / sin a)
    cyt = ya + rt / math.sin(a)
    # 접점의 각: 오른쪽 변의 바깥 법선 방향 = (cos a, −sin a)
    for i in range(25):
        t = -1 + 2 * i / 24  # −1(왼쪽 접점) .. 1(오른쪽 접점)
        ang = -math.pi / 2 + t * (math.pi / 2 - a)
        pts.append((cx + rt * math.cos(ang), cyt + rt * math.sin(ang)))
    # 오른쪽 밑 모서리: 내각 b = π/2 − a. 중심은 밑변에서 rb 위, 옆변에서 rb 안쪽
    b = math.pi / 2 - a
    vx = cx + k * (yb - ya)
    cxr = vx - rb / math.tan(b / 2)
    cyr = yb - rb
    a0 = -a  # 오른쪽 변의 바깥 법선 각 (cos a, −sin a) → 각 −a
    for i in range(25):
        ang = a0 + (math.pi / 2 - a0) * i / 24
        pts.append((cxr + rb * math.cos(ang), cyr + rb * math.sin(ang)))
    cxl = 2 * cx - cxr
    for i in range(25):
        ang = math.pi / 2 + (math.pi - (-a) - math.pi / 2) * i / 24
        pts.append((cxl + rb * math.cos(ang), cyr + rb * math.sin(ang)))
    return pts

def render(p):
    pts = outline(*p)
    W, H = (X1 - X0) * SS, (Y1 - Y0) * SS
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).polygon([((x - X0) * SS, (y - Y0) * SS) for x, y in pts], fill=255)
    return np.asarray(m).reshape(Y1 - Y0, SS, X1 - X0, SS).mean((1, 3)) / 255

def err(p):
    return float(((render(p) - real) ** 2).sum())

best = None
p = [205.8, 1806.8, 1843.0, 7.0, 5.8, 1.0]
steps = [0.4, 0.4, 0.4, 0.8, 0.8, 0.04]
e = err(p)
for it in range(60):
    improved = False
    for i in range(6):
        for s in (+steps[i], -steps[i]):
            q = list(p); q[i] += s
            if q[3] <= 0.2 or q[4] <= 0.2: continue
            e2 = err(q)
            if e2 < e - 1e-6:
                p, e = q, e2; improved = True
    if not improved:
        steps = [s / 2 for s in steps]
        if steps[0] < 0.01: break
print('cx %.2f  ya %.2f  yb %.2f  rt %.2f  rb %.2f  k %.3f   err %.3f  (area real %.1f fit %.1f)' % (*p, e, real.sum(), render(p).sum()))
cx, ya, yb, rt, rb, k = p
a = math.atan(k)
print('css: 가운데 x %.3f, 꼭대기 y %.3f, 밑 y %.3f, 높이 %.3f, 폭 %.3f, rt %.3f, rb %.3f' % (cx / 3, (ya + rt / math.sin(a) - rt) / 3, yb / 3, (yb - (ya + rt / math.sin(a) - rt)) / 3, 2 * (k * (yb - ya) - rb / math.tan((math.pi / 2 - a) / 2) + rb) / 3, rt / 3, rb / 3))
