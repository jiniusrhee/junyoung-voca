"""stitch.py <출력 이름> <Y0> <Y1> <이름…>: 세로로 조금씩 스크롤하며 찍은 캡처(phone/)를 길게 이어 붙인다. Y0~Y1(기기 px) = 스크롤되는 영역.
출력: phone/<출력>.png (첫 캡처의 위쪽 고정 영역 + 이어 붙인 내용 + 마지막 캡처의 아래 고정 영역은 뺀다), 프레임별 누적 이동."""
import sys
import numpy as np
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
out, Y0, Y1, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [np.asarray(Image.open(S + n + '.png').convert('RGB')).astype(np.int16) for n in names]
offs = [0]
for k in range(1, len(ims)):
    a, b = ims[k - 1], ims[k]; best = None
    for d in range(0, Y1 - Y0 - 200):
        e = np.abs(a[Y0 + d:Y1:4, 60:1020:4] - b[Y0:Y1 - d:4, 60:1020:4]).mean()
        if best is None or e < best[0] - 0.05: best = (e, d)
    offs.append(offs[-1] + best[1])
total = offs[-1] + (Y1 - Y0)
res = np.zeros((total, 1080, 3), np.uint8)
for k, im in enumerate(ims):
    res[offs[k]:offs[k] + (Y1 - Y0)] = im[Y0:Y1]
Image.fromarray(res).save(S + out + '.png'); print(out, res.shape, offs)
