import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import Mascot from '../components/Mascot';
import { GdBarMag, GdChev, GdChevS, GdClose, GdMag, GdMenu } from '../components/gdictArt';
import { db } from '../db';
import { useCachedQuery } from '../lib/liveCache';
import { currentSection, lessonSections, progressSegments, sectionFill } from '../lib/grammarLesson';
import { speak } from '../lib/speech';
import type { LessonBlock } from '../types';

/** **굵게**, ==노란 강조== 를 화면용으로 */
export function richText(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|==[^=]+==)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(<b key={k++}>{t.slice(2, -2)}</b>);
    else
      out.push(
        <mark key={k++} className="gd2-hl">
          {t.slice(2, -2)}
        </mark>,
      );
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** 예문 말풍선 (실제 r26_glesson2: 회색 카드 안에 왼쪽 그림 + 꼬리 달린 검은 말풍선, 강조 낱말은 파랑). 그림은 우리 마스코트 */
function ExBubble({ en, ko, hl }: { en: string; ko: string; hl?: string }) {
  const parts = hl && en.includes(hl) ? [en.slice(0, en.indexOf(hl)), hl, en.slice(en.indexOf(hl) + hl.length)] : [en, '', ''];
  return (
    <div className="gd2-ex">
      <span className="gd2-exav">
        <Mascot size={46} />
      </span>
      <button className="gd2-exb" onClick={() => speak(en)}>
        <span className="gd2-exen" lang="en">
          {parts[0]}
          {parts[1] && <em>{parts[1]}</em>}
          {parts[2]}
        </span>
        <span className="gd2-exko">{ko}</span>
      </button>
    </div>
  );
}

function Block({ b }: { b: LessonBlock }) {
  switch (b.t) {
    case 'h':
      return <h3 className="lesson-h">{b.text}</h3>;
    case 'ex':
      return <ExBubble en={b.en ?? ''} ko={b.ko ?? ''} hl={b.hl} />;
    case 'tip':
      return (
        <div className="lesson-tip">
          <Mascot size={54} mood="cheer" />
          <p>{richText(b.text ?? '')}</p>
        </div>
      );
    case 'chunks':
      return (
        <div className="lesson-chunks">
          {(b.parts ?? []).map((p, i) => (
            <span key={i} className="chunk">
              <span className={`chunk-text ${p.label ? 'labeled' : ''}`}>{p.text}</span>
              <span className="chunk-label">{p.label}</span>
            </span>
          ))}
        </div>
      );
    default:
      return <p className="lesson-p">{richText(b.text ?? '')}</p>;
  }
}

type Tab = 'grammar' | 'sentence';

/** 머리줄 + 두 탭 — 목록과 설명 화면이 같이 쓴다 (실제 1.2.445: 설명 화면에서도 탭이 그대로 보이고 '문법 검색' 이 골라져 있다) */
function GdHead({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const nav = useNavigate();
  return (
    <>
      <header className="vs-head">
        <button className="vs-back" onClick={() => nav(-1)}>
          <Icon name="back" size={22} />
          <span>문법 &amp; 문장 검색</span>
        </button>
      </header>
      <nav className="gd2-tabs">
        <button className={tab === 'grammar' ? 'active' : ''} onClick={() => onTab('grammar')}>
          문법 검색
        </button>
        <button className={tab === 'sentence' ? 'active' : ''} onClick={() => onTab('sentence')}>
          문장 검색
        </button>
      </nav>
    </>
  );
}

const measureCtx = document.createElement('canvas').getContext('2d')!;

/** 머리줄(43.333) + 탭(48.333) 아래 끝 = 설명 화면 · 목록의 글이 들어가는 위 끝 (CSS px) */
const HEAD_H = 91.667;
/** 아래 줄의 높이 (실제 201/1080) */
const FOOT_H = 67;

/** 문법 설명 화면 (실제 1.2.445 r26_glesson · r26_gl_*) */
export function GrammarLesson() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  // 지난번 결과를 먼저 돌려준다: '목록으로' 에서 뒤로 돌아왔을 때 첫 그림부터 글이 있어야 PageHost 가 스크롤 자리를 되돌릴 수 있다
  const topic = useCachedQuery(`gdTopic:${id}`, () => db.gtopics.get(id), [id]);
  const sentences = useCachedQuery(`gdSents:${id}`, () => db.gsentences.where('topic').equals(id).toArray(), [id]);
  const sections = useMemo(() => (topic ? lessonSections(topic.title, topic.lesson.blocks) : []), [topic]);
  const secRefs = useRef<(HTMLElement | null)[]>([]);
  const [sheet, setSheet] = useState(false);
  const [cur, setCur] = useState(0);
  const [down, setDown] = useState(false);
  const [segs, setSegs] = useState<{ w: number[]; fill: number[] }>({ w: [], fill: [] });

  // 구역의 자리를 재어 진행 줄 · 지금 구역 · 아래 줄 숨김을 정한다
  useLayoutEffect(() => {
    if (!sections.length) return;
    let lastY = window.scrollY;
    let seen = 0;
    const measure = () => {
      const els = secRefs.current.slice(0, sections.length);
      if (els.some((e) => !e)) return;
      const y = window.scrollY;
      const tops = els.map((e) => e!.getBoundingClientRect().top + y);
      const bodyTops = els.map((e) => {
        const body = e!.querySelector<HTMLElement>('.gd2-body');
        return (body ?? e!).getBoundingClientRect().top + y;
      });
      const bottoms = els.map((e) => e!.getBoundingClientRect().bottom + y);
      seen = Math.max(seen, y + window.innerHeight - FOOT_H);
      const w = progressSegments(bottoms.map((b, i) => b - bodyTops[i])).map(([s, e]) => e - s);
      setSegs({ w, fill: sectionFill(bodyTops, bottoms, seen) });
      setCur(currentSection(tops, y + HEAD_H + 2));
    };
    const onScroll = () => {
      const y = window.scrollY;
      // 실제 r26_glesson2: 아래로 읽는 동안에는 아래 줄이 126/1080 내려가 진행 줄만 남는다 (올릴 때 다시 뜨는지는 확인 못 함)
      if (y > lastY + 2 && y > 8) setDown(true);
      else if (y < lastY - 2) setDown(false);
      lastY = y;
      measure();
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    const t = window.setTimeout(measure, 300);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      window.clearTimeout(t);
    };
  }, [sections, sentences]);

  if (topic === undefined) return <div className="vs-page dict2 gd2 gd2-lesson" />;
  if (!topic) {
    return (
      <div className="vs-page dict2 gd2 gd2-lesson">
        <GdHead tab="grammar" onTab={() => nav('/grammar-dict')} />
        <p className="empty-note">문법 주제를 찾을 수 없어요.</p>
      </div>
    );
  }

  const goSection = (n: number) => {
    setSheet(false);
    const el = secRefs.current[n];
    if (!el) return;
    window.scrollTo(0, n === 0 ? 0 : el.getBoundingClientRect().top + window.scrollY - HEAD_H);
  };
  const toList = () => nav(`/grammar-dict?sel=${encodeURIComponent(topic.id)}`);

  return (
    <div className="vs-page dict2 gd2 gd2-lesson">
      <GdHead tab="grammar" onTab={(t) => (t === 'grammar' ? toList() : nav('/grammar-dict?tab=sentence'))} />
      <article className="gd2-art">
        {sections.map((s) => (
          <section
            key={s.n}
            className="gd2-sec"
            ref={(el) => {
              secRefs.current[s.n] = el;
            }}
          >
            {s.n === 0 ? (
              <div className="gd2-top">
                <span className="gd2-chip">{topic.category}</span>
                <h2 className="gd2-title">{topic.title}</h2>
                <div className={`gd2-sum ${topic.lesson.key ? 'keyed' : ''}`}>
                  <span className="gd2-sum-tag">한 줄 요약</span>
                  {topic.lesson.key && <b className="gd2-sum-key">{topic.lesson.key}</b>}
                  <p>{richText(topic.lesson.summary)}</p>
                </div>
              </div>
            ) : (
              <h3 className="gd2-h">
                <span className="gd2-hn">{s.n}</span>
                <span className="gd2-ht">{s.title}</span>
              </h3>
            )}
            <div className="gd2-body">
              {s.blocks.map((b, i) => (
                <Block key={i} b={b} />
              ))}
            </div>
          </section>
        ))}
        {sentences && sentences.length > 0 && (
          <div className="gd2-sents">
            <h3 className="gd2-sents-h">이 문법이 쓰인 문장</h3>
            {sentences.map((s) => (
              <button key={s.id} className="lesson-sent" onClick={() => speak(s.en)}>
                <span className="lesson-en" lang="en">
                  {s.en}
                </span>
                <span className="lesson-ko">{s.ko}</span>
              </button>
            ))}
          </div>
        )}
      </article>

      <div className={`gd2-foot ${down && !sheet ? 'down' : ''}`}>
        <div className="gd2-prog" aria-hidden="true">
          {segs.w.map((w, i) => (
            <span key={i} className="gd2-seg" style={{ flexGrow: w }}>
              <i style={{ width: `${(segs.fill[i] ?? 0) * 100}%` }} />
            </span>
          ))}
        </div>
        <div className="gd2-foot-row">
          <button className="gd2-cur" onClick={() => setSheet(true)}>
            <span className="gd2-cur-n">{cur}.</span>
            <span className="gd2-cur-t">{sections[cur]?.title}</span>
            <GdChevS />
          </button>
          <button className="gd2-tolist" onClick={toList}>
            <GdMenu />
            <span>목록으로</span>
          </button>
        </div>
      </div>

      {sheet && (
        // .sheet-dim: 폰의 뒤로 가기(lib/nativeBack.ts)가 이것을 눌러 닫는다. 실제 시트는 뒤를 어둡게 하지 않는다(r26_gl_sect)
        <div className="sheet-dim gd2-sdim" onClick={() => setSheet(false)}>
          <div className="gd2-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="gd2-sheet-head">
              <b>{topic.title}</b>
              <button className="gd2-sheet-x" onClick={() => setSheet(false)} aria-label="닫기">
                <GdClose />
              </button>
            </div>
            <ul className="gd2-sheet-rows">
              {sections.map((s) => (
                <li key={s.n}>
                  <button className={s.n === cur ? 'on' : ''} onClick={() => goSection(s.n)}>
                    {s.n}. {s.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

/** 문법 & 문장 검색 (실제 1.2.445 r26_gdict*) */
export default function GrammarDict() {
  const [params] = useSearchParams();
  const sel = params.get('sel');
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'sentence' ? 'sentence' : 'grammar');
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [sDraft, setSDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const sInput = useRef<HTMLInputElement>(null);
  const nav = useNavigate();
  // 지난번 결과를 먼저 돌려준다: 설명 화면에서 뒤로 돌아오면 첫 그림부터 목록이 있어야 PageHost 가 스크롤 자리를 되돌린다(없으면 맨 위로 튄다)
  const topics = useCachedQuery('gdTopics', () => db.gtopics.orderBy('order').toArray(), []);
  // 같은 화면 안에서 주소만 바뀌는 경우(?tab=sentence ↔ ?sel=…)에도 탭을 주소에 맞춘다
  const tabParam = params.get('tab');
  useEffect(() => {
    if (sel) setTab('grammar');
    else if (tabParam === 'sentence') setTab('sentence');
  }, [sel, tabParam]);
  const q = submitted.trim().toLowerCase();
  const sq = sDraft.trim().toLowerCase();
  const sentences = useLiveQuery(async () => {
    if (tab !== 'sentence' || !sq) return [];
    return (await db.gsentences.toArray()).filter((s) => s.en.toLowerCase().includes(sq) || s.ko.includes(sq)).slice(0, 60);
  }, [tab, sq]);

  // 분류마다 한 장의 카드 (검색어가 있으면 맞는 주제만, 빈 분류는 뺀다)
  const groups = useMemo(() => {
    const out: { cat: string; items: NonNullable<typeof topics> }[] = [];
    for (const t of topics ?? []) {
      if (q && !t.title.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) continue;
      let g = out.find((x) => x.cat === t.category);
      if (!g) out.push((g = { cat: t.category, items: [] }));
      g.items.push(t);
    }
    return out;
  }, [topics, q]);

  // '목록으로' 로 왔으면 그 주제가 화면에 보이게 (PageHost 가 스크롤을 맨 위로 돌린 뒤에)
  useEffect(() => {
    if (!sel || !topics?.length) return;
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`.gd2-row[data-id="${CSS.escape(sel)}"]`);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < HEAD_H || r.bottom > window.innerHeight - 44) window.scrollTo(0, r.top + window.scrollY - (window.innerHeight - r.height) / 2);
    });
    return () => cancelAnimationFrame(raf);
  }, [sel, topics]);

  // 입력칸의 커서: 단어 검색(Dictionary.tsx)과 같이 글 끝에서는 청록 2px 막대(.d2-caret)를 따로 그린다 (실제 r26_gdict_sent: x 30 ~ 35 · 높이 69/1080)
  const [caret, setCaret] = useState<{ x: number; n: number } | null>(null);
  const placeCaret = () => {
    const el = sInput.current;
    if (!el || document.activeElement !== el) return setCaret(null);
    const v = el.value;
    if (el.selectionStart !== v.length || el.selectionEnd !== v.length) return setCaret(null);
    const cs = getComputedStyle(el);
    measureCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const pl = parseFloat(cs.paddingLeft);
    const w = measureCtx.measureText(v).width;
    if (pl + w > el.clientWidth - 2) return setCaret(null);
    setCaret((c) => ({ x: el.offsetLeft + pl + w + 0.167, n: (c?.n ?? 0) + 1 }));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(placeCaret, [sDraft, focused]);
  // 폰의 뒤로 가기로 자판만 내리면 입력칸이 포커스를 쥔 채 남는다 → 화면이 다시 길어지면 포커스를 놓아 검색 줄 모양을 바꾼다
  useEffect(() => {
    let last = window.innerHeight;
    const onResize = () => {
      const h = window.innerHeight;
      if (h - last > 120 && document.activeElement === sInput.current) sInput.current?.blur();
      last = h;
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const pickTab = (t: Tab) => {
    setTab(t);
    // 실제: '문장 검색' 을 누르면 바로 입력칸에 들어가 자판이 뜬다 (r26_gdict_sent)
    if (t === 'sentence') window.setTimeout(() => sInput.current?.focus(), 0);
  };

  return (
    <div className={`vs-page dict2 gd2 gd2-list ${tab === 'sentence' && focused ? 'typing' : ''}`}>
      <GdHead tab={tab} onTab={pickTab} />
      {tab === 'grammar' ? (
        <>
          <div className="gd2-cards">
            {groups.map((g) => (
              <section key={g.cat} className="gd2-card">
                <div className="gd2-cat">
                  <b>{g.cat}</b>
                </div>
                <ul className="gd2-rows">
                  {g.items.map((t) => (
                    <li key={t.id}>
                      <Link to={`/grammar-dict/${t.id}`} className={`gd2-row ${t.id === sel ? 'sel' : ''}`} data-id={t.id}>
                        <span className="gd2-rt">{t.title}</span>
                        <GdChev />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            {topics && topics.length === 0 && <p className="empty-note">문법 데이터를 받는 중이에요.</p>}
            {topics && topics.length > 0 && groups.length === 0 && <p className="empty-note">검색 결과가 없습니다.</p>}
          </div>
          <form
            className="gd2-bar"
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(query);
              (document.activeElement as HTMLElement | null)?.blur();
            }}
          >
            <input placeholder="검색어를 입력해 주세요." value={query} onChange={(e) => setQuery(e.target.value)} enterKeyHint="done" />
            <button type="submit">확인</button>
          </form>
        </>
      ) : (
        <>
          {!sq && (
            <div className="d2-none-box gd2-sempty">
              <GdMag />
              <p>
                <b>영어 단어들</b>을 입력해서
                <br />
                원하는 문장을 검색하세요.
              </p>
            </div>
          )}
          {sq && (
            <ul className="gd2-sres">
              {(sentences ?? []).map((s) => (
                <li key={s.id}>
                  <Link to={`/grammar-dict/${s.topic}`}>
                    <span className="lesson-en" lang="en">
                      {s.en}
                    </span>
                    <span className="lesson-ko">{s.ko}</span>
                  </Link>
                </li>
              ))}
              {sentences && sentences.length === 0 && <li className="empty-note">검색 결과가 없습니다.</li>}
            </ul>
          )}
          {!focused && (
            <button className="d2-float-x" onClick={() => nav(-1)} aria-label="검색 닫기">
              <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
                <path d="M0.900 0.900L7.100 7.100M7.100 0.900L0.900 7.100" fill="none" stroke="currentColor" strokeWidth="1.650" strokeLinecap="round" />
              </svg>
            </button>
          )}
          {/* 단어 검색(Dictionary.tsx)의 검색 줄과 같은 두 모양: 자판이 떠 있을 때는 낮은 줄(지우기 + 확인), 내려가면 돋보기 + 안내 글 */}
          <form
            className="d2-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sInput.current?.blur();
            }}
          >
            <GdBarMag />
            <input
              ref={sInput}
              className={caret ? 'own-caret' : undefined}
              lang="en"
              placeholder="검색할 단어들을 입력하세요"
              value={sDraft}
              onChange={(e) => setSDraft(e.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              enterKeyHint="done"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {caret && <i key={caret.n} className="d2-caret" style={{ left: caret.x }} aria-hidden="true" />}
            <button
              type="button"
              className="d2-clear"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setSDraft('');
                sInput.current?.focus();
              }}
              aria-label="지우기"
            >
              <svg width="7.333" height="7.333" viewBox="0 0 7.333 7.333" aria-hidden="true">
                <path d="M0 0L7.333 7.333M7.333 0L0 7.333" fill="none" stroke="currentColor" strokeWidth="1.150" />
              </svg>
            </button>
            <button type="submit" className="d2-ok" onMouseDown={(e) => e.preventDefault()}>
              확인
            </button>
          </form>
        </>
      )}
    </div>
  );
}
