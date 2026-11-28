"""gen_streak_digits.py [미리보기 png]: "N 연속 학습!" 창의 큰 숫자(0~9)를 직접 그려 src/components/streakDigits.ts 로 쓴다.

실제 앱의 숫자는 둥글고 아주 굵은 전용 글꼴이다(재배포 조건이 분명하지 않아 글꼴 파일은 쓰지 않는다).
여기서는 숫자마다 뼈대(가운데 선)를 직접 정하고, 굵기 21(글자 높이 100 기준)로 칠한 뒤 모서리를 둥글려 윤곽을 딴다.
좌표: 글자 높이 100, 위가 0. 직선 획은 끝이 반듯한 네모로, 굽은 획은 굵은 선으로 그린 다음 흐림 → 문턱값으로 모서리를 둥글린다.
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import math, os, sys
import numpy as np
import cv2

K = 8            # 1 단위 = 8 px
T = 21           # 획 굵기
PAD = 12         # 둘레 여백(단위)
ROUND = 3.0      # 모서리 둥글림(흐림 시그마, 단위)


def arc(cx, cy, rx, ry, a0, a1, n=64):
    """타원 호: 각도는 도(0 = 오른쪽, 90 = 아래 — 화면 좌표), a0 → a1"""
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


# 숫자마다: 너비, 획 목록. 획 = ('line', p0, p1) 끝이 반듯한 직선 | ('poly', [점…]) 굵은 선(끝 · 꺾임이 둥글다)
D = {
    '0': (77, [('poly', arc(38.5, 50, 28, 39.5, 0, 360, 96))]),
    '1': (47, [('line', (31, 10.5), (31, 100)), ('line', (31.5, 10.5), (9, 27))]),
    '2': (74, [('poly', arc(36, 34, 23.5, 23.5, 195, 392, 48) + [(13, 89.5)]), ('line', (13, 89.5), (66, 89.5))]),
    '3': (71, [('poly', arc(34, 30.5, 21, 20, 205, 450, 48)), ('poly', arc(34, 68, 23.5, 21.5, 270, 508, 48))]),
    '4': (78, [('line', (15.5, 2), (11.5, 66)), ('line', (2, 66.5), (78, 63.5)), ('line', (53, 1), (53, 99))]),
    '5': (73, [('line', (66, 10.5), (17, 10.5)), ('line', (20, 4), (16.5, 50)), ('poly', arc(35, 65, 25.5, 24.5, 232, 500, 56))]),
    '6': (76, [('poly', arc(41, 52, 30.5, 41.5, 318, 150, 64)), ('poly', arc(38, 67.5, 27.5, 22, 0, 360, 80))]),
    '7': (70, [('line', (2, 11), (62, 11)), ('line', (62, 5), (21, 97))]),
    '8': (72, [('poly', arc(36, 30, 19.5, 19.5, 0, 360, 72)), ('poly', arc(36, 68.5, 25.5, 21, 0, 360, 80))]),
    '9': (76, [('poly', arc(38, 32.5, 27.5, 22, 0, 360, 80)), ('poly', arc(35, 48, 30.5, 41.5, 138, -30, 64))]),
}


def render(strokes, w):
    W, H = (w + PAD * 2) * K, (100 + PAD * 2) * K
    m = np.zeros((H, W), np.uint8)
    P = lambda p: (int(round((p[0] + PAD) * K)), int(round((p[1] + PAD) * K)))
    for s in strokes:
        if s[0] == 'line':
            (x0, y0), (x1, y1) = s[1], s[2]
            dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy); nx, ny = -dy / L * T / 2, dx / L * T / 2
            quad = np.array([P((x0 + nx, y0 + ny)), P((x1 + nx, y1 + ny)), P((x1 - nx, y1 - ny)), P((x0 - nx, y0 - ny))], np.int32)
            cv2.fillPoly(m, [quad], 255, lineType=cv2.LINE_AA)
        else:
            pts = np.array([P(p) for p in s[1]], np.int32)
            cv2.polylines(m, [pts], False, 255, thickness=T * K, lineType=cv2.LINE_AA)
    # 글자 상자 밖으로 나간 획 끝(4 · 7 의 넘친 부분)을 잘라 반듯하게
    m[: PAD * K] = 0; m[(100 + PAD) * K:] = 0; m[:, : PAD * K] = 0; m[:, (w + PAD) * K:] = 0
    b = cv2.GaussianBlur(m, (0, 0), ROUND * K)
    return (b >= 128).astype(np.uint8)


def f(v):
    s = f'{v:.1f}'.rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'


def outline(m):
    cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    parts = []
    for c in cs:
        if cv2.contourArea(c) < K * K * 4: continue
        p = cv2.approxPolyDP(c, 0.22 * K, True).reshape(-1, 2).astype(float)
        p = (p + 0.5) / K - PAD
        parts.append('M' + 'L'.join(f'{f(x)} {f(y)}' for x, y in p) + 'Z')
    return ''.join(parts)


out = {}
prev = []
for ch, (w, strokes) in D.items():
    m = render(strokes, w)
    ys, xs = np.nonzero(m)
    out[ch] = (w, outline(m), (xs.min() / K - PAD, (xs.max() + 1) / K - PAD, ys.min() / K - PAD, (ys.max() + 1) / K - PAD))
    prev.append(m)

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ts = ['// 만든 파일 — 고치려면 scripts/devtools/gen_streak_digits.py 를 고쳐 다시 돌린다.',
      '// "N 연속 학습!" 창의 큰 숫자: 직접 그린 둥글고 굵은 숫자(글자 높이 100 기준의 윤곽, evenodd).',
      'export const STREAK_DIGITS: Record<string, { w: number; d: string }> = {']
for ch, (w, d, ink) in out.items():
    ts.append(f"  '{ch}': {{ w: {w}, d: '{d}' }},")
    print(ch, 'w', w, 'ink x %.1f..%.1f y %.1f..%.1f' % ink, 'chars', len(d))
ts.append('};')
open(os.path.join(root, 'src', 'components', 'streakDigits.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(ts) + '\n')
if len(sys.argv) > 1:
    hh = prev[0].shape[0]
    row = np.concatenate([np.pad(m, ((0, 0), (0, 0))) for m in prev], axis=1) * 255
    cv2.imwrite(sys.argv[1], cv2.resize(row, (row.shape[1] // 4, hh // 4), interpolation=cv2.INTER_AREA))
    print('preview', sys.argv[1])
