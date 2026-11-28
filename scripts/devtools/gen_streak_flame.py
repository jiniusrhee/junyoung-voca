"""gen_streak_flame.py <프레임 폴더>: "N 연속 학습!" 창의 불꽃 윤곽을 60fps 녹화 프레임에서 따서 src/components/streakFlameArt.ts 로 쓴다.

불꽃은 한 가지 색의 단순한 그림이라 윤곽을 그대로 딴다(캐릭터 · 로고가 아니다).
- 꺼진 불꽃(f01404)과, 불이 붙은 뒤 0.4초 주기로 일렁이는 한 바퀴(f01560 부터 3프레임씩 8장)를 딴다.
- 프레임마다 윤곽을 바닥 한가운데에서 시작해 같은 수의 점으로 고르게 다시 찍는다 → CSS `d: path()` 로 서로 이어 움직일 수 있다.
좌표: 화면 CSS px 에서 상자 왼쪽 위 (130, 238) 를 뺀 값. 상자 100 x 122.
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import os, sys
import numpy as np
import cv2
from PIL import Image

D = sys.argv[1]
OX, OY, BW, BH = 130, 238, 100, 122      # css
K = 3                                     # 마스크 확대
NB, NC = 72, 32                           # 몸통 · 속 방울의 점 수


def load(n):
    return np.asarray(Image.open(os.path.join(D, f'f{n:05d}.png')).convert('RGB')).astype(int)


def contour(mask, n):
    m = cv2.resize(mask.astype(np.float32), None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
    m = (cv2.GaussianBlur(m, (0, 0), K * 0.6) >= 0.5).astype(np.uint8)
    cnt, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
    big = 1 + int(np.argmax(st[1:, 4]))
    cs, _ = cv2.findContours((lab == big).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea).reshape(-1, 2).astype(float)
    c = (c + 0.5) / K / 3.0               # 영역 안의 css px
    # 시계 방향으로
    if cv2.contourArea(c.astype(np.float32), True) < 0: c = c[::-1]
    # 시작점: 가장 아래, 그중 가로 가운데
    yb = c[:, 1].max(); idx = np.where(c[:, 1] > yb - 0.2)[0]
    xm = c[idx, 0].mean(); s = idx[np.argmin(np.abs(c[idx, 0] - xm))]
    c = np.roll(c, -s, axis=0)
    seg = np.hypot(*np.diff(np.vstack([c, c[:1]]), axis=0).T); cum = np.concatenate([[0], np.cumsum(seg)])
    t = np.linspace(0, cum[-1], n, endpoint=False)
    ext = np.vstack([c, c[:1]])
    return np.stack([np.interp(t, cum, ext[:, 0]), np.interp(t, cum, ext[:, 1])], axis=1)


def shapes(n, lit):
    im = load(n)
    x0, y0, x1, y1 = OX * 3, OY * 3, (OX + BW) * 3, (OY + BH) * 3
    reg = im[y0:y1, x0:x1]; R, G, B = reg[..., 0], reg[..., 1], reg[..., 2]
    if lit:
        body = (R > 185) & (G > 150)
        core = (R > 240) & (G > 232) & (B > 100)
    else:
        body = (R > 150) & (G > 160) & (B > 170)
        core = (R > 242) & (G > 242) & (B > 242)
    return contour(body, NB), contour(core, NC)


def path(p):
    f = lambda v: (f'{v:.1f}'.rstrip('0').rstrip('.')) or '0'
    return 'M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in p) + 'Z'


ub, uc = shapes(1404, False)
frames = [shapes(n, True) for n in range(1560, 1584, 3)]
for i, (b, c) in enumerate(frames):
    print(i, 'body x %.1f..%.1f y %.1f..%.1f' % (b[:, 0].min(), b[:, 0].max(), b[:, 1].min(), b[:, 1].max()), 'core x %.1f..%.1f y %.1f..%.1f' % (c[:, 0].min(), c[:, 0].max(), c[:, 1].min(), c[:, 1].max()))
print('unlit body x %.1f..%.1f y %.1f..%.1f' % (ub[:, 0].min(), ub[:, 0].max(), ub[:, 1].min(), ub[:, 1].max()), 'core x %.1f..%.1f y %.1f..%.1f' % (uc[:, 0].min(), uc[:, 0].max(), uc[:, 1].min(), uc[:, 1].max()))
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ts = ['// 만든 파일 — 고치려면 scripts/devtools/gen_streak_flame.py 를 고쳐 다시 돌린다.',
      '// "N 연속 학습!" 창의 불꽃 윤곽(플립 60fps 녹화 2026-11-28). 상자 100 x 122 (화면 x 130, y 238 에서 시작).',
      '// 꺼진 모양 하나 + 불이 붙은 뒤 0.4초 주기로 일렁이는 여덟 모양. 모두 점 수가 같아 서로 이어 움직일 수 있다.',
      f"export const FLAME_UNLIT = {{ body: '{path(ub)}', core: '{path(uc)}' }};",
      'export const FLAME_LIT: { body: string; core: string }[] = [']
for b, c in frames:
    ts.append(f"  {{ body: '{path(b)}', core: '{path(c)}' }},")
ts.append('];')
open(os.path.join(root, 'src', 'components', 'streakFlameArt.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(ts) + '\n')
print('written', sum(len(s) for s in ts), 'chars')
