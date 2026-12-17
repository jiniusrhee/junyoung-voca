import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HFlag, WeekFlame } from '../components/HomeIcons';
import { db } from '../db';
import { getImported, importedRange, inRange } from '../lib/imported';
import { saveSettings, useSettings } from '../lib/settings';
import { useCachedQuery, useKeptQuery } from '../lib/liveCache';
import { computeStreak, getRepairedDays, repairDay, studied } from '../lib/stats';
import { WEEKDAYS_KO, dayOfWeek, shiftDate, studyDateOf } from '../lib/time';

export const STREAK_GOALS = [7, 14, 30, 50, 100, 150, 200, 300, 365, 500, 700, 1000, 1500, 2000];
/**
 * 이달의 학습 메달 기준(학습한 날 수) — 2026-12 새단장 뒤 메달이 셋이 됐다(그 전: 브론즈 10 · 실버 20 · 골드 25 · 퍼펙트 골드).
 * 브론즈 10 · 실버 20 은 화면의 "브론즈까지 N일 남음"으로 확인했고, 골드는 막대 위 자리(10일마다 93.33)로 보아 30일로 둔다
 * (30일이 안 되는 달은 그 달의 모든 날).
 */
type Tier = 'bronze' | 'silver' | 'gold';
const MEDALS: { key: Tier; days: number; label: string }[] = [
  { key: 'bronze', days: 10, label: '브론즈' },
  { key: 'silver', days: 20, label: '실버' },
  { key: 'gold', days: 30, label: '골드' },
];
/** 메달 막대(폭 293.33, 화면 x 33.67 ~ 327)에서 메달 가운데가 놓이는 자리: 93.33 · 186.67 · 280 (플립 실측 2026-12-07) */
const MEDAL_X = [93.333, 186.667, 280];
const MEDAL_BAR = 293.333;
/** 메달의 색: 바깥 테 · 밝은 테 · 어두운 판 · 별 (2026-12-17 실제 캡처의 면 색) */
const TIER_COL: Record<Tier, [string, string, string, string]> = {
  bronze: ['#a67251', '#b88360', '#996746', '#d39f7e'],
  silver: ['#b9c7ce', '#cadbe3', '#b9c7ce', '#e1f0f8'],
  gold: ['#f3b52b', '#ffdb4b', '#f5b72d', '#ffe458'],
};

/**
 * 막대의 채움 길이. 두 날을 쟀다(2026-12): 7일 → 48.0, 8일 → 59.33 — 하루에 11.33 씩 늘고 10일에 메달의 왼쪽 가장자리(82)에 닿는다.
 * 그 뒤 구간은 확인하지 못해 다음 메달의 같은 자리까지 고르게 채운다. 골드를 받으면 끝까지.
 */
export function medalFillPx(done: number, goldDays: number): number {
  if (done <= 0) return 0;
  if (done >= goldDays) return MEDAL_BAR;
  const edge = (i: number) => MEDAL_X[i] - 11.333;
  if (done <= 10) return Math.max(15.333, edge(0) - (10 - done) * 11.333);
  if (done <= 20) return edge(0) + ((done - 10) / 10) * (edge(1) - edge(0));
  return edge(1) + ((done - 20) / Math.max(1, goldDays - 20)) * (edge(2) - edge(1));
}

/**
 * 메달: 보라 리본 + 둥근 판 + 별 (직접 그림). 27 x 32 — 판의 지름 27, 리본은 판 위로 5.
 * 2026-12-17 실제 캡처에 맞춰 다시 그림: 판은 바깥 테(반지름 13.5) · 밝은 테(11.67) · 어두운 판(9.25) 세 겹이고 그 위에 통통한 별
 * (꼭짓점 반지름 5.5 · 안쪽 2.83, 둥근 테 2.33 — 판 가운데보다 0.42 아래), 리본은 두 가닥이 안쪽으로 기울어(1 내려갈 때 0.56) 저마다 두 색이다.
 */
function Medal({ tier, size = 27 }: { tier: Tier; size?: number }) {
  const [edge, rim, face, star] = TIER_COL[tier];
  return (
    <svg width={size} height={(size * 32) / 27} viewBox="0 0 27 32" aria-hidden="true">
      <path d="M4.320 0H7.660L12.160 8H8.820z" fill="#8756b1" />
      <path d="M7.660 0H10.990L15.490 8H12.160z" fill="#7437a7" />
      <path d="M19.340 0H16.010L11.510 8H14.840z" fill="#7437a7" />
      <path d="M22.680 0H19.340L14.840 8H18.180z" fill="#8756b1" />
      <circle cx="13.500" cy="18.500" r="13.500" fill={edge} />
      <circle cx="13.500" cy="18.500" r="11.667" fill={rim} />
      <circle cx="13.500" cy="18.500" r="9.250" fill={face} />
      <path d="M13.500 13.417L15.165 16.625 18.731 17.217 16.194 19.792 16.733 23.367 13.500 21.750 10.267 23.367 10.806 19.792 8.269 17.217 11.835 16.625z" fill={star} stroke={star} strokeWidth="2.333" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * 달력의 선물 상자(목표를 이루는 날) — 직접 그림: 24.67 x 25.33.
 * 2026-12-17 실제 캡처의 치수 · 색으로 다시 그림: 뚜껑(70 x 22 기기 px) 위에 귀 모양 리본 두 쪽과 매듭, 뚜껑 밑 7px 은 그늘(#db8239),
 * 몸통의 아래 모서리는 반지름 8px, 세로 띠(폭 16px)는 뚜껑 · 그늘 · 몸통에서 색이 조금씩 다르다.
 */
function Gift() {
  return (
    <svg className="sk-gift" width="24.667" height="25.333" viewBox="0 0 24.667 25.333" aria-hidden="true">
      <path d="M4.200 5.200C4.500 3.300 5.200 1.400 5.900.700 6.500 0 7.700 0 8.300.700 9.200 1.800 10 3.500 10.300 5.200zM20.133 5.200c-.300-1.900-1-3.800-1.700-4.500-.600-.700-1.800-.700-2.400 0-.900 1.100-1.700 2.800-2 4.500z" fill="#fdc981" />
      <path d="M10.333 5.200C10.333 3.200 11.100 2 12.333 2s2 1.200 2 3.200z" fill="#f5bb6b" />
      <rect x="0.167" y="5" width="24.333" height="7.333" rx="1.400" fill="#e99047" />
      <path d="M1.167 12.333h22.333v10a2.833 2.833 0 0 1-2.833 2.833H4a2.833 2.833 0 0 1-2.833-2.833z" fill="#e99047" />
      <rect x="1.167" y="12.333" width="22.333" height="2.333" fill="#db8239" />
      <rect x="9.667" y="5" width="5.333" height="7.333" fill="#fdc981" />
      <rect x="9.667" y="12.333" width="5.333" height="2.333" fill="#ebaf5e" />
      <path d="M9.667 14.667h5.333v10.500q-2.667.333-5.333 0z" fill="#f8be6f" />
    </svg>
  );
}

/** 복구펜 — 직접 그림: 비스듬히 누운 연보라 형광펜이 보라 줄을 긋는다 (27 x 28.33) */
function RepairPen() {
  return (
    <svg className="sk-pen" width="27.333" height="28.333" viewBox="0 0 27.333 28.333" aria-hidden="true">
      <rect x="0.300" y="25" width="22.700" height="2.300" rx="1.150" fill="#7c5f8c" />
      <path d="M24.667 17.667l.700 1.633 1.633.700-1.633.700-.700 1.633-.700-1.633-1.633-.700 1.633-.700z" fill="#7c5f8c" />
      <g transform="rotate(42 13 14)">
        <rect x="8.200" y="-1.400" width="10.600" height="5.200" rx="2.600" fill="#55606a" />
        <rect x="6.800" y="2.400" width="13.400" height="17.400" rx="1.400" fill="#dcc3ec" />
        <rect x="6.800" y="2.400" width="13.400" height="2.900" fill="#c58fe4" />
        <rect x="6.800" y="16.900" width="13.400" height="2.900" fill="#c58fe4" />
        <path d="M8.300 19.800h10.400l-1.900 5.400h-6.600z" fill="#55606a" />
        <path d="M10.800 25.200h5.400l-.9 3.600h-3.600z" fill="#b84ed8" />
        <path d="M14.200 6.500c.5 1.700 2.600 2.600 2.600 5.100a3.300 3.300 0 0 1-6.600 0c0-1.300.6-2.200 1.400-3 .1.900.5 1.500 1.100 1.600-.2-1.400.4-2.900 1.500-3.700z" fill="#a24fd6" />
      </g>
    </svg>
  );
}

/** 달 넘기기 세모: 25 x 41.6 기기 px, 모서리 반지름 3 (2026-12-17 실제 캡처의 덮임값에 맞춤) */
const Tri = ({ dir }: { dir: 'l' | 'r' }) => (
  <svg width="8.333" height="14" viewBox="0 0 8.333 14" aria-hidden="true">
    <path d={dir === 'l' ? 'M7.333 1.033V12.833L1 6.933z' : 'M1 1.033V12.833L7.333 6.933z'} fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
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
  const goal = s.streakGoal ?? (STREAK_GOALS.find((g) => g > streak) ?? streak + 100);
  const [y, m] = month.split('-').map(Number);
  const first = `${month}-01`;
  const daysInMonth = new Date(y, m, 0).getDate();
  const lead = dayOfWeek(first);
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7) cells.push(null);
  const monthDone = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`).filter((d) => d <= today && did(d)).length;
  const tiers = MEDALS.map((md) => (md.key === 'gold' ? { ...md, days: Math.min(md.days, daysInMonth) } : md));
  const nextMedal = tiers.find((md) => monthDone < md.days);
  const medalText = nextMedal ? `${nextMedal.label}까지 ${nextMedal.days - monthDone}일 남음` : '골드 달성!';
  const medalFill = medalFillPx(monthDone, tiers[2].days);
  // 목표 막대: 목표를 정했을 때의 연속 학습일에서부터 찬다 (말해보카 2026-11-28: 475일 · 목표 500 에서 64%)
  const goalFrom = Math.min(s.streakGoalFrom ?? imp?.streakGoalFrom ?? ([...STREAK_GOALS].reverse().find((g) => g < goal) ?? 0), goal - 1);
  const goalFill = Math.min(100, Math.max(0, ((streak - goalFrom) / (goal - goalFrom)) * 100));
  // 어제가 비어서 연속이 끊긴 경우에만 복구펜을 쓸 수 있다
  const yesterday = shiftDate(today, -1);
  const canRepair = (pens ?? 0) > 0 && !did(yesterday) && did(shiftDate(today, -2));
  // 목표를 이루는 날에 선물 상자가 놓인다 (말해보카 2026-12-07: 485일 · 목표 500 · 오늘 학습함 → 15일 뒤인 22일). 오늘 학습 전이면 하루 덜 남는다
  const dLeft = Math.max(0, goal - streak - (did(today) ? 0 : 1));
  const giftDay = dLeft > 0 ? shiftDate(today, dLeft) : null;

  return (
    <div className="screen streak-page">
      <header className="streak-head">
        <button className="sk-arrow prev" onClick={() => setMonth((mm) => shiftMonth(mm, -1))} aria-label="이전 달">
          <Tri dir="l" />
        </button>
        {/* lang="en" 을 붙이지 않는다 — :lang(en) 규칙이 안쪽 글자마다 Pretendard 숫자 글꼴을 다시 건다. 여기는 Roboto 숫자(streak.css) */}
        <div className="streak-ym">
          <span>{y}</span>
          <b>{m}</b>
        </div>
        <button className="sk-arrow next" onClick={() => setMonth((mm) => (mm < today.slice(0, 7) ? shiftMonth(mm, 1) : mm))} aria-label="다음 달" disabled={month >= today.slice(0, 7)}>
          <Tri dir="r" />
        </button>
        <button className="streak-close" onClick={() => nav(-1)} aria-label="닫기">
          {/* 가운데 (340, 20), 팔 길이 3.53, 굵기 1.67 — 2026-12-17 실제 캡처의 덮임값에 맞춤 */}
          <svg width="9.333" height="9.333" viewBox="0 0 9.333 9.333" aria-hidden="true">
            <path d="M1.133 1.133L8.200 8.200M8.200 1.133L1.133 8.200" stroke="currentColor" strokeWidth="1.667" strokeLinecap="round" fill="none" />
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
          <b>
            <span className="sk-num">{streak}</span>일
          </b>
        </div>
        <button className="ss-right" onClick={() => setGoalOpen(true)}>
          <span>
            <HFlag /> 내 목표{' '}
            <b>
              <i>{goal}</i>일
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
              // 2026-12 새단장: 학습한 날은 체크가 든 보라 불꽃(요일 칸마다 모양 · 색이 다르다), 아닌 날은 그 칸 모양의 어두운 불꽃 위에 날짜. 목표를 이루는 날에는 선물 상자
              return (
                <span key={d} className={cls}>
                  {on ? (
                    <span className="stamp">
                      <WeekFlame pos={i} />
                    </span>
                  ) : d === giftDay ? (
                    <Gift />
                  ) : (
                    <span className="stamp off">
                      <WeekFlame pos={i} lit={false} />
                      <span className="cal-num">{Number(d.slice(8))}</span>
                    </span>
                  )}
                </span>
              );
            })}
          </div>
        ))}
      </section>

      <section className="s-card medal-card" hidden={month !== today.slice(0, 7)}>
        <div className="medal-head">
          <b>
            이달의 학습 메달{' '}
            <i className="qmark" onClick={() => setHelp('이번 달에 학습한 날이 10일이면 브론즈, 20일이면 실버, 30일이면 골드 메달을 받아요.')}>
              ?
            </i>
          </b>
          <span>{medalText}</span>
        </div>
        <div className="medal-bar">
          <i style={{ width: `${medalFill}px` }} />
          {tiers.map((md, i) => (
            <span key={md.key} className={`medal ${md.key} ${monthDone >= md.days ? 'got' : ''}`} style={{ left: `${MEDAL_X[i]}px` }}>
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
          <RepairPen /> <span lang="en">{pens ?? 0}</span>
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
