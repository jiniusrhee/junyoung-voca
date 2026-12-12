"""gen_all_icons.py : '전체 학습' 목록의 그림을 실제 캡처(1.2.441, phone/u7_al_0.png · u7_al_5.png — 사본은 ref/flip/u1207/)에서 따서
src/components/allRowArt.ts 를 만든다. 2026-12-12 에 새 캡처로 다시 짰다(예전 판은 r_all.png 에서 땄고 그 파일은 남아 있지 않다).
아이콘 칸은 100 x 100 기기 px(33.33 css, 반지름 9)이고, 그림의 자리는 칸의 왼쪽 위에서 잰 ox · oy(기기 px)로 적는다 —
화면에서는 칸 크기의 svg(viewBox 0 0 100 100) 안에 그 자리로 옮겨 그린다(inline svg 의 상자는 기기 px 에 맞춰 놓이므로 그림만 따로 놓으면 1px 씩 어긋난다).
간단한 기능 그림만 딴다(캐릭터 · 로고는 따지 않는다)."""
import sys
sys.path.insert(0, 'c:/Data/(PROJECTS)/junyoung_voca/scripts/devtools')
from trace_layers import trace_layers
TILE_X = 54          # 칸의 왼쪽 끝(기기 px)
BG = '242629'        # 칸의 색
jobs = [
    # 이름, 캡처, 칸의 위 끝(기기 px), 색(아래 층부터)
    ('heart', 'u7_al_0', 882, ['faaabd']),
    ('note', 'u7_al_0', 1022, ['e19494', 'abcf95']),
    ('hourglass', 'u7_al_0', 1162, ['76c7bc']),
    ('bookmark', 'u7_al_0', 1302, ['aec3ef']),
    ('searchBlue', 'u7_al_5', 1511, ['9dd8ff']),
    ('searchPink', 'u7_al_5', 1651, ['ffb2a8']),
    # 2026-12 새단장: 발음 구분 연습 = 머리에 줄 둘이 있는 마이크, 사용 설명서 = 봉투 (줄 · 접힌 선은 바탕이 비치는 구멍)
    ('mic', 'u7_al_5', 1981, ['7362cc']),
    ('envelope', 'u7_al_5', 2121, ['f5b2d1']),
]
out = ['// 전체 학습 목록의 그림 — 말해보카 1.2.441(2026-12) 플립 캡처에서 윤곽 · 색을 딴 것 (scripts/devtools/gen_all_icons.py). 직접 고치지 않는다.',
       '// 좌표는 기기 px(= CSS px x 3). ox · oy 는 아이콘 칸(100 x 100 기기 px)의 왼쪽 위에서 잰 그림의 자리.',
       'export interface RowArt {', '  w: number;', '  h: number;', '  vb: string;', '  layers: [string, string][];', '  ox?: number;', '  oy?: number;', '}', '',
       'export const ROW_ART: Record<string, RowArt> = {']
for key, cap, top, cols in jobs:
    # 칸의 둥근 모서리를 피해 안쪽 88 x 88 만 본다
    box = ((TILE_X + 6) / 3, (top + 6) / 3, 88 / 3, 88 / 3)
    t = trace_layers(cap, box, BG, cols, 0.2)
    ox, oy = round(t['x'] * 3) - TILE_X, round(t['y'] * 3) - top
    print(key, 'ox %d oy %d' % (ox, oy), 'size %d x %d' % (t['vw'], t['vh']), 'centre %.1f %.1f' % (ox + t['vw'] / 2, oy + t['vh'] / 2), [c for c, _ in t['layers']])
    out.append(f"  {key}: {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', ox: {ox}, oy: {oy}, layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] },')
out.append('};'); out.append('')
# 모드 카드의 리본 위 트로피(흰색, 2026-12 새단장판) — ox · oy 는 리본(96 x 120 기기 px)의 왼쪽 위(709, 571)에서 잰 자리
t = trace_layers('u7_al_0', (712 / 3, 585 / 3, 88 / 3, 90 / 3), 'dfba4a', ['ffffff'], 0.2)
ox, oy = round(t['x'] * 3) - 709, round(t['y'] * 3) - 571
print('ribbonTrophy', 'ox %d oy %d' % (ox, oy), 'size %d x %d' % (t['vw'], t['vh']))
out.append('// 모드 카드의 리본 위 트로피. ox · oy 는 리본의 왼쪽 위에서 잰 자리(기기 px)')
out.append(f"export const RIBBON_TROPHY: RowArt = {{ w: {t['w']:.3f}, h: {t['h']:.3f}, vb: '0 0 {t['vw']} {t['vh']}', ox: {ox}, oy: {oy}, layers: [" + ', '.join(f"['#{c}', '{d}']" for c, d in t['layers']) + '] };')
out.append('')
open('c:/Data/(PROJECTS)/junyoung_voca/src/components/allRowArt.ts', 'w', encoding='utf-8', newline='').write('\n'.join(out))
