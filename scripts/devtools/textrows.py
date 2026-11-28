"""textrows.py <이름> [Y오프셋=0] [임계=120]: 긴 캡처에서 글자 · 그림이 있는 줄을 묶어 상자(css)로 — y 는 (줄 + 오프셋)/3"""
import sys
import numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
n = sys.argv[1]; off = int(sys.argv[2]) if len(sys.argv) > 2 else 0; th = int(sys.argv[3]) if len(sys.argv) > 3 else 120
a = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(int)
m = a.max(axis=2) > th
rows = np.where(m.sum(axis=1) > 0)[0]
runs = []; s = rows[0]; p = rows[0]
for v in rows[1:]:
    if v > p + 3: runs.append((s, p + 1)); s = v
    p = v
runs.append((s, p + 1))
for y0, y1 in runs:
    cols = np.where(m[y0:y1].any(axis=0))[0]
    # 가로로 떨어진 덩어리
    parts = []; s = cols[0]; p = cols[0]
    for v in cols[1:]:
        if v > p + 30: parts.append((s, p + 1)); s = v
        p = v
    parts.append((s, p + 1))
    col = a[y0:y1][m[y0:y1]].max(axis=0)
    print('y %7.2f-%7.2f (h %5.2f) | %s | max %02x%02x%02x' % ((y0 + off) / 3, (y1 + off) / 3, (y1 - y0) / 3, '  '.join('%.2f-%.2f' % (x0 / 3, x1 / 3) for x0, x1 in parts), *col))
