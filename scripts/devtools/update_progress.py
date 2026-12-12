"""update_progress.py <facts.json> [--write] : public/data/progress.json 에 그 뒤의 며칠치를 얹는다.

처음 옮길 때(2026-11-28)는 scrape_*.py → build_progress.py 로 통째로 만들었다. 그때 읽어 둔 원자료(rec 폴더)는 임시 폴더에 있어서 지워질 수 있으므로,
그 뒤로는 이 도구로 '바뀐 것만' 덧붙인다. facts.json 은 실제 앱 화면에서 읽은 값을 손으로(또는 scrape_mode.py · scrape_chart.py 결과에서) 적은 것:

{
  "asOf": "2026-12-07",                      // 읽은 날 (하루 경계 04:00 기준)
  "streak": 485,                             // 연속 학습 일수
  "days": {                                  // [학습 시간(초), 어휘, 새로 배운, 이미 아는, 복습, 복습 정답, 문법, 표현, 회화, 리스닝]
    "2026-11-29": [950, 20, 4, 3, 13, 11, 0, 0, 0, 0],
    "2026-11-28": {"time": 608}              // 일부만 고칠 때는 {time|vocab|…}
  },
  "marks": {"2026-11-29": "T"},              // 달력 표시 (없으면 days 에 든 학습한 날을 모두 "T" 로)
  "stats": {"vocab": {"trophies": 473, "questions": 16492, "timeMs": 359715000}},   // 모드별 누적 — 준 것만 덮어쓴다
  "measure": {"date": "2026-12-03", "vocab": 20757, "pct": 0.017, "grade": "B2+"},   // 새 어휘력 측정 (있을 때만)
  "measurePlot": {"2026-06-08": [-31.0, 0.1435]},   // 측정 그래프가 그 기록을 그리는 자리 [날짜에서 며칠 옮겨, 상위 %] — 기록의 날짜 · 값과 다르게 그려질 때만(ringfit.py 로 잰다)
  "mastery": {"master": 3269, "solid": 142, "weak": 158, "relearn": 1516},           // 오늘의 숙련도별 수
  "masteryPoints": {"2025-06-02": [22, 0, 8, 0]},    // 숙련도 그래프에서 그 날을 눌러 읽은 수 [매우 숙달, 숙달, 서툰, 재학습] — 그 날의 점을 넣거나 바꾼다
  "masteryRanges": [["2025-06-03", "2025-07-13", [22, 0, 8, 0]]],   // 그 사이(양 끝 포함)의 점들을 한 값으로 — 그림 높이로는 읽히지 않는 작은 값 · 잘못 읽힌 점을 고칠 때
  "learnedCount": 5085,
  "levelStats": [[0.0, 0.9988], …],        // 레벨별 막대 30개 [학습한 몫, 알 가능성이 높은 몫] — lvbars.py 로 캡처에서 읽는다
  "measureLeft": 2                           // "새로운 어휘 N개 더 학습 후 측정 가능" 의 N (asOf 기준)
}

--write 없이 돌리면 무엇이 바뀌는지만 보여 준다. 쓴 뒤에는 `npm run content:manifest`.
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import json, os, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, 'public', 'data', 'progress.json')
FIELDS = ['time', 'vocab', 'new', 'known', 'review', 'rvCorrect', 'grammar', 'expr', 'talk', 'listening']

facts = json.load(open(sys.argv[1], encoding='utf-8'))
write = '--write' in sys.argv
p = json.load(open(PATH, encoding='utf-8'))
log = []

as_of = facts['asOf']
if p.get('asOf') != as_of:
    log.append(f"asOf {p.get('asOf')} -> {as_of}"); p['asOf'] = as_of
if 'streak' in facts:
    old = p.get('streak', {}).get('days')
    p['streak'] = {'days': facts['streak'], 'asOf': as_of}
    log.append(f"streak {old} -> {facts['streak']}")

for d, v in sorted(facts.get('days', {}).items()):
    old = p['days'].get(d)
    if isinstance(v, dict):
        row = list(old) if old else [0] * 10
        for k, val in v.items():
            row[FIELDS.index(k)] = val
    else:
        row = list(v)
    assert len(row) == 10, (d, row)
    # 어휘 = 새로 배운 + 이미 아는 + 복습, 복습 정답 <= 복습
    assert row[1] == row[2] + row[3] + row[4], ('vocab != new + known + review', d, row)
    assert row[5] <= row[4], ('rvCorrect > review', d, row)
    if row != old:
        log.append(f"day {d}: {old} -> {row}")
        p['days'][d] = row
p['days'] = dict(sorted(p['days'].items()))

marks = dict(facts.get('marks', {}))
for d, v in facts.get('days', {}).items():
    row = p['days'][d]
    if d not in marks and d not in p['marks'] and sum(row[1:2] + row[6:]) > 0:
        marks[d] = 'T'
for d, m in sorted(marks.items()):
    if p['marks'].get(d) != m:
        log.append(f"mark {d}: {p['marks'].get(d)} -> {m}"); p['marks'][d] = m
p['marks'] = dict(sorted(p['marks'].items()))

for mode, vals in facts.get('stats', {}).items():
    for k, v in vals.items():
        if p['stats'][mode].get(k) != v:
            log.append(f"stats.{mode}.{k}: {p['stats'][mode].get(k)} -> {v}"); p['stats'][mode][k] = v

m = facts.get('measure')
if m:
    if not any(h['date'] == m['date'] for h in p['vocabHistory']):
        p['vocabHistory'].append(m); p['vocabHistory'].sort(key=lambda h: h['date'])
        log.append(f"measure + {m}")
    last = p['vocabHistory'][-1]
    p['vocabSize'], p['percentile'], p['grade'] = last['vocab'], last['pct'], last['grade']

for d, v in sorted(facts.get('measurePlot', {}).items()):
    h = next((h for h in p['vocabHistory'] if h['date'] == d), None)
    assert h, ('measurePlot: no such measurement', d)
    assert len(v) == 2 and abs(v[0]) < 60 and 0 < v[1] < 100, (d, v)
    if h.get('plot') != list(v):
        log.append(f"measure plot {d}: {h.get('plot')} -> {list(v)}"); h['plot'] = list(v)

if 'mastery' in facts:
    if p.get('mastery') != facts['mastery']:
        log.append(f"mastery {p.get('mastery')} -> {facts['mastery']}")
    p['mastery'] = facts['mastery']
    mh = p.get('masteryHistory')
    if mh and mh.get('end') != as_of:
        # 가로축은 (끝 날짜 - days) ~ 끝 날짜 를 0~1 로 편 것 → 끝 날짜를 옮기면 예전 점들을 그만큼 당기고 오늘 점을 붙인다
        add = (datetime.date.fromisoformat(as_of) - datetime.date.fromisoformat(mh['end'])).days
        assert add > 0, (mh['end'], as_of)
        days = mh['days'] + add
        mh['at'] = [round(a * mh['days'] / days, 4) for a in mh['at']] + [1.0]
        for k in ('master', 'solid', 'weak', 'relearn'):
            mh[k] = list(mh[k]) + [facts['mastery'][k]]
        log.append(f"masteryHistory end {mh['end']} -> {as_of}, days {mh['days']} -> {days}, points {len(mh['at'])}")
        mh['end'], mh['days'] = as_of, days
mh = p.get('masteryHistory')
if mh and ('masteryPoints' in facts or 'masteryRanges' in facts):
    KEYS = ('master', 'solid', 'weak', 'relearn')
    start = datetime.date.fromisoformat(mh['end']) - datetime.timedelta(days=mh['days'])
    frac = lambda d: (datetime.date.fromisoformat(d) - start).days / mh['days']
    for d0, d1, v in facts.get('masteryRanges', []):
        a0, a1 = frac(d0), frac(d1); n = 0
        for i, a in enumerate(mh['at']):
            if a0 - 1e-6 <= a <= a1 + 1e-6 and [mh[k][i] for k in KEYS] != list(v):
                for k, x in zip(KEYS, v): mh[k][i] = x
                n += 1
        if n: log.append(f"masteryHistory {d0}~{d1}: {n} points -> {list(v)}")
    for d, v in sorted(facts.get('masteryPoints', {}).items()):
        a = round(frac(d), 4); assert 0 <= a <= 1, d
        i = next((i for i, x in enumerate(mh['at']) if abs(x - a) < 0.0003), None)
        if i is None:
            i = next((i for i, x in enumerate(mh['at']) if x > a), len(mh['at']))
            mh['at'].insert(i, a)
            for k, x in zip(KEYS, v): mh[k].insert(i, x)
            log.append(f"masteryHistory + {d} (at {a}) {list(v)}")
        elif [mh[k][i] for k in KEYS] != list(v):
            log.append(f"masteryHistory {d} (at {a}): {[mh[k][i] for k in KEYS]} -> {list(v)}")
            for k, x in zip(KEYS, v): mh[k][i] = x

if 'levelStats' in facts:
    ls = facts['levelStats']
    assert len(ls) == 30 and all(len(v) == 2 and 0 <= v[0] <= 1 and 0 <= v[1] <= 1.01 and v[0] + v[1] <= 1.01 for v in ls), 'levelStats: 30 x [learned, known]'
    if p.get('levelStats') != ls:
        log.append(f"levelStats: learned bars sum {sum(v[0] for v in p.get('levelStats', [])):.3f} -> {sum(v[0] for v in ls):.3f}")
        p['levelStats'] = ls
if 'learnedCount' in facts and p.get('learnedCount') != facts['learnedCount']:
    log.append(f"learnedCount {p.get('learnedCount')} -> {facts['learnedCount']}"); p['learnedCount'] = facts['learnedCount']
if 'measureLeft' in facts:
    log.append(f"measureLeft {p.get('measureLeft')} -> {facts['measureLeft']} (asOf {as_of})")
    p['measureLeft'] = facts['measureLeft']; p['measureLeftAsOf'] = as_of
if 'note' in facts and facts['note'] not in p.get('notes', []):   # 같은 facts 를 다시 돌려도 글이 겹쳐 쌓이지 않게(글을 고쳤으면 그 날의 옛 글을 갈아 끼운다)
    head = facts['note'][:24]
    p['notes'] = [n for n in p.get('notes', []) if not (isinstance(n, str) and n[:24] == head)] + [facts['note']]

# 스스로 맞대어 보기: 연속 학습 수만큼 끝에서부터 표시가 이어져 있는가
d = datetime.date.fromisoformat(as_of); run = 0
while p['marks'].get(d.isoformat()) in ('T', 'S', 'R'):
    run += 1; d -= datetime.timedelta(days=1)
log.append(f"check: marks run back from {as_of} = {run} days (streak {p['streak']['days']})")

print('\n'.join(log))
if write:
    json.dump(p, open(PATH, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print('written', PATH)
else:
    print('(dry run — add --write)')
