# answertl.py <프레임 폴더> [t0 프레임] [앞 프레임 수=1] [뒤 프레임 수=90]
#   어휘 퀴즈에서 답한 순간을 프레임마다: 카드의 네 끝(테) · 옛 배지 위 끝 · 새 탭 위 끝 · 도장의 넓이와 상자 · 카드 위/아래 칸의 색.
#   폴더 = f_NNNN.png + pts.txt (quiz-answer-rec.sh 가 만든다. 실제 앱 녹화도 같은 꼴로 뽑아 넣으면 된다).
#   t0 를 주지 않으면 카드 안의 초록 글자가 처음 늘어난 프레임(= 답한 프레임)을 찾는다. 바뀐 줄만 찍는다.
#   자리는 1080 폭 기기 px. 카드의 글 · 높이가 다르면 탭 · 배지를 읽는 x(860 · 150)와 색을 읽는 자리를 고쳐 쓸 것.
import sys, os, numpy as np
from PIL import Image
d = sys.argv[1]
pts = [float(l) for l in open(f'{d}/pts.txt')]
def load(n): return np.asarray(Image.open(f'{d}/f_{n:04d}.png').convert('RGB')).astype(int)
def green_text(A):
    card = A[650:1450, 60:1020]
    return int(((card[..., 1] > 150) & (card[..., 0] < 140) & (card[..., 2] < 140)).sum())
if len(sys.argv) > 2 and sys.argv[2] != '-':
    t0 = int(sys.argv[2])
else:
    base = None; t0 = None
    for n in range(0, len(pts)):
        if not os.path.exists(f'{d}/f_{n:04d}.png'): continue
        g = green_text(load(n))
        if base is None: base = g
        if g > base + 2000: t0 = n; break
    if t0 is None: sys.exit('답한 프레임을 찾지 못함')
pre = int(sys.argv[3]) if len(sys.argv) > 3 else 1
post = int(sys.argv[4]) if len(sys.argv) > 4 else 90
def first(col, pred, y0, y1):
    for y in range(y0, y1):
        if pred(col[y]): return y
    return None
dark = lambda p: p.max() < 60
blue = lambda p: p[2] > 185 and p[0] < 150 and p[1] < 160
teal = lambda p: abs(p[0] - 40) < 14 and abs(p[1] - 128) < 14 and abs(p[2] - 144) < 16
print('t0 =', t0, f'({pts[t0]:.3f}s)')
prev = None
for n in range(t0 - pre, min(t0 + post, len(pts) - 1) + 1):
    if not os.path.exists(f'{d}/f_{n:04d}.png'): continue
    A = load(n)
    ct = first(A[:, 540], dark, 500, 800); cb = first(A[:, 540], lambda p: not dark(p), 1300, 1700)
    xs = np.where(A[900].max(1) < 60)[0]; cl, cr = (int(xs[0]), int(xs[-1])) if len(xs) else (None, None)
    ob = first(A[:, 860], blue, 520, 700); nb = first(A[:, 860], teal, 520, 700)
    g = (np.abs(A[480:760, 0:420, 0] - 91) < 30) & (np.abs(A[480:760, 0:420, 1] - 196) < 30) & (np.abs(A[480:760, 0:420, 2] - 67) < 30)
    ys, gx = np.where(g)
    chk = f'{int(g.sum())} x {gx.min()}~{gx.max()} y {480 + ys.min()}~{480 + ys.max()}' if g.sum() > 30 else '-'
    top = tuple(int(v) for v in np.median(A[760:800, 48:58].reshape(-1, 3), 0))
    bot = tuple(int(v) for v in np.median(A[1400:1440, 48:58].reshape(-1, 3), 0))
    key = (ct, cb, cl, cr, ob, nb, chk, top, bot)
    if key != prev:
        print(n, f'{pts[n] - pts[t0]:+.3f}', 'card', ct, cb, cl, cr, '| old', ob, '| new', nb, '| stamp', chk, '| top', top, 'bottom', bot)
    prev = key
