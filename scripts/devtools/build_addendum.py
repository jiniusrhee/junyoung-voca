"""build_addendum.py <rec 폴더>: 기록을 옮긴 뒤(2026-11-28 낮) 저녁에 더 읽은 것을 rec/addendum.json 으로 묶는다 — build_progress.py 가 마지막에 덮어 얹는다.

- 오늘(2026-11-28) 하루 기록: 학습 통계 > 학습별 > 어휘 화면의 값(트로피 467 · 총 16,341문제 · 오늘 9:14 · 총 98:38:27 · Total 20 = 이미 아는 7 + 복습 13, 복습 정답률 100%)
- 어휘력 탭(2026-11-18 개편): 레벨별 학습 현황의 막대 30개(rec/level_px.json — 막대 높이 304px 중 학습한 · 알 가능성이 높은 몫),
  숙련도별 학습 현황의 영역 그래프(rec/mastery_px.json — 1097일, 열마다 네 띠의 높이), 오늘의 숙련도별 수(3,250 · 145 · 150 · 1,498 = 5,043).
- 측정 가능 조건: "새로운 어휘 N개 더 학습 후 측정 가능" — 마지막 측정(11-25) 뒤 11-26 · 27 에 새 단어 5개씩 배운 뒤 10, 오늘 5개 배운 뒤 5 → 새 단어 20개.
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import json, os, sys

REC = sys.argv[1].rstrip('/\\') + '/'
TODAY = '2026-11-28'
lv = json.load(open(REC + 'level_px.json'))['levelPx']
BAR = 304
levels = [[round(l / BAR, 4), round(k / BAR, 4)] for l, k, _u in lv]

mp = json.load(open(REC + 'mastery_px.json'))
cols = mp['cols']   # 열마다 [재학습, 서툰, 숙달, 매우 숙달] px (맨 아래 1px 은 바닥 선)
last = cols[-1]
final = {'relearn': 1498, 'weak': 150, 'solid': 145, 'master': 3250}
keys = ['relearn', 'weak', 'solid', 'master']
base = [last[0], last[1], last[2], max(1, last[3] - 1)]
scale = [final[k] / b for k, b in zip(keys, base)]
STEP = 4
series = {k: [] for k in keys}
idx = list(range(0, len(cols), STEP))
if idx[-1] != len(cols) - 1: idx.append(len(cols) - 1)
for i in idx:
    c = cols[i]
    px = [c[0], c[1], c[2], max(0, c[3] - 1)]
    for k, v, s in zip(keys, px, scale): series[k].append(int(round(v * s)))
for k in keys: series[k][-1] = final[k]
out = {
    'asOf': TODAY,
    'streak': {'days': 476, 'asOf': TODAY},
    # [초, 어휘 문제, 새로 배운, 이미 아는, 복습, 복습 정답, 문법, 표현, 회화, 리스닝]
    'days': {TODAY: [554, 20, 0, 7, 13, 13, 0, 0, 0, 0]},
    'marks': {TODAY: 'T'},
    'stats': {'vocab': {'trophies': 467, 'questions': 16341, 'timeMs': (98 * 3600 + 38 * 60 + 27) * 1000}},
    'mastery': final,
    'learnedCount': 5043,
    'measureNeed': 20,
    'levelStats': levels,
    'masteryHistory': {'end': TODAY, 'days': 1097, 'at': [round(i / (len(cols) - 1), 4) for i in idx], **series},
    'learnedDays': {TODAY: ['turn in', 'community service', 'lawnmower', 'stare', 'free', 'probation', 'immediate', 'discount', 'endearing', 'grievance', 'get', 'vigorous', 'temperament',
                            'utility', 'blank', 'conceive', 'business model', 'vicious cycle', 'do right by']},
}
json.dump(out, open(REC + 'addendum.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('levels', len(levels), levels[0], levels[24], levels[29])
print('mastery points', len(idx), {k: series[k][-3:] for k in keys}, 'first nonzero', next(i for i, v in enumerate(series['master']) if v > 0))
