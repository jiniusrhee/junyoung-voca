"""scrape_mode.py <이름> <마지막 막대의 날짜 YYYY-MM-DD> [--pitch px] : 말해보카 학습 통계 '학습별' 탭의 '학습 정보' 그래프(91일까지)를 막대마다 눌러
아래 표(Total · 줄별 값)를 읽는다. 화면은 학습별 탭, 원하는 모드 · 기간(◀ ▶)을 골라 둔 상태여야 한다.
막대 자리는 화면에서 찾고(막대 색이 있는 세로줄), 날짜는 오른쪽 끝 막대부터 간격으로 거꾸로 센다.
결과: rec/<이름>.json  {date: {total, vals:[...]}}   (기록 옮기기용, 2026-11-28)"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, os, io, json, re, subprocess, time, datetime
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from digits import read_number
here = os.path.dirname(os.path.abspath(__file__))
adb = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'platform-tools', 'adb.exe')
OUT = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/rec/'
name, last = sys.argv[1], sys.argv[2]
BY0, BY1 = 1500, 1830      # 막대가 있는 세로 범위
TAPY = 1700
VAL = (800, 1940, 1010, 2300)   # 오른쪽 값 열
TOT = (150, 2050, 420, 2150)    # Total 숫자


def shot():
    png = subprocess.run([adb, 'exec-out', 'screencap', '-p'], capture_output=True, check=True).stdout
    return Image.open(io.BytesIO(png)).convert('RGB')


def ocr(path, lang='en'):
    out = subprocess.run(['powershell', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', os.path.join(here, 'ocr.ps1'), path, lang], capture_output=True, text=True, encoding='utf-8', errors='replace').stdout
    rows = []
    for line in out.splitlines():
        m = re.match(r'(\d+) (\d+) (\d+) (\d+) \| (.*)', line.strip())
        if m: rows.append((int(m[1]), int(m[2]), int(m[3]), int(m[4]), m[5]))
    return rows


def prep(img):
    g = np.asarray(img.convert('L')).astype(float)
    g = 255 - np.clip((g - 60) * 255 / (200 - 60), 0, 255)
    return Image.fromarray(g.astype(np.uint8)).resize((img.width * 3, img.height * 3), Image.LANCZOS)


base = np.asarray(shot()).astype(int)
reg = base[BY0:BY1]
# 막대 색(채도가 있는 밝은 픽셀)이 있는 세로줄
sat = reg.max(axis=2) - reg.min(axis=2)
col = ((sat > 40) & (reg.max(axis=2) > 120)).sum(axis=0)
xs = np.nonzero(col[100:980] >= 12)[0] + 100
runs = []
if len(xs):
    s = xs[0]; p = xs[0]
    for v in xs[1:]:
        if v != p + 1: runs.append((s, p)); s = v
        p = v
    runs.append((s, p))
cent = [(a + b) / 2 for a, b in runs if b - a >= 2]
if '--slots' in sys.argv:
    # 막대가 서로 붙어 있는 긴 기간(61일 · 91일)은 자리를 직접 준다: --slots <첫 칸 x> <간격> <칸 수>
    k0 = sys.argv.index('--slots'); sx, sp, sn = float(sys.argv[k0 + 1]), float(sys.argv[k0 + 2]), int(sys.argv[k0 + 3])
    cent = [sx + sp * i for i in range(sn)]
    allc = cent
    if '--only-bars' in sys.argv:
        # 막대가 있는 칸만 누른다 (날짜 계산은 전체 칸 기준)
        cent = [x for x in cent if col[int(x) - 3:int(x) + 4].max() >= 4]
        if cent and cent[-1] != allc[-1]: cent.append(allc[-1])
if '--pitch' in sys.argv:
    pitch = float(sys.argv[sys.argv.index('--pitch') + 1])
else:
    d = np.diff(cent); pitch = float(np.median(d)) if len(d) else 0
print('bars', len(cent), 'pitch', round(pitch, 2), 'first', cent[:2], 'last', cent[-2:])
lastd = datetime.date.fromisoformat(last)
items = []
for x in cent:
    k = round((cent[-1] - x) / pitch) if pitch else 0
    date = (lastd - datetime.timedelta(days=k)).isoformat()
    subprocess.run([adb, 'shell', 'input', 'tap', str(round(x)), str(TAPY)], check=True)
    time.sleep(0.5)
    im = shot()
    items.append((date, round(x), prep(im.crop(VAL)), prep(im.crop(TOT))))
res = {}
# 숫자는 글꼴 본과 맞대어 읽는다(digits.py). 값 열은 잉크가 있는 줄 단위로 나눈다.
def lines_of(img):
    g = np.asarray(img.convert('L')) < 128
    rows = np.nonzero(g.any(axis=1))[0]
    out = []
    if len(rows):
        s0 = rows[0]; p0 = rows[0]
        for v in rows[1:]:
            if v - p0 > 12: out.append((s0, p0)); s0 = v
            p0 = v
        out.append((s0, p0))
    return [img.crop((0, max(0, a0 - 4), img.width, min(img.height, b0 + 5))) for a0, b0 in out]
for date, x, v, t in items:
    tot = read_number(t)
    vals = [read_number(l) for l in lines_of(v)]
    res[date] = {'total': tot, 'vals': vals, 'x': x}
json.dump(res, open(OUT + name + '.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
for date in sorted(res):
    print(date, res[date]['x'], res[date]['total'], res[date]['vals'])
