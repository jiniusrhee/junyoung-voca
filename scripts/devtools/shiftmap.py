"""shiftmap.py <실제> <우리> [y0 y1] [칸=48] [범위=6] [out] : 두 캡처에서 '내용은 같은데 자리가 밀린 곳'을 찾는다.

실제 캡처를 칸으로 나눠, 무늬가 있는 칸마다 우리 캡처에서 ±범위 px 안의 가장 잘 맞는 자리를 찾는다(소수 px 까지).
  · 잘 맞고(같은 내용) 0.75px 넘게 밀린 칸을 이웃끼리 묶어 "어디가 · 얼마나" 로 찍는다(dx · dy = 우리 − 실제, 기기 px).
  · 맞는 자리가 없는 칸(내용이 다른 곳 — 자료 · 우리 그림)은 따로 센다.
글자의 그물눈(안티에일리어싱)만 다른 곳은 걸리지 않는다 — bt.py 의 지도에서 글자마다 빨갛게 뜨는 것을 걸러 볼 때,
그리고 폰에서 찍은 우리 화면(shot.mjs --adb)을 실제 캡처와 통째로 맞대어 볼 때 쓴다(2026-12-23).
캡처는 $SP/phone/<이름>.png (1080 폭). out 을 주면 $SP/out/<out>.png 에 지도(밀린 칸 = 화살표 색, 다른 내용 = 회색)를 그린다.
"""
import os
import sys

import cv2
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
S = os.environ['SP'].rstrip('/') + '/'
real, ours = sys.argv[1:3]
y0 = int(sys.argv[3]) if len(sys.argv) > 3 else 92
y1 = int(sys.argv[4]) if len(sys.argv) > 4 else 2590
B = int(sys.argv[5]) if len(sys.argv) > 5 else 48
R = int(sys.argv[6]) if len(sys.argv) > 6 else 6
out = sys.argv[7] if len(sys.argv) > 7 else ''

A = np.asarray(Image.open(S + 'phone/' + real + '.png').convert('L')).astype(np.float32)
O = np.asarray(Image.open(S + 'phone/' + ours + '.png').convert('L')).astype(np.float32)
H = min(A.shape[0], O.shape[0], y1)
W = 1080
Op = cv2.copyMakeBorder(O, R, R, R, R, cv2.BORDER_REPLICATE)


def sub(v, i):
    """포물선으로 가장 낮은 자리를 소수까지"""
    if i <= 0 or i >= len(v) - 1:
        return 0.0
    a, b, c = v[i - 1], v[i], v[i + 1]
    d = a - 2 * b + c
    return 0.0 if d <= 1e-6 else float(0.5 * (a - c) / d)


cells = {}
n_tex = n_same = n_shift = n_diff = 0
for by in range(y0, H - B + 1, B):
    for bx in range(0, W - B + 1, B):
        t = A[by:by + B, bx:bx + B]
        e = float(((t - t.mean()) ** 2).sum())
        if e < B * B * 9:          # 밋밋한 칸
            continue
        n_tex += 1
        win = Op[by:by + B + 2 * R, bx:bx + B + 2 * R]
        sq = cv2.matchTemplate(win, t, cv2.TM_SQDIFF)
        iy, ix = np.unravel_index(int(sq.argmin()), sq.shape)
        q = float(sq[iy, ix]) / e
        if q > 0.45:               # 맞는 자리가 없다 = 내용이 다르다
            n_diff += 1
            cells[(by, bx)] = None
            continue
        dx = ix - R + sub(sq[iy, :], ix)
        dy = iy - R + sub(sq[:, ix], iy)
        # 한 방향으로만 무늬가 있는 칸(가로줄 · 세로줄)은 그 방향의 밀림을 알 수 없다
        gx = float(np.abs(np.diff(t, axis=1)).sum())
        gy = float(np.abs(np.diff(t, axis=0)).sum())
        if gx < 0.12 * gy:
            dx = 0.0
        if gy < 0.12 * gx:
            dy = 0.0
        if abs(dx) < 0.75 and abs(dy) < 0.75:
            n_same += 1
            continue
        n_shift += 1
        cells[(by, bx)] = (dx, dy, q)

# 밀린 칸을 이웃끼리 묶는다(밀린 양이 비슷한 것끼리)
seen = set()
groups = []
for k, v in cells.items():
    if v is None or k in seen:
        continue
    st = [k]
    seen.add(k)
    g = []
    while st:
        c = st.pop()
        g.append(c)
        for d in ((B, 0), (-B, 0), (0, B), (0, -B)):
            n = (c[0] + d[0], c[1] + d[1])
            w = cells.get(n)
            if w is None or n in seen:
                continue
            if abs(w[0] - cells[c][0]) < 1.2 and abs(w[1] - cells[c][1]) < 1.2:
                seen.add(n)
                st.append(n)
    groups.append(g)
groups.sort(key=lambda g: -len(g))
print(f'{real} vs {ours}  y {y0}~{H}: 무늬 칸 {n_tex}, 같은 자리 {n_same}, 밀림 {n_shift}, 다른 내용 {n_diff}')
for g in groups[:40]:
    ys = [c[0] for c in g]
    xs = [c[1] for c in g]
    dx = float(np.median([cells[c][0] for c in g]))
    dy = float(np.median([cells[c][1] for c in g]))
    q = float(np.median([cells[c][2] for c in g]))
    print(f'  x {min(xs):4d}~{max(xs) + B:4d}  y {min(ys):4d}~{max(ys) + B:4d}  칸 {len(g):3d}  dx {dx:+5.2f}  dy {dy:+5.2f}  (맞음 {q:.2f})')

if out:
    im = cv2.cvtColor((A[:H] * 0.45).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    for (by, bx), v in cells.items():
        if v is None:
            cv2.rectangle(im, (bx + 2, by + 2), (bx + B - 3, by + B - 3), (110, 110, 110), 1)
        else:
            cx, cy = bx + B // 2, by + B // 2
            cv2.rectangle(im, (bx + 1, by + 1), (bx + B - 2, by + B - 2), (0, 200, 255), 2)
            cv2.arrowedLine(im, (cx, cy), (int(cx + v[0] * 6), int(cy + v[1] * 6)), (0, 0, 255), 2, tipLength=0.4)
    cv2.imwrite(S + 'out/' + out + '.png', im[y0:H:1, :][::2, ::2])
