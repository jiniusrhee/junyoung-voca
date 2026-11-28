"""rows.py <이름> x,y,w,h(기기 px) [임계=170] : 영역 안 밝은 글자의 줄별 상자(css) — 글자 크기 · 줄 간격 대조용"""
import sys
import numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
n = sys.argv[1]; x, y, w, h = [int(v) for v in sys.argv[2].split(',')]; th = int(sys.argv[3]) if len(sys.argv) > 3 else 170
im = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(int)[y:y + h, x:x + w]
m = (im.min(axis=2) > th) | ((im[..., 1] > 180) & (im[..., 0] < 120))   # 흰 글자 + 초록 강조
r = np.where(m.sum(axis=1) > 0)[0]
if len(r) == 0: print(n, 'none'); sys.exit()
runs = []; s = r[0]; p = r[0]
for v in r[1:]:
    if v > p + 2: runs.append((s, p + 1)); s = v
    p = v
runs.append((s, p + 1))
out = []
for a, b in runs:
    if b - a < 12: continue
    c = np.where(m[a:b].sum(axis=0) > 0)[0]
    out.append('y %.2f-%.2f (h %.2f) x %.2f-%.2f' % ((y + a) / 3, (y + b) / 3, (b - a) / 3, (x + c.min()) / 3, (x + c.max() + 1) / 3))
print(n, ' | '.join(out))
