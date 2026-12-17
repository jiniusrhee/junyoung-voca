"""build_progress.py <rec 폴더> [--write] : 말해보카에서 읽어 온 기록(rec/*.json · 캡처)을 모아 public/data/progress.json 을 만든다.

들어가는 것 (2026-11-28 에 플립의 실제 앱에서 읽음, 읽는 도구는 scrape_chart.py · scrape_mode.py · scrape_days.py · heatparse.py · calparse.py):
  cal_marks.json    연속 학습 달력의 날짜별 표시 (T 금화 · S 별 금화 · R 복구)
  heat_levels.json  '연간 학습' 칸의 단계 (2026 · 2025 · recent 페이지) — 그 페이지에서 학습한 날을 문제 수 순으로 세워 넷으로 나눈 것
  q_month/q_year/q_all.json      학습량 말풍선 (하루 · 주 · 2주 단위 문제 수)
  time_month/time_year/time_all  학습 시간 말풍선
  qbars_year/qbars_all.png       말풍선 없는 막대 그래프 (모드별 색 구간)
  m_vocab/m_grammar/m_expr/m_talk/m_listening.json  학습별 탭의 최근 91일 하루 기록
  days_clean.json   일별 학습 어휘 (daysclean.py 로 다듬은 것)
  measure_all.json  어휘력 측정 기록 (scrape_measure.py 로 그래프를 훑어 읽은 것: 날짜 · 어휘 수 · 등급 · 상위 %)

정확히 아는 것: 최근 91일의 하루 문제 수 · 모드별 내용, 최근 30일의 하루 학습 시간, 그 앞은 주(1년) · 2주(전체) 합계.
그 앞의 하루 값은 합계 · 단계 · 달력 표시에 맞게 나눈 추정값이다(합계와 단계는 그대로 맞춘다).
"""
import sys, os, json, re, datetime, collections
import numpy as np
from PIL import Image
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
REC = sys.argv[1].rstrip('/\\') + '/'
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
D = datetime.date
ONE = datetime.timedelta(days=1)
ASOF = '2026-11-28'
LAST = '2026-11-27'          # 기록이 있는 마지막 날
GOAL = 20                    # 실제 앱의 어휘 하루 목표
MODES = ['vocab', 'grammar', 'expr', 'talk', 'listening']
COL = {'vocab': (0xa9, 0x82, 0xff), 'grammar': (0x74, 0xac, 0xd1), 'expr': (0xe0, 0x7f, 0x96), 'talk': (0x9f, 0xb8, 0x64), 'listening': (0xf3, 0xa2, 0x5f)}
# 학습별 탭의 누적 (트로피 · 문제 · 시간)
STATS = {
    'vocab': (466, 16321, (98, 29, 13)),
    'grammar': (181, 1839, (12, 37, 28)),
    'expr': (30, 582, (2, 37, 4)),
    'talk': (4, 62, (5, 17, 11)),
    'listening': (45, 272, (3, 0, 16)),
}
SEC_PER_Q = {m: (h * 3600 + mi * 60 + s) / q for m, (_t, q, (h, mi, s)) in STATS.items()}


def jl(name):
    return json.load(open(REC + name + '.json', encoding='utf-8'))


def iso(d):
    return d.isoformat()


def span(a, n):
    return [iso(a + ONE * k) for k in range(n)]


# ---------- 말풍선 읽기 ----------
def parse_q(lines):
    for t in lines:
        m = re.search(r'(\d+)\s*문제', t)
        if m: return int(m[1])
    return None


def parse_time(lines):
    """'9분 59초' · '3人l간 2분' · '5시간27분' · '4분 기초'(= 21초) → 초"""
    cand = [t for t in lines if '예요' not in t and re.search(r'분|초|간', t) and '~' not in t]
    if not cand: return None
    t = cand[-1]
    h = re.findall(r'(\d+)\s*(?:시간|人.간)', t)
    mi = re.findall(r'(\d+)\s*분', t)
    s = re.findall(r'(\d+|기)\s*초', t)
    sec = 0
    if h: sec += int(h[-1]) * 3600
    if mi: sec += int(mi[-1]) * 60
    if s: sec += 21 if s[-1] == '기' else int(s[-1])
    # 한 시간이 넘으면 말풍선이 초를 버린다('4시간 50분') → 가운데 값 30초를 얹는다 (한 달 평균 37분 58초가 이렇게 해야 맞는다)
    if h and not s: sec += 30
    return sec


def parse_date(t):
    """'2026.1이9' · '202511.17' → date (OCR 이 점을 빠뜨리고 '0.1' 을 '이' 로 읽는다)"""
    dg = re.sub(r'\D', '', t.replace('이', '01'))
    if len(dg) != 8: return None
    try:
        return D(int(dg[:4]), int(dg[4:6]), int(dg[6:]))
    except ValueError:
        return None


def first_date(lines):
    for t in lines:
        if '~' in t:
            d = parse_date(t.split('~')[0])
            if d: return d
    return None


# ---------- 1. 달력 표시 · 단계 ----------
marks = jl('cal_marks')
heat = jl('heat_levels')
H26, H25, HR = heat['2026'], heat['2025'], heat['recent']
studied = sorted(d for d in list(H25) + list(H26) if (H25.get(d) or H26.get(d)))
studied = [d for d in studied if d <= LAST]
print('studied days', len(studied), studied[0], studied[-1], '| marks', collections.Counter(marks.values()))

# ---------- 2. 정확히 아는 날 (학습별 탭, 2026-08-29 ~ 11-27) ----------
def num(v):
    v = v.replace('%', '').replace('-', '')
    return int(v) if v.isdigit() else 0

mv = jl('m_vocab'); mg = jl('m_grammar'); me = jl('m_expr'); mt = jl('m_talk'); ml = jl('m_listening')
# 학습량 그래프는 문법 · 표현을 '한 번에 맞힌 문제'만 센다(주 합계와 맞춰 확인: 10.19~25 = 165, 11.09~15 = 162)
SOLVED = {'grammar': {'2026-10-23': 0, '2026-10-24': 0, '2026-11-13': 1, '2026-11-14': 10}, 'expr': {'2026-10-23': 1, '2026-10-24': 0, '2026-11-14': 1}}
exact = {}
for d in sorted(mv):
    tot = num(mv[d]['total']); new, known, rev = (num(x) for x in mv[d]['vals'][:3]); acc = num(mv[d]['vals'][3])
    assert new + known + rev == tot, (d, mv[d])
    e = {'vocab': {'q': tot, 'new': new, 'known': known, 'rev': rev, 'rc': round(acc * rev / 100)}}
    if d in mg and num(mg[d]['total']):
        v = mg[d]['vals']; e['grammar'] = {'q': num(mg[d]['total']), 'new': num(v[0]), 'rev': num(v[1]), 'rc': round(num(v[2]) * num(v[1]) / 100), 'solved': SOLVED['grammar'][d]}
    if d in me and num(me[d]['total']):
        v = me[d]['vals']; e['expr'] = {'q': num(me[d]['total']), 'new': num(v[0]), 'rev': num(v[1]), 'rc': round(num(v[2]) * num(v[1]) / 100), 'solved': SOLVED['expr'][d]}
    if d in mt and num(mt[d]['total']):
        v = [num(x) for x in mt[d]['vals'][:4]]; e['talk'] = {'q': sum(v), 'new': sum(v), 'rev': 0, 'rc': 0, 'res': v}
    if d in ml and sum(num(x) for x in ml[d]['vals'][:4]):
        v = [num(x) for x in ml[d]['vals'][:4]]; e['listening'] = {'q': sum(v), 'new': sum(v), 'rev': 0, 'rc': 0, 'res': v}
    exact[d] = e

def chart_q(e, m=None):
    """학습량 그래프가 세는 수"""
    if m: return e.get(m, {}).get('solved', e.get(m, {}).get('q', 0))
    return sum(chart_q(e, k) for k in MODES)

# ---------- 3. 합계 ----------
qm = jl('q_month'); qy = jl('q_year'); qa = jl('q_all')
tm = jl('time_month'); ty = jl('time_year'); ta = jl('time_all')
Y0 = D(2025, 11, 24)       # '년' 그래프의 첫 주 (월요일)
A0 = D(2023, 11, 20)       # '전체' 그래프의 첫 2주
weekQ = {iso(Y0 + ONE * 7 * r['i']): parse_q(r['lines']) for r in qy}
biQ = {iso(A0 + ONE * 14 * r['i']): parse_q(r['lines']) for r in qa}
weekT = {iso(Y0 + ONE * 7 * r['i']): parse_time(r['lines']) for r in ty}
biT = {}
for r in ta:
    d = first_date(r['lines']); t = parse_time(r['lines'])
    if d and t: biT[iso(d)] = t
dayT = {iso(D(2026, 10, 30) + ONE * r['i']): parse_time(r['lines']) for r in tm}
dayQ = {iso(D(2026, 10, 30) + ONE * r['i']): parse_q(r['lines']) for r in qm}
assert all(v is not None for v in weekQ.values()) and all(v is not None for v in biQ.values()), 'q parse'
assert all(v is not None for v in weekT.values()), [k for k, v in weekT.items() if v is None]
# 맞대어 보기: 하루 값 ↔ 정확한 날, 주 ↔ 2주
for d, q in dayQ.items():
    if q is not None and d in exact: assert q == chart_q(exact[d]), (d, q, chart_q(exact[d]))
for b, q in biQ.items():
    w1, w2 = weekQ.get(b), weekQ.get(iso(D.fromisoformat(b) + ONE * 7))
    if w1 is not None and w2 is not None and w1 + w2 != q: print('  ! week/biweek mismatch', b, w1, w2, q)
print('total questions (all chart)', sum(biQ.values()), '| tab totals', sum(v[1] for v in STATS.values()))
print('total time (all chart) h', round(sum(biT.values()) / 3600, 2), '| tab totals h', round(sum(h * 3600 + m * 60 + s for _, _, (h, m, s) in STATS.values()) / 3600, 2))

# ---------- 4. 모드별 색 구간 (말풍선 없는 그래프) ----------
def segs(png, n, half):
    """막대 n 개의 색별 높이(px). 막대는 그래프 폭(x 128~952)의 양 끝에 닿게 고르게 놓인다: 가운데 = 128 + w/2 + i x (824 - w)/(n - 1)"""
    im = np.asarray(Image.open(REC + png).convert('RGB')).astype(int)[1830:2168]
    w = 7.5 if n == 53 else 5.5
    out = []
    for i in range(n):
        x = int(round(128 + w / 2 + i * (824 - w) / (n - 1)))
        col = im[:, x - half:x + half + 1]
        out.append({m: int(((np.abs(col - np.array(c)).max(axis=2) <= 26).sum(axis=1) >= half + 1).sum()) for m, c in COL.items()})
    return out


def split(total, px):
    """구간 픽셀 비율대로 total 을 모드에 나눈다 (가장 큰 나머지 방식)"""
    s = sum(px.values())
    if not s or not total: return {m: (total if m == 'vocab' else 0) for m in MODES}
    raw = {m: total * px[m] / s for m in MODES}
    out = {m: int(raw[m]) for m in MODES}
    for m in sorted(MODES, key=lambda k: raw[k] - out[k], reverse=True)[:total - sum(out.values())]: out[m] += 1
    return out

segY = segs('qbars_year.png', len(qy), 2); segA = segs('qbars_all.png', len(qa), 1)
weekM = {iso(Y0 + ONE * 7 * r['i']): split(weekQ[iso(Y0 + ONE * 7 * r['i'])], segY[k]) for k, r in enumerate(qy)}
biM = {iso(A0 + ONE * 14 * r['i']): split(biQ[iso(A0 + ONE * 14 * r['i'])], segA[k]) for k, r in enumerate(qa)}

# ---------- 5. 하루 문제 수 되살리기 ----------
# 단위(주 또는 2주)마다: 아는 날을 빼고 남은 합을 단계에 맞게 나눈다.
# 2026 쪽은 단계의 뜻이 정해져 있다(같은 수면 늦은 날이 낮은 단계 → 20문제인 날이 1 · 2단계를 채운다):
#   최근 1 · 2단계 = 20, (2026 3단계 · 최근 3단계) = 21~29, (2026 4단계 · 최근 3단계) = 30, 최근 4단계 = 31 이상, 2026 1단계인데 8-29 앞 = 20 미만.
units = []          # (첫날, 일수, 합)
for w, q in sorted(weekQ.items()): units.append((w, 7, q))
for b, q in sorted(biQ.items()):
    if not q or b >= iso(Y0): continue
    # '년' 그래프의 첫 주와 겹치는 2주는 앞의 한 주만
    if iso(D.fromisoformat(b) + ONE * 7) == iso(Y0): units.append((b, 7, q - weekQ[iso(Y0)]))
    else: units.append((b, 14, q))
units.sort()
count = {d: chart_q(e) for d, e in exact.items()}
LOW26 = {d for d, v in H26.items() if v == 1 and d < '2026-08-29'}

R2_FIRST = min(d for d, v in HR.items() if v == 2)                         # 최근 2단계의 가장 이른 날: 그 앞의 20문제 날은 3단계가 된다
R3_30_FIRST = min(d for d in HR if d >= '2026-01-01' and H26[d] == 4 and HR[d] == 3)   # 30문제인데 최근 3단계인 가장 이른 날
V25 = [30, 55, 80, 120]      # 2025 페이지 단계별 바라는 값 (아래에서 합계에 맞춰 다시 구한다)

def bounds(d):
    """그날 문제 수의 범위 (아래, 위, 바라는 값). 금화(T) = 한 모드만 → 보통 20, 별(S) = 두 모드 이상 → 보통 30 이상"""
    mk = marks.get(d)
    if d >= '2026-01-01':
        y, r = H26[d], HR.get(d, 0)
        if d in LOW26: return (1, 19, 10)
        if r in (1, 2): return (20, 20, 20)
        if y == 3: return (20, 29, 20 if mk == 'T' else 25) if d < R2_FIRST else (21, 29, 24)
        if y == 4 and r == 3: return (30, 30, 30)
        return (30, 400, 30) if d < R3_30_FIRST else (31, 400, 40)
    y, r = H25[d], HR.get(d)
    if mk == 'R': return (1, 19, 5)
    if r == 3: return (20, 30, 20)             # 2025-12 의 낮은 날 (최근 3단계)
    lo = 30 if (mk == 'S' or r == 4) else 20
    # 12-29~31 이 30문제이면서 2025 의 1단계다(그 주 합계 170 = 30x3 + 20x4) → 1단계는 30 이하, 2단계부터는 30 이상
    if y == 1: return (lo, 30, lo)
    return (30, 400, max(30, V25[y - 1]))

# 2025 페이지의 단계별 값: 단위 합계에 가장 잘 맞는 네 값 (최소제곱)
rows = []; rhs = []
for (u0, n, W) in units:
    ds = [d for d in span(D.fromisoformat(u0), n) if d < '2026-01-01' and d in set(studied)]
    if len(ds) < 5 or any(d >= '2026-01-01' for d in span(D.fromisoformat(u0), n)): continue
    one = [d for d in ds if H25[d] == 1 or marks.get(d) == 'R' or HR.get(d) == 3]
    rows.append([sum(1 for d in ds if d not in one and H25[d] == k) for k in (2, 3, 4)]); rhs.append(W - sum(bounds(d)[0] for d in one))
sol = np.linalg.lstsq(np.array(rows, float), np.array(rhs, float), rcond=None)[0]
V25 = [30] + [int(round(max(30, v))) for v in np.maximum.accumulate(sol)]
print('2025 level values (least squares):', [round(float(v), 1) for v in sol], '→', V25)

problems = []
for (u0, n, W) in units:
    ds = [d for d in span(D.fromisoformat(u0), n) if d <= LAST]
    todo = [d for d in ds if d not in count and d in set(studied)]
    rest = W - sum(count.get(d, 0) for d in ds)
    if not todo:
        if rest: problems.append((u0, 'rest without days', rest))
        continue
    b = {d: bounds(d) for d in todo}
    v = {d: b[d][0] for d in todo}
    left = rest - sum(v.values())
    if left < 0:
        problems.append((u0, 'below lower bounds', left))
        # 아래 한계를 낮춘다: 큰 날부터 조금씩
        while left < 0:
            d = max(todo, key=lambda k: v[k]);
            if v[d] <= 1: break
            v[d] -= 1; left += 1
    # 바라는 값까지 고르게, 그 다음은 위가 열린 날에 바라는 값 비율로
    for stage in (0, 1):
        while left > 0:
            room = [d for d in todo if v[d] < (b[d][2] if stage == 0 else b[d][1])]
            if not room: break
            if stage == 0:
                d = max(room, key=lambda k: (b[k][2] - v[k]) / max(1, b[k][2] - b[k][0]))
                v[d] += 1; left -= 1
            else:
                wsum = sum(b[d][2] for d in room)
                give = {d: min(b[d][1] - v[d], int(left * b[d][2] / wsum)) for d in room}
                if not any(give.values()):
                    d = max(room, key=lambda k: b[k][2]); give = {d: 1}
                for d, g in give.items(): v[d] += g; left -= g
    if left > 0: problems.append((u0, 'above upper bounds', left))
    count.update(v)
count['2023-11-27'] = 30
print('reconstruction problems:', problems)

# 단계 다시 계산해서 실제와 맞대기 (학습한 날을 (문제 수 ↑, 날짜 ↓) 로 세워 넷으로)
def levels(dates):
    ds = sorted((d for d in dates if count.get(d, 0) > 0), key=lambda d: (count[d], -D.fromisoformat(d).toordinal()))
    n = len(ds)
    return {d: -(-(k + 1) * 4 // n) for k, d in enumerate(ds)}

for name, page in (('2026', H26), ('2025', H25), ('recent', HR)):
    lv = levels([d for d in page if d <= LAST])
    bad = [(d, page[d], lv.get(d, 0), count.get(d)) for d in sorted(page) if d <= LAST and page[d] != lv.get(d, 0)]
    print('heat page', name, 'mismatch', len(bad), bad[:12])

# ---------- 6. 모드 나누기 ----------
per = {}            # date → {mode: 문제 수(그래프가 세는 수)}
for d, e in exact.items(): per[d] = {m: chart_q(e, m) for m in MODES}
per['2023-11-27'] = {'vocab': 30, 'grammar': 0, 'expr': 0, 'talk': 0, 'listening': 0}
def unit_modes(u0, n):
    """그 단위에서 아직 모르는 날들의 모드별 문제 수 (색 구간 비율에서)"""
    if u0 in weekM and n == 7: um = dict(weekM[u0])
    elif n == 7: um = {m: max(0, biM[u0][m] - weekM[iso(Y0)][m]) for m in MODES}      # 2주 가운데 앞의 한 주
    else: um = dict(biM[u0])
    known = [d for d in span(D.fromisoformat(u0), n) if d in exact]
    for m in MODES: um[m] = max(0, um[m] - sum(per[d][m] for d in known))
    return um

# 색 구간은 1px ≈ 4문제라 작은 구간이 빠진다 → 모드별 합이 탭의 누적과 맞도록 비율을 고친다.
# 그래프는 문법 · 표현에서 한 번에 맞힌 문제만 세므로 탭의 누적보다 105 적다(18971 대 19076): 문법 -80, 표현 -25 로 둔다.
TARGET = {'grammar': STATS['grammar'][1] - 80, 'expr': STATS['expr'][1] - 25, 'talk': STATS['talk'][1], 'listening': STATS['listening'][1]}
assert STATS['vocab'][1] + sum(TARGET.values()) == sum(biQ.values())
todo_units = [(u0, n) for (u0, n, W) in units if any(d in count and d not in per for d in span(D.fromisoformat(u0), n))]
raw = {m: sum(unit_modes(u0, n)[m] for u0, n in todo_units) for m in TARGET}
FACT = {m: (TARGET[m] - sum(per[d][m] for d in exact)) / max(1, raw[m]) for m in TARGET}
print('mode factors', {m: round(f, 3) for m, f in FACT.items()}, '| raw', raw)
carry = {m: 0.0 for m in TARGET}
for (u0, n, W) in units:
    ds = [d for d in span(D.fromisoformat(u0), n) if d in count and d not in per]
    if not ds: continue
    um = unit_modes(u0, n)
    for m in TARGET:
        want = um[m] * FACT[m] + carry[m]; um[m] = max(0, int(round(want))); carry[m] = want - um[m]
    tot = sum(count[d] for d in ds)
    # 어휘 아닌 문제가 너무 많으면(하루 20문제의 어휘를 남기지 못하면) 다음 단위로 넘긴다
    cap = max(0, tot - GOAL * len(ds))
    over = sum(um[m] for m in TARGET) - cap
    for m in sorted(TARGET, key=lambda k: -um[k]):
        if over <= 0: break
        cut = min(um[m], over); um[m] -= cut; carry[m] += cut; over -= cut
    # 합이 안 맞으면 어휘로 맞춘다
    um['vocab'] += tot - sum(um.values())
    if um['vocab'] < 0:
        for m in ('grammar', 'expr', 'listening', 'talk'):
            cut = min(um[m], -um['vocab']); um[m] -= cut; um['vocab'] += cut
    other = {m: um[m] for m in MODES if m != 'vocab'}
    for d in ds: per[d] = {m: 0 for m in MODES}
    # 어휘 아닌 문제는 별 금화(두 모드 이상 목표 달성)인 날에, 그날 20문제를 넘는 몫에 비례해서
    stars = [d for d in ds if marks.get(d) == 'S'] or sorted(ds, key=lambda d: -count[d])[:max(1, len(ds) // 3)]
    room = {d: max(0, count[d] - GOAL) for d in stars}
    if sum(room.values()) < sum(other.values()): room = {d: count[d] for d in ds}
    for m in sorted(other, key=lambda k: -other[k]):
        need = other[m]
        while need > 0:
            free = {d: room[d] - sum(per[d][k] for k in MODES) for d in room}
            free = {d: f for d, f in free.items() if f > 0}
            if not free: break
            fs = sum(free.values())
            give = {d: min(f, max(1, round(need * f / fs))) for d, f in free.items()}
            for d in sorted(give, key=lambda k: -free[k]):
                g = min(give[d], need); per[d][m] += g; need -= g
                if need <= 0: break
        if need > 0: problems.append((u0, m, 'unplaced', need))
    for d in ds: per[d]['vocab'] = count[d] - sum(per[d][m] for m in MODES if m != 'vocab')
est = {m: sum(p[m] for p in per.values()) for m in MODES}
print('mode sums (chart counts):', est, '| tab totals', {m: STATS[m][1] for m in MODES})

# ---------- 7. 학습 시간 ----------
def weight(d):
    return sum(per[d][m] * SEC_PER_Q[m] for m in MODES) or 1.0

sec = {d: t for d, t in dayT.items() if t and d in per}
tunits = [(w, 7, t) for w, t in sorted(weekT.items())] + [(b, 14, t) for b, t in sorted(biT.items()) if b < iso(Y0)]
for (u0, n, T) in sorted(tunits):
    ds = [d for d in span(D.fromisoformat(u0), n) if d in per]
    todo = [d for d in ds if d not in sec]
    rest = T - sum(sec.get(d, 0) for d in ds)
    if not todo: continue
    if rest <= 0:
        rest = int(sum(weight(d) for d in todo) * 0.5)
    ws = sum(weight(d) for d in todo)
    acc = 0
    for k, d in enumerate(todo):
        s = rest - acc if k == len(todo) - 1 else int(round(rest * weight(d) / ws))
        sec[d] = max(1, s); acc += s
missing = [d for d in per if d not in sec]
for d in missing: sec[d] = int(weight(d))
print('time: days', len(sec), 'missing(estimated by rate)', missing, 'sum h', round(sum(sec.values()) / 3600, 2))

# ---------- 8. 날짜별 줄 ----------
# [학습 시간(초), 어휘 문제, 새로 배운, 이미 아는, 복습, 복습 정답, 문법, 표현, 회화, 리스닝]  (모드 칸은 그래프가 세는 수)
days = {}
for d in sorted(per):
    p = per[d]
    if d in exact:
        v = exact[d]['vocab']; row = [sec[d], v['q'], v['new'], v['known'], v['rev'], v['rc']]
    else:
        q = p['vocab']; rev = round(q * 0.65); new = (q - rev + 1) // 2; known = q - rev - new
        row = [sec[d], q, new, known, rev, round(rev * 0.9)]
    days[d] = row + [p['grammar'], p['expr'], p['talk'], p['listening']]
# 정확한 날의 모드별 내용 (탭의 값 그대로): {date: {mode: [전체, 새로 배운, 복습, 복습 정답, 한 번에 맞힌 수]}}
detail = {}
for d, e in exact.items():
    x = {m: [e[m]['q'], e[m]['new'], e[m]['rev'], e[m]['rc'], chart_q(e, m)] for m in MODES[1:] if m in e}
    if x: detail[d] = x

# ---------- 9. 단어 ----------
old = json.load(open(os.path.join(ROOT, 'public', 'data', 'progress.json'), encoding='utf-8'))
ldays = dict(old.get('learnedDays', {}))
newdays = jl('days_clean')
for d, v in newdays.items():
    if v['words']: ldays[d] = v['words']
seen = set(); words = []
for d in sorted(ldays):
    for w in ldays[d]:
        k = w.lower()
        if k not in seen: seen.add(k); words.append(w)
for w in old.get('learnedWords', []):
    if w.lower() not in seen: seen.add(w.lower()); words.append(w)
words.sort(key=lambda w: w.lower())
print('learned days', len(ldays), min(ldays), max(ldays), '| words', len(words), '(was', len(old.get('learnedWords', [])), ')')

hist = [{'date': m['date'], 'vocab': m['vocab'], 'pct': m['pct'], 'grade': m['grade'] or ('B1+' if m['date'] < '2025-01-01' else 'B2+')} for m in jl('measure_all')]
assert hist[-1]['date'] == '2026-11-25' and hist[-1]['vocab'] == 20734, hist[-1]
print('measurements', len(hist), hist[0], hist[-1])
out = {
    'source': '말해보카',
    'asOf': ASOF,
    'streak': {'days': 475, 'asOf': LAST},
    'levels': old.get('levels', {'vocab': 30, 'grammar': 16, 'listening': 41}),
    'vocabSize': 20734,
    'percentile': 0.017,
    'grade': 'B2+',
    'comprehension': old.get('comprehension', 0.96),
    'vocabHistory': hist,
    'learnedCount': 5038,
    'mastery': {'master': 3242, 'solid': 145, 'weak': 151, 'relearn': 1500},
    'repairPens': 5,
    'goal': GOAL,
    # 목표 막대의 시작(= 목표를 정한 날의 연속 학습일). 2026-12-07 새단장판에서 다시 쟀다: 485일 · 목표 500 에서 채움이 397/496 기기 px = 정확히 80%
    # → (485 - 425) / (500 - 425). 11-28 옛 화면에서는 64% 로 읽어 430 으로 두었었다(그때는 막대 끝이 둥글어 덜 정확했다).
    'streakGoalFrom': 425,
    'stats': {m: {'trophies': t, 'questions': q, 'timeMs': (h * 3600 + mi * 60 + s) * 1000} for m, (t, q, (h, mi, s)) in STATS.items()},
    'days': days,
    'dayDetail': detail,
    'marks': {d: v for d, v in sorted(marks.items()) if d <= LAST},
    'learnedWords': words,
    'learnedDays': {d: ldays[d] for d in sorted(ldays)},
    'notes': [
        '2026-11-28 에 실제 앱 화면에서 읽음. 최근 91일의 하루 문제 수와 최근 30일의 하루 학습 시간은 그대로, 그 앞의 하루 값은 주 · 2주 합계와 연간 학습 단계에 맞춘 추정값.',
        '일별 학습 어휘 %d일치(%s~%s)에서 단어 %d개를 OCR 로 읽음' % (len(ldays), min(ldays), max(ldays), len(words)),
    ],
}
# 낮에 옮긴 뒤 더 읽은 것(오늘 하루 · 개편된 어휘력 탭의 그래프)을 얹는다 — build_addendum.py 가 만든 rec/addendum.json
ADD = REC + 'addendum.json'
if os.path.exists(ADD):
    add = json.load(open(ADD, encoding='utf-8'))
    for k, v in add.items():
        if k in ('days', 'marks', 'learnedDays', 'dayDetail'):
            out[k].update(v)
        elif k == 'stats':
            for m, sv in v.items(): out['stats'][m].update(sv)
        else:
            out[k] = v
    seen = {w.lower() for w in out['learnedWords']}
    for ws in add.get('learnedDays', {}).values():
        for w in ws:
            if w.lower() not in seen: seen.add(w.lower()); out['learnedWords'].append(w)
    out['learnedWords'].sort(key=lambda w: w.lower())
    out['notes'].append('%s 저녁에 오늘 하루 기록과 어휘력 탭의 그래프(레벨별 막대 · 숙련도별 영역)를 더 읽음' % add['asOf'])
    print('addendum', add['asOf'], 'streak', out['streak'], 'days', len(out['days']))
print('days', len(days), 'first', min(days), 'last', max(days), '| vocab>=goal days', sum(1 for r in days.values() if r[1] >= GOAL), '| total q', sum(r[1] + sum(r[6:]) for r in days.values()))
if '--write' in sys.argv:
    p = os.path.join(ROOT, 'public', 'data', 'progress.json')
    json.dump(out, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print('wrote', p, os.path.getsize(p), 'bytes')
