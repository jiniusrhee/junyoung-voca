"""일별 학습 어휘 OCR 결과(rec/days.json) 다듬기 → rec/days_clean.json
공개 영어 낱말 목록(lex/words_alpha.txt)과 이미 들여온 단어(progress.json)를 기준으로 OCR 오류(대문자 섞임, 0/o, l/i, 붙은 낱말)를 고친다."""
import sys, json, re, itertools
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
SP = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad/'
lex = set(w.strip().lower() for w in open(SP + 'lex/words_alpha.txt', encoding='utf-8', errors='replace') if w.strip())
prog = json.load(open('c:/Data/(PROJECTS)/junyoung_voca/public/data/progress.json', encoding='utf-8'))
known = set(w.lower() for w in prog.get('learnedWords', []))
days = json.load(open(SP + 'rec/days.json', encoding='utf-8'))
PROPER = {'buddhist', 'greek', 'christian', 'catholic', 'jewish', 'muslim', 'islamic', 'european', 'asian', 'african', 'american', 'british', 'english', 'french', 'german', 'roman', 'latin', 'god', 'bible', 'internet', 'christmas', 'easter', 'i', 'arctic', 'antarctic', 'mediterranean', 'atlantic', 'pacific', 'victorian', 'marxist', 'nazi', 'soviet', 'olympic', 'olympics', 'hindu', 'renaissance', 'protestant', 'earth', 'mars', 'ethiopian', 'germanic', 'latina', 'latino', 'parisian'}
SUB = {'0': 'o', '1': 'l', '|': 'l', '5': 's', '8': 'b'}

def ok(w):
    return w in lex or w in known

def variants(w):
    """l/i/t/I 헷갈림, rn/m, cl/d, vv/w 를 바꿔 본다"""
    out = {w}
    pos = [k for k, c in enumerate(w) if c in 'li']
    if len(pos) <= 6:
        for n in (1, 2):
            for comb in itertools.combinations(pos, n):
                s = list(w)
                for k in comb: s[k] = 'i' if s[k] == 'l' else 'l'
                out.add(''.join(s))
    for a, b in (('rn', 'm'), ('m', 'rn'), ('cl', 'd'), ('vv', 'w'), ('ii', 'll'), ('gn', 'gri'), ('q', 'g'), ('ri', 'n'), ('c', 'e'), ('e', 'c')):
        k = w.find(a)
        while k >= 0:
            out.add(w[:k] + b + w[k + len(a):]); k = w.find(a, k + 1)
    return out

def fix_word(w):
    """한 낱말(공백 없음)"""
    if not w: return w, True
    core = w
    lead = re.match(r"^[^A-Za-z0-9|]*", core).group(0); core = core[len(lead):]
    trail = re.search(r"[^A-Za-z0-9|]*$", core).group(0); core = core[:len(core) - len(trail)] if trail else core
    if not core: return w, False
    c = ''.join(SUB.get(ch, ch) for ch in core)
    low = c.lower()
    # 고유 형용사는 첫 글자 대문자를 살린다
    cap = c[:1].isupper() and c[1:].islower() and low in PROPER
    if ok(low): return lead + (c[:1].upper() + low[1:] if cap else low) + trail, True
    for part in re.split(r'(-)', low):
        pass
    if '-' in low and all(ok(p) or not p for p in low.split('-')): return lead + low + trail, True
    if "'" in low and ok(low.replace("'", '')): return lead + low + trail, True
    cands = [v for v in variants(low) if ok(v)]
    if len(cands) == 1: return lead + cands[0] + trail, True
    if cands:
        kn = [v for v in cands if v in known]
        return lead + (kn[0] if kn else sorted(cands, key=lambda v: (abs(len(v) - len(low)), v))[0]) + trail, True
    return lead + low + trail, False

OVER = {'reln ~ ln': 'rein ~ in', 'infull': 'in full', 'ln surpnse': 'in surprise', 'as far as I know': 'as far as I know', 'catch onels breath': "catch one's breath", 'put oneself in onels shoes': "put oneself in one's shoes"}

def fix(t):
    if t.strip() in OVER: return OVER[t.strip()], True
    t = t.strip().replace('—', '-').replace('’', "'").replace('‘', "'").replace('`', "'")
    t = re.sub(r'\s+', ' ', t)
    t = re.sub(r'\s*~\s*', ' ~ ', t).strip()
    t = re.sub(r'^~ ', '~ ', t); t = re.sub(r' ~$', ' ~', t)
    toks = t.split(' ')
    out = []; good = True
    for tok in toks:
        if tok == '~': out.append(tok); continue
        f, g = fix_word(tok)
        if not g:
            # 붙어 읽힌 두 낱말
            low = re.sub(r'[^a-z]', '', f.lower()); sp = None
            for k in range(2, len(low) - 1):
                if ok(low[:k]) and ok(low[k:]) and len(low[:k]) > 1 and len(low[k:]) > 1 and (low[:k] in known or len(low[:k]) > 2) :
                    sp = low[:k] + ' ' + low[k:]; break
            if sp and len(low) >= 6: f = sp; g = True
        out.append(f); good = good and g
    return ' '.join(out), good

res = {}; bad = []; changed = []
for d in sorted(days):
    ws = []
    for w in days[d]['words']:
        if not re.search(r'[A-Za-z]{2}', w): bad.append((d, w, '(drop)')); continue
        f, g = fix(w)
        if not g: bad.append((d, w, f))
        elif f != w: changed.append((w, f))
        if f not in ws: ws.append(f)
    res[d] = {'count': days[d]['count'], 'words': ws}
json.dump(res, open(SP + 'rec/days_clean.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('days', len(res), 'words', sum(len(v['words']) for v in res.values()), 'counts', sum((v['count'] or 0) for v in res.values()))
print('CHANGED', len(changed)); print(changed)
print('BAD', len(bad)); print(bad)
