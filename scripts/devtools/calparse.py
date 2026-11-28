"""calparse.py : 연속 학습 달력 캡처(rec/cal_00..17.png, 2026-11 부터 거꾸로)에서 날짜별 표시를 읽는다 → rec/cal_marks.json
T 금화(목표 달성) · S 별 금화 · R 복구(띠 안의 숫자) · 없음"""
import json, datetime, calendar
import numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/rec/'
XS = [124, 262, 400, 537, 675, 813, 953]
Y0, DY = 1048, 130.3
def feat(im, cx, cy):
    p = im[int(cy) - 34:int(cy) + 35, cx - 34:cx + 35].reshape(-1, 3).astype(int)
    r, g, b = p[:, 0], p[:, 1], p[:, 2]
    gold = ((r > 200) & (g > 150) & (b < 90)).mean()
    white = ((r > 225) & (g > 225) & (b > 215)).mean()
    pink = ((r > 200) & (g < 170) & (b > 150)).mean()
    blue = ((b > 200) & (r < 170)).mean()
    band = ((abs(r - 0x40) < 14) & (abs(g - 0x3d) < 14) & (abs(b - 0x26) < 14)).mean()
    return gold, white, pink, blue, band
out = {}; dbg = []
y, m = 2026, 11
for i in range(18):
    im = np.asarray(Image.open(S + 'cal_%02d.png' % i).convert('RGB'))
    first_wd = (datetime.date(y, m, 1).weekday() + 1) % 7   # 일=0
    nd = calendar.monthrange(y, m)[1]
    for d in range(1, nd + 1):
        k = first_wd + d - 1
        cx, cy = XS[k % 7], Y0 + DY * (k // 7)
        gold, white, pink, blue, band = feat(im, cx, cy)
        date = '%04d-%02d-%02d' % (y, m, d)
        if gold > 0.25:
            mark = 'S' if (pink + blue) > 0.03 else 'T'
        elif band > 0.35:
            mark = 'R'
        else:
            mark = ''
        if mark: out[date] = mark
        dbg.append((date, mark, round(gold, 2), round(white, 2), round(pink, 3), round(blue, 3), round(band, 2)))
    m -= 1
    if m == 0: y, m = y - 1, 12
json.dump(out, open(S + 'cal_marks.json', 'w'))
from collections import Counter
print(Counter(out.values()), 'first', min(out), 'last', max(out))
for d in dbg:
    if d[0] in ('2026-11-13', '2026-11-14', '2026-11-27', '2026-11-28', '2026-08-01', '2026-07-27', '2025-11-28', '2025-09-11', '2025-06-17', '2025-08-09', '2025-08-08', '2026-10-30'): print(d)
print('R days', [k for k, v in out.items() if v == 'R'])
