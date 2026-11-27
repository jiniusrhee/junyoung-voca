"""ttfinfo.py <font.ttf>... : name 표(가족·버전·저작권·라이선스), unitsPerEm, 글리프 수, cmap 범위 요약 (fontTools 없이)"""
import sys, struct
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
def info(path):
    d = open(path, 'rb').read()
    n = struct.unpack('>H', d[4:6])[0]
    tabs = {}
    for i in range(n):
        tag, cs, off, ln = struct.unpack('>4sIII', d[12 + 16 * i:28 + 16 * i]); tabs[tag.decode()] = (off, ln)
    out = {}
    off, ln = tabs['name']; cnt, so = struct.unpack('>HH', d[off + 2:off + 6])
    for i in range(cnt):
        pid, eid, lid, nid, l, o = struct.unpack('>6H', d[off + 6 + 12 * i:off + 18 + 12 * i])
        raw = d[off + so + o:off + so + o + l]
        try: s = raw.decode('utf-16-be') if pid in (0, 3) else raw.decode('latin-1')
        except Exception: continue
        if nid in (0, 1, 2, 4, 5, 6, 13, 14) and (nid, lid) not in out and (pid != 3 or lid in (0x409, 0x412)):
            out.setdefault(nid, s)
    upm = struct.unpack('>H', d[tabs['head'][0] + 18:tabs['head'][0] + 20])[0]
    ng = struct.unpack('>H', d[tabs['maxp'][0] + 4:tabs['maxp'][0] + 6])[0]
    asc, desc, gap = struct.unpack('>hhh', d[tabs['hhea'][0] + 4:tabs['hhea'][0] + 10])
    print(path.split('/')[-1], '| upm', upm, 'glyphs', ng, 'hhea asc/desc/gap', asc, desc, gap)
    if 'OS/2' in tabs:
        o = tabs['OS/2'][0]; w = struct.unpack('>H', d[o + 4:o + 6])[0]
        ta, td, tg, wa, wd = struct.unpack('>hhhHH', d[o + 68:o + 78])
        print('   weight', w, 'typo asc/desc/gap', ta, td, tg, 'win', wa, wd)
    for k in sorted(out): print('   name', k, ':', out[k][:200].replace('\n', ' '))
for p in sys.argv[1:]: info(p)
