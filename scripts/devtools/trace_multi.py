"""trace_multi.py <이름> x,y,w,h(css) <bg rrggbb> <색1> <색2> … [--eps 0.4] : 여러 색으로 된 작은 그림을 색별 SVG path 로.
영역을 4배로 키운 뒤 픽셀마다 가장 가까운 색(바탕 포함)으로 나눠 색별 윤곽을 딴다. 좌표는 기기 px, 그림 전체 상자의 왼쪽 위 기준.
출력: 상자(화면 CSS 좌표) · viewBox · 색별 <path>. 간단한 기능 아이콘에만 쓴다(캐릭터 · 로고에는 쓰지 않는다)."""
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


def trace_multi(name, box, bg, colors, eps=0.4, K=4):
    x, y, w, h = [round(float(v) * 3) for v in box]
    im = np.asarray(Image.open(S + name + '.png').convert('RGB')).astype(np.float32)
    reg = im[y:y + h, x:x + w]
    big = cv2.resize(reg, (w * K, h * K), interpolation=cv2.INTER_CUBIC)
    pal = np.array([_hex(bg)] + [_hex(c) for c in colors], np.float32)
    d = ((big[:, :, None, :] - pal[None, None, :, :]) ** 2).sum(axis=3)
    lab = d.argmin(axis=2)
    fgm = lab > 0
    ys, xs = np.nonzero(fgm)
    ox, oy = np.floor(xs.min() / K), np.floor(ys.min() / K)
    W, H = np.ceil((xs.max() + 1) / K) - ox, np.ceil((ys.max() + 1) / K) - oy
    layers = []
    for i, c in enumerate(colors):
        m = (lab == i + 1).astype(np.uint8)
        cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        parts = []
        for cn in cs:
            if cv2.contourArea(cn) < 5 * K * K / 4:
                continue
            p = cv2.approxPolyDP(cn, eps * K / 2, True).reshape(-1, 2).astype(float)
            if len(p) < 3:
                continue
            p = (p + 0.5) / K - np.array([ox, oy])
            parts.append('M' + 'L'.join(f'{_f(q[0])} {_f(q[1])}' for q in p) + 'Z')
        if parts:
            layers.append((c, ''.join(parts)))
    return {'x': (x + ox) / 3, 'y': (y + oy) / 3, 'w': W / 3, 'h': H / 3, 'vw': int(W), 'vh': int(H), 'layers': layers}


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    eps = float(sys.argv[sys.argv.index('--eps') + 1]) if '--eps' in sys.argv else 0.4
    if '--eps' in sys.argv:
        args.remove(sys.argv[sys.argv.index('--eps') + 1])
    t = trace_multi(args[0], args[1].split(','), args[2], args[3:], eps)
    print(f"box css: x {t['x']:.2f}..{t['x'] + t['w']:.2f}  y {t['y']:.2f}..{t['y'] + t['h']:.2f}   size {t['w']:.3f} x {t['h']:.3f}")
    print(f"<svg width=\"{t['w']:.3f}\" height=\"{t['h']:.3f}\" viewBox=\"0 0 {t['vw']} {t['vh']}\" aria-hidden=\"true\">")
    for c, d in t['layers']:
        print(f'  <path fillRule="evenodd" d="{d}" fill="#{c}" />')
    print('</svg>')
