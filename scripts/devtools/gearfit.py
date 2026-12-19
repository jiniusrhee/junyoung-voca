"""gearfit.py <캡처> x0 y0 x1 y1 <fg r,g,b> [--teeth 6] [--svg ox,oy] : 한 색 톱니바퀴(이가 N 개, 가운데 구멍)를 '그려 보고 맞추기'로 잰다.
모형: 이마다 끝 폭 2·wt · 뿌리 폭 2·wr 의 사다리꼴(끝은 반지름 Rt, 뿌리는 Rr 에서), 이웃한 이의 뿌리끼리는 곧은 선, 볼록한 모서리는 a · 오목한 모서리는 b 로 둥글림, 구멍 반지름 rh.
캡처의 덮임 비율(바탕 = 영역 왼쪽 위 px, 그림 = fg)과 모형의 덮임 비율(6배로 그려 평균)의 rms 가 가장 작은 값을 찾는다. 단위는 기기 px.
rms 가 0.03 을 넘으면 모형이 그 그림과 다른 것(이의 수 · 모양을 다시 볼 것).
--svg ox,oy : svg 상자의 왼쪽 위(기기 px)를 주면 그 상자 기준 CSS px(÷3) 의 path 를 찍는다(모서리는 호로)."""
import sys, os, math
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inkbox import S

SS = int(os.environ.get('SS', '6'))


def alpha_of(name, box, fg):
    im = np.asarray(Image.open(S + name + '.png').convert('RGB')).astype(float)
    x0, y0, x1, y1 = box
    c = im[y0:y1, x0:x1]
    bg = c[0, 0]
    d = np.array(fg, float) - bg
    a = ((c - bg) @ d) / (d @ d)
    return np.clip(a, 0, 1)


def verts(p, n):
    """모서리를 둥글리기 전의 다각형(기기 px, 영역 기준). 이 하나에 꼭짓점 넷: 뿌리 왼쪽 · 끝 왼쪽 · 끝 오른쪽 · 뿌리 오른쪽"""
    cx, cy, Rt, Rr, wt, wr = p[:6]
    out = []
    for k in range(n):
        th = -math.pi / 2 + 2 * math.pi * k / n          # 위쪽 이부터 시계 방향
        u = np.array([math.cos(th), math.sin(th)]); v = np.array([-u[1], u[0]])
        c = np.array([cx, cy])
        out += [c + Rr * u - wr * v, c + Rt * u - wt * v, c + Rt * u + wt * v, c + Rr * u + wr * v]
    return np.array(out)


def disk(r):
    k = int(round(r))
    if k < 1:
        return None
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * k + 1, 2 * k + 1))


def render(p, n, W, H):
    a, b, rh = p[6], p[7], p[8]
    P = verts(p, n) * SS
    m = np.zeros((H * SS, W * SS), np.uint8)
    cv2.fillPoly(m, [np.round(P * 16).astype(np.int32)], 255, lineType=cv2.LINE_8, shift=4)
    ka, kb = disk(a * SS), disk(b * SS)
    if ka is not None:
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, ka)       # 볼록한 모서리를 a 로
    if kb is not None:
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, kb)      # 오목한 모서리를 b 로
    cv2.circle(m, (int(round(p[0] * SS * 16)), int(round(p[1] * SS * 16))), int(round(rh * SS * 16)), 0, -1, cv2.LINE_8, 4)
    return m.reshape(H, SS, W, SS).mean((1, 3)) / 255.0


def fit(A, n, p0):
    H, W = A.shape
    p = np.array(p0, float)
    err = lambda q: float(np.sqrt(((render(q, n, W, H) - A) ** 2).mean()))
    best = err(p)
    step = np.array([1, 1, 1.5, 1.5, 1, 1, 1, 1, 1.5])
    for it in range(int(os.environ.get('IT', '60'))):
        moved = False
        for i in range(len(p)):
            for s in (step[i], -step[i]):
                q = p.copy(); q[i] += s
                if q[6] < 0 or q[7] < 0 or q[4] <= q[6] * 0.5 or q[5] <= 0.5:
                    continue
                e = err(q)
                if e < best - 1e-6:
                    best, p, moved = e, q, True
                    break
        if not moved:
            step *= 0.5
            if step.max() < 0.02:
                break
    return p, best


def fillet_path(P, convex_r, concave_r, ox, oy):
    """다각형 꼭짓점마다 그 모서리의 반지름으로 호를 넣은 path (CSS px = 기기 px ÷ 3, 상자 왼쪽 위 기준)"""
    n = len(P); segs = []
    area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n))
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        d1 = (a - b) / np.linalg.norm(a - b); d2 = (c - b) / np.linalg.norm(c - b)
        cr = d1[0] * d2[1] - d1[1] * d2[0]
        convex = (cr < 0) == (area > 0)                   # 다각형의 도는 방향과 같은 쪽으로 꺾이면 볼록
        r = convex_r if convex else concave_r
        ang = math.acos(max(-1, min(1, float(d1 @ d2))))
        t = r / math.tan(ang / 2) if r > 0 else 0
        t = min(t, np.linalg.norm(a - b) / 2, np.linalg.norm(c - b) / 2)
        r_eff = t * math.tan(ang / 2)
        p1, p2 = b + d1 * t, b + d2 * t
        sweep = 1 if cr < 0 else 0
        segs.append((p1, p2, r_eff, sweep))
    f = lambda q: '%.3f %.3f' % ((q[0] - ox) / 3, (q[1] - oy) / 3)
    d = 'M' + f(segs[0][0])
    for k, (p1, p2, r, sw) in enumerate(segs):
        if k:
            d += 'L' + f(p1)
        d += 'A%.3f %.3f 0 0 %d %s' % (r / 3, r / 3, sw, f(p2))
    return d + 'z'


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    opt = lambda k, d=None: (sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d)
    name = args[0]; box = tuple(int(v) for v in args[1:5]); fg = tuple(int(v) for v in args[5].split(','))
    n = int(opt('--teeth', '6'))
    A = alpha_of(name, box, fg)
    H, W = A.shape
    ys, xs = np.nonzero(A > 0.5)
    cx, cy = xs.mean() + 0.5, ys.mean() + 0.5
    R = (xs.max() - xs.min() + ys.max() - ys.min() + 2) / 4
    p0 = [cx, cy, R * 0.92, R * 0.66, R * 0.2, R * 0.3, R * 0.1, R * 0.08, R * 0.32]
    if os.environ.get('P0'):
        p0 = [float(v) for v in os.environ['P0'].split(',')]
    p, e = fit(A, n, p0)
    names = ['cx', 'cy', 'Rt', 'Rr', 'wt', 'wr', 'a', 'b', 'rh']
    print('rms %.4f  덮임 합 실제 %.1f | 모형 %.1f' % (e, A.sum(), render(p, n, W, H).sum()))
    print('  '.join('%s %.2f' % (k, v + (box[0] if k == 'cx' else box[1] if k == 'cy' else 0)) for k, v in zip(names, p)))
    print('P0=' + ','.join('%.3f' % v for v in p))
    if opt('--svg'):
        ox, oy = [float(v) for v in opt('--svg').split(',')]
        P = verts(p, n) + np.array([box[0], box[1]])
        print('path:', fillet_path(P, p[6], p[7], ox, oy))
        print('hole: cx %.3f cy %.3f r %.3f (CSS px)' % ((p[0] + box[0] - ox) / 3, (p[1] + box[1] - oy) / 3, p[8] / 3))
