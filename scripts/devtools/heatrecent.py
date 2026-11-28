"""'최근' 페이지(heat_0.json) → 날짜별 단계, 그리고 연도 페이지와의 교차표"""
import sys, json, datetime, collections
sys.stdout.reconfigure(encoding='utf-8')
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/rec/'
j = json.load(open(S + 'heat_0.json'))
LV = [(48, 54, 54), (54, 54, 90), (72, 66, 132), (84, 72, 174), (114, 90, 240)]
def lv(c): return min(range(5), key=lambda k: sum(abs(a - b) for a, b in zip(LV[k], c)))
D = datetime.date
rec = {}
for r, c, *col in j['cells']:
    if r < 7:
        if c == 0: d = D(2025, 11, 24) + datetime.timedelta(days=r)
        else: d = D(2025, 12, 1) + datetime.timedelta(days=(c - 1) * 7 + r)
    else:
        d = D(2026, 6, 1) + datetime.timedelta(days=c * 7 + (r - 7))
    rec[d.isoformat()] = lv(col)
print('recent', len(rec), min(rec), max(rec), collections.Counter(rec.values()))
h = json.load(open(S + 'heat_levels.json'))
h['recent'] = rec
json.dump(h, open(S + 'heat_levels.json', 'w'))
y26 = h['2026']; y25 = h['2025']
ct = collections.Counter((y26[d], rec[d]) for d in rec if d in y26)
print('Y26 x R', sorted(ct.items()))
ct = collections.Counter((y25[d], rec[d]) for d in rec if d in y25)
print('Y25 x R', sorted(ct.items()))
mv = json.load(open(S + 'm_vocab.json', encoding='utf-8'))
print('L1/L2 boundary:', 'latest L2', max(d for d, v in y26.items() if v == 2), 'earliest L1', min(d for d, v in y26.items() if v == 1), 'latest L3', max(d for d, v in y26.items() if v == 3))
print('L1 days before 08-29:', sorted(d for d, v in y26.items() if v == 1 and d < '2026-08-29'))
print('L2 days after 08-25:', sorted(d for d, v in y26.items() if v == 2 and d > '2026-08-20'))
print('L3 days after 06-01:', sorted((d, rec.get(d)) for d, v in y26.items() if v == 3 and d > '2026-06-01'))
print('L4 days after 05-01:', sorted((d, rec.get(d)) for d, v in y26.items() if v == 4 and d > '2026-05-01'))
print('R L1 earliest', min(d for d, v in rec.items() if v == 1), 'R L2: latest', max(d for d, v in rec.items() if v == 2), 'earliest', min(d for d, v in rec.items() if v == 2))
for k in sorted(mv):
    if mv[k]['total'] != '20': print(k, mv[k]['total'], 'Y26', y26[k], 'R', rec[k])
