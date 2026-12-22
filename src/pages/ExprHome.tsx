import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useNavigationType } from 'react-router-dom';
import { XmBack, XmCaret, XmCoin, XmDeco, XmFinish, XmIcon, decoSize, type CoinState, type DecoSide, type DecoTheme } from '../components/ExprMapArt';
import Icon from '../components/Icon';
import { KoSentence } from '../components/QuizCard';
import { db } from '../db';
import { courseProgress } from '../lib/expr';
import { getImported } from '../lib/imported';
import { modeSolved } from '../lib/modeStudy';
import { saveSettings, useSettings } from '../lib/settings';
import { speak } from '../lib/speech';
import { modeTotals } from '../lib/stats';
import { useStatusBarColor } from '../lib/statusBar';
import { shiftDate, studyDateOf } from '../lib/time';

/* ---------------- 코스 지도의 자리 ----------------
   좌표는 실제 앱 1.2.441 캡처(u7_eb1: 끝낸 코스를 맨 아래까지 내린 화면, 1080 x 2636)의 기기 px 그대로다(CSS px x 3).
   지도는 아래 끝(FINISH 팻말)에서부터 놓는다 — 실제 화면을 본 것이 코스의 끝뿐이라서, 끝 모습이 코스 길이와 상관없이 같게 했다. */

/** 캡처에서 웹 영역이 끝나는 줄 = 지도의 맨 아래 */
const XM_END = 2591;
/** 끝에서부터 센 동전 여덟 개의 가운데 x 와 테의 위 끝 y (540 ± 44 x 0 · 3 · 4). 그 위로는 같은 무늬가 한 굽이(1790)마다 되풀이된다 —
    여덟째와 아홉째 사이(252)는 캡처에 없어 굽이의 길이에서 미룬 값 */
const XM_COIN_X = [364, 408, 540, 672, 716, 672, 540, 408];
const XM_COIN_Y = [1700, 1464, 1250, 1040, 804, 578, 362, 162];
const XM_WAVE = 1790;
/** 첫 동전의 테 위 끝이 머리줄 아래에서 떨어진 거리(코스의 처음은 실제 화면을 보지 못해 우리가 정한 값: 알약 아래 54 — 첫 동전의 이름표가 알약에 가리지 않게) */
const XM_TOP = 330;
/** 길: 폭 80, 가운데 선은 540 ± 173.5 사이를 오가는 3차 베지어(굽이의 끝마다 손잡이가 세로로 447.5). 오른쪽 끝이 y 893, 왼쪽 끝이 1788 */
const XM_ROAD_A = 173.5;
const XM_ROAD_H = 895;
const XM_ROAD_Y0 = 893;
/** 길 끝이 옅어지는 구간(y, 불투명도) — 캡처의 길 가운데 선에서 읽은 값 */
const XM_FADE: [number, number][] = [
  [2108, 1],
  [2128, 0.9],
  [2152, 0.8],
  [2168, 0.7],
  [2184, 0.6],
  [2196, 0.5],
  [2208, 0.4],
  [2224, 0.3],
  [2240, 0.2],
  [2256, 0.1],
  [2316, 0.1],
  [2324, 0],
];
/** 길가 그림의 가운데 x: 길이 오른쪽으로 굽은 곳에서는 왼쪽(265), 왼쪽으로 굽은 곳에서는 오른쪽(813). 세로 가운데는 굽이의 끝 */
const XM_DECO_X = { left: 265, right: 813 } as const;
/** 그림이 서 있는 바닥 줄(바닥 그늘의 아래 끝)이 굽이의 끝보다 아래에 있는 거리 — 캡처의 두 그림: 왼쪽 y 667 ~ 1118(굽이 893), 오른쪽 1655 ~ 1923(굽이 1788).
    우리 그림은 높이가 저마다 달라서 가운데가 아니라 이 바닥 줄에 맞춰 세운다 */
const XM_DECO_FOOT = { left: 225, right: 135 } as const;

/** 끝에서 k 번째 동전(0 = 마지막)의 가운데 x · 테 위 끝 y */
function xmCoinAt(k: number): { x: number; y: number } {
  return { x: XM_COIN_X[k % 8], y: XM_COIN_Y[k % 8] - Math.floor(k / 8) * XM_WAVE };
}
/** j 번째 굽이 끝(0 = y 893 의 오른쪽 끝, 1 = y 1788 의 왼쪽 끝, 음수는 그 위) */
function xmBend(j: number): { x: number; y: number; right: boolean } {
  const right = j % 2 === 0;
  return { x: 540 + (right ? XM_ROAD_A : -XM_ROAD_A), y: XM_ROAD_Y0 + XM_ROAD_H * j, right };
}
const px = (v: number) => `${(v / 3).toFixed(3)}px`;
/** 지도를 떠날 때의 스크롤 자리. 뒤로 돌아오면 그 자리로 되돌린다 — 지도는 자료가 온 뒤에야 길어지므로 PageHost 의 복원(화면이 바뀌는 순간)은 닿지 않는다.
    그사이 배울 차례(first)가 바뀌었으면 쓰지 않는다(학습하고 돌아온 경우에는 새 차례의 동전으로 간다) */
let xmLeft: { cid: string; first: number; y: number } | null = null;

/** 표현 학습 메인: 코스 지도 */
export default function ExprHome() {
  const nav = useNavigate();
  const s = useSettings();
  const courses = useLiveQuery(() => db.ecourses.orderBy('order').toArray(), []);
  const cid = s?.exprCourse ?? courses?.[0]?.id ?? '';
  const course = courses?.find((c) => c.id === cid);
  const goal = s?.exprGoal ?? 15;
  const data = useLiveQuery(async () => {
    const patterns = await db.epatterns.where('course').equals(cid).sortBy('order');
    const seen = new Set((await db.mcards.where('mode').equals('expr').toArray()).map((c) => c.itemId));
    const items = await db.eitems.where('course').equals(cid).toArray();
    const done = patterns.map((p) => {
      const its = items.filter((i) => i.pkey === p.key);
      return its.length > 0 && its.every((i) => seen.has(i.id));
    });
    const daily = await db.daily.toArray();
    const today = modeSolved(daily.find((d) => d.date === studyDateOf())?.byMode?.expr);
    // 머리줄의 두 수 = 학습 통계 > 학습별 > 표현 의 '표현 트로피' · '총 학습 문제' (lib/stats.ts 의 modeTotals — 그 화면과 같은 셈)
    const totals = modeTotals(daily, await getImported(), 'expr', goal);
    return { patterns, done, trophies: totals.trophies, solvedAll: totals.questions, today };
  }, [cid, goal]);

  const nodes = data?.patterns ?? [];
  const n = nodes.length;
  const firstOpen = data ? data.done.findIndex((d) => !d) : -1;
  const theme: DecoTheme = course?.icon === 'plane' ? 'travel' : 'daily';
  const nextRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const loaded = !!data && n > 0;
  const navType = useNavigationType();
  // 들어오면 지금 배울 동전이 가운데에 오게, 다 끝낸 코스는 맨 아래(FINISH)까지 내린다(아래 단추는 화면에 붙어 있어 기준으로 쓸 수 없다 → 지도의 아래 끝).
  // 뒤로 돌아온 경우(동전을 눌러 표현 사전을 보고 온 것)에는 떠날 때의 자리로
  useEffect(() => {
    if (!loaded) return;
    const kept = navType === 'POP' && xmLeft && xmLeft.cid === cid && xmLeft.first === firstOpen ? xmLeft.y : null;
    if (kept != null) window.scrollTo(0, kept);
    else if (firstOpen >= 0) nextRef.current?.scrollIntoView({ block: 'center' });
    else endRef.current?.scrollIntoView({ block: 'end' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, firstOpen, cid]);
  // 떠날 때의 자리를 적어 둔다(레이아웃 효과의 뒷정리는 PageHost 가 스크롤을 0 으로 돌리기 전에 돈다)
  useLayoutEffect(() => {
    if (!loaded) return;
    return () => {
      xmLeft = { cid, first: firstOpen, y: window.scrollY };
    };
  }, [loaded, firstOpen, cid]);
  useStatusBarColor('#25292b', true);

  // 지도의 높이(기기 px): 첫 동전 위로 XM_TOP. 길은 첫 동전의 가운데에서 시작한다(잘린 끝은 동전에 가린다)
  const first = xmCoinAt(Math.max(0, n - 1));
  const mapH = XM_TOP + XM_END - first.y;
  const mapTop = XM_END - mapH;
  const roadTop = first.y + 79;
  const jMin = Math.floor((roadTop - XM_ROAD_Y0) / XM_ROAD_H);
  let road = '';
  for (let j = jMin; j <= 2; j++) {
    const b = xmBend(j);
    if (j === jMin) road = `M${b.x} ${b.y}`;
    else {
      const a = xmBend(j - 1);
      road += `C${a.x} ${a.y + XM_ROAD_H / 2} ${b.x} ${b.y - XM_ROAD_H / 2} ${b.x} ${b.y}`;
    }
  }
  // 길가의 그림: 굽이 끝마다 하나(끝에서부터 번갈아 오른쪽 · 왼쪽 자리), 첫 동전보다 아래에 있는 굽이에만
  const decos: { j: number; side: DecoSide; n: number; x: number; y: number }[] = [];
  for (let j = 1; xmBend(j).y > roadTop + 120; j--) {
    const b = xmBend(j);
    const side: DecoSide = b.right ? 'left' : 'right';
    decos.push({ j, side, n: Math.floor((1 - j) / 2), x: XM_DECO_X[side], y: b.y });
  }
  const todayDone = (data?.today ?? 0) >= goal;

  return (
    <div className="xmap">
      <header className="xm-head">
        <button className="xm-back" onClick={() => nav(-1)}>
          <XmBack />
          <span className="xm-title">표현 학습</span>
          <span className="xm-beta">beta</span>
        </button>
        <span className="xm-stats">
          <XmIcon name="trophy" className="xm-st-trophy" />
          <span className="xm-st-n">{data?.trophies ?? ''}</span>
          <XmIcon name="star" className="xm-st-star" />
          <span className="xm-st-n">{data?.solvedAll ?? ''}</span>
        </span>
      </header>
      <div className="xm-tools">
        <button className="xm-pill" onClick={() => nav('/expr/courses')}>
          <span className="xm-pill-t">{course?.title ?? '코스 선택'}</span>
          <span className="xm-caret">
            <XmCaret />
          </span>
        </button>
        <button className="xm-note" onClick={() => nav('/expr/notebook')} aria-label="일별 학습 문장">
          <XmIcon name="note" />
        </button>
      </div>
      <div className="xm-map" ref={endRef} style={{ height: px(mapH) }}>
        {loaded && (
          <>
            <svg className="xm-road" width="360" height={(mapH / 3).toFixed(3)} viewBox={`0 ${mapTop} 1080 ${mapH}`} aria-hidden="true">
              <defs>
                <linearGradient id="xm-road-fade" gradientUnits="userSpaceOnUse" x1="0" y1={XM_FADE[0][0]} x2="0" y2={XM_FADE[XM_FADE.length - 1][0]}>
                  {XM_FADE.map(([y, o]) => (
                    <stop key={y} offset={(y - XM_FADE[0][0]) / (XM_FADE[XM_FADE.length - 1][0] - XM_FADE[0][0])} stopColor="#232529" stopOpacity={o} />
                  ))}
                </linearGradient>
                <clipPath id="xm-road-clip">
                  <rect x="0" y={roadTop} width="1080" height={XM_END - roadTop} />
                </clipPath>
              </defs>
              <path d={road} fill="none" stroke="url(#xm-road-fade)" strokeWidth="80" clipPath="url(#xm-road-clip)" />
            </svg>
            {decos.map((d) => {
              const sz = decoSize(theme, d.side, d.n);
              return (
                <span key={d.j} className="xm-deco" style={{ left: `${(d.x / 3 - sz.w / 2).toFixed(3)}px`, bottom: `${((XM_END - d.y - XM_DECO_FOOT[d.side]) / 3).toFixed(3)}px` }}>
                  <XmDeco theme={theme} side={d.side} n={d.n} />
                </span>
              );
            })}
            {nodes.map((p, i) => {
              const c = xmCoinAt(n - 1 - i);
              const state: CoinState = data?.done[i] ? 'done' : i === firstOpen ? 'now' : 'lock';
              return (
                <button
                  key={p.key}
                  ref={i === firstOpen ? nextRef : undefined}
                  className={`xm-coin ${state}`}
                  style={{ left: px(c.x - 86), bottom: px(XM_END - (c.y - 1 + 183)), zIndex: i === firstOpen ? 2 : undefined }}
                  onClick={() => nav(`/expr-dict/${encodeURIComponent(p.key)}`)}
                  aria-label={p.ko}
                >
                  <XmCoin state={state} />
                  {i === firstOpen && (
                    <span className="xm-label">
                      <span className="xm-label-t">{p.ko}</span>
                    </span>
                  )}
                </button>
              );
            })}
            <span className="xm-finish">
              <XmFinish />
            </span>
          </>
        )}
      </div>
      <div className="xm-start">
        <button className="xm-go" onClick={() => nav(todayDone ? `/expr/quiz?target=${(data?.today ?? 0) + 15}` : '/expr/quiz')}>
          <XmIcon name="book" className="xm-go-ic" />
          <span className="xm-go-t">오늘의 학습</span>
        </button>
      </div>
    </div>
  );
}

/** 코스 선택 */
export function ExprCourses() {
  const nav = useNavigate();
  const s = useSettings();
  const courses = useLiveQuery(() => db.ecourses.orderBy('order').toArray(), []);
  const prog = useLiveQuery(() => courseProgress(), []);
  const cur = s?.exprCourse ?? courses?.[0]?.id;
  const card = (c: NonNullable<typeof courses>[number], sel: boolean) => {
    const p = prog?.get(c.id) ?? { done: 0, total: 1 };
    const pct = Math.round((p.done / Math.max(1, p.total)) * 100);
    return (
      <button
        key={c.id + (sel ? '-cur' : '')}
        className={`course-card ${sel ? 'sel' : ''}`}
        onClick={() => {
          void saveSettings({ exprCourse: c.id });
          nav('/expr', { replace: true });
        }}
      >
        <span className="course-icon">
          <Icon name={c.icon === 'plane' ? 'plane' : 'cup'} size={24} />
        </span>
        <span className="course-main">
          <b>{c.title}</b>
          <span className="course-bar">
            <i style={{ width: `${pct}%` }} />
          </span>
        </span>
        <span className="course-side">
          <span className="course-stars">
            {[1, 2, 3].map((n) => (
              <Icon key={n} name="star" size={14} className={n <= c.stars ? 'ic-gold' : 'muted-ic'} />
            ))}
          </span>
          <span className="course-pct">{pct}%</span>
        </span>
      </button>
    );
  };
  return (
    <div className="vs-page course-page">
      <header className="vs-head">
        <button className="vs-back" onClick={() => nav(-1)}>
          <Icon name="back" size={22} />
        </button>
        <sup className="beta pill">beta</sup>
      </header>
      <p className="course-title">
        학습할 <em>카테고리</em>를 선택해 주세요
      </p>
      <p className="course-sub">코스는 언제든지 바꿀 수 있어요</p>
      {courses && cur && (
        <section className="course-now">
          <p>▪ 현재 학습 중인 코스</p>
          {courses.filter((c) => c.id === cur).map((c) => card(c, false))}
        </section>
      )}
      <h3 className="menu-title">전체 코스</h3>
      <div className="course-list">{(courses ?? []).map((c) => card(c, c.id === cur))}</div>
    </div>
  );
}

/** 일별 학습 문장 */
export function ExprNotebook() {
  const nav = useNavigate();
  const [date, setDate] = useState(studyDateOf());
  const [koFirst, setKoFirst] = useState(true);
  const [showLog, setShowLog] = useState(false);
  const [wrongOnly, setWrongOnly] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const rows = useLiveQuery(async () => {
    const reviews = await db.reviews.where('studyDate').equals(date).filter((r) => r.studyMode === 'expr').toArray();
    const ids = [...new Set(reviews.map((r) => r.wordId))];
    const items = (await db.eitems.bulkGet(ids)).filter((x): x is NonNullable<typeof x> => !!x);
    return items.map((it) => ({ it, r: reviews.filter((r) => r.wordId === it.id) })).filter((x) => !wrongOnly || x.r.some((r) => !r.firstTry));
  }, [date, wrongOnly]);
  const today = studyDateOf();
  const label = date === today ? '오늘' : date === shiftDate(today, -1) ? '어제' : date.slice(5).replace('-', '.');

  return (
    <div className="vs-page">
      <header className="vs-head">
        <button className="vs-back" onClick={() => nav(-1)}>
          <Icon name="back" size={22} /> 일별 학습 문장
        </button>
        <label className="vs-help">
          학습 기록
          <input type="checkbox" checked={showLog} onChange={(e) => setShowLog(e.target.checked)} />
          <span className="toggle" />
        </label>
      </header>
      <div className="nb-filters">
        <button className="chip-btn" onClick={() => setKoFirst((v) => !v)}>
          {koFirst ? '뜻 먼저 보기' : '영어 먼저 보기'}
          <i className="chip-tri" />
        </button>
        <button className="chip-btn" onClick={() => setWrongOnly((v) => !v)}>
          {wrongOnly ? '틀린 문장만 보기' : '모든 문장 보기'}
          <i className="chip-tri" />
        </button>
        <span className="nb-date">
          <button onClick={() => setDate((d) => shiftDate(d, -1))} aria-label="이전 날">
            ‹
          </button>
          <b>{label}</b>
          <button onClick={() => setDate((d) => (d < today ? shiftDate(d, 1) : d))} aria-label="다음 날">
            ›
          </button>
        </span>
      </div>
      {rows && rows.length === 0 && <p className="empty-note">표시할 문장이 없어요.</p>}
      <div className="nb-list">
        {(rows ?? []).map(({ it, r }) => {
          const shown = open.has(it.id);
          const en = it.en.replace('___', it.answer);
          return (
            <button
              key={it.id}
              className="sent-item nb-item"
              onClick={() =>
                setOpen((o) => {
                  const n = new Set(o);
                  if (n.has(it.id)) n.delete(it.id);
                  else n.add(it.id);
                  return n;
                })
              }
            >
              {koFirst ? (
                <>
                  <p className="sent-ko big">
                    <KoSentence ko={it.ko} />
                  </p>
                  {shown && <p className="sent-en">{en}</p>}
                </>
              ) : (
                <>
                  <p className="sent-en">{en}</p>
                  {shown && (
                    <p className="sent-ko">
                      <KoSentence ko={it.ko} />
                    </p>
                  )}
                </>
              )}
              {showLog && <p className="note left">{r.map((x) => (x.firstTry ? '한 번에 정답' : `오답 ${x.wrongAttempts}번`)).join(' · ')}</p>}
              <span
                className="nb-play"
                role="button"
                aria-label="듣기"
                onClick={(e) => {
                  e.stopPropagation();
                  speak(en);
                }}
              >
                <Icon name="speaker" size={18} />
              </span>
            </button>
          );
        })}
      </div>
      <div className="nb-foot">
        <button className="btn primary big" onClick={() => nav('/expr/quiz')} disabled={!rows?.length}>
          히스토리 학습 ({rows?.length ?? 0}개) <Icon name="chevron" size={16} />
        </button>
      </div>
      <Link to="/expr-dict" className="sr-only">
        표현 사전
      </Link>
    </div>
  );
}

/** 표현 사전: 목록 / 상세 */
export function ExprDict({ keyParam }: { keyParam?: string }) {
  const nav = useNavigate();
  const courses = useLiveQuery(() => db.ecourses.orderBy('order').toArray(), []);
  const patterns = useLiveQuery(() => db.epatterns.toArray(), []);
  const detail = useLiveQuery(async () => {
    if (!keyParam) return null;
    const p = await db.epatterns.get(keyParam);
    const items = await db.eitems.where('pkey').equals(keyParam).sortBy('order');
    return p ? { p, items } : null;
  }, [keyParam]);
  const [q, setQ] = useState('');

  if (keyParam) {
    const paras = (detail?.p.note ?? '').split(/\n+/).filter(Boolean);
    return (
      <div className="vs-page lesson-page xd-page">
        <button className="xd-close" onClick={() => nav(-1)} aria-label="닫기">
          <Icon name="close" size={22} />
        </button>
        {detail && (
          <article className="lesson xd">
            <h2 className="xd-title">{detail.p.en.replace(/~/g, '~')}</h2>
            <p className="xd-ko">{detail.p.ko}</p>
            <p className="lesson-cat xd-cat">{courses?.find((c) => c.id === detail.p.course)?.title}</p>
            <button className="xd-bubble" onClick={() => speak(detail.p.en.replace(/~/g, ''))}>
              <span className="xd-avatar">
                <Icon name="chat" size={22} />
              </span>
              <span className="xd-bubble-text">
                <b>{detail.p.en}</b>
                <small>{detail.p.ko}</small>
              </span>
            </button>
            <p className="xd-p lead">{detail.p.meaning}</p>
            {paras.map((t, i) => (
              <p key={i} className="xd-p">
                {t}
              </p>
            ))}
            <h3 className="lesson-h">예문</h3>
            {detail.items.map((it) => (
              <div key={it.id} className="lesson-ex">
                <span className="lesson-avatar">
                  <Icon name="chat" size={22} />
                </span>
                <button className="lesson-bubble" onClick={() => speak(it.en.replace('___', it.answer))}>
                  <span className="lesson-ko">{it.partner.en}</span>
                  <span className="lesson-en">
                    {it.en.split('___')[0]}
                    <em>{it.answer}</em>
                    {it.en.split('___')[1]}
                  </span>
                  <span className="lesson-ko">
                    <KoSentence ko={it.ko} />
                  </span>
                </button>
              </div>
            ))}
          </article>
        )}
      </div>
    );
  }

  const term = q.trim().toLowerCase();
  return (
    <div className="vs-page dict-page">
      <header className="vs-head">
        <button className="vs-back" onClick={() => nav(-1)}>
          <Icon name="back" size={22} /> 표현 사전
        </button>
      </header>
      {(courses ?? []).map((c) => {
        const list = (patterns ?? []).filter((p) => p.course === c.id && (!term || p.ko.includes(term) || p.en.toLowerCase().includes(term))).sort((a, b) => a.order - b.order);
        if (!list.length) return null;
        return (
          <section key={c.id} className="vs-sec">
            <h3>{c.title}</h3>
            {list.map((p) => (
              <Link key={p.key} to={`/expr-dict/${encodeURIComponent(p.key)}`} className="al-row">
                <span className="al-label">
                  {p.ko}
                  <small className="muted"> {p.en}</small>
                </span>
                <Icon name="chevron" size={16} className="muted-ic" />
              </Link>
            ))}
          </section>
        );
      })}
      <form className="dict-searchbar" onSubmit={(e) => e.preventDefault()}>
        <input placeholder="표현을 검색해 주세요." value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit">확인</button>
      </form>
    </div>
  );
}
