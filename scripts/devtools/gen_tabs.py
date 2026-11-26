import sys; sys.path.insert(0, r'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/tools')
from trace import trace
jobs = [
  ('vocab',       'ref_h_newday', (306,203,38,40), '9c81e7', 0),
  ('vocabDone',   'r_home',       (306,203,40,42), '9c81e7', 0),
  ('grammar',     'r_home',       (306,266,38,36), '74acd1', 1),
  ('grammarDone', 'ref_h_expr',   (306,266,40,38), '74acd1', 1),
  ('expr',        'r_home',       (306,326,38,36), 'e07f96', 2),
  ('talk',        'r_home',       (306,384,38,40), '9fb864', 3),
  ('listen',      'r_home',       (306,444,38,40), 'f2a25f', 4),
  ('gear',        'r_home',       (308,508,34,32), '363a3e', None),
]
out = ['// 홈 모드 탭 아이콘 — 말해보카 플립 캡처에서 윤곽을 따서 만든 path (scripts/devtools/trace.py · gen_tabs.py, 2026-11-27).',
       '// 좌표는 기기 px(= CSS px x 3). dx · dy 는 탭 칸의 가운데(가로 21.83, 세로 32)에서 그림 가운데까지의 거리(CSS px).',
       'export interface TabArt {', '  w: number;', '  h: number;', '  vb: string;', '  dx: number;', '  dy: number;', '  d: string;', '}', '', 'export const TAB_ART: Record<string, TabArt> = {']
for key, cap, box, fg, i in jobs:
    t = trace(cap, box, fg, 60, 0.4)
    cx, cy = t['x'] + t['w'] / 2, t['y'] + t['h'] / 2
    if i is None:
        dx, dy = cx - 324.8335, cy - 523.0  # 톱니 단추 칸의 가운데
    else:
        dx, dy = cx - (303.0 + 21.8335), cy - (190.333 + 60 * i + 32)
    print(key, 'box x %.2f..%.2f y %.2f..%.2f' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']), 'size %.2f x %.2f' % (t['w'], t['h']), 'd(%.2f, %.2f)' % (dx, dy), 'pts', t['points'], 'bg', t['bg'])
    out.append(f"  {key}: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', dx: {dx:.3f}, dy: {dy:.3f}, d: '{t['d']}' }},")
out.append('};'); out.append('')
open(r'c:/Data/(PROJECTS)/junyoung_voca/src/components/homeTabArt.ts', 'w', encoding='utf-8').write('\n'.join(out))
