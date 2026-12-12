"""lvbars.py <캡처 이름> <y0> <y1> [--json 파일] : 학습 통계 > 어휘력의 '어휘 레벨별 학습 현황' 막대 30개를 읽는다.
y0~y1 은 막대가 든 세로 구간(넉넉히, 기기 px). 막대의 경계 줄은 두 색이 섞여 있어서(실제 앱은 0.25px 어긋나게 그린다) 색이 섞인 몫까지 더해
높이를 소수로 잰다: [학습한 몫, 학습 전이지만 알 가능성이 높은 몫] (막대 높이에 대한 비). 결과는 progress_facts 의 "levelStats" 에 넣는다.
색: 바탕 #36383b · 알 가능성 #59548e · 학습한 #8d82f5 · 카드 #242629 (2026-12-07, 1.2.441)."""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, json
import numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
n = sys.argv[1]; y0, y1 = int(sys.argv[2]), int(sys.argv[3])
I = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(float)
CARD, TRACK, KNOWN, LEARNED = (np.array(c, float) for c in ((0x24, 0x26, 0x29), (0x36, 0x38, 0x3b), (0x59, 0x54, 0x8e), (0x8d, 0x82, 0xf5)))
X0, X1 = 100, 980
m = np.abs(I[y0:y1, X0:X1] - CARD).max(-1) > 8
ys = np.nonzero(m.sum(1) > 300)[0]
best = (0, 0); s = p = ys[0]
for y in list(ys[1:]) + [10 ** 9]:
    if y != p + 1:
        if p - s > best[1] - best[0]: best = (s, p)
        s = y
    p = y
top, bot = best[0] + y0, best[1] + 1 + y0
cols = (np.abs(I[top:bot, X0:X1] - CARD).max(-1) > 8).sum(0) > (bot - top) * 0.5
bars = []; s = None
for x, v in enumerate(list(cols) + [False]):
    if v and s is None: s = x
    if not v and s is not None:
        if x - s >= 10: bars.append((s + X0, x + X0))
        s = None
assert len(bars) == 30, len(bars)


def cov(col, a, b):
    """색 a → b 로 가는 길에서 얼마나 왔는가 (0~1)"""
    v = b - a
    return np.clip(((col - a) @ v) / (v @ v), 0, 1)


out = []; H = None
for (a, b) in bars:
    col = I[top - 3:bot + 3, (a + b) // 2]
    full = float(cov(col, CARD, TRACK).sum())          # 막대 전체(바탕 · 보라 모두 카드 색에서 멀다)
    tot = float(cov(col, TRACK, KNOWN).sum())           # 알 가능성 + 학습한
    lea = float(cov(col, KNOWN, LEARNED).sum())         # 학습한
    out.append((full, tot, lea))
H = float(np.median([f for f, _, _ in out]))
stats = [[round(l / H, 4), round(max(0.0, t - l) / H, 4)] for _, t, l in out]
print(n, 'bars y', top, bot, 'height %.2f px' % H, 'x', bars[0][0], bars[-1][1], 'widths', sorted(set(b - a for a, b in bars)))
print('learned px', [round(l, 2) for _, _, l in out])
print('known px  ', [round(t - l, 2) for _, t, l in out])
print('sum of learned bars %.3f (x 1236 = %.0f words)' % (sum(s[0] for s in stats), sum(s[0] for s in stats) * 1236))
print(json.dumps(stats))
if '--json' in sys.argv:
    json.dump(stats, open(sys.argv[sys.argv.index('--json') + 1], 'w'))
