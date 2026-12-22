"""lineaudit.py <실제> <우리> <rects.json> [dy0=92] : 글 조각마다 실제 캡처와의 어긋남(dx · dy = 우리 − 실제, 기기 px)과 잉크 상자의 위 · 아래 끝 차를 찍는다.

rects.json 은 textrects.js 가 낸 것(우리 화면의 글 조각 상자 — 웹 영역 좌표라 캡처에서는 dy0 만큼 아래다).
조각마다 우리 캡처의 그 자리를 실제 캡처에서 ±5px 안으로 찾아(소수 px) 얼마나 밀렸는지, 잘 맞는지(맞음 — 0 에 가까울수록 같은 글) 본다.
글이 다르면(자료 · 우리 문장) '다른 글'로만 센다. lineaudit.sh 가 찍기 → 상자 뽑기 → 이 파일을 한 번에 한다."""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
S = os.environ['SP'].rstrip('/') + '/phone/'
real, ours, rj = sys.argv[1:4]
DY = int(sys.argv[4]) if len(sys.argv) > 4 else 92
A = np.asarray(Image.open(S + real + '.png').convert('L')).astype(np.float32)
O = np.asarray(Image.open(S + ours + '.png').convert('L')).astype(np.float32)
R = 5
rows = []
diff = 0
for r in json.load(open(rj, encoding='utf-8')):
    x0, y0 = int(r['x0']) - 2, int(r['y0']) + DY - 2
    x1, y1 = int(r['x1'] + 0.999) + 2, int(r['y1'] + 0.999) + DY + 2
    x0, y0 = max(x0, R), max(y0, R)
    x1, y1 = min(x1, 1080 - R), min(y1, min(A.shape[0], O.shape[0]) - R)
    if x1 - x0 < 8 or y1 - y0 < 8:
        continue
    t = O[y0:y1, x0:x1]
    e = float(((t - t.mean()) ** 2).sum())
    if e < 200:
        continue
    sq = cv2.matchTemplate(A[y0 - R:y1 + R, x0 - R:x1 + R], t, cv2.TM_SQDIFF)
    iy, ix = np.unravel_index(int(sq.argmin()), sq.shape)
    q = float(sq[iy, ix]) / e

    def sub(v, i):
        if i <= 0 or i >= len(v) - 1:
            return 0.0
        a, b, c = v[i - 1], v[i], v[i + 1]
        d = a - 2 * b + c
        return 0.0 if d <= 1e-6 else float(0.5 * (a - c) / d)
    # 실제에서 찾은 자리가 (ix, iy) → 우리 − 실제 = −(찾은 자리 − 제자리)
    dx = -(ix - R + sub(sq[iy, :], ix))
    dy = -(iy - R + sub(sq[:, ix], iy))
    if q > 0.5:
        diff += 1
        continue
    # 잉크 상자(바탕과 다른 픽셀)의 위 · 아래 끝 — 실제 앱의 작은 한글은 힌팅 때문에 위로 1 ~ 2px 더 크므로 한글은 아래 끝(db)을 믿는다
    def inkbox(img):
        c = img[y0 - 6:y1 + 6, x0:x1]
        bg = float(np.median(np.concatenate([c[0], c[-1]])))
        d = np.abs(c - bg)
        m = d > max(24.0, 0.42 * float(d.max()))
        ys = np.nonzero(m.any(axis=1))[0]
        return (None, None) if len(ys) == 0 else (int(ys[0]), int(ys[-1]))
    ta, ba = inkbox(A)
    to, bo = inkbox(O)
    r['dt'] = None if ta is None or to is None else to - ta
    r['db'] = None if ba is None or bo is None else bo - ba
    rows.append((y0, x0, dx, dy, q, r))
rows.sort(key=lambda v: (v[0], v[1]))
bad = [v for v in rows if abs(v[3]) >= 0.6 or abs(v[2]) >= 0.8 or (v[5]['db'] or 0) != 0]
print(f'{real} vs {ours}: 글 조각 {len(rows) + diff}, 같은 글 {len(rows)}, 그 가운데 밀린 것 {len(bad)}, 다른 글 {diff}')
show = rows if os.environ.get('ALL') else bad
for y0, x0, dx, dy, q, r in show:
    f = lambda v: ' .' if v is None else f'{v:+d}'
    print(f"  y {y0:4d} x {x0:4d}  dx {dx:+5.2f} dy {dy:+5.2f}  위 {f(r['dt'])} 아래 {f(r['db'])}  맞음 {q:.2f}  {r['fs']:6.3f}px {'↑' if r['bump'] else ' '} {r['fam'][:9]:9s} {r['t']:14s} {r['path']}")
