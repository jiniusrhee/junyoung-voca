import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { HFlag, HFlame } from '../components/HomeIcons';
import Mascot from '../components/Mascot';
import { db } from '../db';
import { getImported, importedRange, inRange } from '../lib/imported';
import { saveSettings, useSettings } from '../lib/settings';
import { useCachedQuery, useKeptQuery } from '../lib/liveCache';
import { computeStreak, getRepairedDays, repairDay, stampOf, studied } from '../lib/stats';
import { WEEKDAYS_KO, dayOfWeek, shiftDate, studyDateOf } from '../lib/time';

export const STREAK_GOALS = [7, 14, 30, 50, 100, 150, 200, 300, 365, 500, 700, 1000, 1500, 2000];
/** 이달의 학습 메달 기준(학습한 날 수) */
type Tier = 'bronze' | 'silver' | 'gold' | 'perfect';
const MEDALS: { key: Tier; days: number; label: string }[] = [
  { key: 'bronze', days: 10, label: '브론즈' },
  { key: 'silver', days: 20, label: '실버' },
  { key: 'gold', days: 25, label: '골드' },
  // 퍼펙트 골드 = 그 달의 모든 날 (days 는 달마다 채운다)
  { key: 'perfect', days: 31, label: '퍼펙트 골드' },
];
/** 메달 막대에서 메달이 놓이는 자리(%): 103.3 · 173.3 · 243.3 · 313.3 / 막대 33.33 ~ 328.67 (플립 실측 2026-11-28) */
const MEDAL_AT = [24.2, 47.35, 71.05, 94.8];
const TIER_COL: Record<Tier, [string, string]> = { bronze: ['#b88360', '#d39f7e'], silver: ['#b6c4cb', '#e1f0f8'], gold: ['#f5b72d', '#ffe458'], perfect: ['#f5b72d', '#ffe458'] };

/** 메달: 보라 리본 + 둥근 판 + 별 (직접 그림). 28 x 35.67 기준 */
function Medal({ tier, size = 28 }: { tier: Tier; size?: number }) {
  const [rim, face] = TIER_COL[tier];
  return (
    <svg width={size} height={(size * 35.667) / 28} viewBox="0 0 28 35.667" aria-hidden="true">
      <path d="M6.500 0h5.800L14 6.500 15.700 0h5.800l-4.300 12h-6.400z" fill="#7b5fd0" />
      <circle cx="14" cy="22.500" r="12.500" fill={rim} />
      <circle cx="14" cy="22.500" r="9.700" fill={face} />
      <path d="M14 16.300l1.900 3.800 4.200.6-3 3 .7 4.200L14 25.900l-3.800 2 .7-4.200-3-3 4.200-.6z" fill={tier === 'silver' ? '#f7fbfd' : '#fff6d6'} stroke={tier === 'silver' ? '#f7fbfd' : '#fff6d6'} strokeWidth="1.200" strokeLinejoin="round" />
      {tier === 'perfect' && <rect x="2" y="30.200" width="24" height="5" rx="1.200" fill="#7b5fd0" />}
    </svg>
  );
}

/**
 * 달력의 금화 (플립 실측 2026-11-28, 지름 26.67): 금화 = 테 #eacb24 + 면 #d8ad1d + 흰 트로피,
 * 별 금화 = 세 갈래(위 금 · 왼쪽 아래 파랑 · 오른쪽 아래 분홍) + 흰 별.
 */
function CalCoin({ kind }: { kind: 'gold' | 'star' }) {
  if (kind === 'gold') {
    return (
      <svg width="26.667" height="26.667" viewBox="0 0 80 80" aria-hidden="true">
        <circle cx="40" cy="40" r="40" fill="#eacb24" />
        <circle cx="40" cy="40" r="33" fill="#d8ad1d" />
        <g transform="translate(18.200 21) scale(1.120)" fill="#f7f7f7">
          <path d="M7 0h25l2 2v2.600l-1 .400v5.500l-1 .500v3.500l-1 1-1 1.500v2c0 2.500-1.500 3-4 3.500l-1.500 1.500H14l-1.500-1.500c-2.500-.500-4-1-4-3.500v-2l-1-1.500-1-1v-3.500l-1-.500V5l-1-.400V2z" />
          <path d="M6 4.100H2.200Q.600 4.100.600 6v3.500C.600 13 2.800 16.500 8 19.600M33 4.100h3.800q1.600 0 1.600 1.900v3.500c0 3.500-2.200 7-7.400 10.100" fill="none" stroke="#f7f7f7" strokeWidth="2.300" strokeLinecap="round" />
          <path d="M17 23h5v4h-5zM16.500 27h6l3.500 3.500h1.300q.500 0 .500.500v3H11v-3q0-.500.500-.500H13z" />
        </g>
      </svg>
    );
  }
  const sector = (r: number, a: [number, number], b: [number, number]) => `M40 40L${a[0]} ${a[1]}A${r} ${r} 0 0 1 ${b[0]} ${b[1]}Z`;
  const pts = (r: number): [number, number][] => [
    [40 - 0.866 * r, 40 - 0.5 * r],
    [40 + 0.866 * r, 40 - 0.5 * r],
    [40, 40 + r],
  ];
  const o = pts(40);
  const n = pts(33);
  return (
    <svg width="26.667" height="26.667" viewBox="0 0 80 80" aria-hidden="true">
      <path d={sector(40, o[0], o[1])} fill="#e6bc2e" />
      <path d={sector(40, o[1], o[2])} fill="#d682c2" />
      <path d={sector(40, o[2], o[0])} fill="#84b5d6" />
      <path d={sector(33, n[0], n[1])} fill="#d3a91e" />
      <path d={sector(33, n[1], n[2])} fill="#cd67b4" />
      <path d={sector(33, n[2], n[0])} fill="#69a4cd" />
      <path d="M40 24L45 34.120 56.170 35.750 48.080 43.630 49.990 54.750 40 49.500 30.010 54.750 31.920 43.630 23.830 35.750 35 34.120Z" fill="#f7f7f7" stroke="#f7f7f7" strokeWidth="6" strokeLinejoin="round" />
    </svg>
  );
}

const Tri = ({ dir }: { dir: 'l' | 'r' }) => (
  <svg width="8" height="13.667" viewBox="0 0 8 13.667" aria-hidden="true">
    <path d={dir === 'l' ? 'M7.200 1v11.667L.900 6.833z' : 'M.800 1v11.667l6.300-5.834z'} fill="currentColor" stroke="currentColor" strokeWidth="1.200" strokeLinejoin="round" />
  </svg>
);

/** 연속 학습 화면 (말해보카 홈 연속 학습 카드 → 월별 달력) */
export default function Streak() {
  const nav = useNavigate();
  const s = useSettings();
  const today = studyDateOf();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [goalOpen, setGoalOpen] = useState(false);
  const [help, setHelp] = useState<string | null>(null);
  // 홈과 같은 조회는 같은 이름으로 들고 있어서, 화면이 올라올 때 이미 다 그려져 있다
  const daily = useKeptQuery('daily', () => db.daily.toArray());
  const streak = useCachedQuery('streak', () => computeStreak(), []);
  const imp = useCachedQuery('imported', () => getImported(), []);
  const repaired = useCachedQuery('repaired', () => getRepairedDays(), []);
  const pens = useCachedQuery('repairPens', async () => ((await db.kv.get('repairPens'))?.value as number | undefined) ?? 0, []);
  if (!s || !daily || streak == null) return <div className="screen" />;

  const byDate = new Map(daily.map((d) => [d.date, d]));
  const range = importedRange(imp);
  const did = (d: string) => studied(byDate.get(d)) || inRange(range, d) || !!repaired?.has(d);
  const goals = { vocab: s.dailyGoal, grammar: s.grammarGoal, expr: s.exprGoal, talk: s.talkGoal, listening: s.listeningGoal };
  // 금화(한 모드 목표 달성) / 별 금화(두 모드 이상). 복구펜으로 채운 날은 띠 안에 날짜 숫자만 남는다(말해보카 2026-11-28)
  const stamp = (d: string) => stampOf(byDate.get(d), imp?.marks?.[d], goals);
  const fixed = (d: string) => !!repaired?.has(d);
  const goal = s.streakGoal ?? (STREAK_GOALS.find((g) => g > streak) ?? streak + 100);
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = dayOfWeek(first);
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  const monthDone = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter((d) => d <= today && did(d)).length;
  const tiers = MEDALS.map((md) => (md.key === 'perfect' ? { ...md, days: daysInMonth } : md));
  const nextMedal = tiers.find((md) => monthDone < md.days);
  const medalText = nextMedal ? `${nextMedal.label}까지 ${nextMedal.days - monthDone}일 남음` : '퍼펙트 골드 달성!';
  const earned = [...tiers].reverse().find((md) => monthDone >= md.days);
  // 메달 막대: 메달 자리 사이를 고르게 채운다
  const stops = [0, ...tiers.map((md) => md.days)];
  const seg = Math.max(0, stops.findIndex((d) => monthDone < d) - 1);
  const medalFill =
    monthDone >= daysInMonth ? 100 : [0, ...MEDAL_AT][seg] + ((monthDone - stops[seg]) / Math.max(1, stops[seg + 1] - stops[seg])) * ([0, ...MEDAL_AT][seg + 1] - [0, ...MEDAL_AT][seg]);
  // 목표 막대: 목표를 정했을 때의 연속 학습일에서부터 찬다 (말해보카 2026-11-28: 475일 · 목표 500 에서 64%)
  const goalFrom = Math.min(s.streakGoalFrom ?? imp?.streakGoalFrom ?? ([...STREAK_GOALS].reverse().find((g) => g < goal) ?? 0), goal - 1);
  const goalFill = Math.min(100, Math.max(0, ((streak - goalFrom) / (goal - goalFrom)) * 100));
  // 어제가 비어서 연속이 끊긴 경우에만 복구펜을 쓸 수 있다
  const yesterday = shiftDate(today, -1);
  const canRepair = (pens ?? 0) > 0 && !did(yesterday) && did(shiftDate(today, -2));
  // 선물까지 남은 날: 오늘 학습까지 친 수 (말해보카 2026-11-28: 475일 · 목표 500 · 오늘 학습 전 → D-24)
  const dLeft = Math.max(0, goal - streak - (did(today) ? 0 : 1));

  return (
    <div className="screen streak-page">
      <header className="streak-head">
        <button className="sk-arrow prev" onClick={() => setMonth((mm) => shiftMonth(mm, -1))} aria-label="이전 달">
          <Tri dir="l" />
        </button>
        <div className="streak-ym" lang="en">
          <span>{y}</span>
          <b>{m}</b>
        </div>
        <button className="sk-arrow next" onClick={() => setMonth((mm) => (mm < today.slice(0, 7) ? shiftMonth(mm, 1) : mm))} aria-label="다음 달" disabled={month >= today.slice(0, 7)}>
          <Tri dir="r" />
        </button>
        <span className="streak-mascot">
          <Mascot size={60} mood="cheer" />
        </span>
        {earned && (
          <span className="sk-medal">
            <Medal tier={earned.key} size={56} />
          </span>
        )}
        <button className="streak-close" onClick={() => nav(-1)} aria-label="닫기">
          <svg width="8.333" height="8.333" viewBox="0 0 8.333 8.333" aria-hidden="true">
            <path d="M.700.700l6.933 6.933M7.633.700L.700 7.633" stroke="currentColor" strokeWidth="1.400" strokeLinecap="round" fill="none" />
          </svg>
        </button>
      </header>

      <section className="s-card streak-sum">
        <div className="ss-left">
          <span>
            연속 학습일{' '}
            <i className="qmark" onClick={() => setHelp('하루에 5문제 이상 풀면 연속 학습일이 이어져요. 하루 기준은 새벽 4시예요.')}>
              ?
            </i>
          </span>
          <b lang="en">
            <HFlame off={!did(today)} /> {streak}
          </b>
        </div>
        <button className="ss-right" onClick={() => setGoalOpen(true)}>
          <span>
            <HFlag /> 내 목표{' '}
            <b>
              <i lang="en">{goal}</i>일
            </b>
          </span>
          <span className="ss-bar">
            <i style={{ width: `${goalFill}%` }} />
            <em>
              {streak}/{goal}
            </em>
          </span>
        </button>
      </section>

      {/* 지난 달에는 D-남은 날 · 이달의 학습 메달이 없다 (말해보카 2026-11-28) */}
      <section className={`s-card streak-cal${month === today.slice(0, 7) ? '' : ' past'}`}>
        <div className="cal-head">
          {WEEKDAYS_KO.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        {Array.from({ length: cells.length / 7 }, (_, r) => (
          <div key={r} className="cal-row">
            {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
              if (!d) return <span key={i} className="cal-cell empty" />;
              const on = d <= today && did(d);
              const prev = on && i > 0 && cells[r * 7 + i - 1] != null && did(cells[r * 7 + i - 1]!);
              const next = on && i < 6 && cells[r * 7 + i + 1] != null && cells[r * 7 + i + 1]! <= today && did(cells[r * 7 + i + 1]!);
              const cls = ['cal-cell', on ? 'on' : '', on && !prev ? 'start' : '', on && !next ? 'end' : '', d === today ? 'today' : '', d > today ? 'future' : ''].filter(Boolean).join(' ');
              return (
                <span key={d} className={cls}>
                  {on && !fixed(d) ? (
                    <span className={`stamp ${stamp(d)}`}>
                      <CalCoin kind={stamp(d)} />
                    </span>
                  ) : (
                    <span className="cal-num">{Number(d.slice(8))}</span>
                  )}
                </span>
              );
            })}
          </div>
        ))}
        {month === today.slice(0, 7) && (
          <p className="cal-dleft">
            <Icon name="gift" size={16} /> D-{dLeft}
          </p>
        )}
      </section>

      <section className="s-card medal-card" hidden={month !== today.slice(0, 7)}>
        <div className="medal-head">
          <b>
            이달의 학습 메달{' '}
            <i className="qmark" onClick={() => setHelp('이번 달에 학습한 날이 10일이면 브론즈, 20일이면 실버, 25일이면 골드, 하루도 빠지지 않으면 퍼펙트 골드예요.')}>
              ?
            </i>
          </b>
          <span>{medalText}</span>
        </div>
        <div className="medal-bar">
          <i style={{ width: `${medalFill}%` }} />
          {tiers.map((md, i) => (
            <span key={md.key} className={`medal ${md.key} ${monthDone >= md.days ? 'got' : ''}`} style={{ left: `${MEDAL_AT[i]}%` }}>
              <Medal tier={md.key} />
            </span>
          ))}
        </div>
      </section>

      <section className={`s-card pen-card${canRepair ? ' use' : ''}`}>
        <b>
          보유한 복구펜{' '}
          <i className="qmark" onClick={() => setHelp('연속 학습이 30일씩 이어질 때마다 복구펜을 1개 받아요. 하루를 놓쳐 연속이 끊기면 복구펜으로 어제를 채울 수 있어요.')}>
            ?
          </i>
        </b>
        <span className="pen-count">
          <Icon name="pencil" size={24} /> <span lang="en">{pens ?? 0}</span>
        </span>
        {canRepair && (
          <button className="btn primary pen-use" onClick={() => void repairDay(yesterday)}>
            복구펜으로 어제 채우기
          </button>
        )}
      </section>

      {help && (
        <div className="modal-dim" onClick={() => setHelp(null)}>
          <div className="opt-sheet" onClick={(e) => e.stopPropagation()}>
            <p className="help-text">{help}</p>
            <button className="btn primary big" onClick={() => setHelp(null)}>
              확인
            </button>
          </div>
        </div>
      )}
      {goalOpen && (
        <div className="modal-dim" onClick={() => setGoalOpen(false)}>
          <div className="opt-sheet" onClick={(e) => e.stopPropagation()}>
            <h3>내 목표</h3>
            <div className="goal-grid">
              {STREAK_GOALS.map((g) => (
                <button
                  key={g}
                  className={`chip-btn ${goal === g ? 'active' : ''}`}
                  onClick={() => {
                    void saveSettings({ streakGoal: g, streakGoalFrom: Math.min(streak, g - 1) });
                    setGoalOpen(false);
                  }}
                >
                  {g}일
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
