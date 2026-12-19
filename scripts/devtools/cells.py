"""cells.py <real> <ours> x0 y0 x1 y1 [skip: x0,y0,x1,y1 ...] : 다른 픽셀(색 차 > 40)을 24px 칸으로 모아 이웃한 칸끼리 묶은 덩어리를 큰 것부터 찍는다. skip 영역은 뺀다."""
import os, sys, numpy as np
from PIL import Image
S = os.environ['SP'] + '/phone/'
a, b = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = [int(v) for v in sys.argv[3:7]]
skips = [tuple(int(v) for v in s.split(',')) for s in sys.argv[7:]]
A = np.asarray(Image.open(S + a + '.png').convert('RGB')).astype(int)[y0:y1, x0:x1]
B = np.asarray(Image.open(S + b + '.png').convert('RGB')).astype(int)[y0:y1, x0:x1]
d = np.abs(A - B).max(2) > 40
for sx0, sy0, sx1, sy1 in skips:
    d[max(0, sy0 - y0):max(0, sy1 - y0), max(0, sx0 - x0):max(0, sx1 - x0)] = False
g = 24
H, W = d.shape
gh, gw = (H + g - 1) // g, (W + g - 1) // g
cnt = np.zeros((gh, gw), int)
for j in range(gh):
    for i in range(gw):
        cnt[j, i] = d[j * g:(j + 1) * g, i * g:(i + 1) * g].sum()
on = cnt >= 4
seen = np.zeros_like(on); blobs = []
for j in range(gh):
    for i in range(gw):
        if on[j, i] and not seen[j, i]:
            st = [(j, i)]; seen[j, i] = True; cells = []
            while st:
                y, x = st.pop(); cells.append((y, x))
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        yy, xx = y + dy, x + dx
                        if 0 <= yy < gh and 0 <= xx < gw and on[yy, xx] and not seen[yy, xx]:
                            seen[yy, xx] = True; st.append((yy, xx))
            ys = [c[0] for c in cells]; xs = [c[1] for c in cells]
            sub = d[min(ys) * g:(max(ys) + 1) * g, min(xs) * g:(max(xs) + 1) * g]
            py, px = np.nonzero(sub)
            blobs.append((int(sub.sum()), x0 + min(xs) * g + px.min(), y0 + min(ys) * g + py.min(), x0 + min(xs) * g + px.max(), y0 + min(ys) * g + py.max()))
blobs.sort(reverse=True)
print('다른 픽셀', int(d.sum()), '덩어리', len(blobs))
for n, bx0, by0, bx1, by1 in blobs[:int(os.environ.get('TOP', '25'))]:
    print('  %5d px  x %d..%d  y %d..%d' % (n, bx0, bx1, by0, by1))
