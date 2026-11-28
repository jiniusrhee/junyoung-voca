import { modeSolved } from '../lib/modeStudy';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ExtraStudySheet from '../components/ExtraStudySheet';
import ModeStart from '../components/ModeStart';
import GaugeRing from '../components/GaugeRing';
import GoalModal, { MODE_PRESETS, VOCAB_PRESETS } from '../components/GoalModal';
import Icon from '../components/Icon';
import { HBadge, HBell, HBookOpen, HChevron, HCoin, HDict, HFlag, HFlame, HFlameWarn, HGear, HHeart, HLearned, HNote, HPencil, HRibbonTrophy, HStar, HTabExpr, HTabGrammar, HTabListen, HTabTalk, HTabVocab, HTodayMark, HTrophy } from '../components/HomeIcons';
import { BellGlyph, MenuGlyph } from '../components/HeadGlyphs';
import KoText from '../components/KoText';
import Mascot from '../components/Mascot';
import { db } from '../db';
import { saveSettings, useSettings } from '../lib/settings';
import { useCachedQuery, useKeptQuery } from '../lib/liveCache';
import { getTalkProgress } from '../lib/talk';
import { isNativeApp, nativeNotifyRequest } from '../lib/nativeNotify';
import { getImported, importedRange, inRange, type DayRange } from '../lib/imported';
import { STREAK_GOALS } from './Streak';
import { comprehension, computeStreak, dayTime, dayTotal, displayVocab, getRepairedDays, goalMet, reviewAccuracy, stampOf, studied, vocabDateText, percentileOf, latestMeasure, daySolved, newSinceMeasure } from '../lib/stats';
import { STREAK_GAIN_KEY } from '../lib/streakPop';
import { WEEKDAYS_KO, dayOfWeek, formatClock, shiftDate, studyDateOf } from '../lib/time';
import type { ImportedProgress, DailyRow, StudyMode } from '../types';

const MODE_TABS: { key: string; icon: ReactNode; label: string; mode?: StudyMode }[] = [
  { key: 'grammar', icon: null, label: '문법', mode: 'grammar' },
  { key: 'expr', icon: <HTabExpr />, label: '표현', mode: 'expr' },
  { key: 'talk', icon: <HTabTalk />, label: '실전 회화', mode: 'talk' },
  { key: 'listen', icon: <HTabListen />, label: '리스닝', mode: 'listening' },
];
/** 시작 단추의 글 (플립 실측 2026-11-14): 오늘의 어휘·문법·표현·회화·리스닝 / 목표를 채운 뒤에는 추가 … */
const MODE_BTN: Record<string, string> = { vocab: '어휘', grammar: '문법', listening: '리스닝', expr: '표현', talk: '회화' };
const MODE_TITLE: Record<string, string> = { vocab: '어휘 학습', grammar: '문법 학습', listening: '리스닝 학습', expr: '표현 학습', talk: '실전 회화 학습' };
const HOME_MODES: StudyMode[] = ['vocab', 'grammar', 'listening', 'expr', 'talk'];
// 말해보카 홈 '학습 정보' 범례·막대 색 (플립 다크 모드 캡처 실측)
const BAR_MODES: [StudyMode, string][] = [
  ['vocab', '#9d81e9'],
  ['grammar', '#74acd1'],
  ['expr', '#df7f96'],
  ['talk', '#9fb864'],
  ['listening', '#f3a25f'],
];

/** 홈 어휘력 카드: 들여온 백분위가 있으면 그대로, 아니면 어휘 수로 추정 (말해보카: '어휘력 상위 0.25%') */
function homePct(level: number, comp: number | null, imp: ImportedProgress | null, testDate: string | undefined): string {
  const v = displayVocab(level, comp, imp, testDate);
  return imp?.percentile != null && v === imp.vocabSize ? String(imp.percentile) : String(percentileOf(v));
}

export default function Home() {
  const nav = useNavigate();
  const settings = useSettings();
  const today = studyDateOf();
  // 홈으로 돌아올 때 한 프레임에 다 보이도록: 하루 기록은 계속 들고 있고, 나머지는 지난번 값을 먼저 쓴다
  const daily = useKeptQuery('daily', () => db.daily.toArray());
  const streak = useCachedQuery('streak', () => computeStreak(), []);
  const imp = useCachedQuery('imported', () => getImported(), []);
  const repaired = useCachedQuery('repaired', () => getRepairedDays(), []);
  const homeMode: StudyMode = settings && HOME_MODES.includes(settings.homeMode) ? settings.homeMode : 'vocab';
  // 실제 앱: 오늘 푼 복습 문제의 정답률이다(11-27 13문제 중 11 = 84%, 11-28 학습 전 '-', 다 푼 뒤 100%). 오늘 복습이 없으면 '-'
  const acc = useCachedQuery(`acc:${homeMode}`, () => reviewAccuracy(1, new Date(), homeMode), [homeMode]);
  // 표현·실전 회화 탭: 하루 목표 대신 지금 코스 / 스토리 이름이 보인다 (말해보카)
  const courseName = useCachedQuery(
    `exprCourseName:${settings?.exprCourse ?? ''}`,
    async () => {
      const cs = await db.ecourses.orderBy('order').toArray();
      return (cs.find((c) => c.id === settings?.exprCourse) ?? cs[0])?.title ?? '';
    },
    [settings?.exprCourse],
  );
  const storyName = useCachedQuery(
    'talkStoryName',
    async () => {
      const [stories, prog] = await Promise.all([db.tstories.orderBy('order').toArray(), getTalkProgress()]);
      const last = (st: (typeof stories)[number]) => Math.max(0, ...st.episodes.map((e) => prog?.[e.id]?.ts ?? 0));
      return [...stories].sort((a, b) => last(b) - last(a))[0]?.title ?? '';
    },
    [],
  );
  const [start, setStart] = useState<StudyMode | null>(null);
  const comp = useCachedQuery('comprehension', () => comprehension(), []);
  const testDate = useCachedQuery('levelTestDate', async () => (await db.kv.get('levelTestDate'))?.value as string | undefined, []);
  const measured = useCachedQuery(`measured:${imp?.asOf ?? ''}`, () => latestMeasure(imp ?? null), [imp?.asOf]);
  const measureNeed = useCachedQuery(`measureNeed:${imp?.asOf ?? ''}`, () => newSinceMeasure(imp ?? null), [imp?.asOf]);
  const [goalOpen, setGoalOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  /**
   * 앱을 켠 뒤 처음 홈이 뜰 때의 순서 (말해보카 60fps 녹화 실측 2026-11-11, 홈이 보인 순간 기준):
   * +0.13초 마스코트, +0.28~0.90초 고리 숫자가 0 에서 차오름, +0.33초 리본이 위에서 내려옴(0.15초),
   * +0.47초 환영 토스트가 0.2초 동안 나타나고 +2.97초에 0.12초 동안 위로 사라진다.
   * 탭을 오가며 홈으로 돌아올 때는 이 순서 없이 한 번에 다 보인다.
   */
  const [intro] = useState(() => !sessionStorage.getItem('welcomed'));
  /**
   * 학습 화면에서 홈으로 돌아왔을 때 (말해보카 60fps 녹화): 홈이 한 프레임에 뜬 다음 곧바로 고리 숫자가 0 에서 다시 차오르고,
   * 리본이 다시 내려오고, '오늘' 막대가 0 에서 자란다. 환영 토스트는 없다.
   */
  const [replay] = useState(() => !!sessionStorage.getItem('homeReplay'));
  // 표시는 화면이 실제로 뜬 뒤에 지운다 (그리는 도중 지우면, React 가 그리기를 한 번 더 할 때 값이 사라져 있다)
  useEffect(() => {
    sessionStorage.removeItem('homeReplay');
  }, []);
  // "N 연속 학습!" 화면이 홈을 덮고 있었다면, 그것이 닫힌 뒤에 다시 채우기를 한 번 더 보여 준다 (실제 앱: 확인을 누른 뒤 홈이 채워진다)
  const [replayRun, setReplayRun] = useState(0);
  /**
   * 방금 "N 연속 학습!" 창을 닫고 온 홈: 연속 학습 카드가 어제 모습(숫자 N−1 · 꺼진 불꽃 · 빈 오늘 칸)으로 뜬 뒤 0.55초에 오늘 모습으로 바뀌며
   * 불꽃이 붙고 금빛 고리가 오늘 칸으로 모여 금화가 찍힌다 (말해보카 60fps 녹화 2026-11-28 — StreakCard 의 gain).
   */
  const [gain, setGain] = useState(() => !!sessionStorage.getItem(STREAK_GAIN_KEY));
  useEffect(() => {
    sessionStorage.removeItem(STREAK_GAIN_KEY);
  }, []);
  useEffect(() => {
    const on = () => {
      setGain(!!sessionStorage.getItem(STREAK_GAIN_KEY));
      sessionStorage.removeItem(STREAK_GAIN_KEY);
      setReplayRun((n) => n + 1);
    };
    window.addEventListener('streakpop-closed', on);
    return () => window.removeEventListener('streakpop-closed', on);
  }, []);
  // 앱(APK)에서는 시스템 스플래시 아이콘이 0.25초쯤 걷히는 동안 홈이 가려져 있으므로 그만큼 늦게 시작한다
  const lag = intro && isNativeApp() ? 250 : 0;
  const [toast, setToast] = useState<'in' | 'out' | null>(null);
  const ready = !!settings;
  useEffect(() => {
    if (!ready || !intro) return;
    sessionStorage.setItem('welcomed', '1');
    const timers = [window.setTimeout(() => setToast('in'), 467 + lag), window.setTimeout(() => setToast('out'), 2967 + lag), window.setTimeout(() => setToast(null), 3100 + lag)];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [ready, intro, lag]);
  // '오늘' 막대: 학습 정보 카드가 화면에 다 들어왔을 때(하단 탭 위) 한 번 자라난다. 홈에 들어올 때마다 다시.
  const studyRef = useRef<HTMLAnchorElement>(null);
  const [todayBar, setTodayBar] = useState(replay);
  useEffect(() => {
    const el = studyRef.current;
    if (!el || todayBar) return;
    if (typeof IntersectionObserver === 'undefined') {
      setTodayBar(true);
      return;
    }
    const io = new IntersectionObserver((es) => es.some((e) => e.intersectionRatio >= 0.999) && setTodayBar(true), { threshold: 1, rootMargin: '0px 0px -53.333px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ready, todayBar]);
  if (!settings) return null;

  const byDate = new Map((daily ?? []).map((d) => [d.date, d]));
  const t = byDate.get(today);
  const vocabTotal = daySolved(t);
  const total = homeMode === 'vocab' ? vocabTotal : modeSolved(t?.byMode?.[homeMode]);
  const goal = homeMode === 'grammar' ? settings.grammarGoal : homeMode === 'listening' ? settings.listeningGoal : homeMode === 'expr' ? settings.exprGoal : homeMode === 'talk' ? settings.talkGoal : settings.dailyGoal;
  const pct = Math.round((total / goal) * 100);
  const met = total >= goal;
  const last7 = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 6));
  // 복습 정답률: 오늘의 하루 기록(복습 정답 / 복습)으로 — 옮겨온 날도 같은 값이 나온다. 그 수를 세기 전의 줄이면 복습 기록으로
  const md = homeMode === 'vocab' ? t : t?.byMode?.[homeMode];
  const accToday = md && (md.reviews ?? 0) > 0 ? (md.rvCorrect != null ? md.rvCorrect / md.reviews : (acc ?? null)) : null;

  return (
    <div
      key={replayRun}
      className={`screen home hm-${homeMode} ${intro && !replayRun ? 'intro' : replay || replayRun ? 'replay' : ''}${settings.leftHanded ? ' lefty' : ''}`}
      style={lag ? ({ '--lag': `${lag}ms` } as CSSProperties) : undefined}
      // 실제 앱은 홈을 처음 건드리는 순간에도 '오늘' 막대가 자라난다 (카드가 다 보이지 않아도)
      onTouchStart={todayBar ? undefined : () => setTodayBar(true)}
    >
      {toast && (
        <div className={`home-toast ${toast}`}>
          <em>
            <KoText text={`'${settings.nickname}'`} />
          </em>{' '}
          님 환영합니다.
        </div>
      )}
      <header className="home-head">
        <button className="head-menu" onClick={() => nav('/settings')} aria-label="설정 메뉴">
          <MenuGlyph />
          <span>
            <KoText text={settings.nickname} />
          </span>
        </button>
        <button className="head-bell" onClick={() => nav('/inbox')} aria-label="알림함">
          <BellGlyph />
        </button>
      </header>

      <StreakCard
        today={today}
        byDate={byDate}
        goal={settings.dailyGoal}
        goals={{ vocab: settings.dailyGoal, grammar: settings.grammarGoal, expr: settings.exprGoal, talk: settings.talkGoal, listening: settings.listeningGoal }}
        marks={imp?.marks}
        streak={streak ?? 0}
        range={importedRange(imp)}
        target={settings.streakGoal}
        repaired={repaired}
        gain={gain && streak != null}
      />

      <section className="main-card">
        <div className="main-body">
          {met && (
            <span className="ribbon">
              <span className="ribbon-face" />
              <HRibbonTrophy />
            </span>
          )}
          {/* 학습 알림 켜고 끄기 (말해보카: 카드 오른쪽 위 알약. 꺼져 있으면 회색 종 + OFF) */}
          <button
            className={`notify-pill ${settings.notifyStudy ? 'on' : ''}`}
            aria-label={settings.notifyStudy ? '학습 알림 끄기' : '학습 알림 켜기'}
            onClick={() => {
              const on = !settings.notifyStudy;
              void saveSettings({ notifyStudy: on });
              if (on && isNativeApp()) void nativeNotifyRequest().catch(() => undefined);
              else if (on && typeof Notification !== 'undefined') void Notification.requestPermission().catch(() => undefined);
            }}
          >
            <span className="np-knob">
              <HBell />
            </span>
            <span className="np-text" lang="en">
              {settings.notifyStudy ? 'ON' : 'OFF'}
            </span>
          </button>
          <div className="main-mascot">
            <Mascot size={72} mood={met ? 'cheer' : 'happy'} />
          </div>
          <div className="main-row" key={homeMode}>
            <div className="main-text">
              <Link to="/stats" className={`acc-line${homeMode === 'talk' || homeMode === 'listening' ? ' none' : ''}`}>
                <HBadge />
                <span>복습 정답률</span>
                <span lang="en">{accToday == null ? '-%' : `${Math.round(accToday * 100)}%`}</span>
                <svg className="acc-chev" width="4" height="6.667" viewBox="0 0 4 6.667" aria-hidden="true">
                  <polyline points="0.650,0.650 3.350,3.333 0.650,6.017" fill="none" stroke="currentColor" strokeWidth="1.200" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
              <h2>
                {MODE_TITLE[homeMode]}
                {(homeMode === 'expr' || homeMode === 'talk') && (
                  <sup className="beta" lang="en">
                    beta
                  </sup>
                )}
              </h2>
              {homeMode === 'expr' ? (
                <Link to="/expr/courses" className="sub-line">
                  <span>학습 코스</span>
                  <i />
                  <KoText text={courseName ?? ''} />
                </Link>
              ) : homeMode === 'talk' ? (
                <Link to="/talk" className="sub-line">
                  <span>스토리</span>
                  <i />
                  <KoText text={storyName ?? ''} />
                </Link>
              ) : (
                <button className="goal-line-btn" onClick={() => setGoalOpen(true)}>
                  하루 목표 <b lang="en">{goal}</b> 개 <HPencil />
                </button>
              )}
            </div>
            {homeMode !== 'expr' && homeMode !== 'talk' && <GaugeRing percent={pct} size={63.333} stroke={5} intro={intro || replay || replayRun > 0} introLag={(replay || replayRun > 0) && !intro ? -250 : lag} />}
          </div>
          {/* 턱(아래 그림자)은 움직이지 않는 받침으로 그리고 버튼 면만 내려앉는다 — 면·그림·빛줄기의 움직임이 모두 같은 박자로 돌게 transform 만 쓴다 */}
          <div className={`today-seat m-${homeMode}`}>
            <button
              className={`today-btn m-${homeMode}`}
              onClick={() =>
                homeMode === 'vocab'
                  ? setExtraOpen(true)
                  : homeMode === 'expr'
                    ? nav('/expr')
                    : homeMode === 'talk'
                      ? nav('/talk')
                      : setStart(homeMode)
              }
            >
              <span className={`btn-ic ${met ? 'spin' : ''}`}>{met ? <HStar /> : <HBookOpen />}</span>
              {met ? '추가' : '오늘의'} {MODE_BTN[homeMode]}
            </button>
          </div>
        </div>
        <div className="mode-tabs">
          <button className={`mode-tab vocab ${homeMode === 'vocab' ? 'active' : ''}`} onClick={() => void saveSettings({ homeMode: 'vocab' })} aria-label="어휘 학습">
            <HTabVocab done={vocabTotal >= settings.dailyGoal} />
          </button>
          {MODE_TABS.filter((m) => !settings.homeTabs || !m.mode || settings.homeTabs.includes(m.mode)).map((m) => (
            <button
              key={m.key}
              className={`mode-tab ${m.key} ${m.mode && homeMode === m.mode ? 'active' : ''}`}
              onClick={() => m.mode && void saveSettings({ homeMode: m.mode })}
              aria-label={m.label}
            >
              {m.key === 'grammar' ? <HTabGrammar done={modeSolved(t?.byMode?.grammar) >= settings.grammarGoal} /> : m.icon}
            </button>
          ))}
          <button className="mode-gear" onClick={() => nav('/settings')} aria-label="설정">
            <HGear />
          </button>
        </div>
      </section>

      <Link to="/stats" className="info-card study-card" ref={studyRef}>
        <div className="info-card-head">
          <h3>학습 정보</h3>
          <HChevron />
        </div>
        <ul className="mode-legend">
          <li className="m-voca">어휘</li>
          <li className="m-grammar">문법</li>
          <li className="m-expr">표현</li>
          <li className="m-talk">실전 회화</li>
          <li className="m-listen">리스닝</li>
        </ul>
        <WeekBars days={last7} byDate={byDate} today={today} grown={todayBar} />
        <div className="time-row">
          <span>시간</span>
          {/* 오늘 아직 학습하지 않았으면 둘 다 '-' (실제 앱 2026-11-29 새 날 화면) */}
          <b lang="en" className={dayTotal(t) === 0 && dayTime(t) === 0 ? 'nil' : undefined}>
            {dayTotal(t) === 0 && dayTime(t) === 0 ? '-' : formatClock(dayTime(t))}
          </b>
          <i />
          <span>문제</span>
          <b lang="en" className={dayTotal(t) === 0 && dayTime(t) === 0 ? 'nil' : undefined}>
            {dayTotal(t) === 0 && dayTime(t) === 0 ? '-' : dayTotal(t)}
          </b>
        </div>
      </Link>

      <section className="info-card power-card">
        <Link to="/stats?tab=vocab" className="power-head">
          <span className="power-icon">
            <HTrophy />
          </span>
          <div className="power-text">
            <p>
              어휘력 상위{' '}
              <em lang="en">
                {measured ? measured.percentile : homePct(settings.level ?? 10, comp ?? null, imp ?? null, testDate)}
                <i>%</i>
              </em>
            </p>
            <small>
              <KoText text={measured ? `${measured.date} 측정 결과` : (vocabDateText(imp, testDate)?.replace(/측정$/, '측정 결과') ?? '아직 측정하지 않았어요')} />
            </small>
          </div>
          <HChevron />
        </Link>
        {/* 실제 앱: 마지막 측정 뒤 새 단어 20개를 배워야 다시 잴 수 있다("새로운 어휘 N개 더 학습 후 측정 가능" — 학습 통계 > 어휘력) */}
        {measureNeed === 0 && (
          <button className="power-btn" onClick={() => nav('/measure')}>
            지금 측정가능
          </button>
        )}
      </section>

      {/* 실제 앱의 이 줄은 상점·도전과제·사전·내 단어장. 상점·도전과제는 만들지 않으므로 그 자리에 학습한 어휘·오답노트를 둔다 (사전·내 단어장은 같은 자리) */}
      <section className="info-card icon-grid">
        <GridItem to="/words" label="학습한 어휘">
          <HLearned />
        </GridItem>
        <GridItem to="/wrongs" label="오답노트">
          <HNote />
        </GridItem>
        <GridItem to="/dict" label="사전">
          <HDict />
        </GridItem>
        <GridItem to="/wordbook" label="내 단어장">
          <HHeart />
        </GridItem>
      </section>

      {goalOpen && (
        <GoalModal
          presets={homeMode === 'vocab' ? VOCAB_PRESETS : MODE_PRESETS}
          current={goal}
          onClose={() => setGoalOpen(false)}
          onSave={(n) => {
            void saveSettings(
              homeMode === 'grammar' ? { grammarGoal: n } : homeMode === 'listening' ? { listeningGoal: n } : homeMode === 'expr' ? { exprGoal: n } : homeMode === 'talk' ? { talkGoal: n } : { dailyGoal: n },
            );
            setGoalOpen(false);
          }}
        />
      )}
      {start && <ModeStart mode={start} onClose={() => setStart(null)} />}
      {extraOpen && <ExtraStudySheet todayTotal={total} goal={goal} met={met} onClose={() => setExtraOpen(false)} onStart={(target) => nav(`/quiz?target=${target}`)} />}
    </div>
  );
}

function StreakCard({
  today,
  byDate,
  goal,
  goals,
  marks,
  streak,
  range,
  target: manual,
  repaired,
  gain = false,
}: {
  today: string;
  byDate: Map<string, DailyRow>;
  goal: number;
  goals: Partial<Record<StudyMode, number>>;
  marks?: Record<string, 'T' | 'S' | 'R'>;
  streak: number;
  range: DayRange | null;
  target?: number;
  repaired?: Set<string>;
  /** 방금 오늘의 연속 학습을 달성하고 돌아왔다: 어제 모습에서 오늘 모습으로 바뀌는 연출을 한 번 보여 준다 */
  gain?: boolean;
}) {
  // 말해보카(플립 360px 폭 실측): 지난 5일 + 오늘 + 내일 = 7칸 (오늘 아래 ▲, 목표 달성 🏆, 학습만 한 날 ★, 안 한 날·미래는 요일 글자)
  const week = Array.from({ length: 7 }, (_, i) => shiftDate(today, i - 5));
  /** 연출의 단계: 0 = 어제 모습(0.55초 동안), 1 = 바뀌는 중, 2 = 평소 */
  const [phase, setPhase] = useState(gain ? 0 : 2);
  useEffect(() => {
    if (!gain) return;
    const t = window.setTimeout(() => setPhase(1), 550);
    return () => window.clearTimeout(t);
  }, [gain]);
  const pre = phase === 0;
  const did = (d: string) => (d === today && pre ? false : studied(byDate.get(d)) || inRange(range, d) || !!repaired?.has(d));
  // 오늘 아직 학습 전이면 띠는 어제에서 끝나고 오늘 칸은 빈 동그라미다 (말해보카 2026-11-28)
  const inRun = (d: string) => d <= today && did(d);
  const target = manual ?? (STREAK_GOALS.find((g) => g > streak) ?? streak + 100);
  // 저녁까지 오늘 학습을 안 했으면 꺼진 불꽃에 빨간 느낌표가 붙는다 (플립: 17:13 에는 없고 21:04 에는 있다 — 경계는 확인하지 못해 18시로 둔다)
  const hour = new Date().getHours();
  const warn = !did(today) && (hour >= 18 || hour < 4);
  return (
    <Link to="/streak" className={`streak-card${phase === 1 ? ' gain' : ''}`}>
      <span className={`flame-big ${did(today) ? '' : 'off'}`}>
        {phase === 1 ? (
          <>
            <span className="sg-flame">
              <HFlame off />
              <HFlame />
            </span>
            <i className="sg-ember e1" />
            <i className="sg-ember e2" />
            <i className="sg-ember e3" />
          </>
        ) : (
          <HFlame off={!did(today)} />
        )}
        {warn && <HFlameWarn />}
      </span>
      {phase === 1 && (
        <span className="sg-clip" aria-hidden="true">
          <i className="sg-halo" />
        </span>
      )}
      <div className="streak-main">
        <div className="streak-top">
          <p className="streak-text">
            연속 학습 <b lang="en">{pre ? Math.max(0, streak - 1) : streak}</b>일
          </p>
          <span className="streak-goal">
            <HFlag /> 내 목표{' '}
            <b>{target}일</b>
          </span>
          <HChevron />
        </div>
        <div className="week-row">
          {week.map((d, i) => {
            const on = inRun(d);
            const prev = i > 0 && inRun(week[i - 1]);
            const nextOn = i < week.length - 1 && inRun(week[i + 1]);
            // 어제 모습일 때는 오늘 칸이 아직 비어 있다
            const row = d === today && pre ? undefined : byDate.get(d);
            const cls = ['day', on ? 'on' : '', on && !prev ? 'start' : '', on && !nextOn ? 'end' : '', d === today ? 'today' : '', d > today ? 'future' : '']
              .filter(Boolean)
              .join(' ');
            const stamp =
              (goalMet(row, goal) || (!row && inRange(range, d)) || (did(d) && !!marks?.[d] && marks[d] !== 'R')) && stampOf(row, marks?.[d], goals) === 'gold' ? (
                <span className="stamp gold">
                  <HCoin />
                </span>
              ) : did(d) ? (
                <span className="stamp star">
                  <Icon name="star" size={16} />
                </span>
              ) : (
                <span className="stamp">{WEEKDAYS_KO[dayOfWeek(d)]}</span>
              );
            return (
              <span key={d} className={cls}>
                {d === today && phase === 1 ? (
                  // 바뀌는 중: 요일 글자 위에 금화가 빛살과 함께 나타난다
                  <>
                    <span className="stamp">{WEEKDAYS_KO[dayOfWeek(d)]}</span>
                    <span className="sg-stamp">
                      <i className="sg-rays" />
                      {stamp}
                    </span>
                  </>
                ) : (
                  stamp
                )}
                {d === today && <HTodayMark />}
              </span>
            );
          })}
        </div>
      </div>
    </Link>
  );
}

function WeekBars({ days, byDate, today, grown }: { days: string[]; byDate: Map<string, DailyRow>; today: string; grown: boolean }) {
  const max = Math.max(1, ...days.map((d) => dayTotal(byDate.get(d))));
  return (
    <div className="week-bars">
      {days.map((d) => {
        const row = byDate.get(d);
        return (
          <div key={d} className="wb-col">
            <div className="wb-track">
              {dayTotal(row) > 0 ? (
                <div className={`wb-stack ${d === today ? (grown ? 'grow' : 'wait') : ''}`} style={{ height: `${(dayTotal(row) / max) * 100}%` }}>
                  {BAR_MODES.map(([m, c]) => {
                    const n = dayTotal(row, m);
                    return n > 0 ? <span key={m} className="wb-fill" style={{ flexGrow: n, background: c }} /> : null;
                  })}
                </div>
              ) : (
                // 학습하지 않은 날: 바닥의 회색 토막 (말해보카 2026-11-28)
                <div className="wb-stack zero" />
              )}
            </div>
            <span className={`wb-x ${d === today ? 'today' : ''}`}>{d === today ? '오늘' : WEEKDAYS_KO[dayOfWeek(d)]}</span>
          </div>
        );
      })}
    </div>
  );
}

function GridItem({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <Link to={to} className="grid-item">
      <span className="grid-ic">{children}</span>
      <span>{label}</span>
    </Link>
  );
}
