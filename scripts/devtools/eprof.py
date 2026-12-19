"""eprof.py <img> <h|v> <dir> <fixed0> <fixed1> <step> <scan0> <scan1> <r,g,b inside> [tol=10] : 줄마다 '안쪽 색이 시작되는 자리'를 소수 px 로.
h = 줄(y)마다 가로로 훑음, v = 칸(x)마다 세로로 훑음. dir = + (작은 쪽에서 큰 쪽으로 훑어 안쪽을 만남) 또는 - (큰 쪽에서)."""
import sys, os
import numpy as np
from PIL import Image
S = os.environ['SP'].rstrip('/') + '/phone/'
n, k, dr = sys.argv[1:4]
f0, f1, st, s0, s1 = [int(v) for v in sys.argv[4:9]]
ins = np.array([float(v) for v in sys.argv[9].split(',')])
tol = float(sys.argv[10]) if len(sys.argv) > 10 else 10
im = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(float)
out = []
for f in range(f0, f1 + 1, st):
    line = im[f, s0:s1 + 1] if k == 'h' else im[s0:s1 + 1, f]
    if dr == '-': line = line[::-1]
    d = np.abs(line - ins).sum(1)
    hit = np.nonzero(d <= tol)[0]
    if len(hit) == 0 or hit[0] < 2:
        out.append((f, None)); continue
    i = hit[0]
    A = line[i - 2]; p = line[i - 1]
    dv = ins - A
    t = float(np.clip(((p - A) * dv).sum() / max((dv * dv).sum(), 1e-9), 0, 1))
    pos = (s0 + i - t) if dr == '+' else (s1 + 1 - i + t)
    out.append((f, pos))
print(' '.join('%d:%s' % (f, ('%.2f' % p) if p is not None else '-') for f, p in out))
