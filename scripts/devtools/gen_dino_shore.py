"""학습 화면 풍경의 물가(짙은 풀 띠의 아랫변) + 그 아래 밝은 테를 실제 캡처에서 재서 src/components/dinoShoreArt.ts 로 쓴다.

  python scripts/devtools/gen_dino_shore.py                     저장해 둔 실측(dino_shore_fit.json)으로 ts 를 다시 쓴다
  python scripts/devtools/gen_dino_shore.py --fit <캡처> ...    실제 캡처(정답 패널이 떠 있어 물가가 보이는 화면)에서 다시 잰다 → json → ts
      캡처는 여러 장을 줄 수 있다(앞의 것에서 가려진 기둥은 뒤의 것에서 읽는다 — 말풍선 · '^' 단추). 끝까지 가려진 기둥은
      ref/flip/u1207/sea_full.png(물속 그림을 모은 것)의 밝은 테로 메운다.
  python scripts/devtools/gen_dino_shore.py --check <우리 캡처> <실제 캡처>   물가 · 테의 아래 끝을 기둥마다 맞대어 차이를 찍는다

무엇을 쟀나 (2026-12-24, 실제 1.2.445 의 r24_lq_q1_done · r24_vq_q1_done · r24_eq_q1_done + 1.2.441 의 u7_a_panel — 네 장이 같은 그림):
  - 물가 = 풀(#638157)이 끝나는 줄. 초록 채널이 160 을 넘는 자리를 기둥마다 소수 px 로 읽는다.
  - 밝은 테(#8ecbc9)는 굵기가 한결같지 않다: 화면 왼쪽 끝 9.6 → x 150 에서 14 → 가운데(x 540) 1.7 → 오른쪽 끝 14.5 (기기 px).
    굵기 = 물가 아래에서 빨강 채널이 물(110) 위로 올라온 몫을 더한 값((r − 110) / 32).
  - 2026-11-14 에 손으로 적었던 선은 굵기 2(css)의 한결같은 줄이었고 0.3 쯤 아래였다.
좌표: DinoScene 의 viewBox(폭 360, y 165 = 정답 패널의 위 끝 = 화면 y 1955/1080 px). 화면 밖(넓은 화면)은 예전 선의 끝을 이어 쓴다 — 본 적 없는 곳이다.
"""
import sys, os, json
import numpy as np
from PIL import Image

sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
FIT_JSON = os.path.join(HERE, 'dino_shore_fit.json')
OUT_TS = os.path.join(REPO, 'src', 'components', 'dinoShoreArt.ts')
SEA_FULL = os.path.join(REPO, 'ref', 'flip', 'u1207', 'sea_full.png')
PANEL_Y = 1955            # 정답 패널의 위 끝(화면 px) = viewBox y 165
GRASS = np.array([99, 129, 87.]); WATER = np.array([110, 183, 179.]); LIGHT = '#8ecbc9'
Y0, Y1 = 1825, 1930       # 물가를 찾는 줄


def load(p):
    return np.asarray(Image.open(p if os.path.isabs(p) else os.path.join(REPO, p)).convert('RGB')).astype(float)


def col_fit(X, x):
    """기둥 하나: (물가의 y, 테의 굵기) — 기기 px. 가려졌으면 None"""
    col = X[Y0:Y1, max(0, x - 1):min(1080, x + 2)].mean(1)
    r, g = col[:, 0], col[:, 1]; n = len(col)
    isg = np.abs(col - GRASS).max(1) < 16
    isw = np.abs(col - WATER).max(1) < 14
    best = None
    for k in range(4, n - 12):
        if g[k] < 160 <= g[k + 1] and isg[k - 3:k].all():
            end = next((j for j in range(k + 1, min(n - 5, k + 26)) if isw[j:j + 5].all()), None)
            if end is None or (g[k + 2:end] < 170).any(): continue
            best = (k, end)
    if not best: return None
    k, end = best
    top = Y0 + k + (160 - g[k]) / (g[k + 1] - g[k]) + 0.5
    return float(top), float(((r[k + 1:end + 1] - 110) / 32).clip(0, 1).sum())


def sea_fit(X, x):
    """물속 그림을 모은 것(물가 위는 검정)에서: 첫 밝은 줄 · 굵기"""
    col = X[Y0:Y1, max(0, x - 1):x + 2].mean(1); r, g = col[:, 0], col[:, 1]
    lit = np.nonzero((r > 100) & (g > 170))[0]
    if not len(lit): return None
    k = lit[0]; t = 0.0; z = 0
    for v in ((r[k:k + 40] - 110) / 32).clip(0, 1):
        if v < 0.06:
            z += 1
            if z >= 4: break
        else: z = 0
        t += v
    return Y0 + k + (1 - min(1, g[k] / 195.0)), t


def measure(caps):
    imgs = [load(c) for c in caps]
    res = [None] * 1080
    for x in range(1080):
        for X in imgs:
            res[x] = col_fit(X, x)
            if res[x]: break
    miss = [x for x in range(1080) if res[x] is None]
    if miss and os.path.exists(SEA_FULL):
        S = load(SEA_FULL)
        both = [(sea_fit(S, x), res[x]) for x in range(880, 1080) if res[x] is not None]
        both = [(a, b) for a, b in both if a]
        d0 = float(np.mean([a[0] - b[0] for a, b in both])); d1 = float(np.mean([a[1] - b[1] for a, b in both]))
        for x in miss:
            s = sea_fit(S, x)
            if s: res[x] = (s[0] - d0, max(0.0, s[1] - d1))
    left = [x for x in range(1080) if res[x] is None]
    print('캡처에서 읽지 못한 기둥:', len(miss), '· 끝내 못 읽은 기둥:', len(left))
    xs = np.array([x for x in range(1080) if res[x] is not None], float)
    top = np.array([res[int(x)][0] for x in xs]); thick = np.array([res[int(x)][1] for x in xs])
    # 10 css(30 px)마다: 둘레 ±14 px 를 곧은 선으로 맞춘 값(디더링 · 한 기둥의 튐을 고른다)
    knots = []
    for cx in range(0, 361, 10):
        px = min(cx * 3, 1079)
        m = np.abs(xs - px) <= 14
        if m.sum() < 6: m = np.abs(xs - px) <= 30
        def at(v):
            A = np.stack([xs[m] - px, np.ones(m.sum())], 1)
            return float(np.linalg.lstsq(A, v[m], rcond=None)[0][1])
        knots.append([cx, round(165 + (at(top) - PANEL_Y) / 3, 3), round(max(0.0, at(thick)) / 3, 3)])
    # 화면의 오른쪽 끝(x 360 = 1080 px)은 마지막 기둥(1079)까지의 기울기로 한 칸 더
    json.dump({'knots': knots, 'caps': [os.path.basename(c) for c in caps]}, open(FIT_JSON, 'w'), separators=(',', ':'))
    print('잰 값 →', FIT_JSON)
    return knots


def fnum(v):
    s = '%.3f' % v
    return s.rstrip('0').rstrip('.') if '.' in s else s


def spline(P):
    """점들을 지나는 매끈한 선(Catmull-Rom → 3차 베지어) — 'C…' 조각들"""
    P = [np.array(p, float) for p in P]; out = []
    for i in range(len(P) - 1):
        p0 = P[i - 1] if i else 2 * P[0] - P[1]; p1, p2 = P[i], P[i + 1]
        p3 = P[i + 2] if i + 2 < len(P) else 2 * P[-1] - P[-2]
        c1 = p1 + (p2 - p0) / 6; c2 = p2 - (p3 - p1) / 6
        out.append('C%s %s %s %s %s %s' % tuple(fnum(v) for v in (*c1, *c2, *p2)))
    return ''.join(out)


def paths(knots):
    top = [(x, y) for x, y, t in knots]; bot = [(x, y + t) for x, y, t in knots]
    (x0, y0), (x1, y1) = top[0], top[-1]; t0, t1 = knots[0][2], knots[-1][2]
    s0 = (top[1][1] - y0) / 10; s1 = (y1 - top[-2][1]) / 10
    # 화면 밖: 예전 선의 끝(왼쪽 136 ~ 138, 오른쪽 136 ~ 138)으로 천천히 돌아간다
    lead = 'M-1080 136Q-300 138 -170 %s' % fnum(y0 - 1.2)
    lead += 'Q-60 %s -30 %s' % (fnum(y0 - 1.2), fnum(y0 - 30 * s0 * 0.55))
    lead += 'Q-12 %s 0 %s' % (fnum(y0 - 12 * s0), fnum(y0))
    tail = 'Q%s %s 390 %s' % (fnum(372), fnum(y1 + 12 * s1), fnum(y1 + 2.1))
    tail += 'Q420 %s 560 137Q700 136 930 137L1440 138' % fnum(y1 + 3.6)
    shore = lead + spline(top) + tail
    # 테: 윗변(물가) + 아랫변(물가 + 굵기)을 거꾸로
    rb = [(x, y) for x, y in reversed(bot)]
    band = lead + spline(top) + tail
    band += 'L1440 %s' % fnum(138 + t1)
    band += 'L930 %sQ700 %s 560 %sQ420 %s 390 %s' % (fnum(137 + t1), fnum(136 + t1), fnum(137 + t1), fnum(y1 + 3.6 + t1), fnum(y1 + 2.1 + t1))
    band += 'Q372 %s 360 %s' % (fnum(y1 + 12 * s1 + t1), fnum(rb[0][1]))
    band += spline(rb)
    band += 'Q-12 %s -30 %s' % (fnum(y0 - 12 * s0 + t0), fnum(y0 - 30 * s0 * 0.55 + t0))
    band += 'Q-60 %s -170 %s' % (fnum(y0 - 1.2 + t0), fnum(y0 - 1.2 + t0))
    band += 'Q-300 %s -1080 %sz' % (fnum(138 + t0), fnum(136 + t0))
    return shore, band


def write_ts(knots):
    shore, band = paths(knots)
    src = '''/* 만든 파일 — 직접 고치지 않는다. scripts/devtools/gen_dino_shore.py 가 쓴다(무엇을 어떻게 쟀는지는 그 파일 머리말). */

/**
 * 물가: 짙은 풀 띠의 아랫변 (실측 — 화면 폭 360 안에서 10 마다 잰 점을 매끈하게 이은 선, 그 밖은 예전 선의 끝).
 * 좌표는 DinoScene 의 viewBox(y 165 = 정답 패널의 위 끝). 'M … ' 로 시작하는 열린 선이다 — 닫아서 오려 내는 틀로도 쓴다.
 */
export const DS_SHORE = '%s';

/** 물가 아래의 밝은 테 — 굵기가 한결같지 않다(왼쪽 3.2 → 4.7 → 가운데 0.6 → 오른쪽 4.8 css px, 실측) */
export const DS_SHORE_BAND = '%s';
export const DS_SHORE_FILL = '%s';
''' % (shore, band, LIGHT)
    open(OUT_TS, 'w', encoding='utf-8', newline='\n').write(src)
    print('→', OUT_TS, len(src), 'bytes')


def check(ours, real):
    A = load(ours); B = load(real); d0 = []; d1 = []
    for x in range(0, 1080, 4):
        a = col_fit(A, x); b = col_fit(B, x)
        if a and b: d0.append(a[0] - b[0]); d1.append((a[0] + a[1]) - (b[0] + b[1]))
    d0 = np.array(d0); d1 = np.array(d1)
    print('기둥 %d: 물가 차이 평균 %+.2f · rms %.2f · 최대 %.2f / 테의 아래 끝 평균 %+.2f · rms %.2f · 최대 %.2f (기기 px, 우리 − 실제)' % (
        len(d0), d0.mean(), np.sqrt((d0 ** 2).mean()), np.abs(d0).max(), d1.mean(), np.sqrt((d1 ** 2).mean()), np.abs(d1).max()))


if __name__ == '__main__':
    a = sys.argv[1:]
    if a and a[0] == '--check':
        check(a[1], a[2])
    else:
        knots = measure(a[1:]) if a and a[0] == '--fit' else json.load(open(FIT_JSON))['knots']
        write_ts(knots)
