"""gen_week_flames.py [--preview out.png] [--write]
홈 · 연속 학습 화면의 '불꽃 도장'을 만든다 → src/components/weekFlameArt.ts

실제 앱(1.2.441, 2026-12-03 새단장)은 하루하루의 도장이 '체크가 든 보라 불꽃'이고, 홈의 일곱 칸은 칸마다 불꽃 모양이 조금씩 다르다.
그 불꽃은 그 앱의 새 상징(로고)과 같은 계열의 그림이라 윤곽을 따지 않고, 크기(29 x 33.67) · 색 · 짜임(둥근 몸통 + 혀 하나둘 + 흰 체크)만 맞춰 직접 그렸다.
아래 좌표는 모두 손으로 정한 것 — 고치려면 여기서 고치고 다시 돌린다(만든 파일은 직접 고치지 않는다).
"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import os, sys

W, H = 29.0, 33.667

# 불꽃 일곱 개 (왼쪽 칸 → 오늘 칸). 'M x y' 뒤로 3차 곡선 'C x1 y1 x2 y2 x y' 가 이어지고 닫힌다.
BODY = "C {r1} {b1} {r2} {b2} {bx} {by} C {b3} {b4} {l1} {l2} {lx} {ly}"


def flame(tip, right, left_tip, valley, lean=0.0, bite=None):
    """tip: 큰 혀의 끝, right: 오른쪽 어깨로 내려오는 곡선의 조절점 둘 + 끝점, left_tip: 왼쪽 작은 혀의 끝,
    valley: 두 혀 사이 골의 바닥, bite: 큰 혀 오른쪽의 베어 문 자국 (벽 조절점, 바닥, 어깨 끝)"""
    tx, ty = tip
    p = [f"M{tx} {ty}"]
    if bite:
        (w1, w2, bot), (s1, s2, sh) = bite
        p.append(f"C{w1[0]} {w1[1]} {w2[0]} {w2[1]} {bot[0]} {bot[1]}")
        p.append(f"C{s1[0]} {s1[1]} {s2[0]} {s2[1]} {sh[0]} {sh[1]}")
        sx, sy = sh
    else:
        c1, c2, sh = right
        p.append(f"C{c1[0]} {c1[1]} {c2[0]} {c2[1]} {sh[0]} {sh[1]}")
        sx, sy = sh
    # 몸통은 둥글다(가운데 (14.5, 19.4) · 반지름 14.5 의 원): 오른쪽 어깨 → 오른쪽 끝 → 바닥 → 왼쪽 끝 → 왼쪽 혀의 바깥 선
    p.append(f"C{sx + 1.7:.1f} {sy + 2.4:.1f} 29 {sy + 5.2:.1f} 29 19.4")
    p.append("C29 27.3 22.5 33.667 14.5 33.667")
    p.append("C6.5 33.667 0 27.3 0 19.4")
    lx, ly = left_tip
    p.append(f"C0 {ly + 6.6:.1f} {lx - 5.3:.1f} {ly + 3.5:.1f} {lx - 3.0:.1f} {ly + 1.9:.1f}")
    p.append(f"C{lx - 2.0:.1f} {ly + 1.2:.1f} {lx - 1.0:.1f} {ly + 0.5:.1f} {lx} {ly}")
    vx, vy = valley
    p.append(f"C{lx - 0.8} {ly + 2.2} {vx - 1.6} {vy - 1.0} {vx} {vy}")
    # 골에서 큰 혀의 안쪽 선을 타고 끝까지
    p.append(f"C{vx + 1.7} {vy + 1.1} {vx + 2.9} {vy - 0.6} {vx + 3.3} {vy - 2.4}")
    p.append(f"C{vx + 4.0 + lean} {vy - 6.6} {tx - 4.4} {ty + 2.8} {tx} {ty}Z")
    import re
    # 소수 둘째 자리까지 (0.1 + 0.2 꼴의 긴 꼬리를 없앤다)
    return re.sub(r'-?\d+\.\d+', lambda m: f"{float(m.group()):.2f}".rstrip('0').rstrip('.'), ''.join(p))


FLAMES = [
    # 1: 가운데 오른쪽의 큰 혀 + 오른쪽을 베어 문 자국 + 왼쪽 작은 혀
    flame((20.9, 0.4), None, (9.6, 5.9), (10.0, 12.6), bite=(((19.4, 2.7), (18.9, 6.0), (20.4, 8.4)), ((21.8, 10.5), (24.4, 10.8), (26.5, 9.6)))),
    # 2: 곧게 선 큰 혀, 왼쪽 혀는 짧다
    flame((17.6, 0.3), ((19.0, 4.4), (23.8, 7.6), (26.3, 11.8)), (10.0, 5.6), (10.4, 11.6)),
    # 3: 오른쪽으로 휜 큰 혀
    flame((21.6, 0.8), ((20.9, 4.6), (24.4, 8.2), (26.6, 12.6)), (8.6, 6.4), (9.4, 13.0), lean=1.6),
    # 4: 높이 솟은 큰 혀, 왼쪽 혀가 낮다
    flame((19.6, 0.2), ((20.3, 4.9), (24.8, 8.4), (26.8, 13.0)), (7.6, 7.6), (8.8, 13.8), lean=0.8),
    # 5: 큰 혀 오른쪽을 얕게 베어 문 자국
    flame((20.0, 0.5), None, (9.2, 5.6), (9.8, 12.0), bite=(((19.1, 2.9), (19.4, 5.6), (21.1, 7.4)), ((22.6, 8.9), (24.6, 9.0), (26.1, 8.3)))),
    # 6: 가운데의 큰 혀, 골이 깊다
    flame((17.0, 0.4), ((18.2, 4.6), (23.2, 7.2), (26.0, 11.4)), (9.0, 6.2), (10.2, 13.6), lean=-0.4),
    # 7(오늘): 물방울 꼴 + 왼쪽의 작은 혀
    flame((18.4, 0.3), ((19.2, 4.6), (23.6, 7.4), (26.5, 12.0)), (8.6, 6.6), (9.4, 12.4)),
]

# 흰 체크 (붓으로 그은 듯 오른쪽 위가 굵다): 왼쪽 짧은 획 → 꺾이는 곳 → 오른쪽 위로 긴 획
CHECK = "M7.2 22.7L10.5 20.2C11.4 22.4 12.4 24.2 13.5 25.6C14.4 20.9 16.8 16.6 20.2 13.6L22.4 18.2C19.2 20.9 16.6 24.9 14.9 30.0C11.4 28.6 8.6 26.0 7.2 22.7Z"

# 칸마다의 색 (왼쪽 → 오늘): 실제 캡처의 면 평균
FILLS = ['#d57aef', '#c769ee', '#ba57f1', '#ad47f3', '#a036f4', '#9427f3', '#7a07e7']


def sample(d, steps=24):
    """path d → 꼭짓점 목록 (M · C · L · Z 만)"""
    import re
    toks = re.findall(r'[MCLZ]|-?\d+\.?\d*', d)
    pts, cur, i = [], None, 0
    polys = []
    while i < len(toks):
        t = toks[i]
        if t == 'M':
            cur = (float(toks[i + 1]), float(toks[i + 2])); pts = [cur]; i += 3
        elif t == 'L':
            cur = (float(toks[i + 1]), float(toks[i + 2])); pts.append(cur); i += 3
        elif t == 'C':
            a = [float(v) for v in toks[i + 1:i + 7]]
            p0, p1, p2, p3 = cur, (a[0], a[1]), (a[2], a[3]), (a[4], a[5])
            for k in range(1, steps + 1):
                u = k / steps; v = 1 - u
                pts.append((v ** 3 * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u ** 3 * p3[0],
                            v ** 3 * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u ** 3 * p3[1]))
            cur = p3; i += 7
        elif t == 'Z':
            polys.append(pts); pts = []; i += 1
        else:
            # 같은 명령이 이어지는 경우(C 뒤의 좌표 여섯 개)
            a = [float(v) for v in toks[i:i + 6]]
            p0, p1, p2, p3 = cur, (a[0], a[1]), (a[2], a[3]), (a[4], a[5])
            for k in range(1, steps + 1):
                u = k / steps; v = 1 - u
                pts.append((v ** 3 * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u ** 3 * p3[0],
                            v ** 3 * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u ** 3 * p3[1]))
            cur = p3; i += 6
    if pts: polys.append(pts)
    return polys


def preview(out, real=None):
    from PIL import Image, ImageDraw
    S = 18
    pad = 6
    cw, ch = int((W + pad) * S), int((H + pad) * S)
    rows = 2 if real else 1
    img = Image.new('RGB', (cw * 7, ch * rows), (0x24, 0x26, 0x29))
    d = ImageDraw.Draw(img)
    for i, f in enumerate(FLAMES):
        ox, oy = i * cw + pad * S / 2, pad * S / 2
        for poly in sample(f):
            d.polygon([(ox + x * S, oy + y * S) for x, y in poly], fill=FILLS[i])
        for poly in sample(CHECK):
            d.polygon([(ox + x * S, oy + y * S) for x, y in poly], fill='#ffffff')
        d.rectangle((ox, oy, ox + W * S, oy + H * S), outline=(70, 70, 70))
    if real:
        im = Image.open(real).convert('RGB')
        xs = [35.00, 78.67, 122.00, 165.67, 209.00, 252.33, 295.67]
        for i, x0 in enumerate(xs):
            c = im.crop((round(x0 * 3) - 9, 394 - 9, round(x0 * 3) + 87 + 9, 394 + 101 + 9)).resize((cw, ch), Image.LANCZOS)
            img.paste(c, (i * cw, ch))
    img = img.resize((img.width // 2, img.height // 2), Image.LANCZOS)
    img.save(out); print('preview', out, img.size)


def write():
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    p = os.path.join(root, 'src', 'components', 'weekFlameArt.ts')
    body = [
        "// 만든 파일 — 고치려면 scripts/devtools/gen_week_flames.py 를 고쳐 다시 돌린다.",
        "// 연속 학습의 '불꽃 도장'(29 x 33.667): 직접 그린 불꽃 일곱 모양(홈의 왼쪽 칸 → 오늘 칸)과 흰 체크, 칸마다의 색.",
        f"export const WEEK_FLAME_W = {W:g};",
        f"export const WEEK_FLAME_H = {H:g};",
        "export const WEEK_FLAMES: string[] = [",
        *[f"  '{f}'," for f in FLAMES],
        "];",
        f"export const WEEK_CHECK = '{CHECK}';",
        "export const WEEK_FILLS: string[] = [" + ', '.join(f"'{c}'" for c in FILLS) + "];",
        "",
    ]
    open(p, 'w', encoding='utf-8', newline='\n').write('\n'.join(body))
    print('written', p)


if __name__ == '__main__':
    a = sys.argv[1:]
    if '--preview' in a:
        out = a[a.index('--preview') + 1]
        real = a[a.index('--real') + 1] if '--real' in a else None
        preview(out, real)
    if '--write' in a:
        write()
