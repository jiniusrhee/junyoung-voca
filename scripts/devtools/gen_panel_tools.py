"""gen_panel_tools.py: 정답 패널의 도구 아이콘(다른 예문 · 오답 노트 · 말해보기 · 단어 정보 · 사전 검색)과 큰 단추 그림(거북 · 스피커 · ▶)을
실제 앱 캡처에서 윤곽을 따 src/components/panelToolArt.ts 로 쓴다.
모두 한 가지 색의 단순한 기능 아이콘이다(캐릭터 · 로고가 아니다). 좌표는 화면 CSS px, path 는 기기 px(상자 왼쪽 위 기준).
캡처: 처음 일곱은 scratchpad phone/fin_a02.png(2026-11-28, 숫자 배지가 없는 첫 정답 화면 — 스크래치 폴더라 지워졌을 수 있다),
     사전 검색은 ref/flip/u1224/r24_eq_q1_ex_closed.png(2026-12-24, 표현의 정답 패널).
**캡처가 없는 그림은 지금 ts 에 있는 줄을 그대로 둔다** — 다시 따려면 그 캡처를 다시 찍어 CAP 을 바꾼다.
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trace import trace, S

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TS = os.path.join(root, 'src', 'components', 'panelToolArt.ts')
CAP = 'fin_a02'
# 이름: (찾을 영역 x,y,w,h css, 그림 색, 바탕색[, 캡처 — 없으면 CAP])
ITEMS = {
    'quote': ((20, 658, 44, 38), '70777c', '252627'),
    'note': ((90, 658, 44, 38), '70777c', '252627'),
    'mic': ((160, 658, 40, 38), '70777c', '252627'),
    'book': ((228, 660, 44, 34), '70777c', '252627'),
    'turtle': ((30, 752, 70, 46), 'a36be5', '2d2f2e'),
    'speaker': ((150, 752, 60, 46), '9067e2', '2d2f2e'),
    'play': ((274, 752, 48, 46), '6a66e5', '2d2f2e'),
    # 표현의 '사전 검색': 잉크 x 707 ~ 787 · y 1994 ~ 2073 (/1080, 상태 막대 포함) — 아이콘 칸(x 706, y 1992)에서 (1, 2)
    'search': ((228, 660, 42, 34), '70777c', '252627', os.path.join(root, 'ref', 'flip', 'u1224', 'r24_eq_q1_ex_closed.png')),
    # '^' 시트(r24_eq_q1_more, 2026-12-24 — 시트가 열려 그림이 #747c81): 공유하기 잉크 x 85 ~ 162 · y 1578 ~ 1657, 다른 성별 음성 x 280 ~ 383 · y 1788 ~ 1863
    'share': ((22, 520, 40, 36), '747c81', '252627', os.path.join(root, 'ref', 'flip', 'u1224', 'r24_eq_q1_more.png')),
    'voices': ((88, 592, 46, 32), '747c81', '252627', os.path.join(root, 'ref', 'flip', 'u1224', 'r24_eq_q1_more.png')),
    # x0.5 · x0.8 듣기(점선 동그라미 + ▶): 잉크 x 496 ~ 583 · y 1782 ~ 1869
    'slowplay': ((160, 590, 38, 36), '747c81', '252627', os.path.join(root, 'ref', 'flip', 'u1224', 'r24_eq_q1_more.png')),
}
old = {}
if os.path.exists(TS):
    for m in re.finditer(r"^  (\w+): \{ x: .*\},$", open(TS, encoding='utf-8').read(), re.M):
        old[m.group(1)] = m.group(0)
out = ['// 만든 파일 — 고치려면 scripts/devtools/gen_panel_tools.py 를 고쳐 다시 돌린다.',
       '// 정답 패널의 도구 아이콘 · 큰 단추 그림: 플립 캡처(2026-11-28 · 사전 검색은 2026-12-24)에서 딴 윤곽. x · y 는 화면 CSS px(폭 360), w · h 는 그림 상자, d 는 기기 px.',
       'export interface PanelArt {\n  x: number;\n  y: number;\n  w: number;\n  h: number;\n  vw: number;\n  vh: number;\n  d: string;\n}',
       'export const PANEL_ART: Record<string, PanelArt> = {']
for name, (box, fg, bg, *cap) in ITEMS.items():
    cap = cap[0] if cap else CAP
    if not os.path.exists(cap if cap.endswith('.png') else S + cap + '.png'):
        assert name in old, name + ': 캡처도 없고 ts 에도 없다'
        print(name, '캡처 없음 — 지금 있는 줄을 그대로 둔다'); out.append(old[name]); continue
    t = trace(cap, box, fg, 60, 0.45, bg)
    assert t, name
    print(name, 'box x %.2f..%.2f y %.2f..%.2f (%.2f x %.2f) points %d chars %d' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h'], t['w'], t['h'], t['points'], len(t['d'])))
    out.append(f"  {name}: {{ x: {t['x']:.3f}, y: {t['y']:.3f}, w: {t['w']:.3f}, h: {t['h']:.3f}, vw: {t['vw']}, vh: {t['vh']}, d: '{t['d']}' }},")
out.append('};')
open(TS, 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
