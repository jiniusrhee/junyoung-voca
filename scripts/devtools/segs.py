"""segs.py <프레임 폴더> [임계=0.4] [틈=8] [x,y,w,h(540폭 기준)] : 프레임 사이 변화가 있는 구간(60fps 프레임 번호 · 초)"""
import sys, os, glob
import numpy as np
from PIL import Image
d = sys.argv[1]; th = float(sys.argv[2]) if len(sys.argv) > 2 else 0.4; gap = int(sys.argv[3]) if len(sys.argv) > 3 else 8
box = tuple(int(v) for v in sys.argv[4].split(',')) if len(sys.argv) > 4 else None
fs = sorted(glob.glob(os.path.join(d, 'f*.jpg')) + glob.glob(os.path.join(d, 'f*.png')))
prev = None; ds = []
for f in fs:
    im = Image.open(f).convert('L')
    if box: im = im.crop((box[0], box[1], box[0] + box[2], box[1] + box[3]))
    else: im = im.resize((135, 330))
    a = np.asarray(im, dtype=np.int16)
    ds.append(0 if prev is None else float(np.abs(a - prev).mean())); prev = a
seg = []; s = None; last = None
for i, v in enumerate(ds):
    if v > th:
        if s is None: s = i
        last = i
    elif s is not None and i - last > gap:
        seg.append((s, last)); s = None
if s is not None: seg.append((s, last))
for a, b in seg:
    print(f'{a + 1:5d}-{b + 1:5d}  {a / 60:6.2f}s-{b / 60:6.2f}s  len {(b - a + 1) / 60:5.2f}s  peak {max(ds[a:b + 1]):.1f}')
