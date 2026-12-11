"""gen_home_bell.py : 홈 큰 카드의 '학습 알림' 알약 손잡이 안의 종을 실제 캡처(phone/u7_hg.png, 1.2.441 — 손잡이가 쉬는 자리에 있는 장면)에서 따서
src/components/homeBellArt.ts 를 만든다. 사본은 ref/flip/u1207/.
손잡이 상자(60 x 60 기기 px)는 화면 (716, 676) 에서 시작하고, 그 안의 원은 중심 (30, 30.5) · 반지름 29.75 다(맞춤 원)."""
import sys
sys.path.insert(0, 'c:/Data/(PROJECTS)/junyoung_voca/scripts/devtools')
from trace_layers import trace_layers
KX, KY = 716, 676
t = trace_layers('u7_hg', (243, 229, 13, 13.333), '3b3e42', ['b7b7b7', '9a9a9a', '6f7276'], 0.2)
ox, oy = t['x'] * 3 - KX, t['y'] * 3 - KY
print('bell x %.2f..%.2f y %.2f..%.2f (css)' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']), 'in knob box (px): %.2f, %.2f' % (ox, oy), 'vb', t['vw'], t['vh'], [c for c, _ in t['layers']])
cls = {'b7b7b7': 'hb-body', '9a9a9a': 'hb-dim', '6f7276': 'hb-clap'}
out = ["// 홈 '학습 알림' 알약의 종 — 말해보카 1.2.441(2026-12) 플립 캡처에서 윤곽을 딴 것 (scripts/devtools/gen_home_bell.py).",
       '// 좌표는 기기 px(= CSS px x 3), 손잡이 상자(60 x 60)의 왼쪽 위 기준. 직접 고치지 않는다.',
       '',
       f"export const HOME_BELL = {{ x: {ox:.2f}, y: {oy:.2f}, layers: [" + ', '.join(f"['{cls[c]}', '{d}']" for c, d in t['layers']) + '] as [string, string][] };', '']
open('c:/Data/(PROJECTS)/junyoung_voca/src/components/homeBellArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(out))
