"""gen_exprmap_icons.py : 표현 코스 지도(/expr)의 작은 기능 아이콘을 실제 캡처 u7_eb1 에서 trace_layers 로 따서 TS 상수로 찍는다.
→ src/components/ExprMapArt.tsx 맨 아래 XM_TRACED(트로피 · 별 · 공책 · 책)에 붙여 넣는다. back · caret 은 참고용(지도에서는 획으로 직접 그린다 — XmBack · XmCaret).
쓰기: PYTHONUTF8=1 python scripts/devtools/gen_exprmap_icons.py > out.txt
상자는 CSS px(기기 px / 3, 상태 막대 92 포함)이고, 딴 윤곽의 실제 자리(기기 px)를 줄마다 주석으로 찍는다.
캡처는 phone/u7_eb1.png (ref/flip/u1207/ 에 사본). 길가의 그림 · 동전 · FINISH 팻말은 따지 않는다(직접 그린 것)."""
import sys
sys.path.insert(0, 'c:/Data/(PROJECTS)/junyoung_voca/scripts/devtools')
from trace_layers import trace_layers
CAP = 'u7_eb1'
jobs = [
    # 이름, 상자 (x, y, w, h css), 바탕색, 색(아래 층부터), eps
    ('back', (12.5, 44.5, 12, 19), '25292b', ['d6d6d6'], 0.2),
    ('trophy', (229.5, 43.5, 27, 22), '25292b', ['d9b22f', 'f0f095'], 0.2),
    ('star', (296.5, 42, 24.5, 23.5), '25292b', ['de9bab'], 0.2),
    ('caret', (238, 105, 12, 8), '242629', ['70777c'], 0.2),
    ('note', (310.5, 96, 23.5, 22.5), '242629', ['70777c'], 0.2),
    ('book', (117.5, 799.5, 25.5, 21), '735cf4', ['faf9fe'], 0.2),
]
for key, box, bg, cols, eps in jobs:
    t = trace_layers(CAP, box, bg, cols, eps)
    print('// %s: device x %.2f..%.2f y %.2f..%.2f  size %.3f x %.3f css' % (key, t['x'] * 3, (t['x'] + t['w']) * 3, t['y'] * 3, (t['y'] + t['h']) * 3, t['w'], t['h']))
    print("  %s: { w: %.3f, h: %.3f, vb: '0 0 %d %d', layers: [%s] }," % (key, t['w'], t['h'], t['vw'], t['vh'], ', '.join("['#%s', '%s']" % (c, d) for c, d in t['layers'])))
