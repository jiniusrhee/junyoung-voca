"""cardcmp.py <실제 긴 캡처.png> <우리 긴 캡처.png> [--oy 우리 쪽 시작 y] [--x 970] [--bg 1a] : 카드가 쌓인 화면을 수치로 맞댄다.
바탕(어두운 색)과 카드의 경계를 한 세로줄(x, 모서리에서 떨어진 곳)에서 찾아 카드마다 높이 · 사이 간격을, 카드 안에서는 글자 줄(왼쪽 L · 오른쪽 R)의 위아래를 카드 위 기준 기기 px 로 찍는다.
실제 쪽은 stitch.py 로 이은 긴 캡처, 우리 쪽은 shot.mjs --h 1900 같은 긴 캡처(Chrome 은 --force-device-scale-factor=3 으로 띄울 것)."""
import sys
from PIL import Image
args = [a for a in sys.argv[1:] if not a.startswith('--')]
def opt(k, d):
    return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
OY = int(opt('--oy', 0)); X = int(opt('--x', 970)); BG = int(opt('--bg', '1a'), 16)
for a in ('--oy', '--x', '--bg'):
    if a in sys.argv: args.remove(sys.argv[sys.argv.index(a) + 1])
A = Image.open(args[0]).convert('RGB'); B = Image.open(args[1]).convert('RGB')

def edges(im, x, y0):
    out = []; inside = False
    for y in range(y0, im.height):
        isbg = max(im.getpixel((x, y))) < BG
        if not isbg and not inside: s = y; inside = True
        if isbg and inside:
            inside = False
            if y - s > 30: out.append((s, y - 1))
    if inside: out.append((s, im.height - 1))
    return out

def rows(im, top, bot, x0, x1, th=0x58):
    out = []; on = False
    for y in range(top, bot):
        hit = any(max(im.getpixel((x, y))) > th for x in range(x0, x1, 2))
        if hit and not on: s = y; on = True
        if not hit and on: on = False; out.append((s - top, y - 1 - top))
    return out

ea = edges(A, X, 0); eb = edges(B, X, OY)
print('real cards', ea); print('ours cards', eb)
print('real h', [b - a + 1 for a, b in ea], 'gaps', [ea[i + 1][0] - ea[i][1] - 1 for i in range(len(ea) - 1)])
print('ours h', [b - a + 1 for a, b in eb], 'gaps', [eb[i + 1][0] - eb[i][1] - 1 for i in range(len(eb) - 1)])
for i, ((a, b), (oa, ob)) in enumerate(zip(ea, eb)):
    print(f'card {i}: real {a}..{b}  ours {oa}..{ob}')
    for x0, x1, tag in ((100, 540, 'L'), (540, 1000, 'R')):
        print('   real', tag, rows(A, a, b, x0, x1)); print('   ours', tag, rows(B, oa, ob, x0, x1))
