"""vl1.py: 실제 음성 모드 녹화(fin/rvoice)의 프레임마다 상태를 뽑는다: 원 색 · 글자 밝기 · 가운데 그림"""
import sys, glob, numpy as np
from PIL import Image
D = sys.argv[1]
fs = sorted(glob.glob(D + '/f*.png'))
prev = None
out = []
for i, f in enumerate(fs):
    a = np.asarray(Image.open(f).convert('RGB')).astype(int)
    c = a[485, 540 - 110]            # 원 안(그림 바깥)
    txt = a[562:592, 465:615]        # '듣고 있어요' 자리
    tmax = int(txt.min(axis=2).max())  # 가장 흰 픽셀의 최소 채널
    barc = a[840, 100]               # 아래 막대
    out.append((i, tuple(c), tmax, tuple(barc)))
last = None
for i, c, t, b in out:
    key = (c, t // 6, b)
    if key != last:
        print(i, '%.3f' % (i / 60), 'circle %02x%02x%02x' % c, 'txt', t, 'bar %02x%02x%02x' % b)
        last = key
