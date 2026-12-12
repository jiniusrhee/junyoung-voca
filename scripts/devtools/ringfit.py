"""ringfit.py : 실제 캡처의 '어휘력 측정 결과' 그래프에서 고리(측정점) 하나하나의 중심을 찾는다.
고리 · 선을 같은 순서로 그려 보고(뒤의 점이 위), 실제와의 차가 줄어드는 쪽으로 중심을 조금씩 옮긴다."""
import sys, json, datetime
import numpy as np, cv2
from PIL import Image
sp = sys.argv[1]
I = np.asarray(Image.open(f'{sp}/phone/u7_stv_0.png').convert('RGB')).astype(np.float32)
X0, Y0, X1, Y1 = 180, 1880, 900, 2215
REAL = I[Y0:Y1, X0:X1]
S = 4
BG = (36, 38, 41); SEL = None
LINE = (92, 77, 186); RING = (115, 92, 244); FILL = (37, 38, 39)
RO, RI, LW = 12.6, 6.6, 4.93
# 고른 날 띠(오른쪽 끝): 실제 그림에서 색 · 자리를 읽는다
row = I[2050, :, :]
selx = [x for x in range(800, 960) if abs(row[x, 0] - 36) > 4]
SELX = (selx[0], selx[-1] + 1); SELC = tuple(float(v) for v in I[2050, (selx[0] + selx[-1]) // 2])
print('sel bar x', SELX, 'colour', SELC)


def render(pts):
    h, w = (Y1 - Y0) * S, (X1 - X0) * S
    im = np.empty((h, w, 3), np.float32); im[:] = BG
    im[:, (SELX[0] - X0) * S:(SELX[1] - X0) * S] = SELC
    sh = 4; k = 1 << sh
    P = np.array([[(x - X0) * S * k, (y - Y0) * S * k] for x, y in pts]).round().astype(np.int32)
    cv2.polylines(im, [P.reshape(-1, 1, 2)], False, LINE, int(round(LW * S)), cv2.LINE_AA, sh)
    for (x, y) in P:
        cv2.circle(im, (int(x), int(y)), int(round(RO * S * k)), RING, -1, cv2.LINE_AA, sh)
        cv2.circle(im, (int(x), int(y)), int(round(RI * S * k)), FILL, -1, cv2.LINE_AA, sh)
    return cv2.resize(im, (X1 - X0, Y1 - Y0), interpolation=cv2.INTER_AREA)


def cost(pts, box=None):
    r = render(pts)
    d = np.abs(r - REAL).sum(-1)
    d[:20, 600:] = 0     # 끝 점 위의 글자('0.017')
    d[250:300, :90] = 0  # 첫 점 위의 글자('1.54')
    return float(d.mean())


vh = json.load(open('public/data/progress.json', encoding='utf-8'))['vocabHistory']
d0 = datetime.date.fromisoformat(vh[0]['date'])
days = [(datetime.date.fromisoformat(e['date']) - d0).days for e in vh]
pts = [[209.5 + d * 660 / days[-1], 1911.5 + (e['pct'] - 0.017) / 1.523 * 280] for d, e in zip(days, vh)]
# 뒤쪽 점은 구멍에서 읽은 자리로 시작
guess = {19: (687, 1946), 20: (698, 1944.4), 21: (711.5, 1943.8), 22: (744.4, 1934.8), 23: (798.2, 1912.4), 24: (846, 1911.6), 25: (848.3, 1911.6), 26: (867, 1911.5), 27: (869.5, 1911.5)}
for i, g in guess.items(): pts[i] = list(g)
c = cost(pts); print('start', round(c, 3))
for step in (2, 1, 0.5, 0.25):
    for sweep in range(6):
        moved = 0
        for i in range(len(pts)):
            best = c; bp = None
            for dx, dy in ((step, 0), (-step, 0), (0, step), (0, -step)):
                q = [p[:] for p in pts]; q[i][0] += dx; q[i][1] += dy
                cc = cost(q)
                if cc < best - 1e-5: best = cc; bp = q
            if bp: pts = bp; c = best; moved += 1
        print('step', step, 'sweep', sweep, 'cost', round(c, 3), 'moved', moved)
        if not moved: break
json.dump({'pts': pts, 'days': days}, open(f'{sp}/out/ringfit.json', 'w'))
r = render(pts)
both = np.concatenate([REAL, r, np.clip(np.abs(REAL - r) * 3, 0, 255)], 0)[:, 380:]
Image.fromarray(both.astype(np.uint8)).resize((both.shape[1] * 3, both.shape[0] * 3), Image.NEAREST).crop((0, 0, 1020, 3015)).save(f'{sp}/phone/ringfit.png')
for d, e, p in zip(days, vh, pts): print(e['date'], d, e['pct'], round(p[0], 2), round(p[1], 2))
