import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { db } from '../db';
import { useKeptQuery } from '../lib/liveCache';
import { isStudy } from '../lib/pageTransition';
import { computeStreak, localTotal, studied } from '../lib/stats';
import { overlayBars } from '../lib/statusBar';
import { STREAK_GAIN_KEY, setStreakPopHandler } from '../lib/streakPop';
import { STREAK_MIN_QUESTIONS, WEEKDAYS_KO, dayOfWeek, studyDateOf, weekOf } from '../lib/time';
import { STREAK_DIGITS } from './streakDigits';
import { FLAME_UNLIT } from './streakFlameArt';

/** 숫자 사이 틈(글자 높이 100 기준)과 화면에서의 글자 높이 */
const GAP = 7;
const NUM_H = 51.333;

/** 큰 숫자: 직접 그린 둥글고 굵은 숫자(streakDigits.ts). 켜진 쪽은 위가 희고 아래로 주황 → 연노랑 */
function BigNum({ n, lit, className }: { n: number; lit: boolean; className: string }) {
  let x = 0;
  const parts = String(n)
    .split('')
    .map((ch, i) => {
      const g = STREAK_DIGITS[ch];
      const el = <path key={i} d={g.d} transform={`translate(${x} 0)`} fillRule="evenodd" />;
      x += g.w + GAP;
      return el;
    });
  const w = x - GAP;
  const cssW = (w * NUM_H) / 100;
  return (
    <svg className={className} width={cssW} height={NUM_H} viewBox={`0 0 ${w} 100`} style={{ marginLeft: -cssW / 2 }} aria-hidden="true">
      {lit && (
        <defs>
          <linearGradient id="stNumG" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">
            <stop offset="0.13" stopColor="#ffffff" />
            <stop offset="0.18" stopColor="#ffeada" />
            <stop offset="0.234" stopColor="#ffd5b3" />
            <stop offset="0.286" stopColor="#ffc28f" />
            <stop offset="0.338" stopColor="#ffad6b" />
            <stop offset="0.39" stopColor="#ff9c4c" />
            <stop offset="0.545" stopColor="#ffa75a" />
            <stop offset="0.7" stopColor="#ffb463" />
            <stop offset="0.805" stopColor="#ffc978" />
            <stop offset="0.91" stopColor="#ffdd8d" />
            <stop offset="1" stopColor="#ffec9c" />
          </linearGradient>
        </defs>
      )}
      <g fill={lit ? 'url(#stNumG)' : '#cfd8e4'}>{parts}</g>
    </svg>
  );
}

/**
 * 그날의 연속 학습을 처음 달성했을 때 한 번 뜨는 "N 연속 학습!" 화면 (말해보카 플립 60fps 녹화 2026-11-28, 수치는 docs/SPEC.md).
 * - '학습 완료'를 누르면 학습 화면 위에 뜬다(lib/streakPop.ts 의 askStreakPop). 뒤로 가기로 학습에서 나왔을 때는 나온 화면 위에 뜬다.
 * - 뜨는 순서: 어둠(한 프레임) → 내용이 0.18초 동안 떠오름 → 가운데 빛기둥이 양옆으로 펴짐 → 꺼진 불꽃이 납작해졌다(0.55초) 불이 붙으며 솟고,
 *   어제 숫자가 오늘 숫자로 바뀌며 튀고(0.73초), 불티가 오르고, 오늘 칸이 크게 찍혔다 줄어들고(1.27~1.75초), '확인'이 떠오른다(1.5~1.7초).
 *   움직임의 수치는 styles/streakpop-anim.css (scripts/devtools/gen_streakpop_css.py 가 만든다).
 * - '확인': 0.2초 동안 걷힌다. (실제 앱의 SNS 공유 단추, 그 뒤의 포인트 · 리그 화면은 만들지 않는다.)
 */
export default function StreakPopup() {
  const today = studyDateOf();
  const loc = useLocation();
  const daily = useKeptQuery('daily', () => db.daily.toArray());
  const row = daily?.find((d) => d.date === today);
  const shown = useLiveQuery(async () => ((await db.kv.get('streakShown'))?.value as string | undefined) ?? '', []);
  const [streak, setStreak] = useState<number | null>(null);
  const [week, setWeek] = useState<boolean[]>([]);
  const [out, setOut] = useState(false);
  /** 학습 화면이 기다리는 중이면 닫힐 때 풀어 준다 */
  const waiter = useRef<((shown: boolean) => void) | null>(null);
  const restoreBars = useRef<(() => void) | null>(null);
  // 이 앱에서 푼 몫으로만 센다(옮겨온 기록만 있는 날에는 뜨지 않는다)
  const due = daily !== undefined && shown !== undefined && localTotal(row) >= STREAK_MIN_QUESTIONS && shown !== today;
  const ready = due && !isStudy(loc.pathname);

  const open = useCallback(async () => {
    const n = await computeStreak();
    const days = weekOf(today);
    const rows = await db.daily.bulkGet(days);
    setWeek(days.map((d, i) => (d < today ? studied(rows[i]) || n > days.length : d === today)));
    setOut(false);
    setStreak(n);
    document.body.dataset.streakPop = '1';
    // 시스템 막대도 어둡게 (위는 빛기둥의 평균색, 아래는 거의 검정)
    restoreBars.current?.();
    restoreBars.current = overlayBars('#1e0f17', '#0b0a14');
    await db.kv.put({ key: 'streakShown', value: today });
  }, [today]);

  // 학습 화면 밖에서: 띄울 차례가 되면 바로
  useEffect(() => {
    if (!ready || streak != null) return;
    open().catch(console.error);
  }, [ready, streak, open]);

  // 학습 화면의 '학습 완료'가 부를 때
  useEffect(() => {
    setStreakPopHandler(async () => {
      const t = studyDateOf();
      const r = await db.daily.get(t);
      const s = ((await db.kv.get('streakShown'))?.value as string | undefined) ?? '';
      if (localTotal(r) < STREAK_MIN_QUESTIONS || s === t) return false;
      await open();
      return new Promise<boolean>((resolve) => {
        waiter.current = resolve;
      });
    });
    return () => setStreakPopHandler(null);
  }, [open]);

  const close = () => {
    if (out) return;
    setOut(true);
    window.setTimeout(() => {
      const n = streak;
      setStreak(null);
      setOut(false);
      delete document.body.dataset.streakPop;
      restoreBars.current?.();
      restoreBars.current = null;
      if (n != null) sessionStorage.setItem(STREAK_GAIN_KEY, String(n));
      const w = waiter.current;
      waiter.current = null;
      if (w) w(true);
      else window.dispatchEvent(new Event('streakpop-closed'));
    }, 200);
  };

  if (streak == null) return null;
  const days = weekOf(today);
  return (
    <div
      className={`modal-dim streak-pop2${out ? ' out' : ''}`}
      // 폰의 뒤로 가기(nativeBack 이 .modal-dim 을 click() 한다 — detail 0)로는 닫히고, 손으로 바탕을 눌러서는 닫히지 않는다
      onClick={(e) => {
        if (e.target === e.currentTarget && e.detail === 0) close();
      }}
    >
      <div className="st-body">
        <div className="st-beam" aria-hidden="true" />
        <div className="st-glow" aria-hidden="true" />
        <div className="st-flame" aria-hidden="true">
          <div className="st-flame-sq">
            <svg viewBox="0 0 100 122" width="100" height="122">
              <path className="st-fb" d={FLAME_UNLIT.body} />
              <path className="st-fc" d={FLAME_UNLIT.core} />
            </svg>
          </div>
        </div>
        {['s1', 's2', 's3', 's4', 's5', 's6'].map((s) => (
          <i key={s} className={`st-spark ${s}`} aria-hidden="true" />
        ))}
        <div className="st-num">
          <BigNum n={Math.max(0, streak - 1)} lit={false} className="st-n0" />
          <BigNum n={streak} lit className="st-n1" />
        </div>
        <p className="st-title">연속 학습!</p>
        <div className="st-panel">
          <div className="st-week">
            {days.map((d, i) => {
              const on = week[i] && d <= today;
              const check = (
                <svg viewBox="0 0 29 29" aria-hidden="true">
                  <path d="M8.300 14.800l4.300 4.200 8.100-8.300" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              );
              // 오늘 칸: 요일 글자 위에 주황 동그라미가 크게 찍혔다 줄어든다
              if (on && d === today)
                return (
                  <span key={d} className="now">
                    {WEEKDAYS_KO[dayOfWeek(d)]}
                    <i>{check}</i>
                  </span>
                );
              return (
                <span key={d} className={on ? 'on' : ''}>
                  {on ? check : WEEKDAYS_KO[dayOfWeek(d)]}
                </span>
              );
            })}
          </div>
          <p className="st-next">
            내일도 학습해서
            <br />
            {streak + 1}일 연속 학습을 달성하세요!
          </p>
        </div>
      </div>
      <button className="st-ok" onClick={close}>
        확인
      </button>
    </div>
  );
}
