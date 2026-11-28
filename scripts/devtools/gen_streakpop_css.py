"""gen_streakpop_css.py: "N 연속 학습!" 창이 뜨는 동안의 움직임을 src/styles/streakpop-anim.css 로 쓴다.

수치는 플립 60fps 녹화(2026-11-28, 창이 뜬 프레임 = 0ms)를 프레임마다 잰 것이다 — 표를 고치고 다시 돌린다.
(불꽃 · 숫자의 상자 크기, 둘레 빛의 세기, 오늘 칸 동그라미의 크기 · 색, 단추의 색)
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import os

# 불꽃: (ms, 가로 배율, 세로 배율) — 바닥 가운데를 붙든 채. 0.4초에 납작해지기 시작해 0.55초에 가장 납작, 불이 붙으며 길게 솟았다가 줄고 다시 커져 자리 잡는다
FLAME = [(0, 1, 1), (400, 1, 1), (417, 1.03, .984), (433, 1.08, .96), (450, 1.13, .935), (467, 1.21, .89), (483, 1.40, .79), (500, 1.524, .726), (517, 1.605, .678), (533, 1.657, .647),
         (550, 1.705, .621), (567, 1.683, .659), (583, 1.587, .789), (600, 1.428, .997), (617, 1.34, 1.117), (633, 1.284, 1.192), (650, 1.24, 1.249), (667, 1.196, 1.303), (683, 1.181, 1.322),
         (700, 1.159, 1.337), (717, 1.148, 1.334), (750, 1.137, 1.325), (767, 1.126, 1.309), (783, 1.096, 1.265), (800, 1.055, 1.202), (817, 1.015, 1.145), (833, .971, 1.073), (850, .926, 1.003),
         (867, .878, .927), (883, .845, .877), (900, .812, .817), (917, .797, .811),
         # 0.917초부터는 불꽃이 일렁이기 시작한다(끝이 오르내린다) — 세로 배율은 잰 높이를 그때의 일렁임 높이로 나눈 값
         (933, .808, .835), (950, .834, .874), (967, .875, .926), (983, .915, .968), (1000, .963, 1.028), (1017, 1.004, 1.09), (1033, 1.052, 1.11), (1050, 1.089, 1.129), (1067, 1.118, 1.137),
         (1083, 1.137, 1.146), (1100, 1.129, 1.132), (1117, 1.115, 1.10), (1133, 1.096, 1.081), (1150, 1.074, 1.058), (1167, 1.048, 1.049), (1183, 1.03, 1.012), (1200, 1.011, 1), (1217, 1, 1)]
# 불꽃 몸통 색
BODY = [(0, '#c6d4e0'), (567, '#c6d4e0'), (583, '#d8d3d5'), (600, '#f3d1bf'), (617, '#fdd1a7'), (633, '#ffd098'), (650, '#fdcf89'), (667, '#ffd17b'), (683, '#ffd371'), (700, '#fed16a'),
        (717, '#fed262'), (750, '#fed459'), (800, '#ffd252'), (883, '#ffcd4a'), (1217, '#ffcb4a')]
CORE = [(0, '#ffffff'), (567, '#ffffff'), (617, '#fffbe0'), (700, '#fffe9c'), (800, '#fffe89'), (1217, '#fffe89')]
# 둘레 빛: (ms, 불투명도, 배율)
GLOW = [(0, 0, 1), (567, 0, 1), (583, .2, 1.03), (600, .4, 1.08), (617, .65, 1.14), (633, .85, 1.2), (650, 1, 1.25), (700, 1, 1.41), (750, 1, 1.54), (800, 1, 1.46), (850, 1, 1.2), (883, 1, 1.05),
        (917, 1, .89), (950, 1, .87), (1000, 1, 1), (1050, 1, 1.05), (1083, 1, 1.11), (1117, 1, 1.06), (1200, 1, 1), (1217, 1, 1)]
# 빛기둥: 0.183초에 가운데에서 켜져 0.1초 동안 양옆으로 펴진다
BEAM = [(0, 0, .23), (182, 0, .23), (183, 1, .23), (200, 1, .47), (217, 1, .63), (233, 1, .75), (250, 1, .87), (267, 1, .97), (283, 1, 1)]
# 어제 숫자(회색, 0.817배): 0.65초부터 줄다가 0.733초에 사라진다
N0 = [(0, 1, .817), (650, 1, .817), (667, 1, .794), (683, 1, .778), (700, 1, .744), (717, 1, .708), (732, 1, .7), (733, 0, .7)]
# 오늘 숫자: 0.733초에 나타나 1.225배까지 커졌다가 1.083초에 제 크기
N1 = [(0, 0, .875), (732, 0, .875), (733, 1, .875), (750, 1, 1.006), (767, 1, 1.089), (783, 1, 1.156), (800, 1, 1.197), (817, 1, 1.214), (833, 1, 1.222), (850, 1, 1.225), (883, 1, 1.225),
      (900, 1, 1.219), (917, 1, 1.217), (933, 1, 1.211), (950, 1, 1.203), (967, 1, 1.192), (983, 1, 1.169), (1000, 1, 1.15), (1017, 1, 1.125), (1033, 1, 1.092), (1050, 1, 1.053), (1067, 1, 1.008), (1083, 1, 1)]
# 오늘 칸: (ms, 불투명도, 배율, 색)
NOW = [(0, 0, 1.15, '#ff9a4b'), (1267, 0, 1.15, '#ff9a4b'), (1283, .5, 1.264, '#aa673a'), (1300, .85, 1.38, '#e38c48'), (1317, 1, 1.437, '#fda453'), (1333, 1, 1.48, '#ffb95b'), (1350, 1, 1.506, '#fdca61'),
       (1367, 1, 1.517, '#fcd266'), (1383, 1, 1.517, '#fed768'), (1467, 1, 1.505, '#ffc961'), (1500, 1, 1.48, '#ffc35b'), (1533, 1, 1.46, '#ffbf5a'), (1567, 1, 1.425, '#ffb959'), (1600, 1, 1.38, '#ffb259'),
       (1633, 1, 1.3, '#ffae52'), (1667, 1, 1.264, '#ffa850'), (1700, 1, 1.218, '#fea64e'), (1733, 1, 1.10, '#ff9e4c'), (1750, 1, 1, '#ff9a4b')]
OK = [(0, 0), (1500, 0), (1517, .07), (1700, 1)]


def kf(name, rows, body):
    T = rows[-1][0]
    out = [f'@keyframes {name} {{']
    for r in rows:
        out.append(f'  {r[0] / T * 100:.3f}% {{ {body(r)} }}')
    out.append('}')
    return T, '\n'.join(out)


blocks = []
dur = {}
for name, rows, body in [
    ('stFlameSq', FLAME, lambda r: f'transform: scale({r[1]}, {r[2]});'),
    ('stBodyCol', BODY, lambda r: f'fill: {r[1]};'),
    ('stCoreCol', CORE, lambda r: f'fill: {r[1]};'),
    ('stGlowIn', GLOW, lambda r: f'opacity: {r[1]}; transform: scale({r[2]});'),
    ('stBeamIn', BEAM, lambda r: f'opacity: {r[1]}; transform: scaleX({r[2]});'),
    ('stNumOld', N0, lambda r: f'opacity: {r[1]}; transform: scale({r[2]});'),
    ('stNumNew', N1, lambda r: f'opacity: {r[1]}; transform: scale({r[2]});'),
    ('stNowPop', NOW, lambda r: f'opacity: {r[1]}; transform: scale({r[2]}); background-color: {r[3]};'),
    ('stOkIn', OK, lambda r: f'opacity: {r[1]};'),
]:
    T, css = kf(name, rows, body)
    dur[name] = T; blocks.append(css)

head = '''/* 만든 파일 — 고치려면 scripts/devtools/gen_streakpop_css.py 의 표를 고쳐 다시 돌린다.
   "N 연속 학습!" 창이 뜨는 동안의 움직임 (플립 60fps 녹화 2026-11-28, 창이 뜬 순간 = 0). */
'''
use = f'''
.streak-pop2 .st-flame-sq {{ animation: stFlameSq {dur['stFlameSq']}ms linear both; }}
.streak-pop2 .st-fb {{ animation: stBodyCol {dur['stBodyCol']}ms linear both, stMorphB 400ms linear 917ms infinite; }}
.streak-pop2 .st-fc {{ animation: stCoreCol {dur['stCoreCol']}ms linear both, stMorphC 400ms linear 917ms infinite; }}
.streak-pop2 .st-glow {{ animation: stGlowIn {dur['stGlowIn']}ms linear both; }}
.streak-pop2 .st-beam {{ animation: stBeamIn {dur['stBeamIn']}ms linear both; }}
.streak-pop2 .st-n0 {{ animation: stNumOld {dur['stNumOld']}ms linear both; }}
.streak-pop2 .st-n1 {{ animation: stNumNew {dur['stNumNew']}ms linear both; }}
.streak-pop2 .st-week .now i {{ animation: stNowPop {dur['stNowPop']}ms linear both; }}
.streak-pop2 .st-ok {{ animation: stOkIn {dur['stOkIn']}ms linear both; }}
'''
root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# 불꽃이 일렁이는 여덟 모양(streakFlameArt.ts)을 CSS d: path() 열쇠 프레임으로
import re
art = open(os.path.join(root, 'src', 'components', 'streakFlameArt.ts'), encoding='utf-8').read()
lit = re.findall(r"\{ body: '([^']+)', core: '([^']+)' \},", art)
assert len(lit) == 8, len(lit)
for nm, k in (('stMorphB', 0), ('stMorphC', 1)):
    rows = [f'@keyframes {nm} {{']
    for i in range(9):
        rows.append(f"  {i * 12.5}% {{ d: path('{lit[i % 8][k]}'); }}")
    rows.append('}')
    blocks.append('\n'.join(rows))
open(os.path.join(root, 'src', 'styles', 'streakpop-anim.css'), 'w', encoding='utf-8', newline='\n').write(head + use + '\n' + '\n'.join(blocks) + '\n')
print('written', {k: v for k, v in dur.items()})
