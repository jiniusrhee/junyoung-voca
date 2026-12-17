"""starfit.py <캡처 이름> x0 y0 x1 y1 [fg r,g,b] : 캡처의 한 색 별에 '모서리가 둥근 정오각 별'을 맞춘다.
변수: 가운데 (cx, cy), 바깥 꼭짓점 반지름 R, 안쪽 꼭짓점 비 k(= r / R), 둥글기 rho(윤곽을 이만큼 부풀린다 — SVG 의 stroke-linejoin: round · 굵기 2·rho 와 같다),
세로 늘임 sy(1 이면 정오각), 돌아간 각 rot(도, 시계 방향이 +). 단위는 기기 px. 영역의 왼쪽 위 px 은 바탕이어야 한다.
끝에 SVG 로 옮길 값(css px = 기기 px / 3)과 남은 차(rms, 덮임 0 ~ 1 기준)를 찍는다. P0=cx,cy,R,k,rho,sy,rot 로 처음 값을, FREE=1111110 처럼 0 을 준 변수는 묶어 둘 수 있다.
이름은 $SP/phone 기준(SP = 스크래치 폴더)."""
import sys, os, math
import numpy as np
from PIL import Image

S = os.environ['SP'].rstrip('/') + '/phone/'
name = sys.argv[1]
X0, Y0, X1, Y1 = [int(v) for v in sys.argv[2:6]]
im = np.asarray(Image.open(S + name + '.png').convert('RGB')).astype(float)[Y0:Y1, X0:X1]
bg = im[0, 0].copy()
if len(sys.argv) > 6:
    fg = np.array([float(v) for v in sys.argv[6].split(',')])
else:
    d = np.abs(im - bg).sum(2)
    fg = np.median(im[d > d.max() * 0.97], axis=0)
real = np.clip(((im - bg) @ (fg - bg)) / ((fg - bg) @ (fg - bg)), 0, 1)
H, W = real.shape
SS = int(os.environ.get('SS', '4'))
ys, xs = np.mgrid[0:H * SS, 0:W * SS]
PX = ((xs + 0.5) / SS).astype(np.float32)
PY = ((ys + 0.5) / SS).astype(np.float32)


def verts(cx, cy, R, k, rho, sy, rot=0.0):
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5 + math.radians(rot)
        r = R if i % 2 == 0 else R * k
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a) * sy))
    return pts


def render(p):
    cx, cy, R, k, rho, sy, rot = p
    pts = verts(*p)
    inside = np.zeros(PX.shape, bool)
    dmin = np.full(PX.shape, 1e9)
    n = len(pts)
    for i in range(n):
        (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
        # 짝수 규칙으로 안팎
        cond = (ay > PY) != (by > PY)
        xi = ax + (PY - ay) * (bx - ax) / (by - ay + 1e-12)
        inside ^= cond & (PX < xi)
        # 변까지의 거리
        ex, ey = bx - ax, by - ay
        t = np.clip(((PX - ax) * ex + (PY - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        dmin = np.minimum(dmin, np.hypot(PX - ax - t * ex, PY - ay - t * ey))
    cov = inside | (dmin <= rho)
    return cov.reshape(H, SS, W, SS).mean((1, 3))


def err(p):
    if p[2] <= 1 or not (0.2 < p[3] < 0.9) or p[4] < 0 or not (0.8 < p[5] < 1.25):
        return 1e9
    return float(((render(p) - real) ** 2).mean())


def nelder(f, x0, step, it=int(os.environ.get('IT', '240'))):
    n = len(x0)
    sim = [np.array(x0, float)]
    for i in range(n):
        v = np.array(x0, float); v[i] += step[i]; sim.append(v)
    fs = [f(v) for v in sim]
    for _ in range(it):
        o = np.argsort(fs); sim = [sim[i] for i in o]; fs = [fs[i] for i in o]
        c = np.mean(sim[:-1], axis=0)
        xr = c + (c - sim[-1]); fr = f(xr)
        if fr < fs[0]:
            xe = c + 2 * (c - sim[-1]); fe = f(xe)
            if fe < fr: sim[-1], fs[-1] = xe, fe
            else: sim[-1], fs[-1] = xr, fr
        elif fr < fs[-2]:
            sim[-1], fs[-1] = xr, fr
        else:
            xc = c + 0.5 * (sim[-1] - c); fc = f(xc)
            if fc < fs[-1]: sim[-1], fs[-1] = xc, fc
            else:
                for i in range(1, n + 1):
                    sim[i] = sim[0] + 0.5 * (sim[i] - sim[0]); fs[i] = f(sim[i])
    o = int(np.argmin(fs))
    return sim[o], fs[o]


m = real > 0.5
yy, xx = np.nonzero(m)
if os.environ.get('P0'):
    p0 = [float(v) for v in os.environ['P0'].split(',')]
    p0[0] -= X0; p0[1] -= Y0
else:
    w = xx.max() - xx.min() + 1
    p0 = [(xx.min() + xx.max() + 1) / 2, (yy.min() + yy.max() + 1) / 2 + 1, w / 2 * 0.9, 0.5, w * 0.07, 1.0, 0.0]
free = os.environ.get('FREE', '1111111')
idx = [i for i in range(7) if free[i] == '1']


def f(v):
    p = list(p0)
    for j, i in enumerate(idx): p[i] = v[j]
    return err(p)


st = [0.5, 0.5, 0.5, 0.02, 0.3, 0.02, 2.0]
v, e = nelder(f, [p0[i] for i in idx], [st[i] for i in idx])
p = list(p0)
for j, i in enumerate(idx): p[i] = v[j]
cx, cy, R, k, rho, sy, rot = p
print('%s  bg %s fg %s' % (name, bg.astype(int).tolist(), fg.astype(int).tolist()))
print('기기 px: 가운데 (%.2f, %.2f)  R %.3f  k %.4f  rho %.3f  sy %.4f  rot %.2f   rms %.4f' % (cx + X0, cy + Y0, R, k, rho, sy, rot, math.sqrt(e)))
print('css px : R %.3f  r %.3f  굵기(2 rho) %.3f   폭 %.3f  높이 %.3f' % (
    R / 3, R * k / 3, 2 * rho / 3, 2 * (R * math.cos(math.radians(18)) + rho) / 3, (R * sy * (1 + math.cos(math.radians(36))) + 2 * rho) / 3))
print('위 끝 y %.2f · 아래 끝 y %.2f · 왼 끝 x %.2f · 오른 끝 x %.2f' % (
    cy + Y0 - R * sy - rho, cy + Y0 + R * sy * math.cos(math.radians(36)) + rho, cx + X0 - R * math.cos(math.radians(18)) - rho, cx + X0 + R * math.cos(math.radians(18)) + rho))
