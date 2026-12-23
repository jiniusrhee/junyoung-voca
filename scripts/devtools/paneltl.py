# paneltl.py <프레임 폴더> <a> <b> : 어휘 퀴즈의 '자판 ↔ 정답 패널' 전환 · 치는 동안 말풍선의 튐을 프레임마다.
#   자판(도구줄) 위 끝 · 패널 위 끝 · 보라 말풍선의 위 끝(소수 px — 가장자리 픽셀의 섞인 값으로) · '^' 단추의 위아래.
#   폴더 = f_NNNN.png + pts.txt (quiz-answer-rec.sh). 자리는 1080 x 2636 기기 px.
import sys, numpy as np
from PIL import Image
d = sys.argv[1]; a = int(sys.argv[2]); b = int(sys.argv[3])
pts = [float(l) for l in open(f'{d}/pts.txt')]
P = np.array([37, 38, 39]); F = np.array([110, 101, 224.])
for n in range(a, b + 1):
    try: A = np.asarray(Image.open(f'{d}/f_{n:04d}.png').convert('RGB')).astype(int)
    except FileNotFoundError: continue
    H = A.shape[0]
    def dark_top(x):
        m = A[1700:H, x].max(1) < 75
        for y in np.where(m)[0]:
            if m[y:y + 6].all(): return 1700 + int(y)
        return 0
    def panel_top(x):
        m = np.abs(A[:, x] - P).max(1) <= 4; y = H - 40
        if not m[y]: return 0
        while y > 1700 and (m[y - 1] or m[y - 2] or m[y - 3]): y -= 1
        return y
    kt = float(np.median([dark_top(x) for x in (10, 14, 18, 22)])); pt = float(np.median([panel_top(x) for x in (10, 14, 18, 22)]))
    tops = []
    for x in range(440, 641, 10):
        col = A[1700:2100, x].astype(float); ys = np.where(np.abs(col - F).max(1) <= 10)[0]
        if len(ys) < 40: continue
        y0 = ys[0]; bg = col[y0 - 3]; c = np.dot(col[y0 - 1] - bg, F - bg) / max(np.dot(F - bg, F - bg), 1)
        tops.append(1700 + y0 - np.clip(c, 0, 1))
    bt = round(float(np.median(tops)), 2) if tops else None
    c = A[1700:int(pt) if pt else H, 1000]; ys = np.where(np.abs(c - P).max(1) <= 5)[0]
    mb = (1700 + int(ys[0]), 1700 + int(ys[-1])) if len(ys) > 8 else None
    print(n, f'{pts[n]:.4f}', 'keys', kt, 'panel', pt, 'bubble', bt, 'more', mb)
