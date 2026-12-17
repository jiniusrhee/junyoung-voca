"""gen_flag.py : '내 목표' 깃발(회색 세 톤의 작은 기능 아이콘)을 실제 캡처(phone/u7_sk_0.png — 1.2.441 연속 학습 화면, 54 x 52 기기 px)에서 따서
src/components/flagArt.ts 를 만든다. 홈의 연속 학습 카드와 연속 학습 화면이 같이 쓴다(홈에서는 같은 그림이 작게 놓인다). 사본은 ref/flip/u1207/.
색: 뒤로 접힌 면 #909ba7 · 접힌 금 #778391 · 앞면 #abb2ba · 깃대 #bdc2c7 (아래 층부터)."""
import sys
sys.path.insert(0, 'c:/Data/(PROJECTS)/junyoung_voca/scripts/devtools')
from trace_layers import trace_layers
t = trace_layers('u7_sk_0', (497 / 3, 600 / 3, 60 / 3, 58 / 3), '242629', ['909ba7', '778391', 'abb2ba', 'bdc2c7'], 0.25)
print('flag px x %.1f y %.1f' % (t['x'] * 3, t['y'] * 3), 'vb', t['vw'], t['vh'], [(c, len(d)) for c, d in t['layers']])
out = ["// '내 목표' 깃발 — 말해보카 1.2.441(2026-12) 플립 캡처에서 윤곽을 딴 것 (scripts/devtools/gen_flag.py). 좌표는 기기 px. 직접 고치지 않는다.",
       '',
       f"export const FLAG_ART = {{ w: {t['vw']}, h: {t['vh']}, layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] as [string, string][] };', '']
open('c:/Data/(PROJECTS)/junyoung_voca/src/components/flagArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(out))
