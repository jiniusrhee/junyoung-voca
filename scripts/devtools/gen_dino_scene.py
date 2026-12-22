#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""gen_dino_scene.py — 학습 화면 풍경(components/DinoScene.tsx)의 그림 전부를 만든다 → src/components/dinoSceneArt.ts

  python scripts/devtools/gen_dino_scene.py                  저장해 둔 실측(dino_scene_back.json) + 아래에 적힌 산 · 공룡으로 ts 를 다시 쓴다
  python scripts/devtools/gen_dino_scene.py --fit            실제 화면에서 먼 배경(그림 하늘 · 안개 · 구름 · 구름 그늘)의 경계와
                                                             땅(올리브 언덕의 윗선 · 풀 띠의 윗선 · 풀 포기 일곱)을 다시 잰다(13초쯤)
  python scripts/devtools/gen_dino_scene.py --check out.png  미리 보기를 그리고 실제 그림과 색 띠가 어긋난 곳을 빨갛게 칠한다
                                                             (공룡은 따로: 실제 윤곽과 겹치는 비율을 알려 준다)

만든 ts 는 직접 고치지 않는다. DinoScene.tsx 에 손으로 적힌 것은 물가 선(밝은 테마의 물속 층)뿐이다.

좌표는 기기 px(화면 1080 x 2636, 어휘 퀴즈 기준 — 카드의 아래 끝이 y 1460). ts 에는 css px(÷3, 카드의 아래 끝이 y 0)로 쓴다.

실제 그림을 어떻게 읽었나 (2026-12-22 ~ 23):
  · 카드 아래 · 카드 양옆 틈에 보이는 곳은 새 캡처 ref/flip/u1207/u7_q0.png 에서 읽는다(색이 정확하다).
  · 카드에 가려진 곳은 옛 녹화(fin1128/c01.mp4)의 1119번째 프레임에서 읽는다 — 학습 화면에 들어온 직후 카드가 아직 오지 않아
    풍경 전체가 보이는 한 장이다(ref/flip/u1207/scene_full_c01_f1119.png). 보이는 곳끼리 맞대면 같은 그림이 같은 자리에 있다.
  · 그림은 손실 압축된 비트맵이라 경계 둘레에 ±6 단계의 물결이 있다. 면의 색은 가운데 값, 경계는 두 면 색의 50% 자리로 읽는다.
    하늘과 구름 사이에 안개 띠가 3 ~ 4px 로 얇게 낀 곳은 50% 자리가 바깥 경계에 걸리므로 안개 28.5% · 구름 78.5% 자리로 읽는다.

무엇을 재고 무엇을 그렸나:
  · 먼 배경(하늘 · 안개 · 구름 · 그늘)은 넓고 밋밋한 면이라 경계를 그대로 잰다: 색으로 면을 가르고, 산 · 땅 · 공룡에 가린 곳은
    가장 가까운 배경 면으로 메운 뒤, 윤곽을 소수 px 로 다듬어 곡선으로 맞춘다(보이는 곳 0.5px, 카드 뒤 1.6px 안).
  · 땅도 잰다: 언덕 · 풀 띠의 윗선은 칸마다 소수 px 로 읽어 최소제곱 3차 스플라인으로(풀 띠 0.06 ~ 0.09px, 언덕 0.18px),
    풀 포기는 '둥근 막대 셋의 부채' · '둥근 혹 둘 · 셋의 덤불' 이라는 도형의 치수를 픽셀 덮임에 맞춘다(덮임 오차 평균 0.01 ~ 0.016).
  · 산 셋은 윤곽(비탈 · 꼭대기 · 골)을 실측 점으로 적고, 밝고 어두운 면은 실측한 자리의 점 몇 개를 이어 단순하게 다시 그렸다.
  · 오른쪽 화산의 용암과 불똥, 공룡 셋은 직접 그린 그림이다 — 실제 그림에서는 자리 · 크기 · 자세 · 색만 가져오고,
    몸은 내 곡선(닫힌 스플라인), 다리는 둥근 네모, 등판은 둥근 세모 같은 기본 도형으로 다시 그렸다(윤곽을 따지 않는다).
    --check 가 알려 주는 겹침 비율은 자리 · 크기가 맞는지 보는 수다(스테고 0.94 · 새끼 0.91 · 브라키오 0.97).
"""
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BACK_JSON = os.path.join(HERE, 'dino_scene_back.json')
OUT_TS = os.path.join(ROOT, 'src', 'components', 'dinoSceneArt.ts')
REF_Q = os.path.join(ROOT, 'ref', 'flip', 'u1207', 'u7_q0.png')
REF_F = os.path.join(ROOT, 'ref', 'flip', 'u1207', 'scene_full_c01_f1119.png')

CARD_BOTTOM = 1460          # 어휘 카드의 아래 끝 (기기 px) = ts 의 y 0
Y0, Y1 = 774, 1845          # 그림 하늘의 위 끝 ~ 자판 바로 위
# 면의 색 (가운데 값)
SKY, HAZE, CLOUD, SHADE = '#bbe4df', '#d7f1ed', '#effbec', '#def2e7'
DARK, LIGHT = '#98d2b1', '#bae2bb'
LAVA_Y, LAVA_O, LAVA_C = '#fefbb9', '#f9d9ae', '#fdeebd'
OLIVE, GRASS = '#8eb084', '#638157'
PAL = [(1, SKY), (2, HAZE), (3, CLOUD), (4, SHADE), (5, DARK), (6, LIGHT), (7, OLIVE), (8, GRASS)]
HAZE_T = 0.569            # 안개 색이 하늘 → 구름 사이에서 놓이는 자리
# 풀 띠 위의 풀포기 일곱 (왼쪽부터): 부채꼴(끝이 둥근 잎 셋) / 덤불(왼쪽이 곧고 오른쪽으로 비스듬히 내려가는 둥근 봉우리 여럿)
TUFTS = (('fan', 3), ('clump', 2), ('fan', 3), ('clump', 3), ('fan', 3), ('clump', 2), ('fan', 3))


def rgb(h):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16))


# ───────────────────────── 곡선 도구 ─────────────────────────
def hermite_segments(P):
    """매듭 P 를 지나는 부드러운 곡선(3차 베지어 조각들). 매듭 간격에 맞춘 기울기를 쓴다."""
    P = [np.asarray(p, float) for p in P]
    n = len(P)
    if n == 2:
        return [(P[0], P[0] + (P[1] - P[0]) / 3, P[1] - (P[1] - P[0]) / 3, P[1])]
    d = [max(float(np.hypot(*(P[i + 1] - P[i]))), 1e-9) for i in range(n - 1)]
    u = [(P[i + 1] - P[i]) / d[i] for i in range(n - 1)]
    T = [None] * n
    for i in range(1, n - 1):
        T[i] = (u[i - 1] * d[i] + u[i] * d[i - 1]) / (d[i] + d[i - 1])
    T[0] = 2 * u[0] - T[1]
    T[0] = T[0] / max(float(np.hypot(*T[0])), 1e-9)
    T[n - 1] = 2 * u[n - 2] - T[n - 2]
    T[n - 1] = T[n - 1] / max(float(np.hypot(*T[n - 1])), 1e-9)
    return [(P[i], P[i] + T[i] * d[i] / 3, P[i + 1] - T[i + 1] * d[i] / 3, P[i + 1]) for i in range(n - 1)]


def line(a, b):
    a = np.asarray(a, float)
    b = np.asarray(b, float)
    return (a, a + (b - a) / 3, b - (b - a) / 3, b)


def S(*pts):
    """부드럽게 잇는 구간"""
    return ('s', [np.asarray(p, float) for p in pts])


def L(*pts):
    """곧게 잇는 구간"""
    return ('l', [np.asarray(p, float) for p in pts])


def outline(*runs):
    """구간들을 차례로 이어 닫힌 윤곽을 만든다. 구간 사이(끝점이 다르면)와 맨 끝은 곧은 선으로 잇는다."""
    segs = []
    for kind, pts in runs:
        if segs and not np.allclose(segs[-1][3], pts[0], atol=1e-6):
            segs.append(line(segs[-1][3], pts[0]))
        if kind == 's' and len(pts) > 2:
            segs += hermite_segments(pts)
        else:
            segs += [line(a, b) for a, b in zip(pts[:-1], pts[1:])]
    if not np.allclose(segs[-1][3], segs[0][0], atol=1e-6):
        segs.append(line(segs[-1][3], segs[0][0]))
    return segs


def on(run, y):
    """y 가 한쪽으로만 가는 점 목록에서 그 y 의 점"""
    for a, b in zip(run[:-1], run[1:]):
        if min(a[1], b[1]) <= y <= max(a[1], b[1]) and a[1] != b[1]:
            t = (y - a[1]) / (b[1] - a[1])
            return (a[0] + (b[0] - a[0]) * t, y)
    raise ValueError('y %s 가 구간 밖' % y)


def bez_pts(seg, m=16):
    p0, c1, c2, p1 = seg
    t = np.linspace(0, 1, m + 1)[:, None]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * c1 + 3 * (1 - t) * (t ** 2) * c2 + (t ** 3) * p1


def flatten(segs, m=14):
    return np.concatenate([bez_pts(s, m)[:-1] for s in segs])


def css(p):
    return (p[0] / 3.0, (p[1] - CARD_BOTTOM) / 3.0)


def fnum(v):
    s = ('%.2f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def to_path(segs):
    """css px 의 path (곧은 조각은 L)"""
    x, y = css(segs[0][0])
    out = 'M%s %s' % (fnum(x), fnum(y))
    for p0, c1, c2, p1 in segs:
        straight = np.allclose(c1, p0 + (p1 - p0) / 3, atol=1e-6) and np.allclose(c2, p1 - (p1 - p0) / 3, atol=1e-6)
        if straight:
            out += 'L%s %s' % tuple(fnum(v) for v in css(p1))
        else:
            out += 'C%s %s %s %s %s %s' % tuple(fnum(v) for q in (c1, c2, p1) for v in css(q))
    return out + 'Z'


# ───────────────────────── 산 (윤곽은 실측 점, 면은 실측한 자리의 점 몇 개로 다시 그림) ─────────────────────────
def mountains():
    """뒤에서 앞으로: 왼쪽 끝 산자락 → 오른쪽 화산 → 가운데 산 → 왼쪽 작은 화산. [(색, 윤곽들)]"""
    out = []

    # ── 왼쪽 끝 산자락 (화면 밖 산의 오른쪽 비탈): 윗변 실측 x 2 ~ 114 에서 y 1602.8 ~ 1642.4, 그 위에 어두운 면의 끝이 x 10 까지 나와 있다
    fl_top = [(-14, 1594), (2, 1602.8), (10, 1608.4), (18, 1613), (26, 1617.4), (34, 1620.6), (42, 1623.7), (50, 1626), (58, 1628.8), (66, 1631.3),
              (74, 1633.6), (82, 1635.3), (90, 1637), (98, 1639.2), (106, 1640.8), (114, 1642.4), (128, 1645), (160, 1651), (210, 1664)]
    out.append((LIGHT, [outline(S(*fl_top), L((210, 1664), (210, 1850), (-14, 1850)))]))
    out.append((DARK, [outline(S((-14, 1622), (0, 1627.5), (6, 1634), (9.6, 1644), (10.4, 1652), (8, 1658.5), (0, 1662.5), (-14, 1665)))]))

    # ── 오른쪽 화산: 꼭대기 y 1329 ~ 1331 (x 821 ~ 911), 비탈은 아래로 갈수록 벌어진다. 왼쪽 아래에 낮은 자락(윗변 x 620 ~ 712)
    r_left = [(817.5, 1336), (813.9, 1348), (811.8, 1360), (807.5, 1384), (803.8, 1408), (800.4, 1432), (796.3, 1456), (792.6, 1468), (787.7, 1480),
              (782.5, 1492), (776.3, 1504), (770, 1516), (763.2, 1528), (755.6, 1540), (747.3, 1552), (738.5, 1564), (728.8, 1576), (719.7, 1588), (712.3, 1596.8)]
    r_flank = [(712.3, 1596.8), (708, 1598.2), (700, 1604.1), (692, 1609.6), (684, 1614.2), (676, 1617.7), (668, 1621.2), (660, 1624.4), (652, 1626.8),
               (644, 1629.1), (636, 1631.3), (628, 1633.6), (620, 1635.5), (600, 1640), (560, 1648)]
    r_top = [(817.5, 1336), (818.5, 1332.5), (821, 1329.8), (824, 1328.7), (836, 1328.7), (854, 1330.1), (866, 1330.4), (878, 1330.5), (890, 1329.5),
             (905, 1329.5), (911, 1330.5), (914, 1333.3), (914.9, 1336)]
    r_right = [(914.9, 1336), (918.8, 1348), (922.7, 1360), (926.6, 1372), (930, 1384), (934.3, 1396), (938, 1408), (941.9, 1420), (947, 1432),
               (952, 1444), (957.3, 1456), (960.5, 1462), (963.7, 1468), (970.5, 1480), (979.3, 1492), (989.9, 1504), (1001.6, 1516), (1012.5, 1528),
               (1024.3, 1540), (1035.8, 1552), (1048.8, 1564), (1062.2, 1576), (1077.8, 1588), (1100, 1606), (1160, 1652), (1260, 1722)]
    # 어두운 바탕: 왼쪽 비탈(y 1337 ~ 1597)과 오른쪽 비탈(y 1462 아래)만 제 변으로 갖는다. 밝은 면이 닿는 변은 안으로 들여 그린다(가장자리가 어둡게 비치지 않게)
    out.append((DARK, [outline(S(*r_left), L((712.3, 1596.8), (709, 1604), (704, 1616), (660, 1640), (600, 1662), (600, 1850), (1260, 1850), (1260, 1722)),
                               S(*reversed(r_right[11:])), L((960.5, 1462), (955, 1462), (928, 1400), (905, 1345), (825, 1345), (819.5, 1340.5), (817.5, 1336)))]))
    # 밝은 면 1: 꼭대기 + 오른쪽 비탈의 위쪽 + 왼쪽 위 면 + 가운데 오른쪽의 넓은 면 (가운데로 어두운 띠가 아래에서 파고든다)
    out.append((LIGHT, [outline(
        S(*(r_top + r_right[1:12])),                                                     # 꼭대기 → 오른쪽 비탈 y 1462 까지
        S((960.5, 1462), (960.7, 1476), (960.2, 1488), (959.5, 1495.5)),                 # 오른쪽 어두운 면의 왼쪽 변
        S((959.5, 1495.5), (950, 1512.5), (930, 1536.5), (910, 1559.5), (900, 1575.5), (895, 1586.5)),   # 비스듬한 어두운 줄기의 윗변 → 끝
        S((895, 1586.5), (910, 1581.5), (930, 1568.5), (950, 1551.5), (970, 1533.5), (976, 1531)),     # 줄기의 아랫변
        S((976, 1531), (976.3, 1560), (974.5, 1590)),
        S((974.5, 1590), (966, 1598), (955, 1606), (949.5, 1615), (948.5, 1624), (942, 1631), (930, 1634.5), (910, 1640.5), (891, 1644), (874, 1648), (850, 1655)),
        S((850, 1655), (834, 1666), (814, 1676), (799, 1682)),                           # 목 왼쪽으로 내려온 밝은 날의 아랫변 → 끝
        S((799, 1682), (812, 1664), (825, 1644), (837, 1624), (853, 1590), (866, 1540), (873, 1500), (875.5, 1472), (877, 1445), (879.5, 1418), (882, 1396), (884, 1378)),
        S((884, 1378), (877.5, 1395), (866.5, 1417), (854, 1437.5), (838, 1454), (820, 1465), (805, 1477.5)),   # 어두운 띠의 왼쪽 변 = 왼쪽 위 면의 아랫변
        S((805, 1477.5), (809, 1458), (814, 1432), (817.3, 1396), (818, 1360), (817.5, 1336)))]))               # 왼쪽 비탈을 따라 내려가는 어두운 줄의 안쪽 변
    # 밝은 면 2: 왼쪽 아래 자락 + 위로 뻗은 혀 (그 사이에 어두운 잎)
    out.append((LIGHT, [outline(
        S(*r_flank), L((560, 1648), (560, 1700), (640, 1736), (686, 1731)),
        S((686, 1731), (691.5, 1724), (702.5, 1704), (711, 1684), (716, 1674), (727, 1666.5), (738.5, 1663), (746.5, 1653), (752, 1642), (758, 1630), (763.5, 1618), (768.5, 1600.5)),
        S((768.5, 1600.5), (760, 1612), (746.5, 1624), (735.5, 1634), (723.5, 1644), (710, 1652), (696.5, 1659.5)),
        S((696.5, 1659.5), (694.8, 1650), (696, 1642), (701, 1631), (707.5, 1620), (712.5, 1608), (713.5, 1601), (712.3, 1596.8)))]))
    # 용암 (직접 그린 그림): 분화구에 고인 주황 + 흘러내린 두 줄기, 위에 노란 웅덩이, 줄기의 밝은 결, 불똥 둘
    out.append((LAVA_O, [outline(S(
        (829.5, 1338), (832, 1334.5), (845, 1333.5), (862, 1334), (875, 1333.5), (884, 1330), (893, 1325.5), (901, 1317.5), (908, 1311), (914, 1309.5), (917.5, 1314),
        (917.5, 1330), (915, 1344), (910.5, 1355), (904, 1362.5), (901.5, 1376), (901, 1398), (900, 1412), (896, 1423.5), (891.5, 1413), (889.5, 1396), (886, 1378),
        (880.5, 1366.5), (872, 1357), (864.5, 1351.5), (857, 1357), (853, 1362.5), (849, 1367), (847, 1375), (840.5, 1381.5), (834, 1374), (832.5, 1360), (831, 1347), (829.5, 1338)))]))
    out.append((LAVA_Y, [outline(S(
        (836, 1337), (850, 1335.5), (866, 1336), (878, 1335), (888, 1331), (897, 1324.5), (905, 1316.5), (911, 1312.5), (914.5, 1316), (914, 1329), (909, 1340),
        (897, 1346), (880, 1346.5), (862, 1345), (846, 1346), (836, 1343), (836, 1337))),
        outline(S((926.5, 1287.5), (932, 1291.5), (932.5, 1299), (927.5, 1305.5), (921, 1304.5), (919, 1298), (922, 1291), (926.5, 1287.5))),
        outline(S((847, 1315), (851, 1318.5), (850.5, 1323.5), (846.5, 1325), (843.5, 1321), (844.5, 1317), (847, 1315)))]))
    out.append((LAVA_C, [outline(S((893.5, 1352), (897, 1349.5), (898, 1376), (897.5, 1404), (895.5, 1416), (893.5, 1404), (893.5, 1378), (893.5, 1352))),
                         outline(S((836.5, 1349), (840, 1348.5), (841.5, 1362), (840.5, 1375), (838, 1366), (836.5, 1349)))]))

    # ── 가운데 산: 꼭대기 y 1411 ~ 1417 (x 388 ~ 455, 가운데가 살짝 꺼짐), 왼쪽 비탈은 곧은 선(x = 387.1 − 0.4536·(y − 1416)), 오른쪽 비탈은 골(686, 1731)까지
    m_lx = lambda y: 387.1 - 0.4536 * (y - 1416)
    m_top = [(387.1, 1416), (388.6, 1413.2), (391, 1411.6), (394, 1411.3), (400, 1411.5), (406, 1412.9), (412, 1414.5), (418, 1416.5), (424, 1416.7),
             (430, 1416.4), (436, 1414.4), (442, 1412.8), (448, 1411.3), (452.2, 1412.6), (455.9, 1416)]
    m_right = [(455.9, 1416), (473, 1440), (489.6, 1464), (506.6, 1488), (523.4, 1512), (540.5, 1536), (557.5, 1560), (574.6, 1584), (592, 1608),
               (609.5, 1632), (621.5, 1648), (633.9, 1664), (646, 1680), (658.4, 1696), (670.5, 1712), (677.1, 1720), (686, 1731), (700, 1748.5), (720, 1773.5)]
    A, B, E = on(m_right, 1430), on(m_right, 1466.6), on(m_right, 1524.5)
    # 밝은 바탕: 어두운 면이 닿는 변(왼쪽 비탈 y 1556 ~ 1628, 오른쪽 비탈 y 1430 ~ 1467 · 1524 아래)은 4 안으로 들여 그린다
    out.append((LIGHT, [outline(
        L((m_lx(1790), 1790), (m_lx(1632), 1632), (m_lx(1630) + 4, 1630), (m_lx(1558) + 4, 1558), (m_lx(1554), 1554), (387.1, 1416)),
        S(*m_top),
        L((455.9, 1416), on(m_right, 1432), (on(m_right, 1434)[0] - 4, 1434), (on(m_right, 1464.5)[0] - 4, 1464.5), on(m_right, 1467.5), on(m_right, 1522),
          (on(m_right, 1527)[0] - 4, 1527), *[(x - 4, y) for x, y in m_right if y > 1530], (716, 1850), (m_lx(1790), 1850)))]))
    # 어두운 면 1: 오른쪽 비탈에서 왼쪽 비탈로 내려가는 띠 + 그 위의 잎 (Y 꼴)
    out.append((DARK, [outline(
        L(A, B),
        S(B, (470, 1479), (442, 1503.5), (413, 1535.5), (381, 1567.5), (349, 1592), (322, 1609), (m_lx(1628), 1628)),
        L((m_lx(1628), 1628), (m_lx(1556), 1556)),
        S((m_lx(1556), 1556), (341, 1542.5), (361, 1518), (376, 1500.5), (387, 1491.5)),
        S((387, 1491.5), (387.3, 1500), (382, 1516), (374, 1534), (364.5, 1550), (356, 1567)),
        S((356, 1567), (372, 1551.5), (396, 1528), (424, 1496), (442.4, 1472), (455.5, 1452), (463, 1440), A))]))
    # 어두운 면 2: 오른쪽 아래의 큰 면 (윗변에 뾰족한 이 둘)
    out.append((DARK, [outline(
        L(E, *[p for p in m_right if p[1] > 1526], (720, 1850), (470, 1850), (330, 1662)),
        S((330, 1662), (343, 1656.5), (376, 1634), (406, 1606.5), (424, 1585.5), (436, 1567), (442.5, 1559.5)),
        L((442.5, 1559.5), (443.5, 1581)),
        S((443.5, 1581), (453, 1574.5), (462, 1566)),
        L((462, 1566), (463, 1594.5)),
        S((463, 1594.5), (478, 1586.5), (496, 1571.7), (511, 1554), (523, 1536.5), E))]))

    # ── 왼쪽 작은 화산: 평평한 꼭대기 y 1555 ~ 1558 (x 180 ~ 246), 왼쪽 비탈은 아래에서 벌어지고 오른쪽 비탈은 45°쯤으로 길게 내려가 가운데 산의 발치를 덮는다
    v_left = [(-30, 1776), (20, 1741), (47.5, 1720), (71.1, 1700), (91.1, 1680), (107.8, 1660), (121.6, 1640), (133.8, 1620), (146.6, 1600), (159.9, 1580), (167.5, 1570)]
    v_top = [(173.2, 1563.2), (178, 1558.4), (183, 1556), (188, 1555.8), (194, 1556.7), (200, 1557.5), (207, 1558.1), (212, 1558.4), (218, 1557.8), (224, 1557.3),
             (230, 1556.5), (236, 1555.1), (241, 1554.5), (245.6, 1555.7), (249.6, 1560)]
    v_right = [(254.6, 1566), (295.2, 1608), (344.6, 1660), (363.9, 1680), (384.6, 1700), (405.5, 1720), (428.3, 1740), (453.4, 1760), (481.4, 1780), (500, 1792), (530, 1808)]
    # 어두운 바탕: 왼쪽 비탈과 꼭대기의 왼쪽(x 207 까지)만 제 변, 오른쪽은 밝은 면 밑으로 들여 그린다
    out.append((DARK, [outline(S(*(v_left + v_top[:7])), L((207, 1558.1), (213, 1564.5), (300, 1661), (420, 1792), (420, 1850), (-30, 1850), (-30, 1776)))]))
    # 밝은 면: 꼭대기의 오른쪽 + 오른쪽 비탈 + 꼭대기에서 흘러내린 머리(왼쪽으로 한 번 부풀고, 잘록해졌다가 아래로 한 번 더 부푼다)
    out.append((LIGHT, [outline(
        S(*(v_top[6:] + v_right)), L((530, 1808), (530, 1850), (347, 1850), (347, 1790)),
        S((347, 1790), (332.3, 1776), (309.5, 1752), (290.5, 1728), (274.9, 1704), (261.4, 1680), (248.3, 1656)),
        S((248.3, 1656), (244, 1649), (237, 1645.6), (226, 1648.2), (212, 1652), (201, 1651), (193.5, 1646), (190.3, 1637), (189.6, 1628), (186, 1621), (178, 1617.8),
          (169, 1616), (162.5, 1611), (159.8, 1603), (163.5, 1594), (172, 1584), (185, 1572.3), (196, 1564.5), (207, 1558.1)))]))
    return out


# ───────────────────────── 먼 배경을 실제 화면에서 재기 (--fit) ─────────────────────────
def load_refs():
    from PIL import Image
    q = np.asarray(Image.open(REF_Q).convert('RGB')).astype(float)
    f = np.asarray(Image.open(REF_F).convert('RGB')).astype(float)
    return q, f


def class_map(q, f):
    """면 나누기: 0 그 밖(공룡 · 용암 · 경계) 1 그림 하늘 2 안개 3 구름 4 구름 그늘 5 산의 어두운 면 6 밝은 면 7 올리브 언덕 8 풀"""
    import cv2
    src = f.copy()
    src[1490:1845] = q[1490:1845]            # 카드 그림자(1460 ~ 1489)가 없는 곳부터는 정확한 캡처를 쓴다
    h, w = src.shape[:2]
    dist = np.full((h, w), 1e9)
    cls = np.zeros((h, w), np.uint8)
    for k, c in PAL:
        d = np.abs(src - np.array(rgb(c), float)).max(axis=2)
        m = d < dist
        dist[m] = d[m]
        cls[m] = k
    cls[dist > 9] = 0
    return cv2.medianBlur(cls, 5)


def bil(img, x, y):
    h, w = img.shape[:2]
    fx = float(np.clip(x - 0.5, 0, w - 1.001))
    fy = float(np.clip(y - 0.5, 0, h - 1.001))
    x0, y0 = int(fx), int(fy)
    ax, ay = fx - x0, fy - y0
    return img[y0, x0] * (1 - ax) * (1 - ay) + img[y0, x0 + 1] * ax * (1 - ay) + img[y0 + 1, x0] * (1 - ax) * ay + img[y0 + 1, x0 + 1] * ax * ay


def refine(pts, img_of, cls, reach=6.0, k=6, band=None):
    """윤곽의 점마다 법선을 따라 두 면 색의 50% 자리를 찾는다. (다듬은 점, 찾았는가)
    band = 'haze' | 'cloud': 하늘과 구름 사이에 가는 안개 띠(3 ~ 4px)가 끼어 있는 곳에서 어느 경계를 찾을지.
      안개 색은 하늘 → 구름의 57% 자리라, 띠가 있으면 50% 자리가 띠의 바깥 변 쪽에 걸린다 → 띠가 보이면
      안개 윤곽은 하늘 ↔ 안개의 가운데(28.5%), 구름 윤곽은 안개 ↔ 구름의 가운데(78.5%)를 찾는다."""
    n = len(pts)
    t = np.roll(pts, -k, axis=0) - np.roll(pts, k, axis=0)
    ln = np.hypot(t[:, 0], t[:, 1])
    ln[ln == 0] = 1
    t = t / ln[:, None]
    nrm = np.stack([t[:, 1], -t[:, 0]], axis=1)
    out = pts.copy()
    vis = np.zeros(n, bool)
    h, w = cls.shape
    ss = np.arange(-reach, reach + 0.01, 0.25)
    for i in range(n):
        p, nv = pts[i], nrm[i]
        a = p - nv * (reach + 1.5)
        b = p + nv * (reach + 1.5)
        ca_ = cls[int(np.clip(a[1], 0, h - 1)), int(np.clip(a[0], 0, w - 1))]
        cb_ = cls[int(np.clip(b[1], 0, h - 1)), int(np.clip(b[0], 0, w - 1))]
        if ca_ not in (1, 2, 3, 4) or cb_ not in (1, 2, 3, 4) or ca_ == cb_:
            continue
        img = img_of(p[1])
        ca = np.mean([bil(img, a[0] + dx, a[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)], axis=0)
        cb = np.mean([bil(img, b[0] + dx, b[1] + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)], axis=0)
        d = cb - ca
        dd = float((d * d).sum())
        if dd < 40:
            continue
        tv = np.array([float(np.clip(((bil(img, p[0] + nv[0] * s, p[1] + nv[1] * s) - ca) * d).sum() / dd, 0, 1)) for s in ss])
        lv = 0.5
        if band and {int(ca_), int(cb_)} == {1, 3}:
            th = HAZE_T if ca_ == 1 else 1 - HAZE_T                      # 이 점의 법선 위에서 안개 색이 놓이는 자리
            if (np.abs(tv - th) < 0.12).sum() * 0.25 >= 2.5:             # 안개 색이 2.5px 넘게 이어진다 = 띠가 있다
                lo, hi = (0.0, th) if (band == 'haze') == (ca_ == 1) else (th, 1.0)
                lv = (lo + hi) / 2
        best = None
        for j in range(len(ss) - 1):
            if (tv[j] - lv) * (tv[j + 1] - lv) <= 0 and tv[j] != tv[j + 1]:
                s = ss[j] + (lv - tv[j]) / (tv[j + 1] - tv[j]) * 0.25
                if best is None or abs(s) < abs(best):
                    best = s
        if best is None:
            continue
        out[i] = p + nv * best
        vis[i] = True
    return out, vis


def close_gaps(vis, max_gap=16, min_run=8):
    n = len(vis)
    v = vis.copy()

    def runs(v):
        st = next((k for k in range(n) if v[k] != v[k - 1]), None)
        if st is None:
            return [(0, n, bool(v[0]))]
        res = []
        k = st
        while True:
            e = k
            while v[e % n] == v[k % n] and e - k < n:
                e += 1
            res.append((k % n, e - k, bool(v[k % n])))
            k = e
            if k - st >= n:
                break
        return res
    for s0, ln, val in runs(v):
        if not val and ln <= max_gap:
            for q in range(s0, s0 + ln):
                v[q % n] = True
    for s0, ln, val in runs(v):
        if val and ln < min_run:
            for q in range(s0, s0 + ln):
                v[q % n] = False
    return v


def interp_gaps(pts, vis0, vis1):
    n = len(pts)
    out = pts.copy()
    i = 0
    while i < n:
        if vis1[i] and not vis0[i]:
            a = i
            while vis1[i % n] and not vis0[i % n] and i - a < n:
                i += 1
            pa, pb = out[(a - 1) % n], out[i % n]
            for q in range(a, i):
                t = (q - a + 1) / (i - a + 1)
                out[q % n] = pa * (1 - t) + pb * t
        else:
            i += 1
    return out


def corners(pts, k=10, ang=42):
    n = len(pts)
    a = pts - np.roll(pts, k, axis=0)
    b = np.roll(pts, -k, axis=0) - pts
    d = np.abs((np.arctan2(b[:, 1], b[:, 0]) - np.arctan2(a[:, 1], a[:, 0]) + np.pi) % (2 * np.pi) - np.pi) * 180 / np.pi
    res = []
    for i in range(n):
        if d[i] < ang or d[i] < max(d[(i + j) % n] for j in range(-k, k + 1)):
            continue
        if res and i - res[-1] < k:
            continue
        res.append(i)
    return res


def dp(D, tol):
    keep = [0, len(D) - 1]
    stack = [(0, len(D) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        v = D[b] - D[a]
        ln = np.hypot(*v)
        sub = D[a + 1:b] - D[a]
        dist = np.abs(sub[:, 0] * v[1] - sub[:, 1] * v[0]) / ln if ln > 1e-9 else np.hypot(sub[:, 0], sub[:, 1])
        j = int(dist.argmax())
        if dist[j] > tol:
            m = a + 1 + j
            keep.append(m)
            stack += [(a, m), (m, b)]
    return sorted(keep)


def fit_run(D, tol, start_pitch=90):
    n = len(D)
    if n < 3:
        return [0, n - 1]
    seglen = np.hypot(*(D[1:] - D[:-1]).T)
    ln = np.concatenate([[0], np.cumsum(seglen)])
    m = max(1, int(round(ln[-1] / start_pitch)))
    ks = sorted(set([0, n - 1] + [int(np.searchsorted(ln, ln[-1] * j / m)) for j in range(1, m)]))
    for _ in range(300):
        segs = hermite_segments(D[ks])
        worst = (1.0, None)
        for si, seg in enumerate(segs):
            a, b = ks[si], ks[si + 1]
            if b - a < 2:
                continue
            C = bez_pts(seg, 24)
            sub = D[a + 1:b]
            dist = np.sqrt(((sub[:, None, :] - C[None, :, :]) ** 2).sum(axis=2)).min(axis=1) / tol[a + 1:b]
            jj = int(dist.argmax())
            if dist[jj] > worst[0]:
                worst = (float(dist[jj]), a + 1 + jj)
        if worst[1] is None:
            break
        ks = sorted(set(ks + [worst[1]]))
    return ks


def fit_closed(pts, vis, exact, tol_vis=0.5, tol_loose=1.6, tol_hid=6.0):
    """닫힌 윤곽 → 조각들. 보이는 구간은 곡선(정확한 곳 tol_vis, 카드 뒤 tol_loose), 가려진 구간은 곧은 선"""
    n = len(pts)
    v1 = close_gaps(vis)
    pts = interp_gaps(pts, vis, v1)
    vis = v1
    sm = pts.copy()
    for i in range(n):
        if vis[i]:
            acc = [pts[(i + j) % n] for j in range(-3, 4) if vis[(i + j) % n]]
            if len(acc) == 7:
                sm[i] = np.mean(acc, axis=0)
    cs = set(i for i in corners(sm) if vis[i])
    for i in range(n):
        if vis[i] != vis[(i + 1) % n]:
            cs.add(i if vis[i] else (i + 1) % n)
    cs = sorted(cs)
    if len(cs) < 2:
        cs = sorted(set(cs + [0, n // 2]))
    segs = []
    worst = 0.0
    for ci in range(len(cs)):
        a, b = cs[ci], cs[(ci + 1) % len(cs)]
        idx = list(range(a, b + 1)) if b > a else list(range(a, n)) + list(range(0, b + 1))
        if len(idx) < 2:
            continue
        D, ex = pts[idx], exact[idx]
        if vis[idx[len(idx) // 2]] and vis[idx].mean() > 0.5:
            Ds = D.copy()
            for q in range(1, len(D) - 1):
                h = min(3 if ex[q] else 7, q, len(D) - 1 - q)
                Ds[q] = D[q - h:q + h + 1].mean(axis=0)
            ks = fit_run(Ds, np.where(ex, tol_vis, tol_loose))
            sg = hermite_segments(Ds[ks])
            segs += sg
            C = np.concatenate([bez_pts(s_, 24) for s_ in sg])
            dist = np.sqrt(((Ds[:, None, :] - C[None, :, :]) ** 2).sum(axis=2)).min(axis=1)
            if ex.any():
                worst = max(worst, float(dist[ex].max()))
        else:
            ks = dp(D, tol_hid)
            segs += [line(D[ks[q]], D[ks[q + 1]]) for q in range(len(ks) - 1)]
    return segs, worst


def fit_backdrop():
    import cv2
    q, f = load_refs()
    cls = class_map(q, f)
    pad = 12
    c = cls[Y0:Y1].copy()
    known = np.isin(c, (1, 2, 3, 4))
    known[330:][c[330:] == 1] = False           # 그림 하늘은 위쪽에만 있다 (아래의 하늘색 비슷한 점은 섞인 색)
    _, labels = cv2.distanceTransformWithLabels((~known).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(known)
    lut = np.zeros(labels.max() + 1, np.uint8)
    lut[labels[ys, xs]] = c[ys, xs]
    lab = np.pad(lut[labels], ((0, 0), (pad, pad)), mode='symmetric')    # 화면 밖은 거울처럼 잇는다 (넓은 화면에서는 그림을 뒤집어 옆에 붙인다)

    def clean(m, open_k, min_area=2500):
        m = m.astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (open_k, open_k)))
        n, lb, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
        keep = np.zeros_like(m)
        for i in range(1, n):
            if st[i, 4] >= min_area:
                keep[lb == i] = 1
        n, lb, st, _ = cv2.connectedComponentsWithStats(1 - keep, connectivity=4)
        for i in range(1, n):
            if st[i, 4] < min_area:
                keep[lb == i] = 1
        return keep
    img_of = lambda y: (q if y >= 1466 else f)
    res = {}
    # 구름 그늘의 색은 안개와 구름의 가운데 색이라, 안개 ↔ 구름 경계의 번진 줄과 구름 바깥을 따라 도는 가는 안개 띠가 '그늘'로 읽힌다.
    # 굵은 그늘(7px 넘는 것)만 그늘로 치고, 구름은 '구름 색 + 굵은 그늘'로 잡는다 — 가는 줄은 밑에 깔린 안개가 된다.
    shade = clean(lab == 4, 7)
    for name, mask in (('haze', clean(lab != 1, 3)), ('cloud', clean((lab == 3) | (shade > 0), 3)), ('shade', shade)):
        shapes = []
        cs, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
        for i, cnt in enumerate(cs):
            if cv2.contourArea(cnt) < 1500:
                continue
            if hier[0][i][3] >= 0:
                raise SystemExit('구멍이 있는 면이 생겼다: ' + name)
            P = cnt[:, 0, :].astype(float) + 0.5
            P[:, 0] -= pad
            P[:, 1] += Y0
            R, vis = refine(P, img_of, cls, band=name if name in ('haze', 'cloud') else None)
            off = (P[:, 0] < 2) | (P[:, 0] > 1078) | (P[:, 1] < Y0 + 2) | (P[:, 1] > Y1 - 3)
            vis &= ~off
            R[off] = P[off]
            if not vis.any():
                continue                         # 통째로 가려진 면 (메우다 생긴 것)
            exact = (R[:, 1] >= 1462) | (R[:, 0] <= 42) | (R[:, 0] >= 1038)
            segs, worst = fit_closed(R, vis, exact)
            print('%-5s x %4d ~ %4d  y %4d ~ %4d  보이는 점 %4d  조각 %3d  가장 큰 어긋남 %.2f' % (name, P[:, 0].min(), P[:, 0].max(), P[:, 1].min(), P[:, 1].max(), int(vis.sum()), len(segs), worst))
            shapes.append([[round(float(v), 2) for p in s for v in p] for s in segs])
        res[name] = shapes
    res['ground'] = fit_ground()
    json.dump(res, open(BACK_JSON, 'w'), separators=(',', ':'))
    print('→', os.path.relpath(BACK_JSON, ROOT))


def backdrop():
    data = json.load(open(BACK_JSON))
    conv = lambda shapes: [[tuple(np.array(s[i:i + 2], float) for i in (0, 2, 4, 6)) for s in sh] for sh in shapes]
    return [(HAZE, conv(data['haze'])), (CLOUD, conv(data['cloud'])), (SHADE, conv(data['shade']))]


# ───────────────────────── 땅: 올리브 언덕 · 풀 띠 · 풀포기 (--fit 에서 재고, json 의 값으로 그린다) ─────────────────────────
def edge_y(q, x, y0, ca, cb, half=4, ignore=None):
    """기둥 x 에서 y0 둘레에 있는 경계(위 색 ca → 아래 색 cb)의 소수 자리.
    ignore = 위쪽 면 안에서 색이 바뀌는 방향(산의 밝은 면 ↔ 어두운 면) — 그 방향의 변화는 경계로 치지 않는다."""
    seg = q[y0 - half:y0 + half, x]
    d = cb - ca
    if ignore is not None:
        d = d - ignore * float((d * ignore).sum() / (ignore * ignore).sum())
    t = np.clip(((seg - ca) * d).sum(axis=1) / float(((cb - ca) * d).sum()), 0, 1)
    return (y0 - half) + float((1 - t).sum())


def runs_of(xs, gap=1.5, min_len=8, trim=2):
    """이어진 x 구간들 [(a, b)] (끝의 trim 개는 버린다 — 공룡 가장자리에 물든 기둥)"""
    out = []
    s = 0
    for i in range(1, len(xs) + 1):
        if i == len(xs) or xs[i] - xs[i - 1] > gap:
            if i - s >= min_len + 2 * trim:
                out.append((s + trim, i - trim))
            s = i
    return out


def lsq_knots(D, pitch=90, out_pitch=36):
    """잰 점들에 매끄러운 곡선(3차 스플라인, 최소제곱)을 맞추고 그 위의 점을 매듭으로 돌려준다. (매듭, rms, 가장 큰 어긋남)
    잰 점을 그대로 이으면 기둥마다의 잡음(±0.2)을 따라가서 선이 떨린다."""
    x, y = D[:, 0], D[:, 1]
    x0, x1 = float(x[0]), float(x[-1])
    u = (x - x0) / (x1 - x0)
    m = max(0, int(round((x1 - x0) / pitch)) - 1)
    ks = [(i + 1) / (m + 1.0) for i in range(m)]
    deg = 3 if x1 - x0 >= 60 else 2

    def basis(v):
        return np.stack([v ** k for k in range(deg + 1)] + [np.clip(v - k, 0, None) ** 3 for k in ks], axis=1)
    coef = np.linalg.lstsq(basis(u), y, rcond=None)[0]
    res = y - basis(u) @ coef
    n = max(1, int(round((x1 - x0) / out_pitch)))
    xs = np.linspace(x0, x1, n + 1)
    ys = basis((xs - x0) / (x1 - x0)) @ coef
    return [[round(float(p), 2), round(float(v), 2)] for p, v in zip(xs, ys)], float(np.sqrt((res ** 2).mean())), float(np.abs(res).max())


def nelder_mead(f, x0, step, iters=900):
    n = len(x0)
    sim = [np.array(x0, float)] + [np.array(x0, float) + np.eye(n)[i] * step[i] for i in range(n)]
    fv = [f(v) for v in sim]
    for _ in range(iters):
        order = np.argsort(fv)
        sim = [sim[i] for i in order]
        fv = [fv[i] for i in order]
        c = np.mean(sim[:-1], axis=0)
        xr = c + (c - sim[-1])
        fr = f(xr)
        if fr < fv[0]:
            xe = c + 2 * (c - sim[-1])
            fe = f(xe)
            sim[-1], fv[-1] = (xe, fe) if fe < fr else (xr, fr)
        elif fr < fv[-2]:
            sim[-1], fv[-1] = xr, fr
        else:
            xc = c + 0.5 * (sim[-1] - c)
            fc = f(xc)
            if fc < fv[-1]:
                sim[-1], fv[-1] = xc, fc
            else:
                sim = [sim[0]] + [sim[0] + 0.5 * (v - sim[0]) for v in sim[1:]]
                fv = [fv[0]] + [f(v) for v in sim[1:]]
    i = int(np.argmin(fv))
    return sim[i], fv[i]


def sd_capsule(X, Y, b, t, r):
    px, py = X - b[0], Y - b[1]
    vx, vy = t[0] - b[0], t[1] - b[1]
    h = np.clip((px * vx + py * vy) / max(vx * vx + vy * vy, 1e-9), 0, 1)
    return np.hypot(px - vx * h, py - vy * h) - r


def bump_points(cx, cy, r, xr, yb):
    """덤불의 봉우리 하나: 원(cx, cy, r)과 두 발(왼쪽 끝 바로 아래 · 오른쪽 xr)을 감싼 꼴. (P1, A, 접점, P2, 접점의 각)"""
    c = np.array([cx, cy])
    p1 = np.array([cx - r, yb])
    a = np.array([cx - r, cy])
    p2 = np.array([xr, yb])
    v = p2 - c
    dist = max(float(np.hypot(*v)), r + 1e-6)
    phi = np.arctan2(v[1], v[0]) - np.arccos(r / dist)
    tg = c + r * np.array([np.cos(phi), np.sin(phi)])
    return p1, a, tg, p2, phi


def sd_bump(X, Y, cx, cy, r, xr, yb):
    p1, a, tg, p2, _ = bump_points(cx, cy, r, xr, yb)
    poly = [p1, a, tg, p2]
    cen = np.mean(poly, axis=0)
    sd = None
    for i in range(4):
        u, w = poly[i], poly[(i + 1) % 4]
        e = w - u
        ln = max(float(np.hypot(*e)), 1e-9)
        d = ((X - u[0]) * e[1] - (Y - u[1]) * e[0]) / ln
        if ((cen[0] - u[0]) * e[1] - (cen[1] - u[1]) * e[0]) > 0:
            d = -d
        sd = d if sd is None else np.maximum(sd, d)
    return np.minimum(sd, np.hypot(X - cx, Y - cy) - r)


def tuft_sd(kind, p, X, Y, yb):
    if kind == 'fan':
        r = p[9]
        sd = None
        for i in range(3):
            d = sd_capsule(X, Y, (p[i], yb), (p[3 + 2 * i], p[4 + 2 * i]), r)
            sd = d if sd is None else np.minimum(sd, d)
        return sd
    sd = None
    for i in range(len(p) // 4):
        d = sd_bump(X, Y, p[4 * i], p[4 * i + 1], p[4 * i + 2], p[4 * i + 3], yb)
        sd = d if sd is None else np.minimum(sd, d)
    return sd


def fit_ground():
    """언덕의 윗변 · 풀 띠의 윗변(풀포기 사이의 구간들) · 풀포기 일곱의 치수 → dict"""
    q, f = load_refs()
    cls = class_map(q, f)
    O, G = np.array(rgb(OLIVE), float), np.array(rgb(GRASS), float)
    LD = np.array(rgb(LIGHT), float) - np.array(rgb(DARK), float)
    # 1) 올리브 언덕의 윗변: 바로 위가 산이고(공룡이 아니고) 아래가 언덕인 기둥에서만 읽는다
    hp = []
    for x in range(1080):
        ys = np.nonzero(cls[1690:1840, x] == 7)[0]
        if not len(ys):
            continue
        y0 = 1690 + int(ys[0])
        if np.isin(cls[y0 - 6:y0 - 1, x], (5, 6)).all() and (cls[y0 + 1:y0 + 7, x] == 7).all():
            hp.append((x + 0.5, edge_y(q, x, y0, np.median(q[y0 - 7:y0 - 3, x], axis=0), O, ignore=LD)))
    hp = np.array(hp)
    hill = []
    for a, b in runs_of(hp[:, 0]):
        kn, rms, worst = lsq_knots(hp[a:b])
        print('언덕   x %6.1f ~ %6.1f  매듭 %2d  어긋남 rms %.2f · 가장 큰 %.2f' % (hp[a, 0], hp[b - 1, 0], len(kn), rms, worst))
        hill.append(kn)
    # 2) 풀 띠의 윗변: 기둥마다 올리브 → 풀로 바뀌는 첫 자리 (풀포기가 있는 기둥에서는 풀포기의 윗변)
    by = np.full(1080, np.nan)
    for x in range(1080):
        col = cls[1770:1843, x]
        for i in range(3, len(col) - 3):
            if (col[i - 3:i] == 7).all() and (col[i:i + 3] == 8).all():
                by[x] = edge_y(q, x, 1770 + i, O, G)
                break
    if np.isnan(by).any():
        raise SystemExit('풀 띠를 못 읽은 기둥: %s' % np.nonzero(np.isnan(by))[0][:20])
    # 풀포기 = 윗변이 가파르게 오르내리는 곳의 묶음 (띠의 윗변은 기둥마다 0.1 도 움직이지 않는다)
    steep = np.nonzero(np.abs(np.diff(by)) > 0.5)[0]
    spans = []
    for x in steep:
        if spans and x - spans[-1][1] <= 14:
            spans[-1][1] = int(x) + 1
        else:
            spans.append([int(x), int(x) + 1])
    spans = [(a, b) for a, b in spans if b - a >= 8]
    base = by.copy()                                              # 풀포기를 뺀 띠의 윗변
    for a, b in spans:
        base[a - 2:b + 3] = np.interp(np.arange(a - 2, b + 3), [a - 3, b + 3], [by[a - 3], by[b + 3]])
    if len(spans) != len(TUFTS):
        raise SystemExit('풀포기 %d개를 기대했는데 %d개: %s' % (len(TUFTS), len(spans), spans))
    band = []
    edges = [-1] + [v for sp in spans for v in sp] + [1080]
    for i in range(0, len(edges), 2):
        a, b = edges[i] + 3, edges[i + 1] - 3
        if i == 0:
            a = 0
        if i == len(edges) - 2:
            b = 1079
        D = np.array([(xx + 0.5, by[xx]) for xx in range(a, b + 1)])
        kn, rms, worst = lsq_knots(D)
        print('풀 띠  x %6.1f ~ %6.1f  매듭 %2d  어긋남 rms %.2f · 가장 큰 %.2f' % (D[0, 0], D[-1, 0], len(kn), rms, worst))
        band.append(kn)
    # 3) 풀포기: 치수를 풀어(잎 = 끝이 둥근 막대, 봉우리 = 원 + 두 발) 픽셀의 덮임에 맞춘다
    tufts = []
    for (kind, cnt), (a, b) in zip(TUFTS, spans):
        x0, x1 = a - 9, b + 10
        top = int(np.floor(by[a:b + 1].min())) - 6
        bot = int(np.ceil(base[a:b + 1].max())) + 5
        x0, x1 = max(0, x0), min(1080, x1)
        T = np.clip(((q[top:bot, x0:x1] - O) * (G - O)).sum(axis=2) / float(((G - O) ** 2).sum()), 0, 1)
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(top, bot) + 0.5)
        la = np.polyfit(np.arange(max(0, a - 28), a - 2) + 0.5, by[max(0, a - 28):a - 2], 1)
        lb = np.polyfit(np.arange(b + 3, min(1080, b + 29)) + 0.5, by[b + 3:min(1080, b + 29)], 1)
        yb = float(base[a:b + 1].max()) + 5.0                    # 풀포기의 발은 띠 안에 묻힌다
        seg = by[a:b + 1]
        r0 = 3.5
        if kind == 'fan':
            n3 = len(seg) // 3
            tips = []
            for k in range(3):
                part = seg[k * n3:(k + 1) * n3] if k < 2 else seg[2 * n3:]
                j = int(part.argmin())
                tips += [a + k * n3 + j + 0.5, float(part[j]) + r0]
            mid = tips[2]
            p0 = [mid - 2.0, mid, mid + 2.0] + tips + [r0]
            step = [1.5] * 3 + [1.0] * 6 + [0.5]
            join = lambda p: p[1]
        else:
            pk = [j for j in range(1, len(seg) - 1) if seg[j] <= seg[j - 1] and seg[j] < seg[j + 1] and base[a + j] - seg[j] > 3]
            pk = sorted(sorted(pk, key=lambda j: seg[j])[:cnt])
            if len(pk) != cnt:
                raise SystemExit('덤불의 봉우리 %d개를 기대했는데 %s' % (cnt, pk))
            p0 = []
            for k, j in enumerate(pk):
                nxt = (a + pk[k + 1] + 8.0) if k + 1 < cnt else (b + 4.0)
                p0 += [a + j + 0.5, float(seg[j]) + r0, r0, nxt]
            step = [1.0, 1.0, 0.5, 2.0] * cnt
            join = lambda p: 0.5 * (a + b)

        def loss(p, kind=kind, X=X, Y=Y, T=T, la=la, lb=lb, yb=yb, join=join):
            line = np.where(X < join(p), np.polyval(la, X), np.polyval(lb, X))
            sd = np.minimum(line - Y, tuft_sd(kind, p, X, Y, yb))
            return float(((np.clip(0.5 - sd, 0, 1) - T) ** 2).sum())
        p, _ = nelder_mead(loss, p0, step)
        p, fv = nelder_mead(loss, p, [v * 0.3 for v in step])
        p, fv = nelder_mead(loss, p, [v * 0.1 for v in step], iters=500)
        line = np.where(X < join(p), np.polyval(la, X), np.polyval(lb, X))
        err = np.abs(np.clip(0.5 - np.minimum(line - Y, tuft_sd(kind, p, X, Y, yb)), 0, 1) - T)
        print('풀포기 %-5s x %4d ~ %4d  덮임 오차 평균 %.3f · 가장 큰 %.2f · 0.25 넘는 px %d  치수 %s' % (
            kind, a, b, err.mean(), err.max(), int((err > 0.25).sum()), ' '.join('%.2f' % v for v in p)))
        tufts.append({'kind': kind, 'yb': round(yb, 2), 'p': [round(float(v), 2) for v in p]})
    return {'hill': hill, 'band': band, 'tufts': tufts}


def arc(c, r, a0, a1):
    """원호 → 베지어 조각 (각은 라디안, 화면 좌표라 각이 커지면 시계 방향)"""
    c = np.asarray(c, float)
    n = max(1, int(np.ceil(abs(a1 - a0) / (np.pi / 2) - 1e-9)))
    out = []
    for i in range(n):
        b0 = a0 + (a1 - a0) * i / n
        b1 = a0 + (a1 - a0) * (i + 1) / n
        k = 4.0 / 3.0 * np.tan((b1 - b0) / 4.0)
        p0 = c + r * np.array([np.cos(b0), np.sin(b0)])
        p1 = c + r * np.array([np.cos(b1), np.sin(b1)])
        out.append((p0, p0 + k * r * np.array([-np.sin(b0), np.cos(b0)]), p1 - k * r * np.array([-np.sin(b1), np.cos(b1)]), p1))
    return out


def capsule(b, t, r):
    b, t = np.asarray(b, float), np.asarray(t, float)
    th = float(np.arctan2(t[1] - b[1], t[0] - b[0]))
    n = np.array([np.cos(th - np.pi / 2), np.sin(th - np.pi / 2)])
    return [line(b + r * n, t + r * n)] + arc(t, r, th - np.pi / 2, th + np.pi / 2) + [line(t - r * n, b - r * n)] + arc(b, r, th + np.pi / 2, th + 3 * np.pi / 2)


def bump(cx, cy, r, xr, yb):
    p1, a, tg, p2, phi = bump_points(cx, cy, r, xr, yb)
    return [line(p1, a)] + arc((cx, cy), r, np.pi, phi + 2 * np.pi) + [line(tg, p2), line(p2, p1)]


def closed(*pts):
    """닫힌 부드러운 고리 (매듭마다 이웃 두 점으로 기울기를 잡는다)"""
    P = [np.asarray(p, float) for p in pts]
    n = len(P)
    ext = P[-2:] + P + P[:3]
    return hermite_segments(ext)[2:2 + n]


def offset_poly(C, rho):
    """볼록한 다각형 C 를 rho 만큼 부풀린 꼴 (모서리가 둥근 세모 · 네모 · 막대). 점 둘이면 끝이 둥근 막대"""
    C = [np.asarray(c, float) for c in C]
    n = len(C)
    cen = np.mean(C, axis=0)
    nrm = []
    for i in range(n):
        e = C[(i + 1) % n] - C[i]
        v = np.array([e[1], -e[0]]) / max(float(np.hypot(*e)), 1e-9)
        if n > 2 and float(((C[i] + C[(i + 1) % n]) / 2 - cen) @ v) < 0:
            v = -v
        nrm.append(v)
    segs = []
    for i in range(n):
        a0 = float(np.arctan2(nrm[i - 1][1], nrm[i - 1][0]))
        a1 = float(np.arctan2(nrm[i][1], nrm[i][0]))
        if n == 2:
            d = np.pi                                  # 막대의 끝은 반 바퀴
        else:
            d = (a1 - a0 + np.pi) % (2 * np.pi) - np.pi
        if abs(d) > 1e-6:
            segs += arc(C[i], rho, a0, a0 + d)
        segs.append(line(C[i] + rho * nrm[i], C[(i + 1) % n] + rho * nrm[i]))
    return segs


def circle(c, r):
    return arc(c, r, 0, 2 * np.pi)


def pick(c, deg, h, w, rho):
    """둥근 세모(등판): 가운데 c, 꼭지가 향하는 각 deg(위 = −90), 꼭지 ~ 밑변의 길이 h, 밑변의 폭 w, 모서리 반지름 rho"""
    c = np.asarray(c, float)
    a = np.deg2rad(deg)
    d = np.array([np.cos(a), np.sin(a)])
    nv = np.array([-d[1], d[0]])
    return offset_poly([c + d * (h / 2.0 - rho), c - d * (h / 2.0 - rho) + nv * (w / 2.0 - rho), c - d * (h / 2.0 - rho) - nv * (w / 2.0 - rho)], rho)


def rrect(x0, x1, y0, y1, rho):
    return offset_poly([(x0 + rho, y0 + rho), (x1 - rho, y0 + rho), (x1 - rho, y1 - rho), (x0 + rho, y1 - rho)], rho)


def oriented(segs):
    """윤곽의 도는 방향을 하나로 (겹친 조각들이 nonzero 채움에서 서로 지우지 않게)"""
    P = flatten(segs, 6)
    area = float((P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]).sum())
    return segs if area > 0 else [(p1, c2, c1, p0) for p0, c1, c2, p1 in reversed(segs)]


def xform(segs, sx, tx, sy, ty):
    """x' = tx + sx·x, y' = ty + sy·y"""
    f = lambda p: np.array([tx + sx * p[0], ty + sy * p[1]])
    return [tuple(f(p) for p in sg) for sg in segs]


WIDE_L, WIDE_R = -3240, 4320        # 넓은 화면에서 땅의 띠가 뻗는 끝 (css −1080 ~ 1440)


def ground():
    """(언덕의 윤곽, 풀 띠 + 풀포기의 윤곽들)"""
    g = json.load(open(BACK_JSON))['ground']
    hk = [tuple(k) for run in g['hill'] for k in run]
    # 화면 밖과 공룡 뒤는 재지 못한다: 왼쪽은 거의 평평하게, 오른쪽은 마루를 지나 천천히 내려가게 잇는다
    hill = outline(S((WIDE_L, hk[0][1] - 1), (-600, hk[0][1] - 1.6), (-200, hk[0][1] - 1.9), (0, hk[0][1] - 1.5), *hk,
                     (1140, hk[-1][1] + 1.4), (1260, hk[-1][1] + 4), (1500, hk[-1][1] + 10), (WIDE_R, hk[-1][1] + 14)),
                   L((WIDE_R, 2060), (WIDE_L, 2060)))
    runs = []
    for i, kn in enumerate(g['band']):
        kn = [tuple(k) for k in kn]
        if i == 0:                     # 화면 밖: 끝의 기울기를 이어받아 천천히 평평해진다 (넓은 화면에서만 보인다)
            y = kn[0][1]
            kn = [(WIDE_L, y - 13), (-480, y - 12), (-240, y - 9.6), (-120, y - 6.6), (-45, y - 3)] + kn
        if i == len(g['band']) - 1:
            y = kn[-1][1]
            kn = kn + [(1140, y + 2.2), (1260, y + 3.6), (1500, y + 4.5), (WIDE_R, y + 5)]
        runs.append(S(*kn))
    grass = [outline(*runs, L((WIDE_R, 2060), (WIDE_L, 2060)))]
    for t in g['tufts']:
        p, yb = t['p'], t['yb']
        if t['kind'] == 'fan':
            grass += [capsule((p[i], yb), (p[3 + 2 * i], p[4 + 2 * i]), p[9]) for i in range(3)]
        else:
            grass += [bump(p[4 * i], p[4 * i + 1], p[4 * i + 2], p[4 * i + 3], yb) for i in range(len(p) // 4)]
    return hill, grass


# ───────────────────────── 공룡 셋 (직접 그린 그림 — 실제 그림에서는 자리 · 크기 · 자세 · 색만 가져온다) ─────────────────────────
TEAL, TEAL_EYE = '#3e7478', '#124b4c'            # 스테고사우루스
BABY, BABY_EYE = '#518b8e', '#2d6868'            # 아기 공룡 (같은 그림을 뒤집어 0.675 배, 한 단계 밝게)
GREEN, PATCH = '#437347', '#619463'              # 브라키오사우루스 · 등의 밝은 얼룩


def stego_parts():
    """스테고사우루스 (기기 px, x 113 ~ 314 · y 1676 ~ 1792): 둥근 등, 왼쪽 아래의 머리, 오른쪽으로 들린 꼬리, 짧은 다리 셋, 등 위에 떠 있는 둥근 세모 다섯.
    실제 그림에서 잰 것: 머리 끝 x 113.8 · 등마루 y 1707 · 꼬리 끝 (313.5, 1743) · 배 y 1778 · 다리 x 157 ~ 174.6 / 182.6 ~ 199.6 / 246.6 ~ 266.6, 바닥 y 1791.6
    · 등판의 가운데와 크기 · 눈 (128, 1759.6) r 3.2. 곡선과 등판의 생김새는 직접 그렸다."""
    body = closed(
        (113.8, 1755.5), (115.6, 1745.5), (121.5, 1738), (130, 1733.2), (139, 1730.8), (147.5, 1731.8), (153.8, 1734.4), (160, 1732.6), (166.5, 1727),
        (174.5, 1720.2), (184.5, 1714), (196, 1709.6), (208, 1707.4), (220, 1707.2), (232, 1709.2), (243, 1713.4), (252.5, 1719.6), (260.5, 1726.4),
        (268.5, 1733.4), (276.5, 1739.6), (284.5, 1744.4), (292.5, 1746.8), (300, 1746.4), (306.5, 1744), (311, 1741.9), (313.6, 1743.2), (312.4, 1747),
        (308.6, 1753), (303, 1759), (295.5, 1764.2), (286, 1768.4), (276, 1771.4), (266, 1773.6), (254, 1776.6), (240, 1778), (220, 1778.4), (200, 1778),
        (182, 1776.4), (166, 1773.6), (152, 1771.4), (137, 1770.6), (125.5, 1769), (118.2, 1764.2))
    legs = [rrect(157, 174.6, 1758, 1791.6, 4.2), rrect(182.6, 199.6, 1758, 1791.6, 4.2), rrect(246.6, 266.6, 1758, 1791.6, 4.2)]
    plates = [pick((153.6, 1717.4), -137, 15.5, 15.4, 5), pick((179, 1697.4), -115, 22.5, 21, 6.6), pick((215, 1688), -90, 24.4, 24.8, 7.4),
              pick((249, 1697), -65, 22.5, 21, 6.6), pick((275.2, 1717.4), -43, 15.5, 15.4, 5)]
    return [body] + legs + plates, [circle((128, 1759.6), 3.2)]


def brachio_parts():
    """브라키오사우루스 (x 843 ~ 화면 밖, y 1497 ~ 1780): 곧게 선 긴 목과 오른쪽을 보는 작은 머리, 봉긋한 등, 화면 밖으로 뻗는 꼬리, 다리 넷, 등에 밝은 얼룩 둘.
    잰 것: 머리 x 847 ~ 882 · y 1497 ~ 1530, 목 x 847 ~ 861, 등마루 (940, 1647), 꼬리의 윗변이 화면 끝에서 y 1731 · 아랫변 1747, 배 y 1759,
    다리 x 876 ~ 888.4 / 900 ~ 917(뒤로 굽음) / 984 ~ 996.4 / 1003.5 ~ 1019.5, 바닥 y 1776 / 1780. 곡선과 얼룩의 생김새는 직접 그렸다.
    얼룩이 등의 가장자리까지 닿는 곳은 얼룩이 제 변으로 갖고, 몸은 그 밑으로 1.6 들여 그린다(가장자리에 짙은 테가 비치지 않게)."""
    head = [(850.2, 1504), (855.5, 1498.6), (863.5, 1497.5), (870.6, 1500.4), (875.4, 1506.6), (879.6, 1515), (882.2, 1522.2), (880.6, 1527.8), (875, 1530.2),
            (868.2, 1529.6), (863.4, 1532.4), (861.6, 1540.5)]
    neck = [(861, 1560), (860.8, 1585), (861.5, 1604), (863.4, 1620), (866.6, 1632.5), (871.6, 1643), (878.6, 1650), (888, 1654), (899, 1654.6)]
    back = [(907, 1653), (916, 1650.8), (928, 1648.2), (940, 1647), (952, 1648), (962, 1650.6)]                      # 어깨 얼룩이 닿는 등
    mid = [(969, 1654)]
    tail_top = [(977, 1659), (986, 1665.8), (996, 1674.6), (1006, 1684.4), (1016, 1694.4), (1026, 1704.4), (1036, 1713.6), (1041, 1717.6)]   # 엉덩이 얼룩이 닿는 변
    tail_end = [(1048, 1722), (1059, 1726.6), (1072, 1730), (1092, 1733.8), (1114, 1738), (1133, 1742.8), (1136.5, 1745.4), (1132, 1747),
                (1110, 1747), (1085, 1747.6), (1060, 1748.4), (1042, 1750.4), (1026, 1754.4)]
    under = [(1008, 1757.6), (980, 1759.4), (950, 1759.8), (922, 1759), (900, 1757.6), (886, 1757.2), (876.5, 1753.6), (869.6, 1745.6), (863, 1737),
             (856.4, 1727), (850.2, 1715.6), (845.6, 1702.6), (843.2, 1688), (843.3, 1672), (844.8, 1655), (846, 1630), (846.3, 1600), (846.7, 1570),
             (847.2, 1545), (847.5, 1525), (847.9, 1512)]
    inset = lambda pts, d=1.6: [(x - d * 0.55, y + d) for x, y in pts]
    body = closed(*(head + neck + inset(back) + mid + inset(tail_top) + tail_end + under))
    full = closed(*(head + neck + back + mid + tail_top + tail_end + under))
    k0 = len(head) + len(neck)
    edge1 = full[k0:k0 + len(back) - 1]                                    # 등의 변 (907, 1653) → (962, 1650.6)
    k1 = k0 + len(back) + len(mid)
    edge2 = full[k1:k1 + len(tail_top) - 1]                                # 꼬리의 윗변 (977, 1659) → (1041, 1717.6)
    shoulder = edge1 + hermite_segments([np.array(p, float) for p in ((962, 1650.6), (960.5, 1660), (954, 1670), (944, 1678.4), (932, 1682), (921, 1679), (913, 1671), (908.6, 1661.5), (907, 1653))])
    hip = edge2 + hermite_segments([np.array(p, float) for p in ((1041, 1717.6), (1030, 1722.6), (1016, 1724.6), (1001, 1722.4), (987, 1715.4), (976.5, 1704.4), (970.4, 1690.5), (969.6, 1676), (972.6, 1665), (977, 1659))])
    legs = [rrect(876, 888.4, 1740, 1776, 4), offset_poly([(905.6, 1750), (909.6, 1772.6)], 6.6), rrect(984, 996.4, 1740, 1776, 4), rrect(1003.5, 1019.5, 1740, 1780, 4.4)]
    return [body] + legs, [shoulder, hip], full


BABY_SX, BABY_TX, BABY_SY = -0.669, 154.7, 0.68          # 아기 공룡 = 스테고사우루스를 뒤집어 줄인 것: x' = 154.7 − 0.669x, 발바닥은 y 1773
BABY_TY = 1773 - BABY_SY * 1791.6


def dinos():
    """뒤에서 앞으로 [(색, 윤곽들, 옮김)]: 브라키오사우루스 · 얼룩 · 아기 공룡 · 스테고사우루스. 옮김 = (sx, tx, sy, ty) 또는 None"""
    sb, se = stego_parts()
    bb, bp, _ = brachio_parts()
    baby = (BABY_SX, BABY_TX, BABY_SY, BABY_TY)
    return [(GREEN, bb, None), (PATCH, bp, None), (BABY, sb, baby), (BABY_EYE, se, baby), (TEAL, sb, None), (TEAL_EYE, se, None)]


def dinos_flat():
    """옮김을 적용한 [(색, 윤곽들)] (미리 보기용)"""
    return [(fill, outs if t is None else [xform(o, *t) for o in outs]) for fill, outs, t in dinos()]


# ───────────────────────── 쓰기 · 미리 보기 ─────────────────────────
def layers():
    return backdrop() + mountains()


def joined(outs):
    return ''.join(to_path(oriented(o)) for o in outs)


def write_ts():
    ls = layers()
    hill, grass = ground()
    ds = dinos()
    rows = ["  ['%s', '%s']," % (fill, joined(outs)) for fill, outs in ls]
    stego, stego_eye = joined(ds[4][1]), joined(ds[5][1])
    # 기기 px 의 옮김 (x' = tx + sx·x, y' = ty + sy·y) 을 css px 의 transform 으로
    sx, tx, sy, ty = ds[2][2]
    tf = 'translate(%.3f %.3f) scale(%.3f %.3f)' % (tx / 3.0, (ty + sy * CARD_BOTTOM - CARD_BOTTOM) / 3.0, sx, sy)
    drows = ["  ['%s', '%s']," % (ds[0][0], joined(ds[0][1])), "  ['%s', '%s']," % (ds[1][0], joined(ds[1][1])),
             "  ['%s', STEGO, '%s']," % (ds[2][0], tf), "  ['%s', STEGO_EYE, '%s']," % (ds[3][0], tf),
             "  ['%s', STEGO]," % ds[4][0], "  ['%s', STEGO_EYE]," % ds[5][0]]
    body = '''/* 만든 파일 — 직접 고치지 않는다. scripts/devtools/gen_dino_scene.py 가 쓴다(무엇을 재고 무엇을 그렸는지는 그 파일 머리말). */

/** 풍경의 그림 하늘(%s)이 시작하는 높이. 그 위는 화면 바탕색이다 */
export const DS_SKY_TOP = %s;
export const DS_SKY = '%s';

/**
 * 풍경의 먼 배경과 산 — 뒤에서 앞으로 [색, path]. 좌표는 css px(화면 폭 360), y 0 = 어휘 카드의 아래 끝.
 * 안개 → 구름 → 구름 그늘 → 왼쪽 끝 산자락 → 오른쪽 화산(+ 용암) → 가운데 산 → 왼쪽 작은 화산
 */
export const DS_FAR: readonly (readonly [fill: string, d: string])[] = [
%s
];

/** 올리브 언덕(%s) — 산 앞, 공룡 뒤. 윗변은 실측(공룡에 가린 곳 · 화면 밖은 부드럽게 이었다). 넓은 화면에서는 양옆으로 뻗는다 */
export const DS_HILL = '%s';
export const DS_HILL_FILL = '%s';

const STEGO = '%s';
const STEGO_EYE = '%s';

/**
 * 공룡 셋 (직접 그린 그림 — 실제 그림에서는 자리 · 크기 · 자세 · 색만 가져왔다) — 뒤에서 앞으로 [색, path, transform?]:
 * 브라키오사우루스 · 등의 얼룩 · 아기 공룡(스테고사우루스를 뒤집어 줄인 것, 화면 왼쪽 끝에 걸친다) · 스테고사우루스
 */
export const DS_DINOS: readonly (readonly [fill: string, d: string, transform?: string])[] = [
%s
];

/** 짙은 풀 띠 + 풀포기 일곱(%s) — 맨 앞. 띠의 윗변과 풀포기의 치수는 실측 */
export const DS_GRASS = '%s';
export const DS_GRASS_FILL = '%s';
''' % (SKY, fnum((Y0 - CARD_BOTTOM) / 3.0), SKY, '\n'.join(rows), OLIVE, joined([hill]), OLIVE, stego, stego_eye, '\n'.join(drows), GRASS, joined(grass), GRASS)
    open(OUT_TS, 'w', encoding='utf-8', newline='\n').write(body)
    n = sum(len(o) for _, outs in ls for o in outs) + sum(len(o) for i in (0, 1, 4, 5) for o in ds[i][1]) + len(hill) + sum(len(o) for o in grass)
    print('→ %s  (면 %d, 곡선 조각 %d, %.1f KB)' % (os.path.relpath(OUT_TS, ROOT), len(ls) + len(ds) + 2, n, len(body.encode('utf-8')) / 1024))


def render(ss=3, with_dinos=True):
    """기기 px 로 그린 그림 (Y0 ~ Y1)"""
    from PIL import Image, ImageDraw
    w, h = 1080, Y1 - Y0
    im = Image.new('RGB', (w * ss, h * ss), rgb(SKY))
    d = ImageDraw.Draw(im)
    hill, grass = ground()
    todo = layers() + [(OLIVE, [hill])] + (dinos_flat() if with_dinos else []) + [(GRASS, grass)]
    for fill, outs in todo:
        for o in outs:
            d.polygon([(float(x) * ss, float(y - Y0) * ss) for x, y in flatten(o)], fill=rgb(fill))
    return im


def check(out_png):
    """실제 그림과 색 띠를 맞대 본다. 공룡은 직접 그린 그림이라 띠 비교에서 빼고(실제 공룡이 있는 자리는 건너뛴다) 겹치는 정도만 따로 알린다."""
    from PIL import Image
    import cv2
    q, f = load_refs()
    cls = class_map(q, f)[Y0:Y1]
    big = render(3, with_dinos=False)
    mine = np.asarray(big.resize((1080, Y1 - Y0), Image.NEAREST)).astype(int)
    mcls = np.zeros(mine.shape[:2], np.uint8)
    for k, c in PAL:
        mcls[(mine == np.array(rgb(c))).all(axis=2)] = k
    ok = cls > 0
    bad = ok & (mcls != cls)
    thick = cv2.erode(bad.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    print('맞대 본 px %d · 색 띠가 다른 px %d (%.2f%%) · 그 가운데 3px 보다 굵은 것 %d' % (ok.sum(), bad.sum(), 100.0 * bad.sum() / ok.sum(), thick.sum()))
    for name, y0, y1, x0, x1 in (('카드 아래', 1462, 1845, 0, 1080), ('왼쪽 틈', Y0, 1460, 0, 40), ('오른쪽 틈', Y0, 1460, 1040, 1080), ('카드 뒤', Y0, 1460, 40, 1040)):
        r = (slice(y0 - Y0, y1 - Y0), slice(x0, x1))
        print('  %-6s 다른 px %6d / %7d   굵은 것 %5d' % (name, bad[r].sum(), ok[r].sum(), thick[r].sum()))
    n, lb, st, _ = cv2.connectedComponentsWithStats(thick.astype(np.uint8), connectivity=8)
    top = sorted([(int(st[i, 4]), int(st[i, 0]), int(st[i, 1]) + Y0, int(st[i, 2]), int(st[i, 3])) for i in range(1, n)], reverse=True)[:16]
    print('  굵게 어긋난 곳 (넓이, x, y, 폭, 높이):', top)
    # 공룡: 실제 그림의 공룡 자리(면 색이 아닌 곳)와 우리 공룡이 겹치는 정도
    full = np.asarray(render(3).resize((1080, Y1 - Y0), Image.NEAREST)).astype(int)
    src = q[Y0:Y1].astype(int)
    for name, cols_r, cols_m, (x0, x1, y0, y1) in (('스테고사우루스', (TEAL, TEAL_EYE), (TEAL, TEAL_EYE), (100, 330, 1665, 1800)), ('아기 공룡', (BABY, BABY_EYE), (BABY, BABY_EYE), (0, 100, 1685, 1780)),
                                                  ('브라키오사우루스', (GREEN, PATCH), (GREEN, PATCH), (830, 1080, 1490, 1790))):
        r = (slice(y0 - Y0, y1 - Y0), slice(x0, x1))
        real = np.zeros(src[r].shape[:2], bool)
        me = np.zeros(src[r].shape[:2], bool)
        for c in cols_r:
            real |= np.abs(src[r] - np.array(rgb(c))).max(axis=2) <= 14
        for c in cols_m:
            me |= (full[r] == np.array(rgb(c))).all(axis=2)
        ys, xs = np.nonzero(real)
        ym, xm = np.nonzero(me)
        print('  %-9s 실제 x %4d ~ %4d  y %4d ~ %4d (넓이 %5d) | 우리 x %4d ~ %4d  y %4d ~ %4d (넓이 %5d) | 겹침 %.3f' % (
            name, xs.min() + x0, xs.max() + x0, ys.min() + y0, ys.max() + y0, real.sum(), xm.min() + x0, xm.max() + x0, ym.min() + y0, ym.max() + y0, me.sum(),
            (real & me).sum() / float((real | me).sum())))
    vis = np.asarray(render(3).resize((1080, Y1 - Y0), Image.LANCZOS)).copy()
    vis[bad] = (255, 0, 0)
    Image.fromarray(vis).save(out_png)
    print('→', out_png)


if __name__ == '__main__':
    if '--fit' in sys.argv:
        fit_backdrop()
    if '--check' in sys.argv:
        check(sys.argv[sys.argv.index('--check') + 1])
    else:
        write_ts()
