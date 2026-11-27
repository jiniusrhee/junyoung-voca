"""gen_all_icons.py : '전체 학습' 목록 아이콘을 실제 캡처(phone/r_all.png)에서 따서 src/components/allRowArt.ts 를 만든다.
그림은 아이콘 칸(32 x 32)의 한가운데에 놓인다(실측). 2026-11-27."""
import sys; sys.path.insert(0, 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/tools')
from trace import trace
from trace_multi import trace_multi
CAP = 'r_all'
BG = '252525'
# 이름, 칸의 화면 y(위), 색(여러 개면 다색)
jobs = [
    ('heart', 294.0, ['f8aabb']),
    ('note', 340.67, ['e19494', 'abcf93']),
    ('hourglass', 387.33, ['74c8bc']),
    ('bookmark', 434.0, ['afc3ee']),
    ('searchBlue', 633.0, ['9ed9fd']),
    ('searchPink', 680.0, ['fdb0aa']),
]
out = ['// 전체 학습 목록의 아이콘 — 말해보카 플립 캡처에서 윤곽 · 색을 딴 것 (scripts/devtools/gen_all_icons.py, 2026-11-27).',
       '// 좌표는 기기 px(= CSS px x 3). 그림은 아이콘 칸(32 x 32)의 한가운데에 놓는다.',
       'export interface RowArt {', '  w: number;', '  h: number;', '  vb: string;', '  layers: [string, string][];', '}', '',
       'export const ROW_ART: Record<string, RowArt> = {']
for key, y0, cols in jobs:
    # 칸을 찾는다: 칸 배경(#242424~#262626)의 세로 범위
    box = (19, y0 - 2, 33, 38)
    if len(cols) == 1:
        t = trace(CAP, box, cols[0], 60, 0.4, BG)
        layers = [(cols[0], t['d'])]
    else:
        t = trace_multi(CAP, box, BG, cols, 0.4)
        layers = t['layers']
    cx, cy = t['x'] + t['w'] / 2, t['y'] + t['h'] / 2
    print(key, 'x %.2f..%.2f y %.2f..%.2f' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']), 'size %.2f x %.2f' % (t['w'], t['h']))
    out.append(f"  {key}: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in layers) + '] },')
out.append('};'); out.append('')
open('c:/Data/(PROJECTS)/junyoung_voca/src/components/allRowArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(out))
