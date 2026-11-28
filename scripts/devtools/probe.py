"""probe.py <이름> <Y오프셋> v:<x> [y0 y1] | h:<y> [x0 x1] … : 세로줄 · 가로줄에서 색이 바뀌는 자리(css, 긴 캡처는 오프셋을 더한다)"""
import sys
import numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
n = sys.argv[1]; off = int(sys.argv[2])
a = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(int)
hx = lambda p: '%02x%02x%02x' % tuple(int(v) for v in p)
for arg in sys.argv[3:]:
    kind, rest = arg.split(':'); v = rest.split(',')
    c = int(float(v[0]) * 3)
    if kind == 'v':
        y0 = int(float(v[1]) * 3) - off if len(v) > 1 else 0; y1 = int(float(v[2]) * 3) - off if len(v) > 2 else a.shape[0]
        y0 = max(0, y0); y1 = min(a.shape[0], y1)
        line = a[y0:y1, c]; out = []; s = 0
        for i in range(1, len(line)):
            if np.abs(line[i] - line[i - 1]).sum() > 12:
                out.append('%.2f %s' % ((y0 + s + off) / 3, hx(line[s]))); s = i
        out.append('%.2f %s' % ((y0 + s + off) / 3, hx(line[s])))
        print('v x=%s:' % v[0], ' | '.join(out[:70]))
    else:
        yy = int(float(v[0]) * 3) - off
        x0 = int(float(v[1]) * 3) if len(v) > 1 else 0; x1 = int(float(v[2]) * 3) if len(v) > 2 else 1080
        line = a[yy, x0:x1]; out = []; s = 0
        for i in range(1, len(line)):
            if np.abs(line[i] - line[i - 1]).sum() > 12:
                out.append('%.2f %s' % ((x0 + s) / 3, hx(line[s]))); s = i
        out.append('%.2f %s' % ((x0 + s) / 3, hx(line[s])))
        print('h y=%s:' % v[0], ' | '.join(out[:70]))
