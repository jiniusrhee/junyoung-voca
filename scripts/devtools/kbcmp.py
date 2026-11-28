"""kbcmp.py <실제> <우리>: 자판 글자(흰색)의 낱자 상자를 양쪽에서 뽑아 기기 px 차이를 보여 준다"""
import sys, numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
def blobs(n, box):
    a = np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(int)
    x, y, w, h = [round(v * 3) for v in box]
    m = a[y:y + h, x:x + w].min(axis=2) > 170
    cols = m.any(axis=0); res = []; s = None
    for i, v in enumerate(list(cols) + [False]):
        if v and s is None: s = i
        if not v and s is not None:
            ys = np.nonzero(m[:, s:i].any(axis=1))[0]
            res.append((x + s, x + i, y + ys.min(), y + ys.max() + 1)); s = None
    # 가까운 덩어리(틈 <= 4px)는 한 글자로
    out = []
    for b in res:
        if out and b[0] - out[-1][1] <= 4: out[-1] = (out[-1][0], b[1], min(out[-1][2], b[2]), max(out[-1][3], b[3]))
        else: out.append(b)
    return out
rows = {'qwertyuiop': (2, 672, 356, 46), 'asdfghjkl': (20, 722, 320, 44), 'zxcvbnm': (50, 770, 262, 40)}
for letters, box in rows.items():
    r = blobs(sys.argv[1], box); o = blobs(sys.argv[2], box)
    if len(r) != len(letters) or len(o) != len(letters): print(letters, len(r), len(o), r, o); continue
    for ch, a, b in zip(letters, r, o):
        d = tuple(a[k] - b[k] for k in range(4))
        print('%s real x %d..%d y %d..%d  ours-real: x0 %+d x1 %+d y0 %+d y1 %+d%s' % (ch, a[0], a[1], a[2], a[3], -d[0], -d[1], -d[2], -d[3], '' if d == (0, 0, 0, 0) else '   <<'))
