"""wordpitch.py <spec.json> : 캡처의 영어 문장에서 토막(띄어쓰기로 나뉜 낱말, 통째)마다 원점을 1/8 px 로 찾아
   절대 자리 · 다음 토막까지의 거리(pitch) · 글자 폭(adv) · 그 차이(gap)를 찍는다 — 낱말 배치의 규칙을 모를 때 쓴다(규칙을 알면 sentfit.py).
   11월 버전의 문장에서 '칸 = 잉크의 오른쪽 끝 + 18.75' 를 찾은 도구(2026-12-23). 새단장 뒤의 문장은 낱말 판이다 — gap 이 18 ~ 19 로 한결같다(docs/SPEC.md 맨 끝 절).

   spec.json = [[캡처 경로(저장소 기준 또는 절대), 줄 원점 x, [[y0, y1, "Never regret pursuing your"], …]], …]  — sentfit.py 와 같은 꼴(빈칸 표시는 없다)
   낱말 본보기는 폰의 디버그 앱(WebView DevTools, PHONE_CDP_PORT 기본 9225)의 canvas 로 만든다. FAM · SIZE · LMIN(글자로 칠 밝기, 기본 40) · BELOW(기준선 아래로 볼 줄 수) · OUT(결과 json) · LO(다음 토막을 찾기 시작할 자리, 기본 +6 — 붙어 있는 조각을 따로 볼 때는 -4).
   밑줄이 그어진 문장은 y1 을 밑줄의 첫 줄로, BELOW 를 '기준선 ~ 밑줄' 의 줄 수(리스닝: 9)로 준다."""
import sys, json, math, re, subprocess, os
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(os.path.dirname(HERE))
SPEC = json.load(open(sys.argv[1], encoding='utf-8')); K = 8
LMIN = float(os.environ.get('LMIN', 40)); SIZE = os.environ.get('SIZE', '64'); LO = float(os.environ.get('LO', 6))
strs = set()
for cap, ox, lines in SPEC:
    for y0, y1, txt in lines: strs.update(txt.split())
js = open(HERE + '/sentfit_tpl.js', encoding='utf-8').read()
js = '\n'.join(l for l in js.split('\n') if not l.startswith('//')).replace('__WORDS__', json.dumps(sorted(strs))).replace('__FAM__', os.environ.get('FAM', 'MB Roboto')).replace('__SIZE__', SIZE).replace('__BELOW__', os.environ.get('BELOW', '999'))
r = subprocess.run(['node', 'scripts/devtools/remote.mjs', js], cwd=REPO, capture_output=True, text=True, encoding='utf-8', env={**os.environ, 'DEVTOOLS_PORT': os.environ.get('PHONE_CDP_PORT', '9225')})
T = json.loads(r.stdout.strip().split('\n')[-1])
def prof(cap, y0, y1):
    A = np.asarray(Image.open(os.path.join(REPO, cap)).convert('RGB')).astype(float)[y0:y1]
    D = np.abs(A - np.median(A.reshape(-1, 3), axis=0)).max(2); L = A.mean(2)
    D = np.where(L > LMIN, D, 0)
    return D
def fit(D, word, lo, hi):
    p = np.array(T[word]['p']); nz = np.nonzero(p > 0.02)[0]; a, b = nz[0], nz[-1] + 1
    seg = p[a:b]; su = np.interp(np.arange(0, len(seg) - 1, 1 / K), np.arange(len(seg)), seg)
    best = (9, None)
    for o8 in range(int(lo * K), int(hi * K) + 1):
        s = o8 + (a - 20) * K
        x0 = s / K; x1 = x0 + len(seg)
        i0, i1 = int(math.floor(x0)) - 2, int(math.ceil(x1)) + 2
        if i0 < 0 or i1 > D.shape[1]: continue
        loc = D[:, i0:i1]; fg = np.percentile(loc[loc > 0], 92) if (loc > 0).any() else 1
        R = np.clip(D / fg, 0, 1).sum(0)
        RU = np.interp(np.arange(0, len(R) - 1, 1 / K), np.arange(len(R)), R)
        if s < 0 or s + len(su) > len(RU): continue
        rr = RU[s:s + len(su)]; k = (rr * su).sum() / max((su * su).sum(), 1e-9)
        if k < 0.5 or k > 1.5: continue
        d = ((rr - k * su) ** 2).sum() / (su * su).sum()
        if d < best[0]: best = (d, o8 / K)
    return best
rows = []
for cap, ox, lines in SPEC:
    print('==', cap)
    for y0, y1, txt in lines:
        D = prof(cap, y0, y1); toks = txt.split(); x = ox; prev = None; out = []
        for i, t in enumerate(toks):
            lo, hi = (x - 4, x + 4) if i == 0 else (x + LO, x + 30)
            d, o = fit(D, t, lo, hi)
            if o is None: out.append((t, None, None)); x = x + T[t]['adv'] + 16; continue
            out.append((t, o, d)); x = o + T[t]['adv']
        for i, (t, o, d) in enumerate(out):
            nxt = out[i + 1][1] if i + 1 < len(out) else None
            adv = T[t]['adv']
            pitch = (nxt - o) if (nxt is not None and o is not None) else None
            print(f"  {t:10s} x={o if o is None else round(o,2)!s:8} adv={adv:8.3f} " + (f"pitch={pitch:7.2f} gap={pitch-adv:6.2f}" if pitch is not None else '') + (f"  !{d:.3f}" if d and d > 0.01 else ''))
            rows.append((cap, t, o, adv, pitch))
if os.environ.get('OUT'): json.dump(rows, open(os.environ['OUT'], 'w'))
