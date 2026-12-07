"""digits.py : 말해보카 화면의 숫자(Pretendard) 읽기 — Windows OCR 이 한두 자리 숫자를 자주 놓쳐서, 글꼴로 만든 본(템플릿)과 맞대어 읽는다.
read_number(img) : 검은 글자 / 흰 바탕의 PIL 그림(한 줄)을 받아 '0-9 % - , : .' 로 된 문자열을 돌려준다.
본은 공개 Pretendard Std OTF 로 그린다(FONT_DIR). 기록 옮기기용, 2026-11-28."""
import os
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

FONT_DIR = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/fonts_pub/'
CHARS = '0123456789%-,:.'
N = 28
_T = {}


def _norm(mask):
    """글자 덩어리를 N x N 으로 (가로세로 비는 유지, 가운데 정렬)"""
    ys, xs = np.nonzero(mask)
    m = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.float32)
    h, w = m.shape
    s = (N - 4) / max(h, w)
    r = cv2.resize(m, (max(1, round(w * s)), max(1, round(h * s))), interpolation=cv2.INTER_AREA)
    out = np.zeros((N, N), np.float32)
    y0 = (N - r.shape[0]) // 2; x0 = (N - r.shape[1]) // 2
    out[y0:y0 + r.shape[0], x0:x0 + r.shape[1]] = r
    return out, (w / h)


def _templates(weight):
    if weight in _T:
        return _T[weight]
    # 공개 OTF 가 없으면(임시 폴더는 지워질 수 있다) 저장소에 든 woff2 를 쓴다 — PIL(FreeType 2.14)이 woff2 를 바로 읽는다
    cands = [os.path.join(FONT_DIR, f'PretendardStd-{weight}.otf'),
             'c:/Data/(PROJECTS)/junyoung_voca/public/fonts/PretendardStd-%s.woff2' % weight,
             'c:/Data/(PROJECTS)/junyoung_voca/public/fonts/PretendardStd-SemiBold.woff2']
    f = ImageFont.truetype(next(c for c in cands if os.path.exists(c)), 96)
    t = {}
    for ch in CHARS:
        im = Image.new('L', (160, 180), 0)
        ImageDraw.Draw(im).text((30, 20), ch, font=f, fill=255)
        a = np.asarray(im) > 110
        # 세로 위치(줄 안에서의 높이)도 구분에 쓴다: 글자 상자의 위·아래를 '0' 높이 기준으로
        ys = np.nonzero(a.any(axis=1))[0]
        t[ch] = (*_norm(a), ys.min(), ys.max())
    z = t['0']
    _T[weight] = (t, z[2], z[3])
    return _T[weight]


def read_number(img, weight='SemiBold'):
    """img: 검은 글자 / 흰 바탕 한 줄. 반환: 읽은 문자열 ('' 이면 글자 없음)"""
    t, ztop, zbot = _templates(weight)
    g = np.asarray(img.convert('L'))
    a = g < 128
    if a.sum() < 8:
        return ''
    ys = np.nonzero(a.any(axis=1))[0]
    top, bot = ys.min(), ys.max()
    cols = np.nonzero(a.any(axis=0))[0]
    runs = []; s = cols[0]; p = cols[0]
    for v in cols[1:]:
        if v != p + 1: runs.append((s, p)); s = v
        p = v
    runs.append((s, p))
    hline = bot - top + 1
    out = ''
    for (x0, x1) in runs:
        sub = a[:, x0:x1 + 1]
        yy = np.nonzero(sub.any(axis=1))[0]
        gh = yy.max() - yy.min() + 1; gw = x1 - x0 + 1
        # 작은 조각: 점 · 쉼표 · 줄표는 크기와 자리로 가른다
        if gh < hline * 0.35:
            if gw > gh * 1.6: out += '-'
            elif yy.min() > top + hline * 0.55: out += ',' if gh > gw * 1.25 else '.'
            else: out += '-'
            continue
        m, asp = _norm(sub[yy.min():yy.max() + 1])
        best = None
        for ch, (tm, tasp, _a, _b) in t.items():
            if ch in '-,.':
                continue
            d = float(((m - tm) ** 2).sum()) / (N * N) + 0.6 * abs(np.log(max(asp, 0.05) / max(tasp, 0.05))) ** 2
            if best is None or d < best[0]: best = (d, ch)
        out += best[1]
    return out


if __name__ == '__main__':
    import sys
    for p in sys.argv[1:]:
        print(p, read_number(Image.open(p)))
