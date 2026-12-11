"""gen_menu_icons.py : 설정 메뉴의 줄 아이콘(2026-12 새단장 뒤의 새 그림)을 실제 캡처에서 따서 src/components/menuArt.ts 를 만든다.
캡처는 phone/u7_menu.png(화면 ~ 표현 학습 · P 배지) · phone/u7_mn_2.png(스크롤한 뒤: 실전 회화 · 리스닝 · 계정 관리) · phone/u7_bell.png(알림함의 톱니).
ref/flip/u1207/ 에 사본이 있다.
그림은 화면 왼쪽에서 38(가운데)에 놓인다. dy 는 줄의 안쪽 칸(줄 위 선 바로 아래부터 72.667)의 가운데에서 잰다 — MenuRow 가 그 칸의 가운데에 놓는다.
색은 그림마다 가장 많이 쓰인 색을 그대로 읽는다(색을 적어 둔 그림은 그 색으로 — 표현 학습의 뒤 말풍선은 앞 말풍선과 색이 가까워 자동으로는 안 갈린다).
리그 · 멤버십 줄은 만들지 않는다. 우리만 있는 줄(어휘력 측정 · 업데이트 히스토리)의 그림은 Settings.tsx 에 직접 그렸다."""
import sys
sys.path.insert(0, 'c:/Data/(PROJECTS)/junyoung_voca/scripts/devtools')
from collections import Counter
from PIL import Image
from trace_layers import trace_layers
S = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/phone/'
BG = '121212'
# 이름, 캡처, 줄의 위(윗줄의 선 바로 아래, 화면 기기 px), 색 수 또는 색 목록(아래 층부터)
jobs = [
    ('screen', 'u7_menu', 1109, 2), ('bell', 'u7_menu', 1329, 2), ('speaker', 'u7_menu', 1549, 2), ('star', 'u7_menu', 1769, 1),
    ('vocab', 'u7_menu', 1989, 2), ('grammar', 'u7_menu', 2209, 3), ('expr', 'u7_menu', 2429, ['dba960', 'd48651', 'e2e2e2']),
    ('talk', 'u7_mn_2', 1419, 2), ('listening', 'u7_mn_2', 1639, 2), ('account', 'u7_mn_2', 2079, ['dba960', 'd48651', 'e2e2e2']),
]
out = ['// 설정 메뉴의 줄 아이콘 — 말해보카 1.2.441(2026-12 새단장) 플립 캡처에서 윤곽 · 색을 딴 것 (scripts/devtools/gen_menu_icons.py).',
       '// 좌표는 기기 px(= CSS px x 3). dx · dy 는 그림 가운데가 그림 칸(24 x 24, 화면 왼쪽에서 38 · 줄 안쪽 칸의 가운데)의 가운데에서 벗어난 양(CSS px).',
       "import type { RowArt } from './allRowArt';", '',
       'export const MENU_ART: Record<string, RowArt & { dx: number; dy: number }> = {']
ims = {}
for key, cap, top, ncol in jobs:
    im = ims.setdefault(cap, Image.open(S + cap + '.png').convert('RGB'))
    y0 = top / 3
    box = (20, y0 + 7.333, 40, 58)
    x, y, w, h = [round(v * 3) for v in box]
    px = [im.getpixel((i, j)) for j in range(y, y + h) for i in range(x, x + w)]
    cnt = Counter(p for p in px if max(p) > 0x40)
    # 가까운 색을 묶어 가장 많은 색부터 ncol 개
    cols = [tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) for c in ncol] if isinstance(ncol, list) else []
    ncol = len(ncol) if isinstance(ncol, list) else ncol
    for c, n in cnt.most_common():
        if len(cols) == ncol:
            break
        if all(sum(abs(a - b) for a, b in zip(c, d)) > 60 for d in cols):
            cols.append(c)
    hexs = ['%02x%02x%02x' % c for c in cols]
    t = trace_layers(cap, box, BG, hexs, 0.2)
    cx, cy = t['x'] + t['w'] / 2, t['y'] + t['h'] / 2
    dx, dy = cx - 38, cy - (y0 + 36.333)
    print(key, hexs, 'x %.2f..%.2f y %.2f..%.2f' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']), 'size %.2f x %.2f' % (t['w'], t['h']), 'd %.2f %.2f' % (dx, dy))
    out.append(f"  {key}: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', dx: {dx:.3f}, dy: {dy:.3f}, layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] },')
# 프로필 줄의 P 배지: 가장자리가 물결인 원, P 는 뚫려 있어 바탕이 비친다 (15.33 x 15.33)
t = trace_layers('u7_menu', (137, 151, 20, 19), BG, ['735cf4'], 0.2)
print('pbadge', 'x %.2f..%.2f y %.2f..%.2f' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']))
out.append(f"  pbadge: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', dx: 0, dy: 0, layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] },')
# 알림함 머리줄의 톱니(알림 설정): 회색 한 색, 16.33 x 16.67 (phone/u7_bell.png)
t = trace_layers('u7_bell', (325, 43, 23, 22), BG, ['70777c'], 0.2)
print('headGear', 'x %.2f..%.2f y %.2f..%.2f' % (t['x'], t['x'] + t['w'], t['y'], t['y'] + t['h']))
out.append(f"  headGear: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', dx: 0, dy: 0, layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] },')
out.append('};'); out.append('')
open('c:/Data/(PROJECTS)/junyoung_voca/src/components/menuArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(out))
