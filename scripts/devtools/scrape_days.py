"""scrape_days.py <마지막 날짜 YYYY-MM-DD> <일수> : 말해보카 '일별 학습 어휘'(스펠링 먼저 보기)에서 날마다의 단어 목록을 읽는다.
화면은 그 목록의 '마지막 날짜' 쪽(예: 어제)을 띄워 둔 상태여야 한다. 하루를 읽고 ‹ 를 눌러 하루씩 거슬러 올라간다.
한 화면에 8개쯤 보이므로 천천히 밀어 올리며 여러 번 찍고, Windows OCR(en)로 왼쪽 줄(단어)만 모은다.
결과: rec/days.json {date: {count: N(단추의 개수), words: [...]}}   (기록 옮기기용, 2026-11-28)"""
import sys as _s; _s.stdout.reconfigure(encoding='utf-8', errors='replace')
import sys, os, io, json, re, subprocess, time, datetime
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
adb = os.path.join(os.environ['LOCALAPPDATA'], 'Android', 'platform-tools', 'adb.exe')
OUT = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/rec/'
last = datetime.date.fromisoformat(sys.argv[1]); ndays = int(sys.argv[2])
PREV = (804, 300)


def sh(*a):
    subprocess.run([adb, 'shell', *a], check=True)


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


def words_on(im, tag):
    # 단어 줄: 밝은 글자(#d6d6d6), 왼쪽 x 106 에서 시작. 검은 글자 / 흰 바탕으로 바꿔 2배로
    reg = im.crop((60, 400, 900, 2400))
    g = np.asarray(reg.convert('L')).astype(float)
    g = 255 - np.clip((g - 90) * 255 / (200 - 90), 0, 255)
    p = OUT + f'_days_{tag}.png'
    Image.fromarray(g.astype(np.uint8)).resize((reg.width * 3, reg.height * 3), Image.LANCZOS).save(p)
    out = []
    for (x, y, w, h, t) in ocr(p):
        if x > 240 or h < 60: continue          # 단어는 맨 왼쪽에서 시작
        if re.search(r'[가-힣]', t): continue
        t = t.strip()
        if not re.search(r'[A-Za-z]', t): continue
        out.append((y, t))
    return [t for _, t in sorted(out)]


def same(a, b):
    """겹쳐 찍힌 같은 단어(OCR 이 i/l 을 다르게 읽은 것 포함)"""
    na, nb = re.sub(r'[^a-z~]', '', a.lower().replace('l', 'i').replace('1', 'i')), re.sub(r'[^a-z~]', '', b.lower().replace('l', 'i').replace('1', 'i'))
    return na == nb


def count_on(im):
    reg = im.crop((200, 2420, 880, 2540))
    p = OUT + '_days_cnt.png'; reg.resize((reg.width * 2, reg.height * 2)).save(p)
    for (_x, _y, _w, _h, t) in ocr(p, 'ko'):
        m = re.search(r'\((\d+)', t)
        if m: return int(m[1])
    return None


res = {}
try:
    res = json.load(open(OUT + 'days.json', encoding='utf-8'))
except Exception:
    pass
for k in range(ndays):
    date = (last - datetime.timedelta(days=k)).isoformat()
    time.sleep(1.0)
    # 날을 바꿔도 목록이 밀린 자리에 그대로 있으므로 맨 위로 올린다
    sh('input', 'swipe', '540', '700', '540', '2300', '200'); time.sleep(0.4)
    sh('input', 'swipe', '540', '700', '540', '2300', '200'); time.sleep(1.0)
    im = shot(); cnt = count_on(im)
    seen = []
    for s in range(6):
        ws = words_on(im, f'{k}_{s}')
        new = [w for w in ws if not any(same(w, v) for v in seen)]
        seen += new
        if (cnt is not None and len(seen) >= cnt) or (s > 0 and not new): break
        sh('input', 'swipe', '540', '2100', '540', '700', '1400'); time.sleep(0.9)
        im = shot()
    res[date] = {'count': cnt, 'words': seen}
    print(date, cnt, len(seen), seen)
    json.dump(res, open(OUT + 'days.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    sh('input', 'tap', str(PREV[0]), str(PREV[1]))
