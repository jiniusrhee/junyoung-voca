import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link, useNavigate, useNavigationType } from 'react-router-dom';
import Icon from '../components/Icon';
import KoText from '../components/KoText';
import { speak } from '../lib/speech';
import { db } from '../db';
import { sentenceHit, termHasHits, wordHit } from '../lib/dictSearch';

type Tab = 'word' | 'sentence';
const RECENT_KEY = 'recentSearches';

async function getRecent(): Promise<string[]> {
  return ((await db.kv.get(RECENT_KEY))?.value as string[] | undefined) ?? [];
}
/** 최근 검색에 남기기 — 그 탭에서 결과가 있는 검색어만 (실제 1.2.445: 결과가 없던 'bigprepare' 는 남지 않았다) */
async function pushRecent(term: string, tab: Tab): Promise<void> {
  if (!termHasHits(await db.words.toArray(), term, tab)) return;
  const cur = await getRecent();
  await db.kv.put({ key: RECENT_KEY, value: [term, ...cur.filter((t) => t !== term)].slice(0, 20) });
}

/** 낱말 상세를 보고 돌아왔을 때 검색어와 결과를 그대로 보여 주려고 마지막 검색어를 들고 있는다 (앱이 켜져 있는 동안만) */
let lastQuery = '';

/** 입력한 글의 폭을 재는 캔버스 (커서 막대의 자리) */
const measureCtx = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;

/**
 * 단어 & 문장 검색 (말해보카 플립 실측 2026-11-13).
 * 들어오면 바로 자판이 뜨고, 치는 대로 결과가 바뀌며 머리줄이 '"…" 의 검색 결과' 가 된다.
 * 결과를 열었다 돌아오면 자판 없이 결과가 그대로 있고 머리줄은 원래 제목이다. 오른쪽 아래 × 는 검색 화면을 닫는다.
 */
export default function Dictionary() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const returned = useNavigationType() === 'POP';
  const initial = params.get('q') ?? (returned ? lastQuery : '');
  // 머리줄을 검색 결과 제목으로 바꾸는 것은 이 화면에서 글자를 쳤을 때부터
  const [typed, setTyped] = useState(false);
  const [tab, setTab] = useState<Tab>('word');
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(initial);
  const q = query.trim().toLowerCase();
  const recent = useLiveQuery(() => getRecent(), []);

  const words = useLiveQuery(async () => {
    if (!q || tab !== 'word') return [];
    const all = await db.words.toArray();
    return all
      .filter((w) => wordHit(w, q))
      .sort((a, b) => {
        const as = a.word.toLowerCase().startsWith(q) ? 0 : 1;
        const bs = b.word.toLowerCase().startsWith(q) ? 0 : 1;
        return as - bs || a.level - b.level || a.word.localeCompare(b.word);
      })
      .slice(0, 100);
  }, [q, tab]);

  const favs = useLiveQuery(async () => new Set((await db.favorites.toArray()).map((f) => f.key)), []);
  const sentences = useLiveQuery(async () => {
    if (!q || tab !== 'sentence') return [];
    const all = await db.words.toArray();
    const out: { id: string; idx: number; w: (typeof all)[number] }[] = [];
    for (const w of all) {
      w.sentences.forEach((s, idx) => {
        // 말해보카: 영어는 단어 단위로 (big 이 ambiguous 에 걸리지 않게), 한글은 포함 — lib/dictSearch.ts
        if (sentenceHit(s, q)) out.push({ id: w.id, idx, w });
      });
      if (out.length > 100) break;
    }
    return out;
  }, [q, tab]);

  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  // 실제 앱의 입력칸은 안드로이드 글 입력칸이라 커서가 2px 굵기의 청록 막대다 — 커서가 글 끝에 있을 때는 그 막대를 따로 그린다
  // (글 중간을 누른 경우 · 글이 칸보다 길 때는 브라우저 커서를 같은 색으로)
  const [caret, setCaret] = useState<{ x: number; n: number } | null>(null);
  const placeCaret = () => {
    const el = inputRef.current;
    if (!el || document.activeElement !== el) return setCaret(null);
    const v = el.value;
    if (el.selectionStart !== v.length || el.selectionEnd !== v.length) return setCaret(null);
    const cs = getComputedStyle(el);
    measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const pl = parseFloat(cs.paddingLeft);
    const w = measureCtx.measureText(v).width;
    if (pl + w > el.clientWidth - 2) return setCaret(null);
    // 막대의 왼쪽 끝 = 글의 끝(다음 글자의 원점)에서 0.5/1080 오른쪽 (실제: 글 원점 31 · 'apple' 53/1080 뒤의 막대 160 ~ 165)
    setCaret((c) => ({ x: el.offsetLeft + pl + w + 0.167, n: (c?.n ?? 0) + 1 }));
  };
  // 글이 바뀌거나 칸에 들어왔을 때(.typing 의 글자 크기가 입혀진 뒤) 다시 잰다 — 지우기 단추로 비운 경우에도
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(placeCaret, [draft, focused]);
  // 폰의 뒤로 가기로 자판만 내리면 입력칸은 포커스를 쥔 채로 남는다 → 화면이 다시 길어지면(자판이 내려가면) 포커스를 놓아 검색 줄 모양을 바꾼다
  useEffect(() => {
    let last = window.innerHeight;
    const onResize = () => {
      const h = window.innerHeight;
      if (h - last > 120 && document.activeElement === inputRef.current) inputRef.current?.blur();
      last = h;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  // 최근 검색에 남기기: 확인(완료)을 누르거나 결과를 열 때, 그리고 자판이 내려가 입력이 끝날 때(onBlur — 실제 1.2.445 도 치는 동안이 아니라 자판을 내릴 때 남긴다).
  // 결과가 없는 검색어는 남기지 않는다(pushRecent)
  /** 검색어로 결과를 보인다 — 최근 검색은 건드리지 않는다(최근 검색 줄을 눌렀을 때: 실제 1.2.445 는 결과를 열 때에야 그 검색어를 맨 앞으로 옮긴다) */
  const show = (t: string) => {
    setDraft(t);
    setQuery(t);
    lastQuery = t;
  };
  const submit = (term = draft) => {
    const t = term.trim();
    if (!t) return;
    show(t);
    void pushRecent(t, tab);
  };
  const clear = () => {
    setDraft('');
    setQuery('');
    lastQuery = '';
    inputRef.current?.focus();
  };

  return (
    <div className={`vs-page dict2 ${focused ? 'typing' : ''}`}>
      <header className="vs-head">
        <button className="vs-back" onClick={() => nav(-1)}>
          <Icon name="back" size={22} />
          {q && typed ? (
            <span>
              {/* 실제 앱은 이 제목의 영어도 한글 UI 글꼴(나눔바른고딕, 따옴표는 Pretendard)로 그린다 */}
              <span>&quot;{query.trim()}&quot;</span> 의 검색 결과
            </span>
          ) : (
            <span>단어 &amp; 문장 검색</span>
          )}
        </button>
      </header>
      {/* 실제 앱은 탭이 셋(셋째는 AI 문장 분석 — 만들지 않음)이라 탭 하나가 화면의 1/3 */}
      <nav className="d2-tabs">
        <button className={tab === 'word' ? 'active' : ''} onClick={() => setTab('word')}>
          단어 검색
        </button>
        <button className={tab === 'sentence' ? 'active' : ''} onClick={() => setTab('sentence')}>
          문장 검색
        </button>
      </nav>

      {!q && recent && recent.length > 0 && (
        <section className="d2-recent">
          <div className="d2-recent-head">
            <b>최근 검색</b>
            <button onClick={() => void db.kv.put({ key: RECENT_KEY, value: [] })}>전체 삭제</button>
          </div>
          {recent.map((t) => (
            <div key={t} className="d2-recent-row">
              <button className="d2-term" onClick={() => show(t)}>
                <KoText text={t} />
              </button>
              <button className="d2-x" onClick={() => void db.kv.put({ key: RECENT_KEY, value: recent.filter((x) => x !== t) })} aria-label="삭제">
                <svg width="7.333" height="7.333" viewBox="0 0 7.333 7.333" aria-hidden="true">
                  <path d="M0.600 0.600l6.133 6.133M6.733 0.600L0.600 6.733" fill="none" stroke="currentColor" strokeWidth="1.100" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          ))}
        </section>
      )}

      {q && tab === 'word' && (
        <div className="d2-results">
          {/* 결과 없음 (실제 r25_18): 테두리 상자 안의 '!' 동그라미 + 글, 그 아래 '영영 사전 보기' 알약 → 영영사전 화면 */}
          {words && words.length === 0 && (
            <div className="d2-none">
              <div className="d2-none-box">
                <svg className="d2-none-ic" width="20.667" height="20.667" viewBox="0 0 62 62" aria-hidden="true">
                  <circle cx="30.63" cy="31.15" r="28.56" fill="none" stroke="currentColor" strokeWidth="4.1" />
                  <path d="M30.65 18.4v13.1" fill="none" stroke="currentColor" strokeWidth="5.9" strokeLinecap="round" />
                  <circle cx="30.65" cy="44.4" r="2.9" fill="currentColor" />
                </svg>
                <p>검색 결과가 없습니다.</p>
              </div>
              <Link className="d2-none-eng" to={`/eng-dict/${encodeURIComponent(query.trim())}`}>
                영영 사전 보기
              </Link>
            </div>
          )}
          {(words ?? []).map((w) => (
            <div key={w.id} className="d2-card">
              {/* 뜻 줄마다 따로 눌린다 — 누른 뜻의 카드가 상세 화면에서 펼쳐진다(?m=) */}
              <Link to={`/words/${encodeURIComponent(w.id)}`} className="d2-word" lang="en" onClick={() => void pushRecent(query.trim(), tab)}>
                {w.word}
              </Link>
              <span className="d2-means">
                {w.meanings.map((m, i) => (
                  <Link
                    key={i}
                    to={`/words/${encodeURIComponent(w.id)}${i ? `?m=${i}` : ''}`}
                    className="d2-mean"
                    onClick={() => void pushRecent(query.trim(), tab)}
                  >
                    {/* 실제 1.2.445 의 검색 결과에는 품사 줄이 없다 (뜻 아래의 회색 설명 줄은 고유 명사 등에만 — 우리 자료에는 없다) */}
                    <span className="d2-mean-text">
                      <b>
                        <KoText text={m} />
                      </b>
                    </span>
                    <svg className="d2-chev" width="5" height="8.833" viewBox="0 0 5 8.833" aria-hidden="true">
                      <polyline points="0.300,0.150 4.420,4.417 0.300,8.683" fill="none" stroke="currentColor" strokeWidth="0.850" strokeLinejoin="miter" />
                    </svg>
                  </Link>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}
      {q && tab === 'sentence' && (
        <>
          <p className="result-head">&quot;{query}&quot; 의 검색 결과</p>
          {sentences && sentences.length === 0 && <p className="empty-note">검색 결과가 없습니다.</p>}
          {(sentences ?? []).map(({ id, idx, w }) => {
            const key = `${id}#${idx}`;
            const full = w.sentences[idx].en.replace('___', w.sentences[idx].answer);
            return (
              <div key={key} className="sent-item sent-card">
                <Link to={`/words/${encodeURIComponent(id)}`} className="sent-card-body">
                  <p className="sent-en plain">{full}</p>
                  <p className="sent-ko">{w.sentences[idx].ko.replace(/\*\*/g, '')}</p>
                </Link>
                <div className="sent-card-actions">
                  <button onClick={() => speak(full, true)} aria-label="천천히 듣기">
                    <Icon name="turtle" size={22} />
                  </button>
                  <button onClick={() => speak(full)} aria-label="듣기">
                    <Icon name="speaker" size={22} />
                  </button>
                  <button
                    className={favs?.has(key) ? 'on' : ''}
                    onClick={() => void (favs?.has(key) ? db.favorites.delete(key) : db.favorites.put({ key, wordId: id, sentenceIdx: idx, ts: Date.now() }))}
                    aria-label="좋아하는 문장"
                  >
                    <Icon name={favs?.has(key) ? 'heartFill' : 'heart'} size={22} />
                  </button>
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* 검색 줄: 치는 대로 결과가 바뀐다. 자판이 떠 있을 때는 낮은 줄(지우기 + 확인), 자판이 내려가면 돋보기와 검색어만 보이는 높은 줄 + 떠 있는 × */}
      {!focused && (
        <button className="d2-float-x" onClick={() => nav(-1)} aria-label="검색 닫기">
          {/* 실제: 끝이 둥근 X, 획 끝 사이 18/1080 · 굵기 4.8/1080 */}
          <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
            <path d="M0.900 0.900L7.100 7.100M7.100 0.900L0.900 7.100" fill="none" stroke="currentColor" strokeWidth="1.650" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <form
        className="d2-bar"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
          inputRef.current?.blur();
        }}
      >
        <svg className="d2-bar-ic" width="15.667" height="15.667" viewBox="0 0 15.667 15.667" aria-hidden="true">
          <circle cx="6.500" cy="6.500" r="5.400" fill="none" stroke="currentColor" strokeWidth="1.900" />
          <path d="M10.500 10.500l4.200 4.200" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          className={caret ? 'own-caret' : undefined}
          autoFocus={!returned}
          lang="en"
          placeholder={tab === 'word' ? '검색할 단어를 입력하세요' : '검색할 단어들을 입력하세요'}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setQuery(e.target.value);
            setTyped(true);
            lastQuery = e.target.value;
          }}
          onSelect={placeCaret}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            setFocused(false);
            setCaret(null);
            const t = e.target.value.trim();
            if (t) void pushRecent(t, tab);
          }}
          enterKeyHint="done"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {caret && <i key={caret.n} className="d2-caret" style={{ left: caret.x }} aria-hidden="true" />}
        {/* 누르는 동안 입력칸이 포커스를 잃지 않게 (잃으면 줄 모양이 바뀌어 버튼이 사라진다) */}
        <button type="button" className="d2-clear" onMouseDown={(e) => e.preventDefault()} onTouchStart={(e) => e.preventDefault()} onTouchEnd={clear} onClick={clear} aria-label="지우기">
          {/* 실제: 22 x 22/1080, 끝이 칸에 잘린 굵은 X */}
          <svg width="7.333" height="7.333" viewBox="0 0 7.333 7.333" aria-hidden="true">
            <path d="M0 0L7.333 7.333M7.333 0L0 7.333" fill="none" stroke="currentColor" strokeWidth="1.150" />
          </svg>
        </button>
        <button type="submit" className="d2-ok" onMouseDown={(e) => e.preventDefault()}>
          확인
        </button>
      </form>
    </div>
  );
}
