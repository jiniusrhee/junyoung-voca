"""vl2.py <frames dir> <base frame> <f0> <f1> [step]: 듣는 동안 마이크 둘레의 어두워짐 α(r) 을 프레임별로. 반지름은 CSS px."""
import sys, numpy as np
from PIL import Image
D = sys.argv[1]; base = int(sys.argv[2]); f0 = int(sys.argv[3]); f1 = int(sys.argv[4]); step = int(sys.argv[5]) if len(sys.argv) > 5 else 1
cx, cy = 540.0, 485.0
ld = lambda i: np.asarray(Image.open(D + '/f%05d.png' % (i + 1)).convert('RGB')).astype(float)
B = ld(base)
angs = np.radians(list(range(22, 62, 2)) + list(range(118, 158, 2)))
rs = np.arange(56, 126, 1 / 3)
xs = (cx + np.outer(rs * 3, np.cos(angs))).round().astype(int); ys = (cy - np.outer(rs * 3, np.sin(angs))).round().astype(int)
ok = (ys >= 0) & (ys < B.shape[0]) & (xs >= 0) & (xs < 1080)
xs = np.clip(xs, 0, 1079); ys = np.clip(ys, 0, B.shape[0] - 1)
ov = np.array([37, 38, 39.0])
bb = B[ys, xs]
for i in range(f0, f1 + 1, step):
    A = ld(i)[ys, xs]
    den = (bb - ov); num = (bb - A)
    al = (num * den).sum(axis=2) / np.maximum((den * den).sum(axis=2), 1)
    al = np.where(ok, al, np.nan)
    prof = np.nanmedian(al, axis=1)
    # 가장자리: α 가 뚝 떨어지는 반지름들
    d = np.diff(prof)
    edges = [(round(float(rs[k]), 1), round(float(prof[k - 2]), 2), round(float(prof[min(k + 3, len(prof) - 1)]), 2)) for k in range(3, len(d) - 3) if d[k] < -0.03 and d[k] == d[max(0, k - 4):k + 5].min()]
    peak = round(float(np.nanmax(prof)), 2); rp = round(float(rs[int(np.nanargmax(prof))]), 1)
    print(i, '%.3f' % (i / 60), 'a@58 %.2f a@70 %.2f a@76 %.2f a@90 %.2f a@104 %.2f' % tuple(prof[[int((r - 56) * 3) for r in (58, 70, 76, 90, 104)]]), 'peak', peak, '@', rp, 'edges', edges)
