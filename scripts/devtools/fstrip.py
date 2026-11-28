"""fstrip.py <프레임 폴더> <출력 png> <시작> <끝> <간격> [x,y,w,h | -] [칸 폭=180] [줄당 칸=10]  — 프레임 조각을 이어 붙임(번호 표시)"""
import sys, os
from PIL import Image, ImageDraw
d, out, a, b, st = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
box = None if len(sys.argv) < 7 or sys.argv[6] == '-' else tuple(int(v) for v in sys.argv[6].split(','))
cw = int(sys.argv[7]) if len(sys.argv) > 7 else 180; per = int(sys.argv[8]) if len(sys.argv) > 8 else 10
ims = []
for n in range(a, b + 1, st):
    p = os.path.join(d, f'f{n:05d}.jpg')
    if not os.path.exists(p): p = os.path.join(d, f'f{n:05d}.png')
    if not os.path.exists(p): continue
    im = Image.open(p).convert('RGB')
    if box: im = im.crop((box[0], box[1], box[0] + box[2], box[1] + box[3]))
    im = im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS)
    dr = ImageDraw.Draw(im); dr.rectangle((0, 0, 34, 11), fill=(0, 0, 0)); dr.text((2, 0), str(n), fill=(255, 255, 0)); ims.append(im)
rows = [ims[i:i + per] for i in range(0, len(ims), per)]
H = ims[0].height
c = Image.new('RGB', (per * (cw + 3), len(rows) * (H + 3)), (60, 60, 60))
for r, row in enumerate(rows):
    for k, im in enumerate(row): c.paste(im, (k * (cw + 3), r * (H + 3)))
c.save(out); print(out, c.size, len(ims))
