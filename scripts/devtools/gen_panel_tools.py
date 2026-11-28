"""gen_panel_tools.py: 어휘 퀴즈 정답 패널의 도구 아이콘(다른 예문 · 오답 노트 · 말해보기 · 단어 정보)과 큰 단추 그림(거북 · 스피커 · ▶)을
실제 앱 캡처(scratchpad phone/fin_a02.png — 2026-11-28, 숫자 배지가 없는 첫 정답 화면)에서 윤곽을 따 src/components/panelToolArt.ts 로 쓴다.
모두 한 가지 색의 단순한 기능 아이콘이다(캐릭터 · 로고가 아니다). 좌표는 화면 CSS px, path 는 기기 px(상자 왼쪽 위 기준).
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from trace import trace

CAP = 'fin_a02'
# 이름: (찾을 영역 x,y,w,h css, 그림 색, 바탕색)
ITEMS = {
    'quote': ((20, 658, 44, 38), '70777c', '252627'),
    'note': ((90, 658, 44, 38), '70777c', '252627'),
    'mic': ((160, 658, 40, 38), '70777c', '252627'),
    'book': ((228, 660, 44, 34), '70777c', '252627'),
    'turtle': ((30, 752, 70, 46), 'a36be5', '2d2f2e'),
    'speaker': ((150, 752, 60, 46), '9067e2', '2d2f2e'),
    'play': ((274, 752, 48, 46), '6a66e5', '2d2f2e'),
}
out = ['// 만든 파일 — 고치려면 scripts/devtools/gen_panel_tools.py 를 고쳐 다시 돌린다.',
       '// 정답 패널의 도구 아이콘 · 큰 단추 그림: 플립 캡처(2026-11-28)에서 딴 윤곽. x · y 는 화면 CSS px(폭 360), w · h 는 그림 상자, d 는 기기 px.',
       'export interface PanelArt {\n  x: number;\n  y: number;\n  w: number;\n  h: number;\n  vw: number;\n  vh: number;\n  d: string;\n}',
       'export const PANEL_ART: Record<string, PanelArt> = {']
for name, (box, fg, bg) in ITEMS.items():
    t = trace(CAP, box, fg, 60, 0.45, bg)
    assert t, name
    print(name, 'box x %.2f..%.2f y %.2f..%.2f (%.2f x %.2f) points %d chars %d' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h'], t['w'], t['h'], t['points'], len(t['d'])))
    out.append(f"  {name}: {{ x: {t['x']:.3f}, y: {t['y']:.3f}, w: {t['w']:.3f}, h: {t['h']:.3f}, vw: {t['vw']}, vh: {t['vh']}, d: '{t['d']}' }},")
out.append('};')
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
open(os.path.join(root, 'src', 'components', 'panelToolArt.ts'), 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
