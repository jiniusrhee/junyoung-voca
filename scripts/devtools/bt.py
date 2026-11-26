"""bt.py <실제> <우리> [출력접두] [임계=26] [x,y,w,h(css)] [dy(css)] : 블라인드 대조.
두 캡처(phone/<이름>.png, 1080 폭)에서 다른 곳을 덩어리로 묶어 CSS px 상자로 출력하고(큰 것부터),
<접두>_map.png(전체 지도: 실제 | 우리 | 다른 곳 빨강) 와 <접두>_top.png(큰 덩어리 12개를 3배로: 실제 / 우리) 를 만든다.
dy 를 주면 우리 쪽을 그만큼 아래로 민 것과 비교한다(실제 y = 우리 y + dy)."""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys
import numpy as np
import cv2
from PIL import Image, ImageDraw
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
real, ours = sys.argv[1:3]
pre = sys.argv[3] if len(sys.argv) > 3 else 'bt'
thr = int(sys.argv[4]) if len(sys.argv) > 4 else 26
A = np.asarray(Image.open(S + real + '.png').convert('RGB')).astype(np.int16)
B = np.asarray(Image.open(S + ours + '.png').convert('RGB')).astype(np.int16)
H, W = A.shape[:2]
x0, y0, x1, y1 = 0, 0, W, H
if len(sys.argv) > 5 and sys.argv[5] != '-':
    bx = [round(float(v) * 3) for v in sys.argv[5].split(',')]
    x0, y0, x1, y1 = bx[0], bx[1], bx[0] + bx[2], bx[1] + bx[3]
dy = round(float(sys.argv[6]) * 3) if len(sys.argv) > 6 else 0
if dy:
    B = np.roll(B, dy, axis=0)
d = np.abs(A - B).max(axis=2)
m = (d > thr).astype(np.uint8)
m[:y0] = 0; m[y1:] = 0; m[:, :x0] = 0; m[:, x1:] = 0
# 가까운 것끼리 묶기(8 CSS px)
k = cv2.getStructuringElement(cv2.MORPH_RECT, (25, 25))
g = cv2.dilate(m, k)
n, lab, stats, _ = cv2.connectedComponentsWithStats(g, 8)
boxes = []
for i in range(1, n):
    x, y, w, h, _a = stats[i]
    sub = m[y:y + h, x:x + w] * (lab[y:y + h, x:x + w] == i)
    cnt = int(sub.sum())
    if cnt < 30:
        continue
    ys, xs = np.nonzero(sub)
    bx0, bx1, by0, by1 = x + xs.min(), x + xs.max() + 1, y + ys.min(), y + ys.max() + 1
    mean = float(d[by0:by1, bx0:bx1][sub[ys.min():ys.max() + 1, xs.min():xs.max() + 1] > 0].mean())
    boxes.append((cnt, bx0, by0, bx1, by1, mean))
boxes.sort(reverse=True)
tot = int(m.sum())
print(f'{real} vs {ours}: diff {100.0 * tot / ((x1 - x0) * (y1 - y0)):.2f}%  regions {len(boxes)}')
for i, (cnt, bx0, by0, bx1, by1, mean) in enumerate(boxes[:40]):
    print(f'#{i + 1:2d} x {bx0 / 3:6.1f}-{bx1 / 3:6.1f}  y {by0 / 3:6.1f}-{by1 / 3:6.1f}  ({(bx1 - bx0) / 3:5.1f} x {(by1 - by0) / 3:5.1f})  px {cnt:6d}  avg {mean:5.1f}')
# 지도
a8 = A.astype(np.uint8); b8 = B.astype(np.uint8)
ov = ((a8.astype(np.uint16) + b8) // 2).astype(np.uint8)
ov[m > 0] = (255, 0, 0)
sc = 360 / W
def small(arr):
    return Image.fromarray(arr).resize((360, round(H * sc)), Image.LANCZOS)
mp = Image.new('RGB', (360 * 3 + 8, round(H * sc)), (255, 0, 255))
mp.paste(small(a8), (0, 0)); mp.paste(small(b8), (364, 0))
o = small(ov); dr = ImageDraw.Draw(o)
for i, (cnt, bx0, by0, bx1, by1, mean) in enumerate(boxes[:40]):
    dr.rectangle((bx0 * sc - 2, by0 * sc - 2, bx1 * sc + 2, by1 * sc + 2), outline=(255, 255, 0))
    dr.text((bx0 * sc, max(0, by0 * sc - 12)), str(i + 1), fill=(255, 255, 0))
mp.paste(o, (728, 0)); mp.save(S + pre + '_map.png')
# 큰 덩어리 확대
tiles = []
for i, (cnt, bx0, by0, bx1, by1, mean) in enumerate(boxes[:12]):
    p = 18
    cx0, cy0, cx1, cy1 = max(0, bx0 - p), max(0, by0 - p), min(W, bx1 + p), min(H, by1 + p)
    ta = Image.fromarray(a8[cy0:cy1, cx0:cx1]); tb = Image.fromarray(b8[cy0:cy1, cx0:cx1])
    z = min(2.0, 520 / max(1, cx1 - cx0), 300 / max(1, cy1 - cy0)); z = max(z, 0.3)
    sz = (max(1, round((cx1 - cx0) * z)), max(1, round((cy1 - cy0) * z)))
    ta = ta.resize(sz, Image.LANCZOS); tb = tb.resize(sz, Image.LANCZOS)
    t = Image.new('RGB', (sz[0] * 2 + 6, sz[1] + 14), (30, 30, 30))
    t.paste(ta, (0, 14)); t.paste(tb, (sz[0] + 6, 14))
    ImageDraw.Draw(t).text((2, 1), f'#{i + 1} real | ours  x{bx0 / 3:.0f} y{by0 / 3:.0f}', fill=(255, 255, 0))
    tiles.append(t)
if tiles:
    colw = 1060; rows = []; cur = []; cw = 0
    for t in tiles:
        if cur and cw + t.width + 8 > colw:
            rows.append(cur); cur = []; cw = 0
        cur.append(t); cw += t.width + 8
    if cur: rows.append(cur)
    Ht = sum(max(t.height for t in r) + 8 for r in rows)
    out = Image.new('RGB', (colw, Ht), (0, 0, 0)); yy = 0
    for r in rows:
        xx = 0
        for t in r:
            out.paste(t, (xx, yy)); xx += t.width + 8
        yy += max(t.height for t in r) + 8
    out.save(S + pre + '_top.png')
