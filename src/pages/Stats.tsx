import { BellGlyph, MenuGlyph } from '../components/HeadGlyphs';
import { StClock, StPencil } from '../components/StatsIcons';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { db } from '../db';
import { getSettings, useSettings } from '../lib/settings';
import { useCachedQuery, useKeptQuery } from '../lib/liveCache';
import { useStatusBarColor } from '../lib/statusBar';
import { getImported } from '../lib/imported';
import { accParts, dayAmount, dayTime, dayTotal, goalMet, heatLevels, reviewAccuracy } from '../lib/stats';
import { WEEKDAYS_KO, dayOfWeek, formatClock, shiftDate, studyDateOf } from '../lib/time';
import type { DailyRow, ImportedProgress, StudyMode, ReviewRow } from '../types';
import VocabTab from './StatsVocab';

type Tab = 'period' | 'study' | 'vocab';

export default function Stats() {
  const settings = useSettings();
  // 말해보카: 학습 통계는 머리띠(#202122)가 상태 표시줄까지 이어진다 (다크 모드 실측)
  useStatusBarColor(document.documentElement.dataset.theme === 'dark' ? '#202122' : null, true);
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'period';
  const setTab = (t: Tab) => setParams(t === 'period' ? {} : { tab: t }, { replace: true });
  // 탭을 오갈 때 빈 프레임이 보이지 않게: 하루 기록은 계속 들고 있고 나머지는 지난번 값을 먼저 쓴다
  const daily = useKeptQuery('daily', () => db.daily.toArray());
  const acc = useCachedQuery('acc:all', () => reviewAccuracy(), []);
  const imp = useCachedQuery('imported', () => getImported(), []);
  if (!settings || !daily) return <div className="screen" />;

  const byDate = new Map(daily.map((d) => [d.date, d]));
  const today = studyDateOf();

  return (
    <div className="screen stats">
      <div className="stats-top">
        <header className="home-head">
          <button className="head-menu" onClick={() => nav('/settings')} aria-label="설정 메뉴">
            <MenuGlyph />
            <span>{settings.nickname}</span>
          </button>
          <button className="head-bell" onClick={() => nav('/inbox')} aria-label="알림함">
            <BellGlyph />
          </button>
        </header>
        <nav className="stats-tabs">
          {(
            [
              ['period', '기간별'],
              ['study', '학습별'],
              ['vocab', '어휘력'],
            ] as [Tab, string][]
          ).map(([k, label]) => (
            <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
              {label}
            </button>
          ))}
        </nav>
      </div>
      {tab === 'period' && <PeriodTab byDate={byDate} daily={daily} today={today} acc={acc ?? null} />}
      {tab === 'study' && (
        <StudyModes daily={daily} today={today} imp={imp ?? null} goals={{ vocab: settings.dailyGoal, grammar: settings.grammarGoal, expr: settings.exprGoal, talk: settings.talkGoal, listening: settings.listeningGoal }} />
      )}
      {tab === 'vocab' && <VocabTab level={settings.level ?? 10} imp={imp ?? null} />}
    </div>
  );
}

/* ---------------- 기간별 ---------------- */

function PeriodTab({ byDate, daily, today, acc }: { byDate: Map<string, DailyRow>; daily: DailyRow[]; today: string; acc: number | null }) {
  const t = byDate.get(today);
  const modeAcc = useLiveQuery(async () => ({
    grammar: await reviewAccuracy(7, new Date(), 'grammar'),
    expr: await reviewAccuracy(7, new Date(), 'expr'),
    talk: await reviewAccuracy(7, new Date(), 'talk'),
    listening: null,
  }), []);
  const listenBest = useLiveQuery(async () => ((await db.kv.get('listeningBest'))?.value as number | undefined) ?? (await getSettings()).listeningLevel ?? undefined, []);
  const reviews = t?.reviews ?? 0;
  const fresh = t?.newWords ?? 0;
  const dow = dayOfWeek(today);
  const sameDow = daily.filter((d) => dayOfWeek(d.date) === dow && dayTotal(d) > 0);
  const avgMin = sameDow.length ? Math.round(sameDow.reduce((s, d) => s + dayTime(d), 0) / sameDow.length / 60000) : 0;
  const avgQ = sameDow.length ? Math.round(sameDow.reduce((s, d) => s + dayTotal(d), 0) / sameDow.length) : 0;
  const others = (['grammar', 'expr', 'talk', 'listening'] as const).filter((m) => (t?.byMode?.[m]?.total ?? 0) > 0);

  return (
    <>
      <h2 className="stats-h2">오늘의 학습 정보</h2>
      <div className="tile-row">
        <div className="s-tile">
          <span className="s-tile-icon clock">
            <StClock />
          </span>
          <div>
            <span>총 학습 시간</span>
            <b>{formatClock(dayTime(t))}</b>
          </div>
        </div>
        <div className="s-tile">
          <span className="s-tile-icon pencil">
            <StPencil />
          </span>
          <div>
            <span>총 학습 문제</span>
            <b>{dayTotal(t)}</b>
          </div>
        </div>
      </div>
      <div className="s-card mode-list">
        {(['vocab', ...others] as const).map((m) => {
          const md = m === 'vocab' ? { newItems: fresh, reviews, total: t?.total ?? 0 } : t!.byMode![m]!;
          const sm = Math.max(1, md.newItems + md.reviews);
          const accText = m === 'vocab' ? acc : m === 'listening' ? null : modeAcc?.[m];
          return (
            <div key={m} className={`mode-sum m-${m}`}>
              <span className="ms-icon">
                <Icon name={m === 'vocab' ? 'bookPerson' : MODE_ICON[m]} size={18} />
              </span>
              <div className="ms-body">
                <div className="ms-head">
                  <b>{SMODE_LABEL[m]}</b>
                  <span className="ms-acc">
                    {m === 'listening' ? (
                      <>
                        <Icon name="trophy" size={11} /> 최고 레벨 {listenBest ?? '-'}
                      </>
                    ) : (
                      <>
                        <svg className="st-badge" width="9.33" height="9.33" viewBox="0 0 10 10" aria-hidden="true">
                          <circle cx="5" cy="5" r="5" fill="currentColor" />
                          <path d="M2.9 5.2l1.5 1.5 2.9-3.3" fill="none" stroke="#242629" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        복습 정답률 {accText == null ? '-' : `${Math.round(accText * 100)}%`}
                      </>
                    )}
                    <svg className="st-chev" width="5.33" height="9.33" viewBox="0 0 5.33 9.33" aria-hidden="true">
                      <path d="M.8.8l3.7 3.87L.8 8.53" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
                <div className="ms-bar">
                  <span className="new" style={{ width: `${(md.newItems / sm) * 100}%` }} />
                  <span className="rev" style={{ width: `${(md.reviews / sm) * 100}%` }} />
                </div>
                <p className="ms-legend">
                  {m === 'talk' ? '일반 문제' : '새 문제'} <b className="y">{md.newItems || '-'}</b> 복습 문제 <b className="b">{md.reviews || '-'}</b>
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="s-card habit">
        <span className="habit-icon">
          {/* 달력 아이콘 (직접 그림): 27 x 24.33 CSS px */}
          <svg width="27" height="24.33" viewBox="0 0 27 24.33" aria-hidden="true">
            <rect x="0" y="3.5" width="27" height="20.83" rx="3.4" fill="#5f5d80" />
            <path d="M0 6.9A3.4 3.4 0 0 1 3.4 3.5h20.2A3.4 3.4 0 0 1 27 6.9v3.4H0z" fill="#8a86b7" />
            <rect x="5.4" y="0" width="2.7" height="6.6" rx="1.35" fill="#b6b1e8" />
            <rect x="18.9" y="0" width="2.7" height="6.6" rx="1.35" fill="#b6b1e8" />
            <path d="M8.4 16l3.4 3.2 6.8-6.7" fill="none" stroke="#cdc7f6" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div>
          <b>보통 {WEEKDAYS_KO[dow]}요일에는?</b>
          <p>
            {sameDow.length ? (
              <>
                평균 <em>{avgMin}분</em> 동안 <em>{avgQ}문제</em>를 학습해요.
              </>
            ) : (
              '아직 이 요일의 학습 기록이 없어요.'
            )}
          </p>
        </div>
      </div>

      <div className="stats-sep" />
      <h2 className="stats-h2">기간별 학습 정보</h2>
      <Heatmap byDate={byDate} today={today} />
      <TimeChart byDate={byDate} today={today} />
      <AmountChart byDate={byDate} today={today} />
    </>
  );
}

function Heatmap({ byDate, today }: { byDate: Map<string, DailyRow>; today: string }) {
  // 말해보카(2026-11-28 실측): '최근' = 오늘까지 365일, ◀ 로 넘기면 해마다(1월 1일 ~ 12월 31일, 남은 날은 빈 칸).
  // 열은 월요일에서 시작해 일요일로 끝나고(첫 열 · 끝 열은 모자랄 수 있다), 앞의 27열과 나머지로 두 블록.
  // 단계는 그 페이지에서 학습한 날을 문제 수 순으로 세워 넷으로 나눈 것(heatLevels).
  const [page, setPage] = useState<number | 'recent'>('recent');
  const thisYear = Number(today.slice(0, 4));
  const firstYear = Math.min(thisYear, Number(([...byDate.keys()].sort()[0] ?? today).slice(0, 4)));
  const pages: (number | 'recent')[] = ['recent', ...Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i)];
  const idx = pages.indexOf(page);
  const from = page === 'recent' ? shiftDate(today, -364) : `${page}-01-01`;
  const to = page === 'recent' ? today : `${page}-12-31`;
  const amounts = new Map<string, number>();
  for (let d = from; d <= to && d <= today; d = shiftDate(d, 1)) {
    const n = dayAmount(byDate.get(d));
    if (n > 0) amounts.set(d, n);
  }
  const lv = heatLevels(amounts);
  const cols: (string | null)[][] = [];
  for (let c = shiftDate(from, -((dayOfWeek(from) + 6) % 7)); c <= to; c = shiftDate(c, 7)) {
    cols.push(
      Array.from({ length: 7 }, (_, r) => {
        const d = shiftDate(c, r);
        return d >= from && d <= to ? d : null;
      }),
    );
  }
  const blocks = [cols.slice(0, 27), cols.slice(27)];
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const DAYS = ['월', '화', '수', '목', '금', '토', '일'];
  return (
    <div className="s-card heat">
      <div className="heat-head">
        <b>연간 학습</b>
        <span className="heat-pager">
          <button className={idx < pages.length - 1 ? '' : 'off'} onClick={() => idx < pages.length - 1 && setPage(pages[idx + 1])} aria-label="이전 해">
            <svg className="st-tri" width="5.33" height="8.67" viewBox="0 0 6 9.33" aria-hidden="true">
              <path d="M6 0v9.33L0 4.67z" fill="currentColor" />
            </svg>
          </button>
          <b lang={page === 'recent' ? undefined : 'en'}>{page === 'recent' ? '최근' : page}</b>
          <button className={idx > 0 ? '' : 'off'} onClick={() => idx > 0 && setPage(pages[idx - 1])} aria-label="다음 해">
            <svg className="st-tri" width="5.33" height="8.67" viewBox="0 0 6 9.33" aria-hidden="true">
              <path d="M0 0v9.33l6-4.66z" fill="currentColor" />
            </svg>
          </button>
        </span>
      </div>
      <div className="heat-legend">
        <span className="less">Less</span>
        <i className="hc l0" />
        <i className="hc l1" />
        <i className="hc l2" />
        <i className="hc l3" />
        <i className="hc l4" />
        <span className="more">More</span>
      </div>
      {blocks.map((weeks, bi) => (
        <div key={bi} className="heat-block">
          <div className="heat-days">
            {DAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="heat-months">
            {weeks.map((wk, i) => {
              const first = wk.find((d) => d?.endsWith('-01'));
              return <span key={i}>{first ? MONTHS[Number(first.slice(5, 7)) - 1] : ''}</span>;
            })}
          </div>
          <div className="heat-grid">
            {weeks.map((wk, i) => (
              <div key={i} className="heat-col">
                {wk.map((d, r) => (
                  <i key={r} className={`hc l${d ? (lv.get(d) ?? 0) : 'x'}`} />
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

type Range = 'week' | 'month' | 'year' | 'all';
const RANGES: [Range, string][] = [
  ['week', '주'],
  ['month', '월'],
  ['year', '년'],
  ['all', '전체'],
];

/** 기간별 묶음: 주·월은 하루 단위, 년·전체는 달 단위 */
function periodKeys(range: Range, today: string, byDate: Map<string, DailyRow>): { label: string; dates: string[] }[] {
  if (range === 'week' || range === 'month') {
    const n = range === 'week' ? 7 : 30;
    return Array.from({ length: n }, (_, i) => {
      const d = shiftDate(today, i - (n - 1));
      return { label: d, dates: [d] };
    });
  }
  // 말해보카(2026-11-28 말풍선 실측): '년' = 이번 주까지 53주(월~일, 첫 주 2025.11.24), '전체' = 처음 학습한 때까지 2주씩(끝 묶음은 지난주 + 이번 주, 첫 묶음 2023.11.20 ~ 12.03).
  // 전체가 늘 2주씩인지는 이 계정(3년, 79묶음) 하나로만 봤다.
  const monday = shiftDate(today, -((dayOfWeek(today) + 6) % 7));
  const run = (start: string, n: number) => ({ label: start, dates: Array.from({ length: n }, (_, k) => shiftDate(start, k)) });
  if (range === 'year') return Array.from({ length: 53 }, (_, i) => run(shiftDate(monday, (i - 52) * 7), 7));
  const first = [...byDate.keys()].sort()[0] ?? today;
  const out: { label: string; dates: string[] }[] = [];
  for (let s = shiftDate(monday, -7); out.length < 400; s = shiftDate(s, -14)) {
    out.unshift(run(s, 14));
    if (s <= first) break;
  }
  return out;
}

const RANGE_UNIT: Record<Range, string> = { week: '최근 한 주, 하루', month: '최근 한 달, 하루', year: '최근 일 년, 하루', all: '지금까지, 하루' };

function RangeSeg({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  return (
    <div className="seg-full">
      {RANGES.map(([k, l]) => (
        <button key={k} className={value === k ? 'active' : ''} onClick={() => onChange(k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

function TimeChart({ byDate, today }: { byDate: Map<string, DailyRow>; today: string }) {
  const [range, setRange] = useState<Range>('week');
  const keys = periodKeys(range, today, byDate);
  const points = keys.map((p) => ({ label: p.label, ms: p.dates.reduce((s, d) => s + dayTime(byDate.get(d)), 0) }));
  // 하루 평균은 학습한 날로 나눈다 (말해보카 2026-11-28: 한 주 43분 44초 · 학습한 날 6일 → 7분 17초, 한 달 613문제 · 29일 → 21개)
  const active = keys.reduce((s, p) => s + p.dates.filter((d) => dayTime(byDate.get(d)) > 0).length, 0);
  const avg = points.reduce((s, p) => s + p.ms, 0) / Math.max(1, active);
  // 말해보카 실측: 그래프 상자 274 x 98.33 (CSS px), 세로 6칸·가로 4칸 격자, 첫·끝 점은 양쪽 테두리 위
  const W = 274;
  const H = 98.33;
  const max = Math.max(60_000, ...points.map((p) => p.ms));
  const xy = points.map((p, i) => [0.5 + (i * (W - 1)) / Math.max(1, points.length - 1), H - 0.5 - (p.ms / max) * (H - 10.5)] as const);
  const avgText = `${Math.floor(avg / 60000)}분 ${Math.round((avg % 60000) / 1000)}초`;

  return (
    <div className="s-card timechart">
      <RangeSeg value={range} onChange={setRange} />
      <b className="tc-title">학습 시간</b>
      <p className="tc-desc">
        {RANGE_UNIT[range]} 평균 학습 시간은 <em>{avgText}</em>예요.
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="tc-svg" preserveAspectRatio="none">
        {/* 바깥 테두리는 모서리가 둥글다(반지름 3.33, 플립 실측 2026-11-28) */}
        <rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={3.333} className="tc-grid" fill="none" />
        {[1, 2, 3, 4, 5].map((i) => (
          <line key={`v${i}`} x1={0.5 + (i * (W - 1)) / 6} x2={0.5 + (i * (W - 1)) / 6} y1={0} y2={H} className="tc-grid" />
        ))}
        {[1, 2, 3].map((j) => (
          <line key={`h${j}`} x1={0} x2={W} y1={0.5 + (j * (H - 1)) / 4} y2={0.5 + (j * (H - 1)) / 4} className="tc-grid" />
        ))}
        {xy.length > 1 && <polyline points={xy.map((p) => p.join(',')).join(' ')} className="tc-line" />}
      </svg>
      <div className="tc-range">
        <span>{points[0]?.label.replace(/-/g, '.')}</span>
        <span className="em">{today.replace(/-/g, '.')}</span>
      </div>
    </div>
  );
}

const AMOUNT_MODES: { key: SMode; label: string; color: string }[] = [
  // 2026-12 새단장 뒤의 색(홈의 '학습 정보' 막대와 같다)
  { key: 'vocab', label: '어휘', color: '#9a72ff' },
  { key: 'grammar', label: '문법', color: '#74cef1' },
  { key: 'expr', label: '표현', color: '#ea96f8' },
  { key: 'talk', label: '실전 회화', color: '#89cd92' },
  { key: 'listening', label: '리스닝', color: '#ea7e7b' },
];

/** 학습량: 기간별 문제 수 막대 (모드별 색으로 쌓음) */
function AmountChart({ byDate, today }: { byDate: Map<string, DailyRow>; today: string }) {
  const [range, setRange] = useState<Range>('week');
  const keys = periodKeys(range, today, byDate);
  const points = keys.map((p) => {
    const by = AMOUNT_MODES.map((m) => p.dates.reduce((s, d) => s + dayAmount(byDate.get(d), m.key), 0));
    return { label: p.label, by, total: by.reduce((s, n) => s + n, 0) };
  });
  const active = keys.reduce((s, p) => s + p.dates.filter((d) => dayAmount(byDate.get(d)) > 0).length, 0);
  const avg = Math.round(points.reduce((s, p) => s + p.total, 0) / Math.max(1, active));
  const max = Math.max(1, ...points.map((p) => p.total));
  const many = points.length > 7;
  // 막대 (플립 실측 2026-11-28, 그래프 폭 274.67 · 높이 103.33): 주 30.2(사이 10.67) · 월 5.17 · 년 2.5 · 전체(79묶음) 1.83, 양 끝 막대가 그래프의 양 끝에 닿는다.
  // 모드마다 따로 둥근 토막(위에서부터 어휘 · 문법 · 표현 · 회화 · 리스닝, 사이 1.5), 0 인 칸은 바닥의 회색 토막.
  // 2026-12 새단장: '주' 의 막대가 가늘어졌다 — 칸(30.2)의 가운데에 폭 9.67, 위아래 끝이 반원(가장 긴 막대 102.67). 월 · 년 · 전체는 새 화면을 보지 못해 그대로 둔다.
  const week = range === 'week';
  const barW = week ? 9.667 : range === 'month' ? 5.167 : range === 'year' ? 2.5 : Math.max(1.833, Math.min(5.167, (274.67 / points.length) * 0.527));
  const GAP = 1.5;
  const segMin = week ? barW : barW * 1.15;
  const stubH = week ? barW : Math.max(1.333, Math.min(8, barW * 0.62));
  const xLabel = (label: string) => (label === today ? '오늘' : range === 'week' ? WEEKDAYS_KO[dayOfWeek(label)] : '');

  return (
    <div className="s-card amount">
      <RangeSeg value={range} onChange={setRange} />
      <b className="tc-title">학습량</b>
      <p className="tc-desc">
        {RANGE_UNIT[range]} 평균 <em>{avg}개</em>의 문제를 풀었어요.
      </p>
      <ul className="am-legend">
        {AMOUNT_MODES.map((m) => (
          <li key={m.key}>
            <i style={{ background: m.color }} />
            {m.label}
          </li>
        ))}
      </ul>
      <div className={`am-bars ${many ? 'many' : ''} ${week ? 'week' : ''}`} style={{ '--bw': `${barW}px`, '--br': `${week ? barW / 2 : Math.min(1.667, barW / 2)}px` } as React.CSSProperties}>
        {points.map((p) => {
          const segs = p.by.filter((n) => n > 0).length;
          return (
            <div key={p.label} className="am-col">
              {p.total > 0 ? (
                <div className="am-bar" style={{ height: `min(100%, calc(${(p.total / max) * 100}% + ${(segs - 1) * GAP}px))`, gap: GAP }}>
                  {p.by.map((n, i) => (n > 0 ? <span key={AMOUNT_MODES[i].key} style={{ flex: `${n} 1 0`, minHeight: Math.min(segMin, 103.33 / segs), background: AMOUNT_MODES[i].color }} /> : null))}
                </div>
              ) : (
                <div className="am-bar zero" style={{ height: stubH }} />
              )}
            </div>
          );
        })}
      </div>
      {many ? (
        <div className="tc-range am-range">
          <span>{points[0]?.label.replace(/-/g, '.')}</span>
          <span className="em">{today.replace(/-/g, '.')}</span>
        </div>
      ) : (
        <div className="am-x">
          {points.map((p) => (
            <span key={p.label} className={p.label === today ? 'today' : ''}>
              {xLabel(p.label)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- 학습별 ---------------- */

type SMode = Exclude<StudyMode, 'pairs'>;
const SMODE_LABEL: Record<SMode, string> = { vocab: '어휘', grammar: '문법', expr: '표현', talk: '실전 회화', listening: '리스닝' };
const MODE_ICON = { grammar: 'gbook', expr: 'chat', talk: 'talk', listening: 'headphones' } as const;

/** 어휘 외 모드의 하루 기록을 어휘와 같은 모양으로 */
function viewOf(d: DailyRow, mode: SMode, goal: number): DailyRow {
  if (mode === 'vocab') return d;
  const m = d.byMode?.[mode];
  return { date: d.date, total: m?.total ?? 0, solved: m?.solved, newWords: m?.newItems ?? 0, reviews: m?.reviews ?? 0, correct: m?.correct ?? 0, rvCorrect: m?.rvCorrect, timeMs: m?.timeMs ?? 0, knownNew: 0, goal };
}

function StudyModes({ daily, today, goals, imp }: { daily: DailyRow[]; today: string; goals: Record<SMode, number>; imp: ImportedProgress | null }) {
  const [mode, setMode] = useState<SMode>('vocab');
  const rows = daily.map((d) => viewOf(d, mode, goals[mode]));
  const byDate = new Map(rows.map((d) => [d.date, d]));
  // 누적(트로피 · 문제 · 시간)은 말해보카의 수를 그대로 쓴다: 그 앱의 누적 − 하루 기록으로 옮겨 온 몫 = 하루 기록에 없는 나머지
  const st = imp?.stats?.[mode];
  const moved = daily.filter((d) => d.imp).map((d) => viewOf(d.imp as DailyRow, mode, goals[mode]));
  const extra = st && {
    trophies: (st.trophies ?? 0) - moved.filter((d) => goalMet(d, goals[mode])).length,
    questions: (st.questions ?? 0) - moved.reduce((s, d) => s + d.total, 0),
    timeMs: (st.timeMs ?? 0) - moved.reduce((s, d) => s + d.timeMs, 0),
  };
  return (
    <>
      {/* 머리띠에 이어지는 회색 띠 안의 글자 칩 (고른 칩만 어두운 둥근 네모) */}
      <div className="sm-band">
        {(Object.keys(SMODE_LABEL) as SMode[]).map((m) => (
          <button key={m} className={mode === m ? 'active' : ''} onClick={() => setMode(m)}>
            {SMODE_LABEL[m]}
          </button>
        ))}
      </div>
      <StudyTab key={mode} mode={mode} byDate={byDate} daily={rows} today={today} goal={goals[mode]} extra={extra} />
    </>
  );
}

type ResultKey = 'perfect' | 'second' | 'good' | 'nice';

function StudyTab({ mode, byDate, daily, today, goal, extra }: { mode: SMode; byDate: Map<string, DailyRow>; daily: DailyRow[]; today: string; goal: number; extra?: { trophies?: number; questions?: number; timeMs?: number } }) {
  const label = SMODE_LABEL[mode];
  const unit = mode === 'vocab' ? '단어' : mode === 'expr' ? '표현' : '문장';
  const [offset, setOffset] = useState(0);
  const trophies = Math.max(0, daily.filter((d) => d.total > 0 && goalMet(d, goal)).length + (extra?.trophies ?? 0));
  const totalQ = Math.max(0, daily.reduce((s, d) => s + d.total, 0) + (extra?.questions ?? 0));
  const totalTime = Math.max(0, daily.reduce((s, d) => s + d.timeMs, 0) + (extra?.timeMs ?? 0));
  const end = shiftDate(today, -offset * 7);
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(end, i - 6));
  const rows = days.map((d) => byDate.get(d));
  const max = Math.max(5, ...rows.map((r) => r?.total ?? 0));
  const tot = (k: 'newWords' | 'reviews' | 'knownNew') => rows.reduce((s, r) => s + (r?.[k] ?? 0), 0);
  const newLearned = Math.max(0, tot('newWords') - tot('knownNew'));
  const reviewRows = rows.filter((r): r is DailyRow => !!r && r.total > 0);
  const accDen = reviewRows.reduce((s, r) => s + accParts(r)[1], 0);
  const accAll = accDen ? Math.round((reviewRows.reduce((s, r) => s + accParts(r)[0], 0) / accDen) * 100) : null;
  /** 실전 회화·리스닝: 결과(Perfect/Excellent·Great/Good/Nice Try)별 막대 (말해보카) */
  const resultMode = mode === 'talk' || mode === 'listening';
  const resStat = useLiveQuery(async () => {
    if (!resultMode) return null;
    const logs = await db.reviews.where('studyDate').between(days[0], days[6], true, true).filter((r) => r.studyMode === mode).toArray();
    const cls = (r: ReviewRow): ResultKey => (r.showedAnswer ? 'nice' : r.firstTry ? 'perfect' : mode === 'listening' ? (r.hints === 1 ? 'second' : 'good') : r.wrongAttempts === 0 ? 'second' : 'good');
    const byDay = new Map<string, Record<ResultKey, number>>();
    for (const r of logs) {
      const m = byDay.get(r.studyDate) ?? { perfect: 0, second: 0, good: 0, nice: 0 };
      m[cls(r)] += 1;
      byDay.set(r.studyDate, m);
    }
    return byDay;
  }, [mode, days[0]]);
  const listenBest = useLiveQuery(async () => (mode === 'listening' ? ((await db.kv.get('listeningBest'))?.value as number | undefined) : undefined), [mode]);
  const KEYS: ResultKey[] = ['perfect', 'second', 'good', 'nice'];
  const resTot = (k: ResultKey) => days.reduce((n, d) => n + (resStat?.get(d)?.[k] ?? 0), 0);
  const secondLabel = mode === 'listening' ? 'Great' : 'Excellent';
  const totalWeek = resultMode ? KEYS.reduce((n, k) => n + resTot(k), 0) : tot('newWords') + tot('reviews');
  const resMax = Math.max(5, ...days.map((d) => KEYS.reduce((n, k) => n + (resStat?.get(d)?.[k] ?? 0), 0)));

  // ---- 막대 그림 (플립 실측 2026-11-11): 막대 폭 30.67, 간격 40.67, 가장 긴 막대 103.33, 조각 사이 틈 1.67, 조각 모서리 4.67 ----
  const CW = 319.333;
  const BAR_W = 30.667;
  const PITCH = 40.667;
  const X0 = 22.333;
  const BASE = 119;
  const MAXH = 103.333;
  const GAP = 1.667;
  const cols = rows.map((r, i) => {
    let parts: { n: number; c: string }[];
    if (resultMode) {
      const m = resStat?.get(days[i]);
      parts = [
        { n: m?.nice ?? 0, c: 'var(--st-review)' },
        { n: m?.good ?? 0, c: 'var(--st-known)' },
        { n: m?.second ?? 0, c: 'var(--st-pink)' },
        { n: m?.perfect ?? 0, c: 'var(--st-new)' },
      ];
    } else {
      const known = r?.knownNew ?? 0;
      const fresh = Math.max(0, (r?.newWords ?? 0) - known);
      parts =
        mode === 'vocab'
          ? [
              { n: r?.reviews ?? 0, c: 'var(--st-review)' },
              { n: known, c: 'var(--st-known)' },
              { n: fresh, c: 'var(--st-new)' },
            ]
          : [
              { n: r?.reviews ?? 0, c: 'var(--st-review)' },
              { n: r?.newWords ?? 0, c: 'var(--st-new)' },
            ];
    }
    const live = parts.filter((p) => p.n > 0);
    const sum = live.reduce((s, p) => s + p.n, 0);
    const full = (sum / (resultMode ? resMax : max)) * MAXH;
    const usable = Math.max(0, full - GAP * (live.length - 1));
    let y = BASE;
    const segs = live.map((p) => {
      const h = Math.max(2, (p.n / sum) * usable);
      y -= h;
      const seg = { y, h, c: p.c };
      y -= GAP;
      return seg;
    });
    return { x: X0 + i * PITCH, segs };
  });
  // 복습 정답률 꺾은선: 100% 가 맨 위(-1.67), 1% 마다 1.9 아래
  const accPts = rows.map((r, i) => (r && accParts(r)[1] ? { x: X0 + i * PITCH + BAR_W / 2, y: -1.667 + (1 - accParts(r)[0] / accParts(r)[1]) * 190 } : null)).filter((p): p is { x: number; y: number } => !!p);

  return (
    <>
      <h2 className="sm-title">{label} 학습</h2>
      <div className="sm-card sm-kv">
        <div className="sm-row">
          <span className="sm-ic">
            <svg width="20" height="16" viewBox="0 0 19.333 16" aria-hidden="true">
              <path d="M3.300 0.200h12.733c0.300 0 0.500 0.230 0.480 0.530-0.300 4.900-2.300 8.300-5.250 9.330v1.800c0 1.000 0.900 1.740 2.200 2.500 0.500 0.300 0.330 1.440-0.300 1.440H6.170c-0.630 0-0.800-1.140-0.300-1.440 1.300-0.760 2.200-1.500 2.200-2.500v-1.800C5.120 9.030 3.120 5.630 2.820 0.730 2.800 0.430 3.000 0.200 3.300 0.200z" fill="#e6b05f" />
              <path d="M3.400 1.650H1.900c-0.700 0-1.100 0.500-1.050 1.200 0.250 2.900 1.950 4.850 4.550 5.650M15.933 1.650h1.500c0.700 0 1.100 0.500 1.050 1.200-0.250 2.900-1.950 4.850-4.550 5.650" fill="none" stroke="#e6b05f" strokeWidth="1.300" strokeLinecap="round" />
            </svg>
          </span>
          <span className="sm-label">{label} 트로피</span>
          <i className="sm-q">?</i>
          <b lang="en">{trophies.toLocaleString()}</b>
        </div>
        <div className="sm-row">
          <span className="sm-ic">
            <svg width="17.333" height="16.667" viewBox="0 0 17 16.333" aria-hidden="true">
              <path d="M8.500 1.600l1.950 4.100 4.450 0.600-3.250 3.100 0.800 4.450-3.950-2.150-3.950 2.150 0.800-4.450-3.250-3.100 4.450-0.600z" fill="#7fb4e2" stroke="#7fb4e2" strokeWidth="2.300" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="sm-label">총 학습 문제</span>
          <b lang="en">{totalQ.toLocaleString()}</b>
        </div>
      </div>
      <div className="sm-card sm-kv">
        <div className="sm-row">
          <span className="sm-ic">
            <svg width="15.333" height="15.333" viewBox="0 0 15.333 15.333" aria-hidden="true">
              <circle cx="7.667" cy="7.667" r="7.667" fill="#d987a7" />
              <path d="M7.667 3.700v4.300H4.500" fill="none" stroke="#242629" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="sm-label">오늘 학습 시간</span>
          <b lang="en">{formatClock(byDate.get(today)?.timeMs ?? 0)}</b>
        </div>
        <div className="sm-row">
          <span className="sm-ic">
            <svg width="19.667" height="15.333" viewBox="0 0 19.667 15.333" aria-hidden="true">
              <circle cx="12.000" cy="7.667" r="7.667" fill="#4f7fb0" />
              <circle cx="7.667" cy="7.667" r="7.667" fill="#7fb4e2" />
              <path d="M7.667 3.700v4.300h3.200" fill="none" stroke="#242629" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="sm-label">총 학습 시간</span>
          <b lang="en">{formatClock(totalTime)}</b>
        </div>
      </div>
      <div className="sm-card sm-week">
        <div className="sm-week-head">
          <b>학습 정보</b>
          <span className="sm-nav">
            <button onClick={() => setOffset((o) => o + 1)} aria-label="이전 주">
              <svg width="5.333" height="8.667" viewBox="0 0 5.333 8.667" aria-hidden="true">
                <path d="M5.333 0v8.667L0 4.333z" fill="currentColor" />
              </svg>
            </button>
            <span>7일</span>
            <button onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0} aria-label="다음 주">
              <svg width="5.333" height="8.667" viewBox="0 0 5.333 8.667" aria-hidden="true">
                <path d="M0 0v8.667l5.333-4.334z" fill="currentColor" />
              </svg>
            </button>
          </span>
        </div>
        <svg className="sm-chart" width={CW} height="142" viewBox={`0 -8 ${CW} 142`} aria-hidden="true">
          {cols.map((c, i) => (
            <g key={i}>
              {c.segs.map((s, j) => (
                <rect key={j} x={c.x} y={s.y} width={BAR_W} height={s.h} rx={Math.min(4.667, s.h / 2)} fill={s.c} />
              ))}
              <text x={c.x + BAR_W / 2} y={BASE + 15} className="sm-x" textAnchor="middle">
                {days[i] === today ? '오늘' : WEEKDAYS_KO[dayOfWeek(days[i])]}
              </text>
            </g>
          ))}
          {!resultMode && accPts.length > 0 && (
            <>
              <polyline className="sm-line" points={accPts.map((p) => `${p.x},${p.y}`).join(' ')} />
              {accPts.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="2.800" className="sm-dot" />
              ))}
            </>
          )}
        </svg>
        <div className="sm-sum">
          <div className="sm-total">
            <span lang="en">Total</span>
            <b lang="en">{totalWeek}</b>
          </div>
          <ul>
            {resultMode ? (
              <>
                <li>
                  <i className="sw new" />
                  <span lang="en">Perfect</span>
                  <b lang="en">{resTot('perfect') || '-'}</b>
                </li>
                <li>
                  <i className="sw pink" />
                  <span lang="en">{secondLabel}</span>
                  <b lang="en">{resTot('second') || '-'}</b>
                </li>
                <li>
                  <i className="sw known" />
                  <span lang="en">Good</span>
                  <b lang="en">{resTot('good') || '-'}</b>
                </li>
                <li>
                  <i className="sw review" />
                  <span lang="en">Nice Try</span>
                  <b lang="en">{resTot('nice') || '-'}</b>
                </li>
                {mode === 'listening' && (
                  <li>
                    <i className="sw ring" />
                    <span>최고 레벨</span>
                    <b lang="en">{listenBest ?? '-'}</b>
                  </li>
                )}
              </>
            ) : (
              <>
                <li>
                  <i className="sw new" />
                  <span>새로 배운 {unit}</span>
                  <b lang="en">{mode === 'vocab' ? newLearned : tot('newWords')}</b>
                </li>
                {mode === 'vocab' && (
                  <li>
                    <i className="sw known" />
                    <span>이미 아는 단어</span>
                    <b lang="en">{tot('knownNew')}</b>
                  </li>
                )}
                <li>
                  <i className="sw review" />
                  <span>복습 {unit}</span>
                  <b lang="en">{tot('reviews')}</b>
                </li>
                <li>
                  <i className="sw ring" />
                  <span>
                    복습 정답률<i className="sm-q">?</i>
                  </span>
                  <b lang="en">{accAll == null ? '-' : `${accAll}%`}</b>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </>
  );
}

/* ---------------- 어휘력 ---------------- */

/** 어휘력 측정 결과: 측정일별 상위 % 꺾은선 (말해보카: ‹ 전체 › + 날짜 알약 + 선택 점에 세로 막대) */
