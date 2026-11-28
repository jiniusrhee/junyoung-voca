"""scrape_chart.py <이름> <탭 y> <x0> <x1> <n> <영역 y0> <영역 y1> [--bars] : 말해보카 학습 통계의 그래프를 한 점씩 눌러 말풍선(날짜 · 값)을 읽는다.
x0~x1 사이를 n 등분한 자리를 차례로 누르고(기기 px), 누를 때마다 화면을 찍어 말풍선(회색 상자 #55575b)만 오려 모은 뒤 Windows OCR 로 한 번에 읽는다.
--bars 를 주면 막대 그래프로 보고, 말풍선이 가리키는 막대의 색별 높이(어휘 · 문법 · 표현 · 회화 · 리스닝)도 잰다.
결과: rec/<이름>.json  [{i, x, lines:[...], seg:{...}}]  (기록 옮기기용, 2026-11-28)"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, os, io, json, re, subprocess, time
import numpy as np
import cv2
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
adb = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'platform-tools', 'adb.exe')
OUT = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/rec/'
args = [a for k, a in enumerate(sys.argv[1:]) if not a.startswith('--') and sys.argv[k] != '--segy0']
name, ytap, x0, x1, n, ry0, ry1 = args[0], int(args[1]), float(args[2]), float(args[3]), int(args[4]), int(args[5]), int(args[6])
bars = '--bars' in sys.argv
segy0 = int(sys.argv[sys.argv.index('--segy0') + 1]) if '--segy0' in sys.argv else ry0
TIP = np.array([0x55, 0x57, 0x5b])
MODES = {'vocab': (0xa9, 0x82, 0xff), 'grammar': (0x74, 0xac, 0xd1), 'expr': (0xe0, 0x7f, 0x96), 'talk': (0x9f, 0xb8, 0x64), 'listening': (0xf3, 0xa2, 0x5f)}


def shot():
    png = subprocess.run([adb, 'exec-out', 'screencap', '-p'], capture_output=True, check=True).stdout
    return np.asarray(Image.open(io.BytesIO(png)).convert('RGB')).astype(int)


def ocr(path, lang='ko'):
    out = subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(here, 'ocr.ps1'), path, lang], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
    rows = []
    for line in out.splitlines():
        m = re.match(r'(\d+) (\d+) (\d+) (\d+) \| (.*)', line.strip())
        if m: rows.append((int(m[1]), int(m[2]), int(m[3]), int(m[4]), m[5]))
    return rows


tips = []; res = []
for i in range(n):
    x = round(x0 + (x1 - x0) * i / max(1, n - 1))
    subprocess.run([adb, 'shell', 'input', 'tap', str(x), str(ytap)], check=True)
    time.sleep(0.55)
    im = shot()
    reg = im[ry0:ry1]
    m = (np.abs(reg - TIP).max(axis=2) <= 8)
    item = {'i': i, 'x': x, 'lines': []}
    # 말풍선 = 그 색의 가장 큰 덩어리 (글자 때문에 끊긴 줄은 닫기 연산으로 메운다)
    mm8 = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (61, 7)))
    nlab, lab, stats, _ = cv2.connectedComponentsWithStats(mm8, 8)
    best = None
    for k in range(1, nlab):
        bx, by, bw, bh, area = stats[k]
        if bw > 150 and bh > 80 and area > 15000 and (best is None or area > best[4]):
            best = (bx, by, bw, bh, area)
    if best:
        bx, by, bw, bh, _a = best
        # 상자 안에서 그 색이 폭의 절반을 넘는 줄만 (아래에 붙은 다른 회색 조각을 떼어 낸다)
        rr = np.nonzero(mm8[by:by + bh, bx:bx + bw].sum(axis=1) > bw * 0.55)[0]
        if len(rr):
            cut = np.nonzero(np.diff(rr) > 3)[0]
            end = rr[cut[0]] if len(cut) else rr[-1]
            by, bh = by + rr[0], end - rr[0] + 1
        tip = Image.fromarray(reg[by:by + bh, bx:bx + bw].astype(np.uint8))
        tips.append((i, tip)); item['tip'] = [int(bx), int(by + ry0), int(bx + bw), int(by + bh + ry0)]
    if bars:
        # 누른 x 의 세로줄에서 색별 픽셀 수 (막대의 색 구간 높이)
        seg = {}
        col = im[segy0:ry1, max(0, x - 3):x + 4]
        for k, c in MODES.items():
            mm = (np.abs(col - np.array(c)).max(axis=2) <= 22)
            seg[k] = int((mm.sum(axis=1) >= 4).sum())
        item['seg'] = seg
    res.append(item)
# 말풍선을 세로로 이어 붙여 OCR (한 장에 25개씩)
for g in range(0, len(tips), 12):
    grp = tips[g:g + 12]
    W = max(t.width for _, t in grp) + 40; H = sum(t.height + 30 for _, t in grp) + 30
    Z = 3
    sheet = Image.new('L', (W * Z, H * Z), 255); y = 30; pos = []
    for i, t in grp:
        # 밝은 글자(#d6d6d6) / 회색 바탕(#55575b) → 검은 글자 / 흰 바탕으로 바꿔 키운다 (OCR 이 숫자를 훨씬 잘 읽는다)
        gr = np.asarray(t.convert('L')).astype(float)
        gr = 255 - np.clip((gr - 95) * 255 / (205 - 95), 0, 255)
        t2 = Image.fromarray(gr.astype(np.uint8)).resize((t.width * Z, t.height * Z), Image.LANCZOS)
        sheet.paste(t2, (40, y * Z)); pos.append((i, y * Z, (y + t.height) * Z)); y += t.height + 30
    p = OUT + f'_{name}_{g}.png'; sheet.save(p)
    for (lx, ly, lw, lh, text) in ocr(p):
        cy = ly + lh / 2
        for i, a, b in pos:
            if a - 6 <= cy <= b + 6:
                res[i]['lines'].append(text); break
json.dump(res, open(OUT + name + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
for r in res:
    print(r['i'], r['x'], ' | '.join(r['lines']), r.get('seg', ''))
