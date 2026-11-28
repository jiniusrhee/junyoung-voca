"""scrape_measure.py [x0 x1 step tapY] : 말해보카 학습 통계 '어휘력' 탭의 '어휘력 측정 결과' 그래프를 가로로 훑어 측정 기록을 읽는다.
그래프는 누른 x 에 가장 가까운 측정점을 고르고, 위 띠에 날짜 · 아래에 '내가 알고 있는 어휘 약 N 개 / 등급 / 상위 P %' 를 보여 준다.
화면은 그 카드가 보이게 밀어 둔 상태여야 한다(날짜 띠 y 894~976, 값 세 줄 y 1440~1720 — 플립 1080 폭 기준).
결과: rec/measure.json [{date, vocab, grade, pct}]   (기록 옮기기용, 2026-11-28)"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, os, io, json, re, subprocess, time
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
adb = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'platform-tools', 'adb.exe')
OUT = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/rec/'
a = [float(v) for v in sys.argv[1:5]] if len(sys.argv) >= 5 else [204, 884, 4, 1200]
x0, x1, step, tapy = a
DATE = (128, 894, 952, 976)
VALS = (120, 1440, 1000, 1720)


def shot():
    png = subprocess.run([adb, 'exec-out', 'screencap', '-p'], capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(png)).convert('RGB')


def ocr(path, lang='ko'):
    out = subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(here, 'ocr.ps1'), path, lang], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
    rows = []
    for line in out.splitlines():
        m = re.match(r'(\d+) (\d+) (\d+) (\d+) \| (.*)', line.strip())
        if m: rows.append((int(m[1]), int(m[2]), int(m[3]), int(m[4]), m[5]))
    return rows


def prep(img, z=2):
    g = np.asarray(img.convert('L')).astype(float)
    g = 255 - np.clip((g - 60) * 255 / (205 - 60), 0, 255)
    return Image.fromarray(g.astype(np.uint8)).resize((img.width * z, img.height * z), Image.LANCZOS)


items = []; seen = {}
x = x0
while x <= x1:
    subprocess.run([adb, 'shell', 'input', 'tap', str(round(x)), str(round(tapy))], check=True)
    time.sleep(0.45)
    im = shot()
    d = prep(im.crop(DATE)); v = prep(im.crop(VALS))
    key = np.asarray(d.resize((96, 12))).tobytes() + np.asarray(v.resize((110, 35))).tobytes()
    if key not in seen:
        seen[key] = len(items)
        tile = Image.new('L', (max(d.width, v.width), d.height + v.height + 20), 255)
        tile.paste(d, (0, 0)); tile.paste(v, (0, d.height + 20))
        items.append((round(x), tile))
    x += step
print('taps', int((x1 - x0) / step) + 1, 'distinct screens', len(items))
res = []
for g in range(0, len(items), 6):
    grp = items[g:g + 6]
    W = max(t.width for _, t in grp); H = sum(t.height + 60 for _, t in grp)
    sheet = Image.new('L', (W, H), 255); y = 0; pos = []
    for xx, t in grp:
        sheet.paste(t, (0, y)); pos.append((xx, y, y + t.height)); y += t.height + 60
    p = OUT + f'_measure_{g}.png'; sheet.save(p)
    lines = ocr(p)
    for xx, a0, b0 in pos:
        txt = ' | '.join(t for (_lx, ly, _lw, lh, t) in sorted(lines, key=lambda r: r[1]) if a0 - 6 <= ly + lh / 2 <= b0 + 6)
        flat = txt.replace(' ', '')
        dm = re.search(r'(20\d\d)[.,]?(\d\d)[.,]?(\d\d)', flat)
        vm = re.search(r'약(\d{1,2}),?(\d{3})', flat)
        pm = re.search(r'상위(\d+)[.,](\d+)', flat)
        gm = re.search(r'([ABC][12]\+?)', txt)
        res.append({'x': xx, 'date': f'{dm[1]}-{dm[2]}-{dm[3]}' if dm else None, 'vocab': int(vm[1] + vm[2]) if vm else None, 'pct': float(pm[1] + '.' + pm[2]) if pm else None, 'grade': gm[1] if gm else None, 'raw': txt})
json.dump(res, open(OUT + 'measure.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
for r in res: print(r['x'], r['date'], r['vocab'], r['grade'], r['pct'], '' if r['date'] and r['vocab'] and r['pct'] is not None else '   <<< ' + r['raw'])
