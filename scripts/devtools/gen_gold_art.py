"""gen_gold_art.py : 학습 통계 > 어휘력 탭의 금빛 '나의 어휘력' 카드를 실제 캡처(phone/u7_stv_0.png, 1.2.441)에서 재서
  src/components/goldArt.ts   — 트로피(부분별 윤곽 + 잰 색) · 월계수(윤곽)
  src/styles/vocabgold.css    — 카드 바탕의 세로 그러데이션 · 빛무리 · 빛살(여덟 갈래)
을 만든다. 만든 파일은 직접 고치지 않는다.

잰 것(기기 px, 화면 왼쪽 위 기준 — 상태 막대 포함):
- 빛살: 한가운데 (540, 686.5) 에서 퍼지는 여덟 갈래. 45도마다 어두운 쪽 19도 · 밝은 쪽 26도, 모서리는 1.7도에 걸쳐 바뀐다.
  어두운 쪽은 22.45도(위가 0, 시계 방향)에서 시작한다. 빛무리는 반지름 453 에서 바탕색 #887343 이 된다.
- 바탕: 위쪽은 #887343 그대로, y 860 ~ 1390 사이에서 #3b352b 로 내려간다(양 끝이 느린 곡선).
- 트로피: x 406 ~ 674 · y 588 ~ 815. 컵은 왼쪽 반이 밝고 오른쪽 반이 어둡다. 컵 위에 옅은 원(가운데 479.4, 599.8 · 반지름 120.2)이 얹혀 있다.
트로피는 흔한 물건의 그림이라 윤곽을 따서 쓴다(캐릭터 · 로고가 아니다). 별의 꼭짓점은 확대해서 읽은 값이다."""
import sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
import numpy as np
import cv2
from PIL import Image

S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
ROOT = 'c:/Data/(PROJECTS)/junyoung_voca/'
CAP = 'u7_stv_0'
I = np.asarray(Image.open(S + CAP + '.png').convert('RGB')).astype(float)

# ---------- 카드의 자리 ----------
IN_X0, IN_Y0 = 72.0, 445.5          # 금빛 면(테두리 안쪽)의 왼쪽 위
CX, CY, PHI = 540.0, 686.5, 22.75   # 빛살의 한가운데, 어두운 쪽이 시작하는 각(모서리의 끝)
BASE = np.array([136.0, 115.0, 67.0])


def hexc(c):
    return '#%02x%02x%02x' % tuple(int(round(float(v))) for v in c)


def f(v, n=2):
    s = f'{v:.{n}f}'.rstrip('0').rstrip('.')
    return s if s not in ('-0', '') else '0'


# ---------- 1. 빛무리 · 빛살의 반지름 프로필 ----------
y0, y1, x0, x1 = 448, 756, 75, 1005
mask = np.zeros(I.shape[:2], bool); mask[y0:y1, x0:x1] = True
for (a, b, c, d) in ((105, 480, 335, 560), (645, 485, 970, 560), (398, 584, 682, 760)):   # 제목 · 날짜 알약 · 트로피
    mask[b:d, a:c] = False
ys, xs = np.nonzero(mask)
dx = xs - CX; dy = ys - CY
rr = np.hypot(dx, dy); uu = (np.degrees(np.arctan2(dx, -dy)) - PHI) % 45.0
vv = I[ys, xs]
R, D, B = [], [], []
for r0 in range(102, 462, 6):
    md = (rr >= r0) & (rr < r0 + 6) & (uu > 3) & (uu < 15)
    mb = (rr >= r0) & (rr < r0 + 6) & (uu > 22) & (uu < 41)
    if md.sum() < 8 or mb.sum() < 8: continue
    R.append(r0 + 3); D.append(vv[md].mean(0)); B.append(vv[mb].mean(0))
R = np.array(R, float); D = np.array(D); B = np.array(B)
# 트로피 뒤(r < 105)는 보이지 않는다 → 곧게 늘린다(255 에서 멈춤)
kd = (D[0] - D[4]) / (R[4] - R[0]); kb = (B[0] - B[4]) / (R[4] - R[0])
R = np.concatenate([[0.0], R]); D = np.vstack([np.minimum(255, D[0] + kd * R[1]), D]); B = np.vstack([np.minimum(255, B[0] + kb * R[1]), B])
END = float(R[np.argmax(np.abs(D - BASE).max(1) < 0.3)]) if (np.abs(D - BASE).max(1) < 0.3).any() else R[-1]


def model(x, y):
    """바탕(빛무리 + 빛살) — 판 위쪽에서만 맞다"""
    ddx = x - CX; ddy = y - CY
    r = np.hypot(ddx, ddy); u = (np.degrees(np.arctan2(ddx, -ddy)) - PHI) % 45
    d = np.stack([np.interp(r, R, D[:, k]) for k in range(3)], -1); b = np.stack([np.interp(r, R, B[:, k]) for k in range(3)], -1)
    up = np.clip((u - 17.8) / 1.7, 0, 1); dn = np.clip((u - 43.85) / 1.7, 0, 1)
    lvl = np.where(u < 30, up, 1 - dn)
    lvl = np.where(u < 0.55, np.clip(1 - (u + 1.15) / 1.7, 0, 1), lvl)
    return d + (b - d) * lvl[..., None]


def simplify(xsv, cols, tol):
    """(자리, 색) 꺾은선을 tol 단계 안에서 줄인다"""
    keep = [0, len(xsv) - 1]

    def rec(a, b):
        if b - a < 2: return
        t = (xsv[a + 1:b] - xsv[a]) / (xsv[b] - xsv[a])
        lin = cols[a] + (cols[b] - cols[a]) * t[:, None]
        err = np.abs(cols[a + 1:b] - lin).max(1)
        k = int(err.argmax())
        if err[k] > tol:
            keep.append(a + 1 + k); rec(a, a + 1 + k); rec(a + 1 + k, b)
    rec(0, len(xsv) - 1)
    return sorted(set(keep))


def stops(xsv, cols, tol=0.7, unit='px'):
    k = simplify(np.asarray(xsv, float), np.asarray(cols, float), tol)
    return ', '.join(f'{hexc(cols[i])} {f(xsv[i])}{unit}' for i in k)


m = R <= 459
rad_d = stops(R[m] / 3, D[m]); rad_b = stops(R[m] / 3, B[m])

# ---------- 2. 바탕의 세로 그러데이션 (빛살이 닿지 않는 옆 띠 x 86 ~ 94) ----------
yy = np.arange(452, 1550)
col = I[452:1550, 86:95].mean(1)
col[yy < 800] = BASE
# 줄마다 ±1 단계씩 흔들린다 → 24px 평균으로 고른 뒤 줄인다
ker = np.ones(25) / 25
col = np.stack([np.convolve(np.pad(col[:, k], 12, mode='edge'), ker, mode='valid') for k in range(3)], 1)
base_stops = stops((yy - IN_Y0) / 3, col, 1.0)

css = f"""/* 만든 파일 — scripts/devtools/gen_gold_art.py (실제 앱 1.2.441 캡처 u7_stv_0 에서 잰 값). 직접 고치지 않는다. */
/* 금빛 '나의 어휘력' 카드의 바탕: 위는 금빛 그대로, 가운데에서 어두운 갈색으로 내려간다 */
.screen.stats .vt-gold-in {{
  background: linear-gradient(180deg, {base_stops});
}}
/* 트로피 뒤의 빛무리(어두운 갈래의 색) — 반지름 {f(END / 3)} 에서 바탕색이 된다 */
.screen.stats .vt-rays {{
  position: absolute;
  left: 0;
  top: 0;
  width: 312px;
  height: 134px;
  pointer-events: none;
  background: radial-gradient(circle at {f(CX / 3 - IN_X0 / 3, 3)}px {f((CY - IN_Y0) / 3, 3)}px, {rad_d});
}}
/* 빛살: 45도마다 밝은 갈래 26도(여덟 갈래). 밝은 갈래의 색을 원뿔 가림으로 얹는다 */
.screen.stats .vt-rays::after {{
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at {f(CX / 3 - IN_X0 / 3, 3)}px {f((CY - IN_Y0) / 3, 3)}px, {rad_b});
  -webkit-mask-image: repeating-conic-gradient(from {f(PHI - 0.3 + 0.85)}deg at {f(CX / 3 - IN_X0 / 3, 3)}px {f((CY - IN_Y0) / 3, 3)}px, transparent 0deg 17.25deg, #000 18.95deg 43.3deg, transparent 45deg);
  mask-image: repeating-conic-gradient(from {f(PHI - 0.3 + 0.85)}deg at {f(CX / 3 - IN_X0 / 3, 3)}px {f((CY - IN_Y0) / 3, 3)}px, transparent 0deg 17.25deg, #000 18.95deg 43.3deg, transparent 45deg);
}}
"""
open(ROOT + 'src/styles/vocabgold.css', 'w', encoding='utf-8', newline='').write(css)
print('css: base stops', base_stops.count('#'), 'glow', rad_d.count('#'), 'rays', rad_b.count('#'), 'glow end r', END)

# ---------- 3. 트로피 ----------
TX0, TY0, TX1, TY1 = 404, 586, 676, 818     # 넉넉한 상자(기기 px)
PANEL_Y = 758
gy, gx = np.mgrid[TY0:TY1, TX0:TX1]
bgm = model(gx.astype(float), gy.astype(float))
bgm[gy >= PANEL_Y] = (37, 38, 39)
reg = I[TY0:TY1, TX0:TX1]
dist = np.abs(reg - bgm).max(-1)
sil = dist > 7
# 판의 윗변(757 ~ 758)은 바탕이 섞여 있다 → 위아래 줄로 메운다
row = PANEL_Y - 1 - TY0
sil[row] = sil[row - 1] & sil[row + 1]
# 덮인 정도: 안쪽은 1, 가장자리 한 줄은 '이웃 가운데 가장 뚜렷한 값'에 대한 비율
# (금색이 바탕의 빛무리와 비슷한 곳이 있어서 색 차이만으로 재면 손잡이 아랫동에 구멍이 난다)
inner_m = cv2.erode(sil.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
near = cv2.dilate(sil.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
dmax = cv2.dilate(dist.astype(np.float32), np.ones((3, 3), np.uint8))
alpha = np.where(inner_m, 1.0, np.clip(dist / np.maximum(dmax, 1.0), 0, 1)) * near


def runs(r):
    out = []; s = None
    for i, v in enumerate(r):
        if v and s is None: s = i
        if not v and s is not None:
            if i - s > 1: out.append((s, i))
            s = None
    if s is not None: out.append((s, len(r)))
    return out


H, W = sil.shape
Y = lambda y: y - TY0
X = lambda x: x - TX0
part = {k: np.zeros((H, W), np.float32) for k in ('rim', 'handL', 'handR', 'bodyL', 'bodyR', 'stemL', 'stemR', 'base')}
MID = X(540)
RIM_END, BODY_END, BASE_TOP = Y(603), Y(754), Y(800)
edges = {}
for y in range(RIM_END, BODY_END):
    rs = runs(sil[y])
    if len(rs) == 3: edges[y] = rs[1]
first3 = min(edges); last3 = max(edges)
for y in range(RIM_END, first3): edges[y] = edges[first3]          # 손잡이의 윗대가 붙은 줄: 컵의 폭은 그대로
for y in range(last3 + 1, BODY_END):
    rs = runs(sil[y])
    if not rs: continue
    a, b = rs[0][0], rs[-1][1]
    g = reg[y, :, 1]
    # 손잡이의 아랫동(어두운 금색)과 컵을 초록 값으로 가른다
    la = next((x for x in range(a, MID) if g[x] >= 200 and g[min(x + 3, W - 1)] >= 200), a)
    rb = next((x for x in range(b - 1, MID, -1) if g[x] >= 188 and g[max(x - 3, 0)] >= 188), b - 1) + 1
    edges[y] = (max(la, a), min(rb, b))
# 가려진 줄의 컵 폭이 튀지 않게: 위에서 아래로 좁아지기만 한다
prev = edges[last3]
for y in range(last3 + 1, BODY_END):
    if y not in edges: continue
    a, b = edges[y]; a = max(a, prev[0]); b = min(b, prev[1]); edges[y] = (a, b); prev = (a, b)

for y in range(H):
    a_row = alpha[y]
    if y < RIM_END:
        part['rim'][y] = a_row
    elif y < BODY_END:
        part['handL'][y, :MID + 2] = a_row[:MID + 2]; part['handR'][y, MID - 2:] = a_row[MID - 2:]
        if y in edges:
            a, b = edges[y]
            part['bodyL'][y, a:MID + 1] = 1; part['bodyR'][y, MID:b] = 1
            # 컵의 바깥 가장자리가 바탕과 맞닿는 곳은 부드러운 값 그대로
            if a_row[a] < 1 and (a == 0 or not sil[y, a - 1]): part['bodyL'][y, a] = a_row[a]
            if a_row[b - 1] < 1 and (b >= W or not sil[y, b]): part['bodyR'][y, b - 1] = a_row[b - 1]
    if Y(748) <= y < BASE_TOP + 2:
        part['stemL'][y, :MID + 1] = a_row[:MID + 1]; part['stemR'][y, MID:] = a_row[MID:]
    if y >= BASE_TOP:
        part['base'][y] = a_row


def trace(msk, K=4, eps=0.3):
    """eps: 꺾은선으로 줄일 때의 허용 오차(기기 px)"""
    big = cv2.resize(msk.astype(np.float32), (W * K, H * K), interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), K * 0.45)
    cs, _ = cv2.findContours((big > 0.5).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    d = []
    for c in cs:
        if cv2.contourArea(c) < K * K * 6: continue
        c = (cv2.approxPolyDP(c, eps * K, True)[:, 0, :].astype(float) + 0.5) / K
        d.append('M' + 'L'.join(f'{f(px)} {f(py)}' for px, py in c) + 'Z')
    return ''.join(d)


def px(x, y):
    return I[int(round(y)) - 1:int(round(y)) + 2, int(round(x)) - 1:int(round(x)) + 2].reshape(-1, 3).mean(0)


def vgrad(gid, pts):
    """세로 그러데이션: [(y 기기 px, 색)] → userSpaceOnUse"""
    ya = pts[0][0]; yb = pts[-1][0]
    st = [[round((y - ya) / (yb - ya), 4), hexc(c)] for y, c in pts]
    return {'id': gid, 'y1': round(ya - TY0, 2), 'y2': round(yb - TY0, 2), 'stops': st}


# 컵 위의 옅은 원: 안쪽이 (254, 254, 134) 로 20% 밝다 → 바탕 그러데이션은 그 몫을 뺀 색
# 원의 가장자리 세 점 (595.7, 630) · (490, 719.5) · (510, 716) 을 지나는 원
SHINE = (479.4, 599.8, 120.2)
HL = np.array([254.0, 254.0, 134.0]); HA = 0.2
unhl = lambda c: (np.asarray(c, float) - HA * HL) / (1 - HA)
bodyL_pts = [(604, px(470, 605)), (616, px(470, 616)), (626, px(470, 626)), (636, px(470, 636)), (656, px(462, 656)), (676, px(462, 676)), (696, px(466, 696)), (716, px(500, 716))]
bodyL_pts = [(y, unhl(c)) for y, c in bodyL_pts] + [(726, px(500, 727)), (736, px(505, 736)), (748, px(525, 746))]
bodyR_pts = [(604, px(620, 605)), (616, px(620, 616)), (626, px(622, 626)), (646, px(620, 646)), (666, px(620, 666)), (686, px(618, 686)), (696, px(614, 696)), (716, px(580, 716)), (736, px(575, 736)), (748, px(552, 746))]
handL_pts = [(606, px(415, 612)), (630, px(410, 630)), (650, px(415, 650)), (670, px(416, 670)), (690, px(423, 690)), (705, px(434, 705)), (716, px(450, 716)), (724, px(462, 722))]
handR_pts = [(606, px(665, 612)), (630, px(670, 630)), (650, px(665, 650)), (670, px(664, 670)), (690, px(657, 690)), (705, px(646, 705)), (716, px(630, 716)), (724, px(618, 722))]
stemL_pts = [(756, px(531, 757)), (766, px(530, 766)), (780, px(526, 780)), (796, px(510, 796))]
stemR_pts = [(756, px(549, 757)), (766, px(550, 766)), (780, px(554, 780)), (796, px(570, 796))]
grads = [vgrad('vtgBL', bodyL_pts), vgrad('vtgBR', bodyR_pts), vgrad('vtgHL', handL_pts), vgrad('vtgHR', handR_pts), vgrad('vtgSL', stemL_pts), vgrad('vtgSR', stemR_pts)]

# 별: 꼭짓점(끝 다섯 · 안쪽 다섯)은 여덟 배로 키운 캡처에 윤곽을 겹쳐 가며 맞춘 값(scratch tools/starfit.py), 끝 · 골은 둥글다
SC = (539.9, 670.6)
tips = [(540.0, 622.4), (587.4, 656.0), (570.2, 713.4), (509.8, 713.4), (492.6, 656.0)]
inner = [(556.6, 650.0), (567.6, 681.0), (540.0, 701.8), (512.4, 681.0), (523.4, 650.0)]
ring = []
for i in range(5): ring += [('t', tips[i]), ('i', inner[i])]


def star_path(rt=9.0, ri=5.0):
    n = len(ring); d = ''
    for k in range(n):
        kind, p = ring[k]; p = np.array(p) - (TX0, TY0)
        a = np.array(ring[k - 1][1]) - (TX0, TY0); b = np.array(ring[(k + 1) % n][1]) - (TX0, TY0)
        rad = rt if kind == 't' else ri
        va = (a - p) / np.linalg.norm(a - p); vb = (b - p) / np.linalg.norm(b - p)
        p1 = p + va * rad; p2 = p + vb * rad
        d += ('M' if k == 0 else 'L') + f'{f(p1[0])} {f(p1[1])}Q{f(p[0])} {f(p[1])} {f(p2[0])} {f(p2[1])}'
    return d + 'Z'


facets = []
for k in range(10):
    a = ring[k][1]; b = ring[(k + 1) % 10][1]
    cen = ((a[0] + b[0] + SC[0]) / 3, (a[1] + b[1] + SC[1]) / 3)
    c = px(*cen)
    pts3 = [(SC[0] - TX0, SC[1] - TY0), (a[0] - TX0, a[1] - TY0), (b[0] - TX0, b[1] - TY0)]
    # 이웃 면과 틈이 보이지 않게 바깥으로 조금 넓힌다
    ext = []
    for (qx, qy) in pts3[1:]:
        vx, vy = qx - pts3[0][0], qy - pts3[0][1]; ext.append((pts3[0][0] + vx * 1.3, pts3[0][1] + vy * 1.3))
    facets.append([hexc(c), 'M' + f'{f(pts3[0][0])} {f(pts3[0][1])}L{f(ext[0][0])} {f(ext[0][1])}L{f(ext[1][0])} {f(ext[1][1])}Z'])

layers = [
    ['url(#vtgHL)', trace(part['handL'])],
    ['url(#vtgHR)', trace(part['handR'])],
    ['url(#vtgSL)', trace(part['stemL'])],
    ['url(#vtgSR)', trace(part['stemR'])],
    [hexc(px(540, 808)), trace(part['base'])],
    ['url(#vtgBL)', trace(part['bodyL'])],
    ['url(#vtgBR)', trace(part['bodyR'])],
]
body_d = trace(np.maximum(part['bodyL'], part['bodyR']))
rim = [hexc(px(540, 595)), trace(part['rim'])]
bb = np.argwhere(sil)
print('trophy box x %d..%d y %d..%d' % (bb[:, 1].min() + TX0, bb[:, 1].max() + 1 + TX0, bb[:, 0].min() + TY0, bb[:, 0].max() + 1 + TY0))
print('body edges', {y + TY0: (edges[y][0] + TX0, edges[y][1] + TX0) for y in sorted(edges) if (y + TY0) % 12 == 0})
print('facets', [c for c, _ in facets])
for g in grads: print(g['id'], g['stops'])

# ---------- 4. 월계수 (한 가지 색) ----------
sys.path.insert(0, ROOT + 'scripts/devtools')
from trace import trace as trace1
lau = trace1(CAP, (107, 322.5, 24, 24), 'a8925a', 60, 0.25, '252627')
print('laurel', {k: lau[k] for k in lau if k != 'd'})

w_css = (TX1 - TX0) / 3; h_css = (TY1 - TY0) / 3
ts = [
    "// 어휘력 탭 금빛 카드의 그림 — 말해보카 1.2.441(2026-12) 플립 캡처에서 윤곽 · 색을 잰 것 (scripts/devtools/gen_gold_art.py).",
    '// 좌표는 기기 px(= CSS px x 3). 직접 고치지 않는다.',
    '',
    'export const GOLD_TROPHY = {',
    f'  /** 금빛 면(테두리 안쪽)의 왼쪽 위에서 잰 자리 · 크기(CSS px) */',
    f'  x: {f((TX0 - IN_X0) / 3, 3)},', f'  y: {f((TY0 - IN_Y0) / 3, 3)},', f'  w: {f(w_css, 3)},', f'  h: {f(h_css, 3)},',
    f"  vb: '0 0 {TX1 - TX0} {TY1 - TY0}',",
    '  grads: [',
    *[f"    {{ id: '{g['id']}', y1: {g['y1']}, y2: {g['y2']}, stops: {g['stops']!r} }}," .replace("'#", "'#").replace('[[', '[[').replace("', '", "', '") for g in grads],
    '  ] as { id: string; y1: number; y2: number; stops: [number, string][] }[],',
    '  /** 아래부터: 손잡이 둘 · 기둥 둘 · 받침 · 컵 둘 */',
    '  layers: [', *[f"    ['{c}', '{d}']," for c, d in layers], '  ] as [string, string][],',
    f"  body: '{body_d}',",
    f"  /** 컵 위의 옅은 원 */",
    f"  shine: {{ cx: {f(SHINE[0] - TX0)}, cy: {f(SHINE[1] - TY0)}, r: {f(SHINE[2])}, fill: '{hexc(HL)}', opacity: {HA} }},",
    f"  rim: ['{rim[0]}', '{rim[1]}'] as [string, string],",
    f"  star: '{star_path()}',",
    '  facets: [', *[f"    ['{c}', '{d}']," for c, d in facets], '  ] as [string, string][],',
    '};',
    '',
    f"export const GOLD_LAUREL = {{ w: {lau['w']:.3f}, h: {lau['h']:.3f}, vb: '0 0 {lau['vw']} {lau['vh']}', d: '{lau['d']}' }};",
    '',
]
open(ROOT + 'src/components/goldArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(ts))
print('wrote goldArt.ts', sum(len(d) for _, d in layers) + len(body_d))
