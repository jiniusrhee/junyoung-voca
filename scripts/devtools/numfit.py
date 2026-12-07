"""numfit.py <capture.png> <x0> <x1> <y0> <y1> <fg hex> <bg hex> <text> <font files...>
캡처의 숫자 조각(단색 글자 · 단색 바탕)을 여러 글꼴로 그려 본 것과 맞대어 가장 가까운 글꼴 · 크기 · 자간을 찾는다."""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

cap, x0, x1, y0, y1, fg, bg, text = sys.argv[1:9]
x0, x1, y0, y1 = int(x0), int(x1), int(y0), int(y1)
fonts = sys.argv[9:]
hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
fg, bg = hexrgb(fg.lstrip('#')), hexrgb(bg.lstrip('#'))
im = np.asarray(Image.open(cap).convert('RGB')).astype(float)[y0:y1, x0:x1]
A = np.clip(((im - bg) * (fg - bg)).sum(axis=2) / ((fg - bg) ** 2).sum(), 0, 1)
ys = np.where(A.sum(axis=1) > 0.5)[0]; xs = np.where(A.sum(axis=0) > 0.5)[0]
A = A[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
H, W = A.shape


def runs(a, thr=0.5):
    cols = a.sum(axis=0) > thr
    out = []; s = None
    for i, c in enumerate(cols):
        if c and s is None: s = i
        if not c and s is not None: out.append((s, i - 1)); s = None
    if s is not None: out.append((s, len(cols) - 1))
    return out


print('real', W, 'x', H, 'ink', round(A.sum(), 1), 'runs', [(a, b, b - a + 1) for a, b in runs(A)])
SS = 4


def render(path, size, track):
    f = ImageFont.truetype(path, int(round(size * SS)))
    w = int(sum(f.getlength(ch) for ch in text) + abs(track) * SS * len(text) + 40 * SS)
    img = Image.new('L', (w, int(size * SS * 1.6)), 0)
    d = ImageDraw.Draw(img); x = 10 * SS
    for ch in text:
        d.text((x, 10 * SS), ch, font=f, fill=255)
        x += f.getlength(ch) + track * SS
    a = np.asarray(img).astype(float) / 255
    ys = np.where(a.sum(axis=1) > 0)[0]; xs = np.where(a.sum(axis=0) > 0)[0]
    if len(ys) == 0: return None
    a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    h, w = a.shape
    # 4배 → 1배 (면적 평균)
    h2, w2 = (h + SS - 1) // SS * SS, (w + SS - 1) // SS * SS
    p = np.zeros((h2, w2)); p[:h, :w] = a
    return p.reshape(h2 // SS, SS, w2 // SS, SS).mean(axis=(1, 3))


def score(a):
    h, w = a.shape
    best = 1e9
    for dy in range(-2, 3):
        for dx in range(-3, 4):
            c = np.zeros((H + 8, W + 10)); r = np.zeros_like(c)
            r[4:4 + H, 5:5 + W] = A
            yy, xx = 4 + dy, 5 + dx
            hh, ww = min(h, c.shape[0] - yy), min(w, c.shape[1] - xx)
            if hh <= 0 or ww <= 0 or yy < 0 or xx < 0: continue
            c[yy:yy + hh, xx:xx + ww] = a[:hh, :ww]
            best = min(best, np.abs(c - r).sum())
    return best


res = []
for p in fonts:
    try:
        # 높이를 맞추는 크기를 먼저 찾는다
        a0 = render(p, 100, 0)
        size0 = 100 * H / a0.shape[0]
        cand = []
        for ds in (-1.0, -0.5, 0, 0.5, 1.0):
            for tr in (-3, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 3):
                a = render(p, size0 + ds, tr)
                if a is None: continue
                cand.append((score(a), size0 + ds, tr, a.shape, [(x, y, y - x + 1) for x, y in runs(a)], round(a.sum(), 1)))
        cand.sort(key=lambda t: t[0])
        res.append((cand[0], os.path.basename(p)))
    except Exception as e:
        print('fail', os.path.basename(p), e)
res.sort(key=lambda t: t[0][0])
for (sc, size, tr, shape, rr, ink), name in res:
    print(f"{sc:8.1f}  {name:34s} size {size:6.2f} track {tr:+.1f}  {shape[1]}x{shape[0]} ink {ink} runs {rr}")
