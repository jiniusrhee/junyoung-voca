"""sentfit.py <spec.json> [--phone] : 캡처의 영어 학습 문장에서 낱말 조각(몸통 · 줄임말의 뒤 조각 · 끝 문장부호)마다 원점을 1/8 px 로 찾아
   '낱말 판' 규칙(src/lib/enLayout.ts — 폭 올림 + 18, 문장부호는 오른쪽 끝, 줄임말의 뒤 조각은 통째 자리 내림)의 예측과 나란히 찍는다.
   실제 앱의 캡처에 돌리면 규칙이 맞는지, 우리 캡처에 돌리면 구현이 맞는지 본다(어휘 카드 — 글자 64/1080, 밝은 글자 · 어두운 카드).

   spec.json = [[캡처(경로, 또는 $SP/phone 안의 이름), 줄 원점 x, [[y0, y1, "The [hearing]'s tomorrow to"], …]], …]
     - 줄마다 글자가 든 세로 범위(y0 ~ y1, 기기 px)와 그 줄의 글. 빈칸은 [정답](바로 붙는 글은 뒤에 이어서), 정답을 모르면 [].
   낱말 본보기(폭 + 열별 잉크)는 앱이 떠 있는 Chrome 의 canvas 로 만든다: 기본 = 헤드리스(CDP_PORT, 9333), --phone = 폰의 디버그 앱(PHONE_CDP_PORT, 9225).
   글꼴은 FAM(기본 'MB Roboto' = 실제 앱과 같은 Roboto 2014년판), 글자 크기는 SIZE(기본 64), 낱말 사이는 GAP(기본 18), 글자로 칠 밝기는 LMIN(기본 150).
   밑줄이 그어진 문장(리스닝의 결과)은 줄의 y1 을 밑줄 바로 위로 잡고 BELOW(기준선 아래로 볼 줄 수 — 본보기도 같은 줄까지만 센다)를 준다.
   찍는 값: 조각마다 '찾은 자리 − 예측'(px). '!' 뒤는 맞춤의 남은 오차(0.006 을 넘을 때만) — 크면 글이 다르거나 다른 것이 끼어든 것이다.
   낱말마다 ±0.12 ~ 0.25 로 한결같이 나오는 값은 그물눈의 치우침이다(자리가 아니다)."""
import sys, json, math, re, subprocess, os
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
args = [a for a in sys.argv[1:] if not a.startswith('--')]; PHONE = '--phone' in sys.argv
SPEC = json.load(open(args[0], encoding='utf-8'))
GAP, PAD, K, EPS = float(os.environ.get('GAP', 18)), 32, 8, 1e-4
LMIN = float(os.environ.get('LMIN', 150))            # 글자로 칠 밝기(세 색의 평균)의 아래 끝 — 초록 글(리스닝의 결과 문장)은 90 쯤으로

def split(tok):
    """토막 → (몸통 앞 조각, 줄임말의 뒤 조각 | None, 끝 문장부호 | None) — lib/enLayout.ts 의 splitEnWord 와 같은 규칙"""
    body, p = tok, None
    m = re.match(r"^(.*[^.,?!;:])([.,?!;:]+)$", tok)
    if m: body, p = m.group(1), m.group(2)
    m = re.match(r"^(.+?)(n['’]t|['’][A-Za-z]{1,2})$", body)
    return (m.group(1), m.group(2), p) if m else (body, None, p)

strs = set()
for cap, ox, lines in SPEC:
    for y0, y1, txt in lines:
        for t in txt.split():
            m = re.match(r"^\[(.*?)\](.*)$", t)
            if m:
                strs.update(s for s in m.groups() if s); continue
            a, b, p = split(t)
            strs.update(s for s in (t, a, b, p, a + (b or '')) if s)
js = open(os.path.join(HERE, 'sentfit_tpl.js'), encoding='utf-8').read()
js = '\n'.join(l for l in js.split('\n') if not l.startswith('//')).replace('__WORDS__', json.dumps(sorted(strs))).replace('__FAM__', os.environ.get('FAM', 'MB Roboto')).replace('__SIZE__', os.environ.get('SIZE', '64')).replace('__BELOW__', os.environ.get('BELOW', '999'))
cmd, env = (['node', 'scripts/devtools/remote.mjs', js], {**os.environ, 'DEVTOOLS_PORT': os.environ.get('PHONE_CDP_PORT', '9225')}) if PHONE else (['node', 'scripts/devtools/ev.mjs', js], os.environ)
r = subprocess.run(cmd, cwd=REPO, capture_output=True, text=True, encoding='utf-8', env=env)
try: T = json.loads(r.stdout.strip().split('\n')[-1])
except Exception: sys.exit('낱말 본보기를 만들지 못했습니다(앱이 떠 있는 Chrome 이 있는지 볼 것): ' + (r.stdout + r.stderr)[:400])
W = lambda s: T[s]['adv']
C = lambda s: math.ceil(W(s) - EPS)

def slot(tok):
    """(토막 폭, {조각: 자리}) — lib/enLayout.ts 의 enSlot"""
    a, b, p = split(tok); body = a + (b or ''); pos = {}
    if b: bx = math.floor(W(body) - W(b) + EPS); bw = bx + C(b)
    else: bx = None; bw = C(body)
    if not p:
        pos[a] = 0
        if b: pos[b] = bx
        return bw, pos
    width = C(tok); pw = C(p); off = int((width - pw - bw) / 2)
    pos[a] = off
    if b: pos[b] = off + bx
    pos[p] = width - pw
    return width, pos

def path(cap):
    if os.path.exists(cap): return cap
    return os.path.join(os.environ.get('SP', '.'), 'phone', cap + ('' if cap.endswith('.png') else '.png'))

def prof(cap, y0, y1):
    A = np.asarray(Image.open(path(cap)).convert('RGB')).astype(float)[y0:y1]
    D = np.abs(A - np.median(A.reshape(-1, 3), axis=0)).max(2); L = A.mean(2)
    D = np.where(L > LMIN, D, 0)                     # 빈칸 상자(어두운 면)는 뺀다
    fg = np.percentile(D[D > 0], 90) if (D > 0).any() else 1
    R = np.clip(D / fg, 0, 1).sum(0)
    return np.interp(np.arange(0, len(R) - 1, 1 / K), np.arange(len(R)), R)

def fit(RU, word, lo, hi):
    p = np.array(T[word]['p']); nz = np.nonzero(p > 0.02)[0]; a, b = nz[0], nz[-1] + 1
    seg = p[a:b]; su = np.interp(np.arange(0, len(seg) - 1, 1 / K), np.arange(len(seg)), seg) if len(seg) > 1 else np.repeat(seg, K)
    best = (9, None)
    for o8 in range(int(lo * K), int(hi * K) + 1):
        s = o8 + (a - 20) * K
        if s < 0 or s + len(su) > len(RU): continue
        r = RU[s:s + len(su)]; k = (r * su).sum() / max((su * su).sum(), 1e-9)
        if k < 0.6 or k > 1.4: continue
        d = ((r - k * su) ** 2).sum() / (su * su).sum()
        if d < best[0]: best = (d, o8 / K)
    return best

worst = 0.0
for cap, ox, lines in SPEC:
    print('==', cap)
    for y0, y1, txt in lines:
        RU = prof(cap, y0, y1); x = ox; row = []; lost = False
        for t in txt.split():
            m = re.match(r"^\[(.*?)\](.*)$", t)
            if m:
                ans, tail = m.groups()
                if not ans: lost = True; row.append('[?]'); continue
                bw = C(ans) + PAD; row.append(f'[{ans}] 상자 {x} ~ {x + bw}'); x += bw
                if tail:
                    d, o = fit(RU, tail, x - 12, x + 12)
                    row.append(f'{tail}: 칸 {x} | ' + ('못 찾음' if o is None else f'{o - x:+.2f}')); x += C(tail)
                x += GAP; continue
            S, pos = slot(t); first = next(iter(pos))
            if lost:                                  # 폭을 모르는 빈칸 뒤: 첫 조각을 넓게 찾아 거기서부터 다시 센다
                d, o = fit(RU, first, x + 30, x + 420)
                if o is not None: x = round(o - pos[first]); lost = False
            s = f'{t}: 칸 {x}'
            for q, at in pos.items():
                d, o = fit(RU, q, x + at - 9, x + at + 9)
                if o is None: s += f' | {q} 못 찾음'; continue
                dx = o - (x + at); worst = max(worst, abs(dx))
                s += f' | {q} {at:+d} → {dx:+.2f}' + (f'!{d:.3f}' if d > 0.006 else '')
            row.append(s); x += S + GAP
        print('  ' + '\n    '.join(row))
print(f'가장 큰 어긋남 {worst:.2f}px')
