"""edge.py <real> <ours> <spec>... : 두 캡처에서 곧은 경계의 자리를 소수 px 로 잰다(가장자리 픽셀의 섞인 값으로).
spec = h:y:x0:x1 (가로로 훑음) 또는 v:x:y0:y1 (세로로 훑음). 훑는 줄의 처음 · 끝 픽셀을 두 색으로 본다. 이름은 $SP/phone 기준.
출력은 '처음 색이 끝나는 자리'(= 경계의 좌표, 픽셀 왼쪽/위 끝 기준)."""
import sys, os
import numpy as np
from PIL import Image
S = os.environ['SP'].rstrip('/') + '/phone/'
ims = [np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(float) for n in sys.argv[1:3]]
for spec in sys.argv[3:]:
    k, a, b, c = spec.split(':')[:4]
    a, b, c = int(a), int(b), int(c)
    res = []
    for im in ims:
        line = im[a, b:c + 1] if k == 'h' else im[b:c + 1, a]
        A, B = line[0], line[-1]
        d = B - A
        if (d * d).sum() < 1:
            res.append(None); continue
        t = np.clip(((line - A) * d).sum(1) / (d * d).sum(), 0, 1)
        res.append((b + (1 - t).sum(), tuple(int(v) for v in A), tuple(int(v) for v in B)))
    f = lambda r: '%.2f %s>%s' % r if r else '-'
    dd = ' d %+.2f' % (res[1][0] - res[0][0]) if res[0] and res[1] else ''
    print('%-18s' % spec, f(res[0]), '|', f(res[1]), dd)
