#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""gen_sea_scene.py — 학습 화면 풍경의 물속 부분(components/SeaScene.tsx)의 그림 전부를 만든다 → src/components/seaSceneArt.ts

  python scripts/devtools/gen_sea_scene.py                    저장해 둔 실측(sea_scene_fit.json) + 아래에 적힌 동물로 ts 를 다시 쓴다
  python scripts/devtools/gen_sea_scene.py --compose          실제 캡처 · 녹화에서 물속 그림 한 장을 모은다 → ref/flip/u1207/sea_full.png (+ _src)
  python scripts/devtools/gen_sea_scene.py --fit              그 한 장에서 색 띠의 경계 · 바위 · 바닥 무늬 · 물풀 · 잔물결을 다시 잰다
  python scripts/devtools/gen_sea_scene.py --check out.png    미리 보기를 그리고 실제 그림과 어긋난 곳을 빨갛게 칠한다(띠 경계의 오차 · 다른 px 수 · 동물이 겹치는 비율)
  python scripts/devtools/gen_sea_scene.py --shot ours.png [--ref real.png] [--out diff.png]
                                                              우리 화면 캡처(음성 모드, 1080 x 2636)를 실제 캡처(기본 u7_hf_off, 리스닝은 --ref …/u7_lq.png)와
                                                              물 영역(양쪽의 UI 를 뺀 곳)에서 맞대어 다른 px 를 세고 띠 경계의 오차를 잰다

만든 ts 는 직접 고치지 않는다. SeaScene.tsx 는 그것을 그리기만 한다.

좌표는 기기 px(화면 1080 x 2636, 웹 영역 360 x 833 css 인 플립 기준). ts 에는 css px 로 쓴다: x/3, (y − 1862)/3
— 물속 층의 svg(viewBox 0 0 360 243)가 화면 y 1862 ~ 2591 에 놓인다(상태 막대 92 + css 590 x 3).

실제 그림을 어떻게 모았나 (--compose, 2026-12-23):
  · 물속 그림은 움직이지 않는 한 장이다(음성 모드 캡처 다섯 장 · 리스닝 캡처가 UI 밖에서 픽셀까지 같다).
  · 음성 모드에서 보이는 곳은 u7_hf_off(1.2.441)에서 그대로 읽는다. 옆 키캡에 가린 두 곳은 u7_lq(키캡 자리가 다르다)로 메운다.
  · 아래 막대에 가린 바닥은 옛 리스닝 객관식 캡처(l_mc_question · l_mc_hint, 2026-11 — 같은 그림이 같은 자리에 있다: 겹치는 곳의 차이 평균 0.7 단계)에서 읽는다.
  · 마이크 원에 가린 곳의 위쪽(y 2150 까지)은 자판 → 음성 전환 녹화(hf1.mp4 의 41 ~ 43번째 프레임, 원이 아직 아래에 있다)에서 읽는다 — 영상이라 색이 2 ~ 3 단계 다르다.
  · 끝내 보지 못한 곳: 마이크 원 뒤의 x 374 ~ 706 · y 2150 ~ 2320(가운데 20px 띠만 보임)과 아래 막대 뒤의 x 215 ~ 865 · y 2362 ~ 2518 가운데 그릇 밖.
    그곳의 띠 경계는 양옆에서 부드럽게 이었고, 다른 그림은 없다고 보았다. 짙은 둔덕 둘이 막대 뒤의 못 본 곳으로 들어가는 끝은 직접 그려 닫았다(OWN_ENDS).
  · svg 의 아래 끝(y 2591) 밑은 시스템 내비게이션 바라서 그리지 않는다. 화면 밖(넓은 화면의 양옆)은 본 적이 없다 — 색 띠만 끝의 높이로 평평하게 뻗는다.

무엇을 재고 무엇을 그렸나:
  · 잰 것: 색 띠의 경계(밝은 물 → 물속 언덕 → 먼 능선 → 바닥. 왼쪽 바위 둔덕과 오른쪽 턱은 바닥과 같은 색이라 바닥의 윗선에 들어 있다),
    짙은 바위 · 바닥의 돌, 바닥의 잔무늬, 물풀, 잔물결. 색은 면 가운데의 값.
  · 직접 그린 것(윤곽을 따지 않는다): 동물 셋 — 암모나이트, 목이 긴 바다 파충류, 물고기 떼. 실제 그림에서는 자리 · 크기 · 자세 · 색만 가져왔다.
곡선 도구는 gen_dino_scene.py 의 것을 그대로 쓴다.
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
from gen_dino_scene import (hermite_segments, line, bez_pts, flatten, fnum, corners, fit_run, oriented, arc, closed, circle,  # noqa: E402
                            offset_poly, rgb, S, L, outline)

FIT_JSON = os.path.join(HERE, 'sea_scene_fit.json')
OUT_TS = os.path.join(ROOT, 'src', 'components', 'seaSceneArt.ts')
U = os.path.join(ROOT, 'ref', 'flip', 'u1207')
REF_A = os.path.join(U, 'u7_hf_off.png')                      # 어휘 음성 모드 (쉬는 마이크)
REF_B = os.path.join(U, 'u7_lq.png')                          # 리스닝 음성 모드 (옆 키캡 자리가 다르다)
REF_OLD = [os.path.join(ROOT, 'ref', 'flip', n) for n in ('l_mc_question.png', 'l_mc_hint.png')]   # 옛 리스닝 객관식 (아래 막대가 없다)
REF_VID = os.path.join(U, 'rec', 'hf1.mp4')                   # 자판 → 음성 전환 녹화
VID_FRAMES = ((41, 2154, 2260), (42, 2208, 2209), (43, 2262, 2162))   # (프레임, 자판의 위 끝, 마이크 원의 위 끝)
FULL = os.path.join(U, 'sea_full.png')                        # 모은 그림
FULL_SRC = os.path.join(U, 'sea_full_src.png')                # 어디서 왔나: 0 못 봄 · 1 새 캡처 · 2 옛 캡처 · 3 녹화

TOP = 1862                  # svg 의 y 0 (기기 px)
BOT = 2636                  # 화면의 아래 끝
SVG_BOT = 2591              # svg 의 아래 끝 (y 243) — 그 밑은 시스템 내비게이션 바라서 그리지 못한다
MIC = (540, 2221)           # 마이크 원의 가운데 (반지름 166, 그림자 ~ 190, 고리 199)
WIDE_L, WIDE_R = -2400, 3480     # 넓은 화면에서 색 띠가 뻗는 끝 (css −800 ~ 1160)

# 면의 색 (가운데 값)
WATER, HILL, RIDGE, FLOOR = '#6eb7b3', '#5eaca6', '#42a1a1', '#338894'
ROCK, MARK = '#256978', '#2e808d'


def css(p):
    return (p[0] / 3.0, (p[1] - TOP) / 3.0)


def to_path(segs, close=True):
    """css px 의 path (곧은 조각은 L)"""
    x, y = css(segs[0][0])
    out = 'M%s %s' % (fnum(x), fnum(y))
    for p0, c1, c2, p1 in segs:
        straight = np.allclose(c1, p0 + (p1 - p0) / 3, atol=1e-6) and np.allclose(c2, p1 - (p1 - p0) / 3, atol=1e-6)
        if straight:
            out += 'L%s %s' % tuple(fnum(v) for v in css(p1))
        else:
            out += 'C%s %s %s %s %s %s' % tuple(fnum(v) for q in (c1, c2, p1) for v in css(q))
    return out + ('Z' if close else '')


# ───────────────────────── 실제 그림 모으기 (--compose) ─────────────────────────
def load_rgb(p):
    from PIL import Image
    return np.asarray(Image.open(p).convert('RGB')).astype(np.int16)


def scene_mask(im, grow, vgrow=None):
    """물속 그림인 픽셀(청록 계열) — UI(무채색 · 보라)에서 grow px 떨어진 곳만 (vgrow = 위아래로는 따로)"""
    import cv2
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    ok = (g - r > 18) & (b - g < 26) & (b - r > 10)
    ui = cv2.dilate((~ok).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * grow + 1, 2 * (grow if vgrow is None else vgrow) + 1)))
    return ui == 0


def mic_mask(shape, cy, moving=False):
    yy, xx = np.mgrid[0:shape[0], 0:shape[1]]
    rr = np.hypot(xx - MIC[0], yy - cy)
    if moving:                                   # 전환 중에는 고리가 넓게 번져 있다
        return (rr < 195) | ((rr > 204) & (rr < 226))
    return rr < 205                              # 원(166) + 그림자(~ 190) + 고리(199)


def compose():
    import cv2
    from PIL import Image
    srcs = []
    for p in (REF_A, REF_B):
        im = load_rgb(p)
        m = scene_mask(im, 2)
        flat = scene_mask(im, 2, 1)              # 아래 막대의 곧은 윗변(양 끝)은 칼같다 — 바로 위 줄까지 그림이다. 굽은 변에는 섞인 픽셀이 두 줄 있다
        m[:, :140] = flat[:, :140]
        m[:, 940:] = flat[:, 940:]
        srcs.append((os.path.basename(p), im, m & ~mic_mask(im.shape, MIC[1]), 1))
    for p in REF_OLD:
        im = load_rgb(p)
        m = scene_mask(im, 4, 1)                 # 낱말 단추의 아랫변도 칼같다
        m[2596:2630, 360:720] = False            # 제스처 막대
        srcs.append((os.path.basename(p), im, m, 2))
    cap = cv2.VideoCapture(REF_VID)
    want = {f: (kb, top) for f, kb, top in VID_FRAMES}
    i = 0
    while i <= max(want):
        ok, fr = cap.read()
        if not ok:
            raise SystemExit('녹화를 읽지 못했다: ' + REF_VID)
        if i in want:
            kb, top = want[i]
            f = fr[..., ::-1].astype(np.int16)
            m = scene_mask(f, 9) & ~mic_mask(f.shape, top + 166, moving=True)
            m[kb - 14:] = False
            m[top - 40:top + 70, 468:612] = False    # Enter 키캡
            srcs.append(('hf1 #%d' % i, f, m, 3))
        i += 1
    a = srcs[0][1]
    out = np.zeros_like(a)
    lab = np.zeros(a.shape[:2], np.uint8)
    base = srcs[0]
    for name, im, m, l in srcs:
        both = m & base[2]
        both[:TOP] = False
        d = np.abs(im - base[1]).max(axis=2)[both]
        take = m & (lab == 0)
        take[:TOP - 30] = False
        out[take] = im[take]
        lab[take] = l
        print('%-18s 더한 px %7d   새 캡처와 겹치는 곳 %7d · 차이 평균 %.2f · 25 넘는 px %d' % (name, take.sum(), d.size, d.mean() if d.size else 0, (d > 25).sum()))
    Image.fromarray(out.astype(np.uint8)).save(FULL)
    Image.fromarray(lab).save(FULL_SRC)
    print('→', os.path.relpath(FULL, ROOT), ' 못 본 px (y %d 아래): %d' % (TOP + 30, int((lab[TOP + 30:BOT] == 0).sum())))


def load_full():
    if not os.path.exists(FULL):
        raise SystemExit('먼저 --compose 로 실제 그림을 모은다: ' + FULL)
    from PIL import Image
    return np.asarray(Image.open(FULL).convert('RGB')).astype(float), np.asarray(Image.open(FULL_SRC))



# ───────────────────────── 색 띠의 경계 재기 (--fit) ─────────────────────────
BANDS = ((1, WATER), (2, HILL), (3, RIDGE), (4, FLOOR))


def class_map(T, tol=10):
    """면 나누기: 0 그 밖(동물 · 물풀 · 바위 · 경계의 섞인 색) 1 밝은 물 2 물속 언덕 3 먼 능선 4 바닥"""
    dist = np.full(T.shape[:2], 1e9)
    cls = np.zeros(T.shape[:2], np.uint8)
    for k, c in BANDS:
        d = np.abs(T - np.array(rgb(c), float)).max(axis=2)
        m = d < dist
        dist[m] = d[m]
        cls[m] = k
    cls[dist > tol] = 0
    return cls


def col_edges(T, SRC, cls, uppers, lower, y_from, y_to, max_mix=9, pad=2, max_res=9.0, deep=14):
    """기둥마다 위 면(uppers 가운데 하나) → 아래 면(lower)으로 바뀌는 자리를 소수 px 로. [(x, y, 출처)]
    두 면 사이에는 섞인 색(그 밖)이 max_mix 줄까지 끼어 있어도 된다. 창 안의 색이 두 면 색을 잇는 선에서 벗어나면(물풀 · 동물이 걸친 기둥) 버린다.
    아래 면은 deep 줄 아래에도 이어져야 한다(언덕 위에 뜬 물고기처럼 아래 면과 비슷한 색의 작은 것을 경계로 읽지 않게)."""
    cols = {k: np.array(rgb(c), float) for k, c in BANDS}
    out = []
    for x in range(T.shape[1]):
        col = cls[y_from:y_to, x]
        ok = SRC[y_from:y_to, x] > 0
        n = len(col)
        ya = None
        y = 0
        while y < n - 1:
            if col[y] in uppers and col[y + 1] != col[y]:
                j = y + 1
                while j < n and col[j] == 0 and ok[j] and j - y <= max_mix:
                    j += 1
                if j < n and col[j] == lower and ok[y:j + 1].all():
                    below = col[j:j + deep][ok[j:j + deep]]
                    if (below == lower).mean() > 0.7 and not np.isin(below, uppers).any():
                        ya, yb, ku = y, j, int(col[y])
                        break
            y += 1
        if ya is None:
            continue
        a, b = y_from + ya - pad, y_from + yb + pad + 1
        if not (cls[a:y_from + ya + 1, x] == ku).all() or not (cls[y_from + yb:b, x] == lower).all():
            continue
        seg = T[a:b, x]
        cu, cl = cols[ku], cols[lower]
        d = cl - cu
        t = np.clip(((seg - cu) * d).sum(axis=1) / float((d * d).sum()), 0, 1)
        if np.abs(seg - (cu + t[:, None] * d)).max() > max_res:
            continue
        out.append((x + 0.5, a + float((1 - t).sum()), int(SRC[a:b, x].max())))
    return np.array(out)


def drop_outliers(P, win=9, lim=1.2):
    """둘레의 가운데 값에서 lim 넘게 벗어난 점(가린 것에 물든 기둥)을 버린다"""
    keep = np.ones(len(P), bool)
    for i in range(len(P)):
        nb = P[np.abs(P[:, 0] - P[i, 0]) <= win + 0.5]
        if len(nb) >= 5 and abs(P[i, 1] - np.median(nb[:, 1])) > lim:
            keep[i] = False
    return P[keep]


def herm_basis(xk, x):
    """매듭 xk 의 값 · 기울기에서 x 의 값을 내는 행렬 (열: 값 m개, 기울기 m개)"""
    m = len(xk)
    j = np.clip(np.searchsorted(xk, x, side='right') - 1, 0, m - 2)
    h = xk[j + 1] - xk[j]
    t = (x - xk[j]) / h
    A = np.zeros((len(x), 2 * m))
    r = np.arange(len(x))
    A[r, j] = 2 * t ** 3 - 3 * t ** 2 + 1
    A[r, j + 1] = -2 * t ** 3 + 3 * t ** 2
    A[r, m + j] = (t ** 3 - 2 * t ** 2 + t) * h
    A[r, m + j + 1] = (t ** 3 - t ** 2) * h
    return A


def lsq_herm(x, y, xk, lam=1e-3):
    """매듭마다 값과 기울기를 가진 3차 곡선(C1)을 자료에 최소제곱으로 맞춘다. 자료가 없는 구간(가린 곳)에서 기울기가 날뛰지 않게 아주 약하게 다림질한다."""
    A = herm_basis(xk, x)
    m = len(xk)
    reg = []
    for k in range(m - 1):
        h = xk[k + 1] - xk[k]
        for q in (k, k + 1):
            row = np.zeros(2 * m)
            row[m + q] = lam
            row[k] = lam / h
            row[k + 1] = -lam / h
            reg.append(row)
    c = np.linalg.lstsq(np.vstack([A] + reg), np.concatenate([y, np.zeros(len(reg))]), rcond=None)[0]
    return c[:m], c[m:], A @ c


def fit_line(P, tol=0.2, half=8, min_sep=10):
    """잰 점들(x 순, 기둥마다 하나) → 매듭 [(x, y, 기울기)]. (매듭, rms, 가장 큰 어긋남)
    그림이 4px 덩어리로 압축돼 있어 기둥마다 잰 값은 ±0.5 의 톱니를 그린다 → 점을 지나게 하지 않고 최소제곱으로 맞추고,
    ±half 안에서 평균한 어긋남이 tol 을 넘는 자리(톱니가 아니라 곡선이 모자란 곳)에만 매듭을 더한다."""
    P = drop_outliers(P)
    x, y = P[:, 0], P[:, 1]
    xk = np.array([x[0], x[-1]], float)
    for _ in range(200):
        yk, sk, f = lsq_herm(x, y, xk)
        r = f - y
        a = np.array([abs(r[np.abs(x - x[i]) <= half].mean()) if (np.abs(x - x[i]) <= half).sum() >= half else 0.0 for i in range(len(x))])
        a[np.min(np.abs(x[:, None] - xk[None, :]), axis=1) < min_sep] = 0
        j = int(a.argmax())
        if a[j] <= tol:
            break
        xk = np.sort(np.append(xk, x[j]))
    kn = [[round(float(a_), 2), round(float(b_), 2), round(float(c_), 4)] for a_, b_, c_ in zip(xk, yk, sk)]
    return kn, float(np.sqrt((r ** 2).mean())), float(np.abs(r).max())


BAND_FITS = (('hill', (1,), 2, 1890, 2260, 0.2, 8, 10), ('ridge', (2,), 3, 2250, 2360, 0.2, 8, 10), ('floor', (2, 3), 4, 2150, 2400, 0.2, 4, 5))


def fit_bands(T, SRC):
    cls = class_map(T)
    res = {}
    for name, uppers, lower, y0, y1, tol, half, sep in BAND_FITS:
        P = col_edges(T, SRC, cls, uppers, lower, y0, y1)
        kn, rms, worst = fit_line(P, tol, half, sep)
        seen = [int((P[:, 2] == v).sum()) for v in (1, 2, 3)]
        print('%-5s 잰 기둥 %4d (새 캡처 %d · 옛 캡처 %d · 녹화 %d)  x %6.1f ~ %6.1f  매듭 %2d  어긋남 rms %.2f · 가장 큰 %.2f' % (
            name, len(P), seen[0], seen[1], seen[2], P[0, 0], P[-1, 0], len(kn), rms, worst))
        res[name] = kn
    return res


def knot_segs(kn):
    """[(x, y, 기울기)] → 베지어 조각들"""
    out = []
    for (x0, y0, s0), (x1, y1, s1) in zip(kn[:-1], kn[1:]):
        h = (x1 - x0) / 3.0
        out.append((np.array([x0, y0]), np.array([x0 + h, y0 + s0 * h]), np.array([x1 - h, y1 - s1 * h]), np.array([x1, y1])))
    return out


def knot_y(kn, x):
    k = np.array(kn, float)
    j = np.clip(np.searchsorted(k[:, 0], x, side='right') - 1, 0, len(k) - 2)
    h = k[j + 1, 0] - k[j, 0]
    t = np.clip((x - k[j, 0]) / h, 0, 1)
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * k[j, 1] + (t ** 3 - 2 * t ** 2 + t) * h * k[j, 2] + (-2 * t ** 3 + 3 * t ** 2) * k[j + 1, 1] + (t ** 3 - t ** 2) * h * k[j + 1, 2])


FLOOR_BASE = 2350.4          # 바닥의 평평한 윗선 (가운데)


def band_shapes(fitd):
    """색 띠의 윤곽 (기기 px): 언덕 · 능선 · 바닥. 화면 밖은 재지 못했다 — 끝의 기울기를 이어받아 평평해지게 잇는다(넓은 화면에서만 보인다)."""
    deep = BOT + 90
    out = {}
    # 물속 언덕: 양 끝에서 80px 에 걸쳐 평평해진다
    kn = [list(k) for k in fitd['hill']]
    a, b = kn[0], kn[-1]
    kn = [[a[0] - 80, a[1] - a[2] * 50, 0.0]] + kn + [[b[0] + 80, b[1] + b[2] * 50, 0.0]]
    segs = knot_segs(kn)
    out['hill'] = [line((WIDE_L, kn[0][1]), kn[0][:2])] + segs + [line(kn[-1][:2], (WIDE_R, kn[-1][1])), line((WIDE_R, kn[-1][1]), (WIDE_R, deep)),
                                                                  line((WIDE_R, deep), (WIDE_L, deep)), line((WIDE_L, deep), (WIDE_L, kn[0][1]))]
    # 먼 능선: 양 끝은 바닥의 둔덕 · 턱 뒤로 들어간다 (30px 더 뻗고 바닥 윗선 아래에서 닫는다)
    kn = [list(k) for k in fitd['ridge']]
    a, b = kn[0], kn[-1]
    kn = [[a[0] - 30, a[1] - a[2] * 30, a[2]]] + kn + [[b[0] + 30, b[1] + b[2] * 30, b[2]]]
    segs = knot_segs(kn)
    out['ridge'] = segs + [line(kn[-1][:2], (kn[-1][0], FLOOR_BASE + 8)), line((kn[-1][0], FLOOR_BASE + 8), (kn[0][0], FLOOR_BASE + 8)), line((kn[0][0], FLOOR_BASE + 8), kn[0][:2])]
    # 바닥(+ 왼쪽 둔덕 · 오른쪽 턱): 왼쪽 끝은 둔덕의 비탈이 내려가는 중이라 그 기울기로 바닥 높이까지 내려가고, 오른쪽 끝은 턱의 평평한 윗면이 이어진다
    kn = [list(k) for k in fitd['floor']]
    a, b = kn[0], kn[-1]
    left = []
    if a[2] < -0.3 and a[1] < FLOOR_BASE:
        dx = (FLOOR_BASE - a[1]) / -a[2]
        left = [[a[0] - dx - 24, FLOOR_BASE, 0.0], [a[0] - dx * 0.75, a[1] + (FLOOR_BASE - a[1]) * 0.78, a[2] * 0.8]]
    else:
        left = [[a[0] - 80, a[1] - a[2] * 50, 0.0]]
    kn = left + kn + [[b[0] + 80, b[1] + b[2] * 50, 0.0]]
    segs = knot_segs(kn)
    out['floor'] = [line((WIDE_L, kn[0][1]), kn[0][:2])] + segs + [line(kn[-1][:2], (WIDE_R, kn[-1][1])), line((WIDE_R, kn[-1][1]), (WIDE_R, deep)),
                                                                   line((WIDE_R, deep), (WIDE_L, deep)), line((WIDE_L, deep), (WIDE_L, kn[0][1]))]
    return out


def flat_loop(lp, m=10):
    """고리(베지어 조각들 또는 ('e', cx, cy, a, b, 각)) → 점들"""
    if lp[0] == 'e':
        _, cx, cy, ra, rb, deg = lp
        t = np.linspace(0, 2 * np.pi, 49)[:-1]
        c, s_ = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
        return np.stack([cx + ra * np.cos(t) * c - rb * np.sin(t) * s_, cy + ra * np.cos(t) * s_ + rb * np.sin(t) * c], axis=1)
    return flatten(lp, m)


def paint(layers, y0=TOP - 30, y1=BOT, ss=4, x0=0, x1=1080, base=WATER):
    """[(색, 모양들)] 을 기기 px 그림으로 (ss 배로 그려 줄인다 — 가장자리가 섞인 색이 된다). float (h, w, 3)
    모양 = 고리들(첫째가 바깥, 나머지는 구멍)."""
    import cv2
    w, h = x1 - x0, y1 - y0
    im = np.empty((h * ss, w * ss, 3), np.uint8)
    im[:] = rgb(base)
    for fill, shapes in layers:
        for sh in shapes:
            polys = [np.round((flat_loop(lp) - (x0, y0)) * ss * 16).astype(np.int32) for lp in sh]
            cv2.fillPoly(im, polys, rgb(fill), lineType=cv2.LINE_8, shift=4)
    return cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA).astype(float)


def band_layers(fitd):
    b = band_shapes(fitd)
    return [(HILL, [[b['hill']]]), (RIDGE, [[b['ridge']]]), (FLOOR, [[b['floor']]])]


# ───────────────────────── 바위 · 물풀 · 바닥 무늬 · 잔물결 따기 (--fit) ─────────────────────────
SEAWEED, STONE2 = '#206b79', '#287482'        # 물풀(잎 가운데의 값) · 바닥의 옅은 돌
RIP_L, RIP_D = '#9ed6d3', '#3c9294'           # 잔물결 (밝은 것 · 짙은 것)
REPTILE, REPT_FAR = '#3a7f87', '#2d767a'      # 바다 파충류 · 몸 뒤로 보이는 먼 쪽 지느러미
# 동물이 있는 자리 (기기 px) — 그림을 딸 때 빼고 본다
BOX_AMMO = (300, 1950, 455, 2085)
BOX_FISH = (226, 2172, 395, 2275)
BOX_REPT = (545, 1920, 1080, 2195)
FIT_BOT = 2600                                 # 이 아래는 따지 않는다 (svg 의 아래 끝은 2591)


def luma(a):
    a = np.asarray(a, float)
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def animal_mask(real, y0):
    """실제 그림에서 동물이 차지한 곳 (조금 넉넉하게)"""
    import cv2
    ex = np.zeros(real.shape[:2], bool)
    for bx in (BOX_AMMO, BOX_FISH):
        ex[bx[1] - y0:bx[3] - y0, bx[0]:bx[2]] = True
    rep = np.abs(real - np.array(rgb(REPTILE), float)).max(axis=2) <= 16
    rep[:BOX_REPT[1] - y0] = False
    rep[BOX_REPT[3] - y0:] = False
    rep[:, :BOX_REPT[0]] = False
    return ex | (cv2.dilate(rep.astype(np.uint8), np.ones((13, 13), np.uint8)) > 0)


def spread(field, known, reach=12, bridge=26, bridge_rows=None):
    """못 본 곳으로 reach px 만큼 가장 가까운 값을 잇는다 (가린 UI 의 가장자리에서 모양이 뚝 끊기지 않게).
    위아래가 다 보이는 낮은 구멍(키캡 자리 — bridge px 까지, bridge_rows 줄 위에서만)은 먼저 위아래 값을 곧게 이어 메운다(세로로 지나는 물풀 줄기가 끊기지 않게)."""
    import cv2
    field = field.copy()
    known = known.copy()
    for x in range(field.shape[1]):
        un = np.nonzero(~known[:, x])[0]
        if not len(un):
            continue
        brk = np.nonzero(np.diff(un) > 1)[0]
        for a, b in zip(np.concatenate([[un[0]], un[brk + 1]]), np.concatenate([un[brk], [un[-1]]])):
            if a > 0 and b < field.shape[0] - 1 and b - a + 1 <= bridge and (bridge_rows is None or b < bridge_rows):
                field[a:b + 1, x] = np.interp(np.arange(a, b + 1), [a - 1, b + 1], [field[a - 1, x], field[b + 1, x]])
                known[a:b + 1, x] = True
    dist, lab = cv2.distanceTransformWithLabels((~known).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(known)
    lut = np.zeros(lab.max() + 1)
    lut[lab[ys, xs]] = field[ys, xs]
    out = field.copy()
    m = (~known) & (dist <= reach)
    out[m] = lut[lab[m]]
    return out


def pdist(P, C):
    """점들 P 에서 꺾은선 C 까지의 거리"""
    a = C[:-1]
    ab = C[1:] - a
    l2 = np.maximum((ab ** 2).sum(axis=1), 1e-12)
    ap = P[:, None, :] - a[None]
    t = np.clip((ap * ab[None]).sum(axis=2) / l2[None], 0, 1)
    d = ap - t[..., None] * ab[None]
    return np.sqrt((d ** 2).sum(axis=2)).min(axis=1)


def resample(C, step=0.5):
    """닫힌 윤곽을 고른 간격으로"""
    P = np.vstack([C, C[:1]])
    seg = np.hypot(*(P[1:] - P[:-1]).T)
    ln = np.concatenate([[0], np.cumsum(seg)])
    n = max(8, int(round(ln[-1] / step)))
    t = np.linspace(0, ln[-1], n + 1)[:-1]
    return np.stack([np.interp(t, ln, P[:, 0]), np.interp(t, ln, P[:, 1])], axis=1)


def loop_corners(C, k=7, ang=48):
    """닫힌 윤곽(0.5px 간격)의 모서리 번호"""
    a = C - np.roll(C, k, axis=0)
    b = np.roll(C, -k, axis=0) - C
    d = np.abs((np.arctan2(b[:, 1], b[:, 0]) - np.arctan2(a[:, 1], a[:, 0]) + np.pi) % (2 * np.pi) - np.pi) * 180 / np.pi
    n = len(C)
    res = []
    for i in np.argsort(-d):
        if d[i] < ang:
            break
        if all(min((i - j) % n, (j - i) % n) > 2 * k for j in res):
            res.append(int(i))
    return sorted(res)


def smooth_open(D, h=3):
    out = D.copy()
    n = len(D)
    for i in range(1, n - 1):
        q = min(h, i, n - 1 - i)
        out[i] = D[i - q:i + q + 1].mean(axis=0)
    return out


def fit_open(D, tol):
    """열린 점 줄 → 베지어 조각들 (끝점은 그대로, 가장 어긋난 점에 매듭을 더해 가며 tol 안으로)"""
    n = len(D)
    if n < 3:
        return [line(D[0], D[-1])]
    ks = [0, n - 1]
    for _ in range(200):
        segs = hermite_segments(D[ks])
        worst = (tol, None)
        for si, seg in enumerate(segs):
            a, b = ks[si], ks[si + 1]
            if b - a < 2:
                continue
            d = pdist(D[a + 1:b], bez_pts(seg, 12))
            j = int(d.argmax())
            if d[j] > worst[0]:
                worst = (float(d[j]), a + 1 + j)
        if worst[1] is None:
            break
        ks = sorted(ks + [worst[1]])
    return hermite_segments(D[ks])


def fit_closed_smooth(D, tol):
    """모서리가 없는 닫힌 윤곽 → 조각들"""
    n = len(D)
    ks = [0, n // 4, n // 2, 3 * n // 4] if n >= 16 else [0, n // 3, 2 * n // 3]
    for _ in range(200):
        segs = closed(*D[ks])
        worst = (tol, None)
        for si, seg in enumerate(segs):
            a, b = ks[si], ks[(si + 1) % len(ks)]
            idx = np.arange(a + 1, b) if b > a else np.concatenate([np.arange(a + 1, n), np.arange(0, b)])
            if len(idx) < 1:
                continue
            d = pdist(D[idx], bez_pts(seg, 12))
            j = int(d.argmax())
            if d[j] > worst[0]:
                worst = (float(d[j]), int(idx[j]))
        if worst[1] is None:
            break
        ks = sorted(ks + [worst[1]])
    return closed(*D[ks])


def fit_loop(C, tol=0.35, smooth=3, small=150.0):
    """닫힌 윤곽(촘촘한 점) → 고리. 작은 덩이(넓이 small 아래)가 타원에 가까우면 ('e', cx, cy, a, b, 각)"""
    import cv2
    area = abs(float(cv2.contourArea(C.astype(np.float32))))
    if area < small and len(C) >= 6:
        (cx, cy), (d1, d2), deg = cv2.fitEllipse(C.astype(np.float32))
        ra, rb = d1 / 2.0, d2 / 2.0
        if rb > 0.3 and ra > 0.3:
            c, s_ = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
            u = (C[:, 0] - cx) * c + (C[:, 1] - cy) * s_
            v = -(C[:, 0] - cx) * s_ + (C[:, 1] - cy) * c
            rr = np.sqrt((u / ra) ** 2 + (v / rb) ** 2)
            err = np.abs(np.hypot(u, v) * (1 - 1 / np.maximum(rr, 1e-6)))
            if err.max() <= max(tol * 1.6, 0.6):
                return ('e', round(float(cx), 2), round(float(cy), 2), round(float(ra), 2), round(float(rb), 2), round(float(deg), 1))
    R = resample(C, 0.5)
    cs = loop_corners(R) if len(R) >= 40 else []
    if not cs:
        D = R.copy()
        for _ in range(1):
            D = (np.roll(D, 1, axis=0) + D + np.roll(D, -1, axis=0) + np.roll(D, 2, axis=0) + np.roll(D, -2, axis=0)) / 5.0 if smooth else D
        return fit_closed_smooth(D, tol)
    segs = []
    n = len(R)
    for ci in range(len(cs)):
        a, b = cs[ci], cs[(ci + 1) % len(cs)]
        idx = list(range(a, b + 1)) if b > a else list(range(a, n)) + list(range(0, b + 1))
        D = smooth_open(R[idx], smooth) if smooth else R[idx]
        segs += fit_open(D, tol)
    return segs


def trace(field, level, y0, K=4, min_area=6.0, tol=0.35, x0=0):
    """field(기기 px 격자의 덮임 0 ~ 1)에서 level 의 등고선을 따서 모양들로. 모양 = [바깥 고리, 구멍 …] (기기 px)"""
    import cv2
    big = cv2.resize(field.astype(np.float32), (field.shape[1] * K, field.shape[0] * K), interpolation=cv2.INTER_CUBIC)
    gx = cv2.Sobel(big, cv2.CV_32F, 1, 0, ksize=3) / 8.0
    gy = cv2.Sobel(big, cv2.CV_32F, 0, 1, ksize=3) / 8.0
    cs, hier = cv2.findContours((big > level).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    shapes = {}
    order = []
    for i, cnt in enumerate(cs):
        par = hier[0][i][3]
        P = cnt[:, 0, :].astype(float)
        if len(P) < 6:
            continue
        ar = cv2.contourArea(cnt) / (K * K)
        if ar < (min_area if par < 0 else max(min_area, 12.0)):
            continue
        # 등고선으로 다듬기: 기울기를 따라 level 자리로 (뉴턴 두 걸음)
        for _ in range(2):
            xi = np.clip(P[:, 0], 0, big.shape[1] - 1.001)
            yi = np.clip(P[:, 1], 0, big.shape[0] - 1.001)
            ix, iy = xi.astype(int), yi.astype(int)
            ax, ay = xi - ix, yi - iy
            bl = lambda g: g[iy, ix] * (1 - ax) * (1 - ay) + g[iy, ix + 1] * ax * (1 - ay) + g[iy + 1, ix] * (1 - ax) * ay + g[iy + 1, ix + 1] * ax * ay
            f, dx, dy = bl(big), bl(gx), bl(gy)
            g2 = dx * dx + dy * dy
            stp = np.clip((level - f) / np.maximum(g2, 1e-5), -1.5 / np.sqrt(np.maximum(g2, 1e-5)), 1.5 / np.sqrt(np.maximum(g2, 1e-5)))
            P = P + np.stack([dx * stp, dy * stp], axis=1)
        dev = (P + 0.5) / K + (x0, y0)
        lp = fit_loop(dev, tol)
        if par < 0:
            shapes[i] = [lp]
            order.append(i)
        elif par in shapes:
            shapes[par].append(lp)
    return [shapes[i] for i in order]


def loop_pts_json(lp):
    if lp[0] == 'e':
        return {'e': list(lp[1:])}
    return {'s': [[round(float(v), 2) for p in sg for v in p] for sg in lp]}


def loop_from_json(d):
    if 'e' in d:
        return ('e',) + tuple(d['e'])
    return [tuple(np.array(sg[i:i + 2], float) for i in (0, 2, 4, 6)) for sg in d['s']]


def shape_bbox(sh):
    P = flat_loop(sh[0], 4)
    return P[:, 0].min(), P[:, 1].min(), P[:, 0].max(), P[:, 1].max()


# 끝내 보지 못한 곳(옛 캡처의 보기 알약 밑)으로 들어가는 짙은 둔덕 둘의 끝 — 직접 그린 것: (윗선의 점들, 밑선의 y). 본 곳의 윗선 · 밑선에서 이어받아 둥글게 닫았다.
OWN_ENDS = (
    ([(198, 2366.3), (210, 2371.4), (222, 2378.5), (234, 2387), (246, 2398), (256, 2411), (261, 2422), (262.5, 2429.84)], 2429.84),
    ([(888, 2440.4), (870, 2441), (864, 2442.2), (857, 2444.6), (851.5, 2449), (849, 2455), (850.5, 2461), (856, 2464.52)], 2464.52),
)
OWN_BOXES = ((212, 2345, 300, 2470), (815, 2415, 866, 2480))     # 그 끝을 쓰는 자리 (이 안의 못 본 곳만)


def own_ends():
    """OWN_ENDS → 모양들 (윗선은 부드럽게 잇고 밑선으로 닫는다)"""
    out = []
    for top, base in OWN_ENDS:
        P = [np.asarray(q, float) for q in top]
        out.append([hermite_segments(P) + [line(P[-1], (P[0][0], base)), line((P[0][0], base), P[0])]])
    return out


def fit_features(T, SRC, fitd):
    """색 띠 위에 얹힌 것들: 짙은 바위 · 돌 · 물풀, 바닥의 잔무늬, 잔물결 → {이름: [모양 …]}"""
    import cv2
    y0 = TOP - 30
    real, src = T[y0:FIT_BOT], SRC[y0:FIT_BOT]
    known = src > 0
    bg = paint(band_layers(fitd), y0, FIT_BOT)
    yb, yr = luma(bg), luma(real)
    ex = animal_mask(real, y0)
    hill_top = np.array([knot_y(fitd['hill'], x + 0.5) for x in range(1080)])
    rows = np.arange(y0, FIT_BOT)[:, None]
    res = {}

    # 1) 짙은 것: 바위 색까지 얼마나 어두워졌나
    cov = (yb - yr) / np.maximum(yb - float(luma(rgb(ROCK))), 8.0)
    cov[~known | ex] = 0
    cov[rows < 2150 + 0 * hill_top[None, :]] = 0
    covs = spread(cov, known | ex, bridge_rows=2345 - y0)
    own = np.clip((luma(paint([(ROCK, own_ends())], y0, FIT_BOT, base=FLOOR)) - float(luma(rgb(FLOOR)))) / (float(luma(rgb(ROCK))) - float(luma(rgb(FLOOR)))), 0, 1)
    for bx in OWN_BOXES:
        r = (slice(bx[1] - y0, bx[3] - y0), slice(bx[0], bx[2]))
        covs[r] = np.where(known[r], covs[r], own[r])
    shapes = trace(np.clip(covs, 0, 1.2), 0.5, y0)
    dark = {ROCK: [], STONE2: [], SEAWEED: []}
    yr_rock = float(luma(rgb(ROCK)))
    for sh in shapes:
        bx0, by0, bx1, by1 = shape_bbox(sh)
        w, h = bx1 - bx0, by1 - by0
        m = np.zeros(cov.shape, np.uint8)
        cv2.fillPoly(m, [np.round(flat_loop(sh[0], 4) - (0, y0)).astype(np.int32)], 1)
        px = yr[(m > 0) & known]
        core = float(np.median(px[px <= np.percentile(px, 50)])) if len(px) else yr_rock
        stone = w >= 2.2 * h and w * h >= 300
        big = w * h >= 20000
        if big or (stone and core - yr_rock < 5):
            dark[ROCK].append(sh)
        elif stone:
            # 옅은 돌: 제 색의 절반 자리에서 다시 딴다
            x_a, x_b = max(0, int(bx0) - 6), min(1080, int(bx1) + 7)
            y_a, y_b = max(0, int(by0) - y0 - 6), min(cov.shape[0], int(by1) - y0 + 7)
            sub = (yb - yr)[y_a:y_b, x_a:x_b] / np.maximum((yb - float(luma(rgb(STONE2))))[y_a:y_b, x_a:x_b], 4.0)
            sub[~known[y_a:y_b, x_a:x_b]] = 0
            got = trace(np.clip(sub, 0, 1.2), 0.5, y0 + y_a, x0=x_a)
            dark[STONE2] += got if got else [sh]
        else:
            dark[SEAWEED].append(sh)
    for k, v in dark.items():
        print('짙은 것 %s  모양 %3d  (타원 %d)' % (k, len(v), sum(1 for sh in v if sh[0][0] == 'e')))
    res['rock'], res['stone2'], res['weed'] = dark[ROCK], dark[STONE2], dark[SEAWEED]

    # 2) 바닥의 잔무늬: 바닥보다 조금 어두운 얇은 띠 (짙은 것에 가린 곳은 가로로 이어 붙인다)
    floor_in = cv2.erode((np.abs(bg - np.array(rgb(FLOOR), float)).max(axis=2) < 1).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    dm = cv2.GaussianBlur((yb - yr).astype(np.float32), (0, 0), 1.0) / float(luma(rgb(FLOOR)) - luma(rgb(MARK)))
    darkm = cv2.dilate((covs > 0.5).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    mk = (dm > 0.5) & floor_in & known & ~darkm
    mk = cv2.morphologyEx(mk.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 15), np.uint8))
    mk = cv2.morphologyEx(mk, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lb, st, _ = cv2.connectedComponentsWithStats(mk, connectivity=8)
    keep = np.zeros(mk.shape, np.float32)
    for i in range(1, n):
        if st[i, 4] >= 60 and st[i, 2] >= 3 * st[i, 3]:
            keep[lb == i] = 1
    fieldm = np.where(keep > 0, np.clip(np.maximum(dm, (covs > 0.5) * 1.0), 0, 1.2), 0)
    fieldm = np.where(cv2.dilate(keep, np.ones((3, 3), np.uint8)) > 0, np.clip(np.maximum(dm, (covs > 0.5) * 1.0), 0, 1.2), 0) * floor_in
    res['mark'] = trace(fieldm, 0.5, y0, min_area=40, tol=0.5)
    print('바닥 무늬 %d' % len(res['mark']))

    # 3) 잔물결: 밝은 물 위의 밝은 조각 · 짙은 조각 (물가의 밝은 테 아래, 언덕 선 위)
    in_water = (np.abs(bg - np.array(rgb(WATER), float)).max(axis=2) < 1) & known & ~ex
    first = np.array([np.argmax(np.abs(real[:, x] - np.array(rgb(WATER), float)).max(axis=1) <= 6) for x in range(1080)])   # 물가 테 아래의 첫 물 색 줄
    in_water &= (np.arange(real.shape[0])[:, None] > first[None, :] + 8)
    yw = float(luma(rgb(WATER)))
    for name, col in (('ripl', RIP_L), ('ripd', RIP_D)):
        f = (yr - yw) / (float(luma(rgb(col))) - yw)
        f[~in_water] = 0
        res[name] = trace(np.clip(f, 0, 1.2), 0.5, y0, min_area=30)
        print('잔물결 %s %d' % (col, len(res[name])))
    return res


def fit():
    T, SRC = load_full()
    res = fit_bands(T, SRC)
    feats = fit_features(T, SRC, res)
    for k, shapes in feats.items():
        res[k] = [[loop_pts_json(lp) for lp in sh] for sh in shapes]
    json.dump(res, open(FIT_JSON, 'w'), separators=(',', ':'))
    print('→ %s  (%.1f KB)' % (os.path.relpath(FIT_JSON, ROOT), os.path.getsize(FIT_JSON) / 1024.0))


def load_fit():
    d = json.load(open(FIT_JSON))
    for k in ('rock', 'stone2', 'weed', 'mark', 'ripl', 'ripd'):
        d[k] = [[loop_from_json(lp) for lp in sh] for sh in d[k]]
    return d


def measured_layers(d):
    """뒤에서 앞으로 [(색, 모양들)] — 동물을 뺀 전부. (물 위 것, 언덕 아래 것) 둘로 나눠 돌려준다: 동물은 그 사이에 그린다"""
    b = band_shapes(d)
    back = [(HILL, [[b['hill']]]), (RIP_L, d['ripl']), (RIP_D, d['ripd'])]
    front = [(RIDGE, [[b['ridge']]]), (FLOOR, [[b['floor']]]), (MARK, d['mark']), (SEAWEED, d['weed']), (STONE2, d['stone2']), (ROCK, d['rock'])]
    return back, front


# ───────────────────────── 동물 셋 (직접 그린 그림 — 실제 그림에서는 자리 · 크기 · 자세 · 색만 가져온다) ─────────────────────────
AMMO, AMMO_DARK = '#449e97', '#378f85'          # 암모나이트의 껍데기 · 머리와 다리와 소용돌이 줄
FISH_D, FISH_L = '#379395', '#67c4bc'           # 물고기 (짙은 것 · 밝은 것)


def tcap(c1, r1, c2, r2):
    """두 원을 감싼 꼴 (한쪽이 가는 둥근 막대)"""
    c1, c2 = np.asarray(c1, float), np.asarray(c2, float)
    v = c2 - c1
    d = float(np.hypot(*v))
    th = float(np.arctan2(v[1], v[0]))
    al = float(np.arcsin(np.clip((r1 - r2) / d, -1, 1)))        # 접선이 축에서 벌어진 각
    a0, a1 = th + np.pi / 2 - al, th - np.pi / 2 + al           # 접점의 각 (왼쪽 · 오른쪽)
    p = lambda c, r, a_: c + r * np.array([np.cos(a_), np.sin(a_)])
    return arc(c1, r1, a0, a0 + (2 * np.pi - (a0 - a1))) + [line(p(c1, r1, a1), p(c2, r2, a1))] + arc(c2, r2, a1, a0) + [line(p(c2, r2, a0), p(c1, r1, a0))]


def ribbon(spine, hw, tol=0.25, cap0=True, cap1=True):
    """등뼈(점들)를 따라 반폭 hw(점마다)로 부풀린 띠의 윤곽. 양 끝은 둥글다. 등뼈도 폭도 부드럽게 잇는다."""
    P = [np.asarray(p, float) for p in spine]
    C = np.vstack([bez_pts(sg, 16)[:-1] for sg in hermite_segments(P)] + [P[-1][None]])
    # 매듭이 놓인 자리(곡선 길이)에서 폭을 부드럽게 잇는다
    seg = np.hypot(*(C[1:] - C[:-1]).T)
    ln = np.concatenate([[0], np.cumsum(seg)])
    sk = ln[::16]
    W = np.vstack([bez_pts(sg, 16)[:-1] for sg in hermite_segments([np.array([a_, b_]) for a_, b_ in zip(sk, hw)])] + [[sk[-1], hw[-1]]])
    w = np.interp(ln, W[:, 0], W[:, 1])
    t = np.gradient(C, axis=0)
    t /= np.maximum(np.hypot(t[:, 0], t[:, 1]), 1e-9)[:, None]
    nv = np.stack([t[:, 1], -t[:, 0]], axis=1)                  # 진행 방향의 왼쪽(화면에서는 위쪽)
    up = C + nv * w[:, None]
    dn = C - nv * w[:, None]
    def cap(c, r, tv, n0):
        a0 = float(np.arctan2(n0[1], n0[0]))
        sgn = 1 if (n0[0] * tv[1] - n0[1] * tv[0]) > 0 else -1
        return np.array([c + r * np.array([np.cos(a0 + sgn * q), np.sin(a0 + sgn * q)]) for q in np.linspace(0, np.pi, 9)[1:-1]])
    pts = [up]
    if cap1:
        pts.append(cap(C[-1], w[-1], t[-1], nv[-1]))
    pts.append(dn[::-1])
    if cap0:
        pts.append(cap(C[0], w[0], -t[0], -nv[0]))
    return fit_closed_smooth(resample(np.vstack(pts), 1.0), tol)


def ell(cx, cy, ra, rb, deg=0.0):
    return ('e', cx, cy, ra, rb, deg)


# 물고기 여덟 마리 (모두 왼쪽을 본다, 32 x 16): 실제 그림에서 잰 것은 상자의 왼쪽 위 자리와 색뿐 — 몸은 타원, 꼬리는 둥근 세모로 직접 그렸다
FISH = (('d', 304, 2181), ('d', 361, 2199), ('d', 241, 2207), ('d', 308, 2248), ('l', 324, 2190), ('l', 279, 2219), ('l', 336, 2219.5), ('l', 225, 2235.5))


def fish_parts(x, y):
    cy = y + 8.0
    return [[ell(x + 12.4, cy, 12.4, 7.9)], [offset_poly([(x + 21.5, cy), (x + 30.4, cy - 4.4), (x + 30.4, cy + 4.4)], 1.6)]]


def ammonite_parts():
    """암모나이트 (x 313 ~ 447 · y 1964 ~ 2075): 둥근 껍데기(입구 쪽이 왼쪽 아래로 처지고 입구는 거의 곧다) + 소용돌이 줄, 껍데기 입구에서 나온 둥근 머리, 왼쪽 아래로 늘어진 다리 넷.
    잰 것(자리 · 크기): 껍데기 x 374 ~ 446.5 · y 1964 ~ 2045.5, 머리 x 347 ~ 373 · y 2014 ~ 2046, 다리 끝 (315, 2037) (317, 2056.5) (326, 2068.5) (349, 2072) · 굵기 5 ~ 6, 줄의 굵기 3.
    생김새(원 + 처진 혹, 다리의 곡선, 수식으로 그린 나선 줄)는 직접 그렸다. → (머리 · 다리, 껍데기, 소용돌이 줄) — 머리는 껍데기 뒤에 그린다"""
    shell = [[circle((411.2, 1999.6), 35.6)], [tcap((404.5, 2011.5), 30.0, (391.2, 2026.2), 19.4)], [tcap((396, 2010), 21.0, (383.4, 2034.2), 11.0)]]
    head = [[ell(359.8, 2027.6, 13.0, 13.6)], [tcap((361, 2029), 12.0, (367.5, 2038), 7.2)]]
    lw = [2.9, 2.8, 2.7, 2.6, 2.6]
    legs = [[ribbon([(353, 2033.5), (343, 2038.6), (332, 2040.6), (322, 2039.4), (316, 2036.6)], lw)],
            [ribbon([(357, 2040), (346, 2047.6), (334, 2050.6), (323, 2053), (317.4, 2056)], lw)],
            [ribbon([(352, 2044), (343.5, 2051.6), (334.5, 2057), (328.6, 2062.8), (326.4, 2068.2)], lw)],
            [ribbon([(361, 2038), (356, 2046), (352, 2054.4), (349.6, 2063), (348.8, 2071.2)], lw)]]
    # 소용돌이 줄은 수식으로 그린다(아르키메데스 나선 — 가운데 (409.5, 1996.5)에서 왼쪽으로 시작해 시계 방향으로 0.925바퀴, 반지름 3 → 29.7).
    # 실제 그림의 줄을 따라 그리지 않는다: 맞춘 것은 가운데 자리 · 도는 방향 · 굵기뿐이다
    sw = [(409.5 + (3.0 + 4.6 * q) * np.cos(np.pi + q), 1996.5 + (3.0 + 4.6 * q) * np.sin(np.pi + q)) for q in np.linspace(0, 1.85 * np.pi, 16)]
    swirl = [[ribbon(sw, [1.5] * 16)]]
    return head + legs, shell, swirl


def reptile_parts():
    """목이 긴 바다 파충류 (x 556 ~ 화면 밖, y 1929 ~ 2180): 왼쪽으로 길게 뻗은 목과 작은 머리(주둥이가 아래로 처진다), 통통한 몸, 오른쪽 위로 가늘어지며 화면 밖으로 나가는 꼬리,
    아래로 처진 잎 모양의 앞 지느러미, 오른쪽으로 뻗은 뒤 지느러미, 그 위로 몸 뒤에서 비죽 나온 먼 쪽 지느러미(한 단계 짙다).
    잰 것(자리 · 크기): 주둥이 끝 (556, 2143) · 머리 y 2129 ~ 2148.5, 목의 굵기 15 ~ 19, 몸이 가장 굵은 곳 82(등 (844, 2053) ↔ 배 (890, 2120)), 꼬리가 화면 끝에서 y 1929 ~ 1935,
    앞 지느러미 x 841 ~ 929 · 아래 끝 y 2180, 뒤 지느러미 x ~ 1054 · y 2041 ~ 2067, 먼 쪽 지느러미의 끝 (1003.5, 2009).
    생김새는 직접 그렸다: 몸은 '등뼈 + 폭', 지느러미 셋은 끝이 둥근 잎 꼴. → (먼 쪽 지느러미, 몸 + 지느러미 둘)"""
    spine = [(558.5, 2142.8), (567, 2140.2), (577, 2138.7), (589, 2139.5), (596, 2140.2), (604, 2140.8), (640, 2142.8), (676, 2141.8), (712, 2138.4), (744, 2132.4), (776, 2128.2),
             (812.8, 2115.8), (867, 2087), (914.4, 2052.4), (954.6, 2014.6), (973, 1994.3), (993.6, 1977.5), (1016.3, 1964.4), (1039, 1951.6), (1062, 1939.9), (1112, 1917)]
    hw = [2.6, 8.6, 10.0, 8.3, 7.6, 8.0, 9.0, 9.4, 9.0, 10.4, 17.6, 29.6, 41, 40, 26, 16, 10, 7.8, 5.6, 3.6, 0.6]
    body = ribbon(spine, hw)
    front = ribbon([(852, 2132), (870, 2145.5), (886, 2154.5), (900, 2161), (912, 2166), (919, 2168.2)], [15, 17.5, 17.5, 16, 13.5, 10.8])
    rear = ribbon([(958, 2058), (980, 2056), (1000, 2054.5), (1020, 2053.5), (1038, 2051.4), (1047, 2049.4)], [10, 12, 13.2, 13.2, 10.2, 7.2])
    far = ribbon([(970, 2023), (984, 2018.8), (994, 2014.4), (999.6, 2011.2)], [8, 7.6, 6.2, 4.0])
    return [[far]], [[body], [front], [rear]]


def animal_layers():
    """뒤에서 앞으로 [(색, 모양들)]: 암모나이트(머리 · 다리 → 껍데기 → 줄) → 파충류(먼 쪽 지느러미 → 몸) → 물고기(짙은 것 → 밝은 것)"""
    dark, shell, swirl = ammonite_parts()
    fd = [sh for k, x, y in FISH if k == 'd' for sh in fish_parts(x, y)]
    fl = [sh for k, x, y in FISH if k == 'l' for sh in fish_parts(x, y)]
    far, rept = reptile_parts()
    return [(AMMO_DARK, dark), (AMMO, shell), (AMMO_DARK, swirl), (REPT_FAR, far), (REPTILE, rept), (FISH_D, fd), (FISH_L, fl)]


# ───────────────────────── 쓰기 · 미리 보기 · 맞대 보기 ─────────────────────────
def loop_path(lp, hole=False):
    if lp[0] == 'e':
        _, cx, cy, ra, rb, deg = lp
        c, s_ = np.cos(np.deg2rad(deg)), np.sin(np.deg2rad(deg))
        p0 = css((cx + ra * c, cy + ra * s_))
        p1 = css((cx - ra * c, cy - ra * s_))
        r = '%s %s %s' % (fnum(ra / 3.0), fnum(rb / 3.0), fnum(deg))
        sw = 0 if hole else 1
        return 'M%s %sA%s 1 %d %s %sA%s 1 %d %s %sZ' % (fnum(p0[0]), fnum(p0[1]), r, sw, fnum(p1[0]), fnum(p1[1]), r, sw, fnum(p0[0]), fnum(p0[1]))
    segs = oriented(lp)
    if hole:
        segs = [(p1, c2, c1, p0) for p0, c1, c2, p1 in reversed(segs)]
    return to_path(segs)


def layer_path(shapes):
    """모양들 → path 하나. 바깥 고리는 모두 같은 방향, 구멍은 반대 방향(nonzero 채움에서 겹친 조각은 합쳐지고 구멍은 뚫린다)"""
    return ''.join(loop_path(lp, hole=i > 0) for sh in shapes for i, lp in enumerate(sh))


def all_layers(d):
    back, front = measured_layers(d)
    return back, animal_layers(), front


def write_ts():
    d = load_fit()
    back, animals, front = all_layers(d)
    row = lambda ls: '\n'.join("  ['%s', '%s']," % (fill, layer_path(shapes)) for fill, shapes in ls if shapes)
    body = """/* 만든 파일 — 직접 고치지 않는다. scripts/devtools/gen_sea_scene.py 가 쓴다(무엇을 재고 무엇을 그렸는지는 그 파일 머리말). */

/** 밝은 물의 색 — 물속 그림의 맨 뒤 면 (quiz.css 의 .sea-layer 바탕과 같다) */
export const SS_WATER = '%s';

/**
 * 물속 그림의 뒤쪽 (실측) — 뒤에서 앞으로 [색, path]. 좌표는 css px(화면 폭 360), y 0 = 물속 층의 위 끝(화면 y 1862/1080 px).
 * 물속 언덕(%s, 윗선은 실측 · 넓은 화면에서는 양옆으로 뻗는다) → 밝은 잔물결 → 짙은 잔물결
 */
export const SS_BACK: readonly (readonly [fill: string, d: string])[] = [
%s
];

/**
 * 동물 셋 (직접 그린 그림 — 실제 그림에서는 자리 · 크기 · 자세 · 색만 가져왔다) — 뒤에서 앞으로 [색, path]:
 * 암모나이트의 머리 · 다리 → 껍데기 → 소용돌이 줄 → 바다 파충류의 먼 쪽 지느러미 → 몸 · 지느러미 둘 → 물고기(짙은 것 넷 → 밝은 것 넷)
 */
export const SS_ANIMALS: readonly (readonly [fill: string, d: string])[] = [
%s
];

/**
 * 물속 그림의 앞쪽 (실측) — 뒤에서 앞으로 [색, path]:
 * 먼 능선 → 바닥(+ 왼쪽 바위 둔덕 · 오른쪽 턱, 넓은 화면에서는 양옆으로 뻗는다) → 바닥의 잔무늬 → 물풀 → 옅은 돌 → 짙은 바위 · 돌
 */
export const SS_FRONT: readonly (readonly [fill: string, d: string])[] = [
%s
];
""" % (WATER, HILL, row(back), row(animals), row(front))
    open(OUT_TS, 'w', encoding='utf-8', newline='\n').write(body)
    n = sum(1 if lp[0] == 'e' else len(lp) for ls in (back, animals, front) for _, shapes in ls for sh in shapes for lp in sh)
    print('→ %s  (면 %d, 조각 %d, %.1f KB)' % (os.path.relpath(OUT_TS, ROOT), len(back) + len(animals) + len(front), n, len(body.encode('utf-8')) / 1024.0))


def render(d, animals=True, y0=TOP - 30, y1=BOT):
    back, an, front = all_layers(d)
    return paint(back + (an if animals else []) + front, y0, y1)


def water_top(a):
    """기둥마다 물가의 밝은 테 아래에서 물 색이 처음 나오는 줄 (기기 px)"""
    w = np.abs(np.asarray(a[TOP - 30:TOP + 80], float) - np.array(rgb(WATER), float)).max(axis=2) <= 6
    return TOP - 30 + np.argmax(w, axis=0)


def ui_mask(a):
    """음성 모드 캡처 a 에서 UI 가 덮는 곳: 마이크 원 + 그림자, 고리, 키캡 셋, 아래 막대 — 캡처에서 청록이 아닌 곳을 3px 부풀린 것 + 원 둘레"""
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    rr = np.hypot(xx - MIC[0], yy - MIC[1])
    return ~scene_mask(a, 3) | (rr < 194) | ((rr > 195) & (rr < 204))


def check(out_png):
    from PIL import Image
    import cv2
    T, SRC = load_full()
    d = load_fit()
    y0 = TOP - 30
    real, src = T[y0:BOT], SRC[y0:BOT]
    mine = render(d, True, y0, BOT)
    bare = render(d, False, y0, BOT)
    ex = animal_mask(real, y0)
    # 견주는 곳: 물가의 밝은 테(땅 풍경 DinoScene 의 몫) 아래 ~ svg 의 아래 끝(그 밑은 시스템 막대)
    area = np.arange(y0, BOT)[:, None] > water_top(T)[None, :] + 3
    area[SVG_BOT - y0:] = False
    # 1) 색 띠의 경계: 우리 그림에서 같은 방법으로 다시 재서 실제와 기둥마다 견준다
    ones = np.ones(T.shape[:2], np.uint8)
    full = T.copy()
    full[y0:BOT] = bare
    cls_r, cls_m = class_map(T), class_map(full)
    print('색 띠의 경계 (우리 - 실제, 기기 px. 실제 그림의 4px 덩어리 톱니 때문에 기둥마다의 값은 ±0.5 흔들린다 → 9기둥 평균도 같이):')
    worst_all = 0.0
    for name, uppers, lower, ya, yb_, tol, half, sep in BAND_FITS:
        pr = {p_[0]: (p_[1], p_[2]) for p_ in drop_outliers(col_edges(T, SRC, cls_r, uppers, lower, ya, yb_))}     # 동물 · 물풀에 물든 기둥은 뺀다 (잴 때와 같다)
        pm = {p_[0]: p_[1] for p_ in col_edges(full, ones, cls_m, uppers, lower, ya, yb_)}
        xs = np.array(sorted(set(pr) & set(pm)))
        dy = np.array([pm[x] - pr[x][0] for x in xs])
        sm = np.array([dy[np.abs(xs - x) <= 4].mean() for x in xs])
        exact = np.array([pr[x][1] != 3 for x in xs])
        worst_all = max(worst_all, float(np.abs(sm[exact]).max()))
        print('  %-5s 기둥 %4d  평균 %+.2f  rms %.2f  가장 큰 %.2f (x %d)  | 9기둥 평균의 가장 큰 %.2f (x %d)  | 녹화에서 읽은 곳만: 가장 큰 %.2f' % (
            name, len(xs), dy.mean(), np.sqrt((dy ** 2).mean()), np.abs(dy).max(), xs[np.abs(dy).argmax()], np.abs(sm).max(), xs[np.abs(sm).argmax()],
            np.abs(dy[~exact]).max() if (~exact).any() else 0))
    print('  → 정확한 캡처에서 읽은 곳의 가장 큰 경계 오차(9기둥 평균) %.2f px' % worst_all)
    # 2) 다른 px: 동물을 뺀 곳 / 동물 자리
    diff = np.abs(mine - real).max(axis=2)
    known = (src > 0) & area
    vis = (src == 1) & area                            # 음성 모드에서 보이는 곳 (새 캡처에서 읽은 곳)
    for name, m in (('음성 모드에서 보이는 곳(동물 빼고)', vis & ~ex), ('아래 막대 · 원 뒤(동물 빼고)', known & ~vis & ~ex), ('동물 자리', known & ex)):
        print('%s: %d px 가운데 차이 16 넘는 것 %d (%.2f%%) · 32 넘는 것 %d' % (name, m.sum(), (diff[m] > 16).sum(), 100.0 * (diff[m] > 16).mean(), (diff[m] > 32).sum()))
    thick = cv2.erode(((diff > 16) & known & ~ex).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    n, lb, st, _ = cv2.connectedComponentsWithStats(thick.astype(np.uint8), connectivity=8)
    top = sorted([(int(st[i, 4]), int(st[i, 0]), int(st[i, 1]) + y0, int(st[i, 2]), int(st[i, 3])) for i in range(1, n)], reverse=True)[:12]
    print('  3px 보다 굵게 어긋난 곳 (넓이, x, y, 폭, 높이):', top)
    # 3) 동물: 실제 동물이 차지한 곳과 우리 동물이 겹치는 비율
    an = np.abs(mine - bare).max(axis=2) > 12
    rl = (np.abs(real - bare).max(axis=2) > 12) & known
    for name, bx in (('암모나이트', BOX_AMMO), ('바다 파충류', BOX_REPT), ('물고기 떼', BOX_FISH)):
        r = (slice(bx[1] - y0, bx[3] - y0), slice(bx[0], bx[2]))
        kn = known[r]
        a_, b_ = an[r] & kn, rl[r] & kn
        ys, xs = np.nonzero(b_)
        ym, xm = np.nonzero(a_)
        print('  %-6s 실제 x %4d ~ %4d  y %4d ~ %4d (넓이 %5d) | 우리 x %4d ~ %4d  y %4d ~ %4d (넓이 %5d) | 겹침 %.3f' % (
            name, xs.min() + bx[0], xs.max() + bx[0], ys.min() + bx[1], ys.max() + bx[1], b_.sum(),
            xm.min() + bx[0], xm.max() + bx[0], ym.min() + bx[1], ym.max() + bx[1], a_.sum(), (a_ & b_).sum() / float((a_ | b_).sum())))
    out = mine.astype(np.uint8).copy()
    out[(diff > 16) & known] = (255, 0, 0)
    out[src == 0] = (out[src == 0] * 0.5 + np.array([70, 70, 70])).astype(np.uint8)
    Image.fromarray(out).save(out_png)
    print('→', out_png, '(빨강 = 차이 16 넘는 곳, 흐린 곳 = 실제 그림을 보지 못한 곳)')


def shot(path, ref=REF_A):
    """우리 화면 캡처를 실제 캡처(기본 u7_hf_off, --ref 로 바꾼다 — 리스닝은 u7_lq)와 물 영역에서 맞댄다 (양쪽의 UI 가 덮는 곳과 물가의 밝은 테 위, 시스템 막대는 뺀다)"""
    import cv2
    a = load_rgb(ref).astype(float)
    b = load_rgb(path).astype(float)
    if a.shape != b.shape:
        raise SystemExit('크기가 다르다: %s' % (b.shape,))
    m = ~ui_mask(a) & scene_mask(b, 3)
    m[:TOP - 30] = False
    m[SVG_BOT:] = False
    m &= np.arange(a.shape[0])[:, None] > water_top(a)[None, :] + 3
    diff = np.abs(a - b).max(axis=2)
    ex = np.zeros(a.shape[:2], bool)
    ex[TOP - 30:BOT] = animal_mask(a[TOP - 30:BOT], TOP - 30)
    print('물 영역(UI 밖) %d px' % m.sum())
    for name, mm in (('전체', m), ('동물 빼고', m & ~ex), ('동물 자리', m & ex)):
        print('  %-6s %7d px  차이 16 넘는 것 %6d (%.2f%%) · 32 넘는 것 %6d (%.2f%%)' % (name, mm.sum(), (diff[mm] > 16).sum(), 100.0 * (diff[mm] > 16).mean(), (diff[mm] > 32).sum(), 100.0 * (diff[mm] > 32).mean()))
    thick = cv2.erode(((diff > 16) & m & ~ex).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    n, lb, st, _ = cv2.connectedComponentsWithStats(thick.astype(np.uint8), connectivity=8)
    top = sorted([(int(st[i, 4]), int(st[i, 0]), int(st[i, 1]), int(st[i, 2]), int(st[i, 3])) for i in range(1, n)], reverse=True)[:12]
    print('  동물 밖에서 3px 보다 굵게 어긋난 곳 (넓이, x, y, 폭, 높이):', top)
    # 색 띠의 경계
    ones = np.ones(a.shape[:2], np.uint8)
    known = m.astype(np.uint8)
    ca, cb = class_map(a), class_map(b)
    for name, uppers, lower, ya, yb_, tol, half, sep in BAND_FITS:
        ea, eb = col_edges(a, known, ca, uppers, lower, ya, min(yb_, 2330)), col_edges(b, known, cb, uppers, lower, ya, min(yb_, 2330))
        if not len(ea) or not len(eb):
            print('  경계 %-5s 견줄 기둥이 없다 (실제 %d · 우리 %d)' % (name, len(ea), len(eb)))
            continue
        pr = {p_[0]: p_[1] for p_ in drop_outliers(ea)}        # 동물 · 물풀에 물든 기둥은 뺀다 (잴 때와 같다)
        pm = {p_[0]: p_[1] for p_ in eb}
        xs = np.array(sorted(set(pr) & set(pm)))
        if not len(xs):
            continue
        dy = np.array([pm[x] - pr[x] for x in xs])
        sm = np.array([dy[np.abs(xs - x) <= 4].mean() for x in xs])
        print('  경계 %-5s 기둥 %4d  평균 %+.2f  rms %.2f  가장 큰 %.2f (x %d)  | 9기둥 평균의 가장 큰 %.2f (x %d)' % (
            name, len(xs), dy.mean(), np.sqrt((dy ** 2).mean()), np.abs(dy).max(), xs[np.abs(dy).argmax()], np.abs(sm).max(), xs[np.abs(sm).argmax()]))
    if '--out' in sys.argv:
        from PIL import Image
        o = b.astype(np.uint8).copy()
        o[(diff > 16) & m] = (255, 0, 0)
        o[~m] = (o[~m] * 0.4).astype(np.uint8)
        Image.fromarray(o[TOP - 40:BOT]).save(sys.argv[sys.argv.index('--out') + 1])


if __name__ == '__main__':
    if '--compose' in sys.argv:
        compose()
    if '--fit' in sys.argv:
        fit()
    if '--shot' in sys.argv:
        shot(sys.argv[sys.argv.index('--shot') + 1], sys.argv[sys.argv.index('--ref') + 1] if '--ref' in sys.argv else REF_A)
    elif '--check' in sys.argv:
        check(sys.argv[sys.argv.index('--check') + 1])
    else:
        write_ts()
