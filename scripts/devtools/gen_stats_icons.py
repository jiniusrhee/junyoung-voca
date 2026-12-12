"""gen_stats_icons.py : 학습 통계 '기간별' 탭의 작은 그림(연필 · 어휘 줄의 읽는 사람 · 달력)과 '학습별' 탭 요약 카드의 그림(트로피 · 별 · 시계 둘)을
실제 캡처(phone/u7_stp_0.png · u7_sm0.png, 1.2.441)에서 따서 src/components/statsArt.ts 를 만든다. 사본은 ref/flip/u1207/. 색은 그림 안에서 가장 많이 쓰인 색을 적어 둔 것(아래 층부터).
상자는 화면 CSS 좌표(상태 막대 포함)로 넉넉히 잡는다 — 윤곽의 실제 상자는 출력에 찍힌다."""
import sys
sys.path.insert(0, 'c:/Data/(PROJECTS)/junyoung_voca/scripts/devtools')
from trace_layers import trace_layers
CAP = 'u7_stp_0'
CAP2 = 'u7_sm0'
jobs = [
    # 이름, 상자(x, y, w, h), 바탕, 색[, 캡처]
    ('pencil', (201, 222, 26, 26), '242629', ['e2af40', 'e2afaf', 'e2c59f', 'd9d9d9', '625f5f']),
    ('reader', (49, 312, 22, 23), '191a1d', ['3d3f46']),
    ('calendar', (43, 409, 31, 30), '242629', ['504f5f', '7e7ca8', 'b0aeee']),
    # 학습별 탭: 트로피 · 별 · 오늘 학습 시간(바늘은 바탕이 비치는 구멍) · 총 학습 시간(뒤로 겹친 시계 둘)
    ('trophy', (41.5, 261.5, 24.5, 19.5), '242629', ['e6b05f'], CAP2),
    ('star', (43, 296.5, 21.5, 20.5), '242629', ['7fb4e2'], CAP2),
    ('clockDay', (44, 365.5, 19.5, 19.5), '242629', ['d987a7'], CAP2),
    ('clockAll', (43.5, 401, 24, 19.5), '242629', ['3c4b59', '54718b', '7fb4e2'], CAP2),
]
out = ["// 학습 통계의 작은 그림('기간별' 탭의 연필 · 읽는 사람 · 달력, '학습별' 탭의 트로피 · 별 · 시계) — 말해보카 1.2.441(2026-12) 플립 캡처에서 윤곽 · 색을 딴 것 (scripts/devtools/gen_stats_icons.py).",
       '// 좌표는 기기 px(= CSS px x 3). 직접 고치지 않는다.',
       "import type { RowArt } from './allRowArt';", '',
       'export const STATS_ART: Record<string, RowArt> = {']
for key, box, bg, cols, *cap in jobs:
    t = trace_layers(cap[0] if cap else CAP, box, bg, cols, 0.2)
    print(key, 'x %.2f..%.2f y %.2f..%.2f' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']), 'size %.2f x %.2f' % (t['w'], t['h']), [c for c, _ in t['layers']])
    out.append(f"  {key}: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] },')
out.append('};'); out.append('')
open('c:/Data/(PROJECTS)/junyoung_voca/src/components/statsArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(out))
