"""zz.py <real> <ours> x0 y0 x1 y1 [zoom=6] [out] : 두 캡처의 같은 자리를 확대해 위아래로 놓고, 맨 아래에 겹침(실제=빨강, 우리=초록)을 붙인다. 이름은 $SP/phone 기준."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw
S = os.environ['SP'].rstrip('/')
a, b = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = [int(v) for v in sys.argv[3:7]]
z = int(sys.argv[7]) if len(sys.argv) > 7 else 6
out = sys.argv[8] if len(sys.argv) > 8 else 'zz'
A = Image.open(S + '/phone/' + a + '.png').convert('RGB').crop((x0, y0, x1, y1))
B = Image.open(S + '/phone/' + b + '.png').convert('RGB').crop((x0, y0, x1, y1))
ga = np.asarray(A.convert('L')).astype(int); gb = np.asarray(B.convert('L')).astype(int)
ov = np.zeros(ga.shape + (3,), np.uint8)
ov[..., 0] = np.clip(ga, 0, 255); ov[..., 1] = np.clip(gb, 0, 255); ov[..., 2] = np.minimum(ga, gb)
O = Image.fromarray(ov)
W, H = A.size
sheet = Image.new('RGB', (W * z, H * z * 3 + 8), (255, 0, 255))
for i, im in enumerate([A, B, O]):
    sheet.paste(im.resize((W * z, H * z), Image.NEAREST), (0, i * (H * z + 4)))
d = ImageDraw.Draw(sheet)
# 10px 눈금
for i in range(3):
    for x in range(0, W, 10):
        gx = x0 + x
        if gx % 10 == 0 or True:
            d.line([(x * z, i * (H * z + 4)), (x * z, i * (H * z + 4) + 5)], fill=(255, 255, 0))
sheet.save(S + '/out/' + out + '.png')
print(sheet.size)
