"""trace.py <이름> x,y,w,h(css) <fg rrggbb> [tol=60] [eps=0.5] [--bg rrggbb] : 단색 그림(아이콘)의 윤곽을 SVG path 로 뽑는다.
캡처(phone/<이름>.png, 1080 폭)의 영역에서 fg 색에 가까운 정도(바탕색과 fg 사이의 위치)를 0~1 로 구해 4배로 키운 뒤 0.5 에서 끊어 외곽선을 딴다.
구멍은 evenodd 로 처리되도록 같은 path 에 이어 붙인다. 좌표는 기기 px(= CSS px x 3), 그림 상자의 왼쪽 위 기준.
출력: 상자(화면 CSS 좌표) · 크기 · viewBox · path. 간단한 기능 아이콘(책·말풍선·톱니 등)을 실측 그대로 그릴 때 쓴다(캐릭터·로고에는 쓰지 않는다).
다른 스크립트에서 `from trace import trace` 로도 쓴다."""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys
import numpy as np
import cv2
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'


def _hex(s):
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], float)


def _f(v):
    s = f'{v:.2f}'.rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'


def trace(name, box, fg, tol=60, eps=0.5, bg=None, K=4):
    x, y, w, h = [round(float(v) * 3) for v in box]
    fg = _hex(fg) if isinstance(fg, str) else fg
    # 이름이 .png 로 끝나면 그 경로(저장소 기준 · 절대)를 그대로 연다
    im = np.asarray(Image.open(name if name.endswith('.png') else S + name + '.png').convert('RGB')).astype(float)
    reg = im[y:y + h, x:x + w]
    bg = _hex(bg) if isinstance(bg, str) else np.median(np.concatenate([reg[0], reg[-1], reg[:, 0], reg[:, -1]]), axis=0)
    d = fg - bg
    a = ((reg - bg) @ d) / (d @ d)
    # fg 축에서 벗어난 색(다른 그림)은 뺀다
    off = np.linalg.norm((reg - bg) - np.clip(a, 0, 1)[..., None] * d, axis=2)
    a = np.clip(a, 0, 1); a[off > tol] = 0
    big = cv2.resize(a.astype(np.float32), (w * K, h * K), interpolation=cv2.INTER_CUBIC)
    m = (big >= 0.5).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    ys, xs = np.nonzero(m)
    if len(xs) == 0:
        return None
    bx0, bx1, by0, by1 = xs.min() / K, (xs.max() + 1) / K, ys.min() / K, (ys.max() + 1) / K
    ox, oy = np.floor(bx0), np.floor(by0)
    W, H = np.ceil(bx1) - ox, np.ceil(by1) - oy
    parts = []; npts = 0
    for c in cs:
        if cv2.contourArea(c) < 6 * K * K / 4:
            continue
        p = cv2.approxPolyDP(c, eps * K / 2, True).reshape(-1, 2).astype(float)
        if len(p) < 3:
            continue
        p = (p + 0.5) / K - np.array([ox, oy])  # 픽셀 가운데 → 가장자리 좌표, 기기 px
        npts += len(p)
        parts.append('M' + 'L'.join(f'{_f(q[0])} {_f(q[1])}' for q in p) + 'Z')
    return {
        'x': (x + ox) / 3, 'y': (y + oy) / 3, 'w': W / 3, 'h': H / 3, 'vw': int(W), 'vh': int(H),
        'ink': ((x + bx0) / 3, (x + bx1) / 3, (y + by0) / 3, (y + by1) / 3),
        'bg': '#%02x%02x%02x' % tuple(int(v) for v in bg), 'points': npts, 'd': ''.join(parts),
    }


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    bg = sys.argv[sys.argv.index('--bg') + 1] if '--bg' in sys.argv else None
    if bg in args:
        args.remove(bg)
    t = trace(args[0], args[1].split(','), args[2], float(args[3]) if len(args) > 3 else 60, float(args[4]) if len(args) > 4 else 0.5, bg)
    if not t:
        print('nothing'); sys.exit(1)
    print(f"box css: x {t['x']:.2f}..{t['x'] + t['w']:.2f}  y {t['y']:.2f}..{t['y'] + t['h']:.2f}   size {t['w']:.3f} x {t['h']:.3f}   centre {t['x'] + t['w'] / 2:.2f},{t['y'] + t['h'] / 2:.2f}")
    print('ink css: x %.2f..%.2f  y %.2f..%.2f' % t['ink'])
    print(f"bg {t['bg']}  points {t['points']}  chars {len(t['d'])}")
    print(f"viewBox=\"0 0 {t['vw']} {t['vh']}\" width=\"{t['w']:.3f}\" height=\"{t['h']:.3f}\"")
    print(t['d'])
