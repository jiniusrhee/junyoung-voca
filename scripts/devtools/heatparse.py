"""heatparse.py <png> : 연간 학습 칸을 찾아 (블록, 열, 행) 별 색을 출력. 칸 = 카드 바탕과 다른 22~28px 네모."""
import sys, json
import numpy as np, cv2
from PIL import Image
im = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
Y0, Y1 = 880, 1480
reg = im[Y0:Y1]
bg = np.array([0x24, 0x26, 0x29])
m = (np.abs(reg - bg).max(axis=2) > 7).astype(np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(m, 8)
cells = []
for k in range(1, n):
    x, y, w, h, a = st[k]
    if 18 <= w <= 30 and 18 <= h <= 30 and a > 300:
        cx, cy = x + w / 2, y + h / 2 + Y0
        col = reg[int(y + h / 2) - 4:int(y + h / 2) + 5, int(x + w / 2) - 4:int(x + w / 2) + 5].reshape(-1, 3).mean(axis=0)
        cells.append((cx, cy, tuple(int(v) for v in col)))
xs = sorted(set(round(c[0]) for c in cells)); ys = sorted(set(round(c[1]) for c in cells))
def cluster(vals, tol=6):
    out = []
    for v in vals:
        if out and v - out[-1][-1] <= tol: out[-1].append(v)
        else: out.append([v])
    return [sum(g) / len(g) for g in out]
cx = cluster(xs); cy = cluster(ys)
print('cells', len(cells), 'cols', len(cx), 'rows', len(cy))
print('col x', [round(v) for v in cx][:6], '...', [round(v) for v in cx][-3:], 'pitch', round((cx[-1] - cx[0]) / (len(cx) - 1), 2))
print('row y', [round(v) for v in cy])
grid = {}
for (x, y, c) in cells:
    ci = min(range(len(cx)), key=lambda i: abs(cx[i] - x)); ri = min(range(len(cy)), key=lambda i: abs(cy[i] - y))
    grid[(ri, ci)] = c
# 색 종류
from collections import Counter
cnt = Counter((c[0] // 6 * 6, c[1] // 6 * 6, c[2] // 6 * 6) for c in grid.values())
print('colours', cnt.most_common(8))
json.dump({'cx': cx, 'cy': cy, 'cells': [[r, c, *v] for (r, c), v in sorted(grid.items())]}, open(sys.argv[1].replace('.png', '.json'), 'w'))
for ri in range(len(cy)):
    print('%2d ' % ri + ''.join(('#' if grid[(ri, ci)][2] > 200 else '+' if grid[(ri, ci)][2] > 150 else 'o' if grid[(ri, ci)][2] > 100 else '.' if grid[(ri, ci)][2] > 60 else ',') if (ri, ci) in grid else ' ' for ci in range(len(cx))))
