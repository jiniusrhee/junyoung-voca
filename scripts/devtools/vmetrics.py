"""vmetrics.py [글꼴.woff2 ...] : 글꼴의 세로 치수(hhea · typo · win)를 찍는다 (fontTools 없이, brotli 만 쓴다). 인자가 없으면 public/fonts/*.woff2.
Windows 의 Chrome 은 win(USE_TYPO_METRICS 면 typo) 치수를, 안드로이드 WebView 는 hhea 치수를 쓴다.
둘이 다른 글꼴은 PC 의 헤드리스 캡처(shot.mjs)와 폰에서 글자의 세로 자리가 다르다 — 그런 글꼴의 글자는 반드시 폰에서 맞춘다."""
import glob, os, struct, sys
import brotli
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']


def b128(d, p):
    v = 0
    for _ in range(5):
        b = d[p]; p += 1
        v = (v << 7) | (b & 0x7f)
        if not b & 0x80:
            return v, p
    raise ValueError('UIntBase128')


def tables(path):
    d = open(path, 'rb').read()
    assert d[:4] == b'wOF2', 'woff2 가 아니다'
    num = struct.unpack('>H', d[12:14])[0]
    comp = struct.unpack('>I', d[20:24])[0]
    p = 48; ents = []
    for _ in range(num):
        flags = d[p]; p += 1
        if flags & 0x3f == 0x3f:
            tag = d[p:p + 4].decode('latin1'); p += 4
        else:
            tag = KNOWN[flags & 0x3f]
        orig, p = b128(d, p)
        ver = flags >> 6
        ln = orig
        if (tag in ('glyf', 'loca') and ver == 0) or (tag == 'hmtx' and ver == 1):
            ln, p = b128(d, p)
        ents.append((tag, ln))
    raw = brotli.decompress(d[p:p + comp])
    out = {}; o = 0
    for tag, ln in ents:
        out[tag] = raw[o:o + ln]; o += ln
    return out


for f in (sys.argv[1:] or sorted(glob.glob('public/fonts/*.woff2'))):
    t = tables(f)
    upm = struct.unpack('>H', t['head'][18:20])[0]
    asc, desc, gap = struct.unpack('>hhh', t['hhea'][4:10])
    o = t['OS/2']
    fs = struct.unpack('>H', o[62:64])[0]
    ta, td, tg, wa, wd = struct.unpack('>hhhHH', o[68:78])
    # 줄 상자 안에서 기준선의 자리 = 가운데 + (오름 − 내림) / 2 → 두 치수의 차이(em)가 곧 글자가 어긋나는 양이다
    pc = (ta + td) / 2 if fs & 128 else (wa - wd) / 2
    diff = (pc - (asc + desc) / 2) / upm
    print(f"{os.path.basename(f):32s} upm {upm:5d}  hhea {asc} {desc} {gap}  typo {ta} {td} {tg}  win {wa} {wd}  USE_TYPO {bool(fs & 128)}  → PC 의 기준선이 {diff:+.4f}em {'(같다)' if abs(diff) < 0.005 else '(PC 에서 글자가 더 위) — 이 글꼴의 글자는 폰에서 맞출 것' if diff < 0 else '(PC 에서 글자가 더 아래) — 이 글꼴의 글자는 폰에서 맞출 것'}")
