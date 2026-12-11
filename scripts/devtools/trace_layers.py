"""trace_layers.py : 여러 색 그림을 색별 SVG path 로 — trace_multi 의 고친 판.
trace_multi 는 픽셀을 "가장 가까운 색"으로만 나눠서, 어두운 바탕 위 밝은 면의 가장자리(반쯤 섞인 색)가 같은 계열의 어두운 색으로 잘못 갈린다
(분홍 스피커 둘레에 물결 색 테가 생김 — 2026-12-12 설정 아이콘에서 확인). 여기서는
  1) 색마다 '심'(그 색에 가깝고, 둘레 0.5 기기 px 안에서 밝기가 거의 고른 픽셀 — 가장자리의 비탈이 아니라 면의 안쪽)을 찾고
  2) 픽셀은 심이 가까이(R 기기 px) 있는 색과 바탕 가운데서만 가장 가까운 색을 고른다.
  3) 아래 층은 그 위에 얹히는 색(맞닿은 덩어리)까지 덮어 그린다 — 두 path 의 이음매로 바탕이 비치지 않게.
사용: from trace_layers import trace_layers;  t = trace_layers(이름, (x, y, w, h css), 바탕 rrggbb, [색 …](아래 층부터), eps)
간단한 기능 아이콘에만 쓴다(캐릭터 · 로고에는 쓰지 않는다)."""
import numpy as np
import cv2
from PIL import Image
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'


def _hex(s):
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def _f(v):
    s = f'{v:.2f}'.rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'


def _disk(r):
    r = max(1, int(round(r)))
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))


def trace_layers(name, box, bg, colors, eps=0.4, K=4, tol=42, R=1.3, src=None):
    x, y, w, h = [round(float(v) * 3) for v in box]
    im = np.asarray(Image.open(src or (S + name + '.png')).convert('RGB')).astype(np.float32)
    reg = im[y:y + h, x:x + w]
    big = cv2.resize(reg, (w * K, h * K), interpolation=cv2.INTER_CUBIC)
    b = _hex(bg)
    pal = [_hex(c) for c in colors]
    INF = np.float32(1e9)
    cost = [np.linalg.norm(big - b, axis=2)]
    for c in pal:
        v = c - b; n = float(np.linalg.norm(v)); u = v / n
        rel = big - b
        s = rel @ u
        res = np.linalg.norm(rel - s[..., None] * u, axis=2)
        dist = np.linalg.norm(big - c, axis=2)
        # 면의 안쪽인지: 바탕→이 색 방향의 밝기가 둘레에서 고른가 (가장자리의 섞인 픽셀은 비탈이라 걸러진다)
        sf = s.astype(np.float32)
        flat = (cv2.dilate(sf, _disk(0.5 * K)) - cv2.erode(sf, _disk(0.5 * K))) < n * 0.3
        core = ((dist < tol) & flat).astype(np.uint8)
        near = cv2.dilate(core, _disk(R * K)) > 0
        cost.append(np.where(near, dist, INF))
    lab = np.stack(cost, axis=2).argmin(axis=2)
    ys, xs = np.nonzero(lab > 0)
    ox, oy = np.floor(xs.min() / K), np.floor(ys.min() / K)
    W, H = np.ceil((xs.max() + 1) / K) - ox, np.ceil((ys.max() + 1) / K) - oy
    layers = []
    for i, c in enumerate(colors):
        m = (lab == i + 1).astype(np.uint8)
        # 위에 얹히는 색의 덩어리 가운데 이 층과 맞닿은 것은 이 층이 밑에 깔아 준다
        touch = cv2.dilate(m, _disk(1))
        for j in range(i + 1, len(colors)):
            n_, cc = cv2.connectedComponents((lab == j + 1).astype(np.uint8))
            for k in range(1, n_):
                comp = cc == k
                if (touch[comp] > 0).any():
                    m[comp] = 1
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
