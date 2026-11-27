"""fontfit.py "<text>" <font.ttf> <css px size> : PIL(FreeType)로 그려 낱자(가로로 떨어진 덩어리)별 상자를 CSS px 로. 실제 캡처의 ink.py 결과와 견준다."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
text, path, size = sys.argv[1], sys.argv[2], float(sys.argv[3])
f = ImageFont.truetype(path, round(size * 3))
im = Image.new('L', (int(len(text) * size * 3.2) + 60, int(size * 3 * 2) + 20), 0)
ImageDraw.Draw(im).text((20, 10), text, font=f, fill=255)
a = np.asarray(im) > 110
cols = a.any(axis=0); xs = np.nonzero(cols)[0]
runs = []; s = xs[0]; p = xs[0]
for v in xs[1:]:
    if v != p + 1: runs.append((s, p)); s = v
    p = v
runs.append((s, p))
x0 = runs[0][0]
ys = np.nonzero(a.any(axis=1))[0]
print(f'{path.split("/")[-1]} @{size}px  total w {(runs[-1][1] + 1 - x0) / 3:.2f}  h {(ys.max() + 1 - ys.min()) / 3:.2f}')
for (s, e) in runs:
    r = np.nonzero(a[:, s:e + 1].any(axis=1))[0]
    print(f'   x {(s - x0) / 3:6.2f}..{(e + 1 - x0) / 3:6.2f} (w {(e + 1 - s) / 3:5.2f})  y {(r.min() - ys.min()) / 3:5.2f}..{(r.max() + 1 - ys.min()) / 3:5.2f} (h {(r.max() + 1 - r.min()) / 3:5.2f})')
