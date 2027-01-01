import { db } from '../db';
import type { DailyRow, ImportedProgress, ModeDay, StudyMode } from '../types';
import { getImported, importedRange, inRange, type DayRange } from './imported';
import { isKnownOrSolid } from './scheduler';
import { STREAK_MIN_QUESTIONS, shiftDate, studyDateOf } from './time';

/** 그날 푼 문제 수 (mode 없으면 모든 모드 합) */
export function dayTotal(d: DailyRow | undefined, mode?: StudyMode): number {
  if (!d) return 0;
  if (mode === 'vocab') return d.total;
  if (mode) return d.byMode?.[mode]?.total ?? 0;
  return d.total + Object.values(d.byMode ?? {}).reduce((s, m) => s + (m?.total ?? 0), 0);
}

/**
 * 학습량 그래프 · 연간 학습 칸이 세는 수 (말해보카 실측 2026-11-28: 주 합계와 학습별 탭을 맞대어 확인).
 * 어휘는 푼 문제 전부, 다른 모드는 목표에 쳐 주는 수(문법 · 표현은 한 번에 맞힌 문제)만 센다.
 */
export function dayAmount(d: Pick<DailyRow, 'total' | 'byMode'> | undefined, mode?: StudyMode): number {
  if (!d) return 0;
  const m1 = (m: ModeDay | undefined) => m?.solved ?? m?.total ?? 0;
  if (mode === 'vocab') return d.total;
  if (mode) return m1(d.byMode?.[mode]);
  return d.total + Object.values(d.byMode ?? {}).reduce((s, m) => s + m1(m), 0);
}

/** 이 앱에서 푼 문제 수 (말해보카에서 옮겨온 몫을 뺀 것) */
export function localTotal(d: DailyRow | undefined): number {
  return d ? Math.max(0, dayTotal(d) - dayTotal(d.imp as DailyRow | undefined)) : 0;
}

/**
 * 연간 학습 칸의 단계 (말해보카 실측 2026-11-28): 그 페이지에서 학습한 날을 문제 수가 적은 순으로 세워 넷으로 나눈다.
 * 수가 같으면 늦은 날이 아래다. 학습한 날이 n 일이면 k 번째(1부터) 날의 단계 = ceil(4k / n).
 * (331일: 82 · 83 · 83 · 83, 144일: 36씩 — 하루 20문제인 날이 반을 넘어도 고르게 갈리는 까닭)
 */
export function heatLevels(amounts: Map<string, number>): Map<string, number> {
  const days = [...amounts.entries()].filter(([, n]) => n > 0).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? 1 : -1));
  const out = new Map<string, number>();
  days.forEach(([d], k) => out.set(d, Math.ceil(((k + 1) * 4) / days.length)));
  return out;
}

/** 그날 목표를 채운 모드의 수 (연속 학습 달력: 하나면 금화, 둘 이상이면 별 금화) */
export function goalsMet(d: DailyRow | undefined, goals: Partial<Record<StudyMode, number>>): number {
  if (!d) return 0;
  let n = goalMet(d, goals.vocab ?? 20) && daySolved(d) > 0 ? 1 : 0;
  for (const [m, v] of Object.entries(d.byMode ?? {}) as [StudyMode, ModeDay][]) {
    const g = goals[m];
    if (g && (v.solved ?? v.total) >= g) n++;
  }
  return n;
}

/**
 * 연속 학습 달력 · 홈 주간 줄의 표시 (말해보카 실측 2026-11-28: 별 금화 185일 ≈ 문법 트로피 181개 — 두 모드 이상 목표를 채운 날).
 * 옮겨온 날은 그 앱의 표시(mark)를 그대로 쓴다.
 */
export function stampOf(d: DailyRow | undefined, mark: 'T' | 'S' | 'R' | undefined, goals: Partial<Record<StudyMode, number>>): 'gold' | 'star' {
  if (mark && localTotal(d) === 0) return mark === 'S' ? 'star' : 'gold';
  return mark === 'S' || goalsMet(d, goals) >= 2 ? 'star' : 'gold';
}

/** 정답률의 분자 · 분모: 복습 정답 / 복습 (말해보카). 복습 정답을 따로 세지 않은 옛 기록은 맞힌 수 / 전체 */
export function accParts(d: Pick<DailyRow, 'correct' | 'total' | 'reviews' | 'rvCorrect'>): [number, number] {
  return d.rvCorrect != null ? [Math.min(d.rvCorrect, d.reviews), d.reviews] : [d.correct, d.total];
}

/** 백분율은 내림한다 (실제 앱 2026-11-27 · 12-07: 복습 11/13 → 84%, 8/13 → 61%) */
export function pctOf(n: number, d: number): number {
  return d > 0 ? Math.floor((n * 100) / d) : 0;
}

/** 비율(0 ~ 1)로만 아는 값을 같은 규칙으로 적는다 (0.57 * 100 = 56.99… 같은 오차를 막는다) */
export function pctOfRate(rate: number): number {
  return Math.floor(rate * 100 + 1e-9);
}

/** 그날 모든 모드의 학습 시간 */
export function dayTime(d: DailyRow | undefined): number {
  if (!d) return 0;
  return d.timeMs + Object.values(d.byMode ?? {}).reduce((s, m) => s + (m?.timeMs ?? 0), 0);
}

/** '보통 X요일에는?' 이 돌아보는 주의 수 (오늘은 빼고 지난 13주 = 91일) */
export const HABIT_WEEKS = 13;

/**
 * '보통 X요일에는?' 의 평균: 오늘을 뺀 지난 13주의 같은 요일 가운데 학습한 날만 센다.
 * 실제 앱의 세 날(토 11-07 22문제 · 금 11-27 21문제 · 월 12-07 20문제)에 모두 맞는 규칙이다 —
 * 오늘을 넣거나 어휘 문제만 세면 문제 수가 어긋난다.
 */
export function weekdayHabit(byDate: Map<string, DailyRow>, today: string): { min: number; q: number; days: number } | null {
  let ms = 0;
  let q = 0;
  let days = 0;
  for (let i = 1; i <= HABIT_WEEKS; i++) {
    const r = byDate.get(shiftDate(today, -7 * i));
    if (!r || dayTotal(r) <= 0) continue;
    ms += dayTime(r);
    q += dayTotal(r);
    days += 1;
  }
  if (!days) return null;
  return { min: Math.round(ms / days / 60000), q: Math.round(q / days), days };
}

export function studied(d: DailyRow | undefined): boolean {
  return dayTotal(d) >= STREAK_MIN_QUESTIONS;
}

/** 오늘 목표에 들어가는 문제 수 (정답 보기 제외). 예전 기록은 total 로 */
export function daySolved(d: DailyRow | undefined): number {
  return d?.solved ?? d?.total ?? 0;
}

export function goalMet(d: DailyRow | undefined, currentGoal: number): boolean {
  return !!d && daySolved(d) >= (d.goal ?? currentGoal);
}

/** 학습 통계 > 학습별의 모드(발음 구분 연습은 따로 세지 않는다) */
export type StatMode = Exclude<StudyMode, 'pairs'>;

/** 어휘 외 모드의 하루 기록을 어휘와 같은 모양으로 */
export function modeDayView(d: DailyRow, mode: StatMode, goal: number): DailyRow {
  if (mode === 'vocab') return d;
  const m = d.byMode?.[mode];
  return { date: d.date, total: m?.total ?? 0, solved: m?.solved, newWords: m?.newItems ?? 0, reviews: m?.reviews ?? 0, correct: m?.correct ?? 0, rvCorrect: m?.rvCorrect, timeMs: m?.timeMs ?? 0, knownNew: 0, goal };
}

/**
 * 모드별 누적(트로피 · 총 학습 문제 · 총 학습 시간). 학습 통계 > 학습별과 표현 코스 지도의 머리줄이 같이 쓴다.
 * 말해보카의 수와 맞도록: 하루 기록의 합 + (그 앱의 누적 − 하루 기록으로 옮겨 온 몫 = 하루 기록에 없는 나머지).
 */
export function modeTotals(daily: DailyRow[], imp: ImportedProgress | null | undefined, mode: StatMode, goal: number): { trophies: number; questions: number; timeMs: number } {
  const rows = daily.map((d) => modeDayView(d, mode, goal));
  const st = imp?.stats?.[mode];
  const moved = st ? daily.filter((d) => d.imp).map((d) => modeDayView(d.imp as DailyRow, mode, goal)) : [];
  const sum = (list: DailyRow[], f: (d: DailyRow) => number) => list.reduce((s, d) => s + f(d), 0);
  return {
    trophies: Math.max(0, rows.filter((d) => d.total > 0 && goalMet(d, goal)).length + (st ? (st.trophies ?? 0) - moved.filter((d) => goalMet(d, goal)).length : 0)),
    questions: Math.max(0, sum(rows, (d) => d.total) + (st ? (st.questions ?? 0) - sum(moved, (d) => d.total) : 0)),
    timeMs: Math.max(0, sum(rows, (d) => d.timeMs) + (st ? (st.timeMs ?? 0) - sum(moved, (d) => d.timeMs) : 0)),
  };
}

/** 복구펜으로 채운 날 */
export async function getRepairedDays(): Promise<Set<string>> {
  return new Set(((await db.kv.get('repairedDays'))?.value as string[] | undefined) ?? []);
}

/** 복구펜 1개를 써서 하루를 학습한 날로 채운다 */
export async function repairDay(date: string): Promise<boolean> {
  const pens = ((await db.kv.get('repairPens'))?.value as number | undefined) ?? 0;
  if (pens <= 0) return false;
  const days = await getRepairedDays();
  days.add(date);
  await db.kv.put({ key: 'repairedDays', value: [...days] });
  await db.kv.put({ key: 'repairPens', value: pens - 1 });
  return true;
}

/** 연속 학습이 30일 단위에 닿으면 복구펜 1개 지급 */
export async function grantRepairPen(streak: number): Promise<void> {
  if (streak <= 0 || streak % 30 !== 0) return;
  const last = ((await db.kv.get('repairPenAt'))?.value as number | undefined) ?? 0;
  if (last >= streak) return;
  const pens = ((await db.kv.get('repairPens'))?.value as number | undefined) ?? 0;
  await db.kv.put({ key: 'repairPens', value: pens + 1 });
  await db.kv.put({ key: 'repairPenAt', value: streak });
}

export async function computeStreak(now: Date = new Date()): Promise<number> {
  const rows = await db.daily.toArray();
  const range = importedRange(await getImported(now));
  const repaired = await getRepairedDays();
  // 옮겨온 날은 옮겨온 연속 학습 구간(range)으로만 센다 — 말해보카의 수와 어긋나지 않게 (그 앱은 475일, 달력의 표시는 476칸)
  const totals = new Map(rows.map((r) => [r.date, localTotal(r)]));
  const ok = (d: string) => (totals.get(d) ?? 0) >= STREAK_MIN_QUESTIONS || inRange(range, d) || repaired.has(d);
  let date = studyDateOf(now);
  // 오늘 아직 기준을 못 채웠으면 어제부터 센다 (오늘은 아직 끊긴 게 아님)
  if (!ok(date)) date = shiftDate(date, -1);
  let streak = 0;
  while (ok(date)) {
    streak++;
    date = shiftDate(date, -1);
  }
  return streak;
}

export function bestStreak(rows: DailyRow[], range?: DayRange | null): number {
  const set = new Set(rows.filter((r) => localTotal(r) >= STREAK_MIN_QUESTIONS).map((r) => r.date));
  if (range) for (let d = range.from; d <= range.to; d = shiftDate(d, 1)) set.add(d);
  const days = [...set].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && shiftDate(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export async function countKnownWords(): Promise<number> {
  const cards = await db.cards.toArray();
  return cards.filter(isKnownOrSolid).length;
}

export async function countDue(now: Date = new Date()): Promise<number> {
  return db.cards.where('due').belowOrEqual(now).count();
}

export async function countAvailableNew(): Promise<number> {
  const [words, cards] = await Promise.all([db.words.count(), db.cards.count()]);
  return Math.max(0, words - cards);
}

/** 최근 7일 복습 문제 정답률(힌트 없이 한 번에 맞힌 비율) */
export async function reviewAccuracy(days = 7, now: Date = new Date(), mode: StudyMode = 'vocab'): Promise<number | null> {
  const from = shiftDate(studyDateOf(now), -(days - 1));
  const rows = await db.reviews
    .where('studyDate')
    .aboveOrEqual(from)
    .filter((r) => !r.isNew && !r.isTest && (r.studyMode ?? 'vocab') === mode)
    .toArray();
  if (!rows.length) return null;
  return rows.filter((r) => r.firstTry && r.hints === 0).length / rows.length;
}

/** 최근 새 단어 중 처음부터 알던 비율 (어휘 이해도) */
export async function comprehension(limit = 100): Promise<number | null> {
  const rows = await db.reviews.orderBy('ts').reverse().filter((r) => r.isNew).limit(limit).toArray();
  if (!rows.length) return null;
  return rows.filter((r) => r.firstTry && r.hints === 0).length / rows.length;
}

/** 레벨 경계에 해당하는 대략적인 빈도 순위 (레벨 n까지 익히면 상위 n번째 단어까지) */
const LEVEL_RANK = [0, 150, 300, 500, 700, 1000, 1300, 1600, 2000, 2400, 2800, 3300, 3800, 4300, 4900, 5500, 6100, 6800, 7500, 8200, 9000, 10000, 11000, 12000, 13000, 14000, 15000, 16500, 18000, 19500, 21000];

/** 레벨과 이해도로 아는 어휘 수를 대략 추정 */
export function estimateVocab(level: number, rate: number | null): number {
  const lv = Math.min(30, Math.max(1, level));
  const lo = LEVEL_RANK[lv - 1];
  const hi = LEVEL_RANK[lv];
  return Math.round((lo + (hi - lo) * (rate ?? 0.7)) / 10) * 10;
}

/** 화면에 보여줄 어휘 수: 들여온 기록이 더 최신이면 그 값, 아니면 추정치 */
export function displayVocab(level: number, rate: number | null, imp?: ImportedProgress | null, testDate?: string | null): number {
  if (imp?.vocabSize && (!testDate || testDate <= imp.asOf)) return imp.vocabSize;
  return estimateVocab(level, rate);
}

/** 어휘력 날짜 설명 */
export function vocabDateText(imp?: ImportedProgress | null, testDate?: string | null): string | null {
  if (testDate && (!imp || testDate > imp.asOf)) return `${testDate} 측정`;
  if (imp?.vocabSize) return `${imp.vocabHistory?.[imp.vocabHistory.length - 1]?.date ?? imp.asOf} 측정`;
  return null;
}

/** 어휘 수로 본 대략적인 상위 비율 (성인 기준, 추정) */
export function percentileOf(vocab: number): number {
  const table: [number, number][] = [
    [22000, 0.1],
    [20000, 0.3],
    [17000, 1],
    [14000, 3],
    [12000, 6],
    [10000, 12],
    [8000, 22],
    [6000, 38],
    [4000, 58],
    [2000, 80],
  ];
  for (const [v, p] of table) if (vocab >= v) return p;
  return 95;
}

/** 어휘력 측정 결과 (문제 없이 학습 기록으로 계산, 말해보카 2026 방식) */
export interface Measure {
  date: string;
  vocab: number;
  comprehension: number;
  percentile: number;
  level?: number;
}
export async function saveMeasure(m: Measure): Promise<void> {
  await db.kv.put({ key: 'measured', value: m });
  const hist = ((await db.kv.get('vocabHistory'))?.value as { date: string; vocab: number; level?: number }[] | undefined) ?? [];
  await db.kv.put({ key: 'vocabHistory', value: [...hist.filter((h) => h.date !== m.date), { date: m.date, vocab: m.vocab, level: m.level }] });
}
/** 가장 최근 측정 결과 (들여온 기록보다 새 것일 때만) */
export async function latestMeasure(imp?: ImportedProgress | null): Promise<Measure | null> {
  const m = (await db.kv.get('measured'))?.value as Measure | undefined;
  if (!m) return null;
  // 들여온 기록과 같은 날 측정했어도 측정이 더 새 것이다
  if (imp && m.date < imp.asOf) return null;
  return m;
}

/**
 * 어휘 수 → 어휘 등급. 말해보카의 측정 기록에서 본 것(12,043개 B1+ · 18,418개 B2 · 20,150개 이상 B2+)에 맞추고 나머지는 같은 간격으로 이었다.
 */
export function gradeOf(vocab: number): string {
  const table: [number, string][] = [
    [30000, 'C2'],
    [25000, 'C1'],
    [20000, 'B2+'],
    [15000, 'B2'],
    [10000, 'B1+'],
    [7000, 'B1'],
    [4000, 'A2+'],
    [2000, 'A2'],
    [800, 'A1+'],
  ];
  for (const [n, g] of table) if (vocab >= n) return g;
  return 'A1';
}

/** 측정이 다시 열리는 데 필요한 새 단어 수 (말해보카: "새로운 어휘 N개 더 학습 후 측정 가능" — 마지막 측정 뒤 새 단어 20개) */
export const MEASURE_NEED = 20;

/** 마지막 측정 뒤로 더 배워야 하는 새 단어 수 (0 이면 지금 측정할 수 있다) */
export async function newSinceMeasure(imp?: ImportedProgress | null): Promise<number> {
  const need = imp?.measureNeed ?? MEASURE_NEED;
  const m = (await db.kv.get('measured'))?.value as { date?: string } | undefined;
  const hist = imp?.vocabHistory ?? [];
  const lastImp = hist.length ? hist[hist.length - 1].date : null;
  const last = m?.date && (!lastImp || m.date >= lastImp) ? m.date : lastImp;
  const rows = await db.daily.toArray();
  // 실제 앱에서 읽어 온 남은 수가 있으면 그것이 기준이다(하루치를 어떻게 세는지 — 재도전 단어 · 덜 푼 날 — 는 화면만으로는 다 알 수 없다).
  // 읽은 날 뒤로 이 앱에서 잰 적이 없을 때만 쓰고, 그 날부터 이 앱에서 새로 배운 단어를 뺀다
  if (imp?.measureLeft != null && imp.measureLeftAsOf && (!m?.date || m.date < imp.measureLeftAsOf) && (!lastImp || lastImp <= imp.measureLeftAsOf)) {
    let local = 0;
    for (const r of rows) {
      if (r.date < imp.measureLeftAsOf) continue;
      local += Math.max(0, (r.newWords ?? 0) - (r.imp?.newWords ?? 0));
    }
    return Math.max(0, imp.measureLeft - local);
  }
  let n = 0;
  for (const r of rows) {
    if (last && r.date <= last) continue;
    // 옮겨온 날의 '새로 배운 + 이미 아는'에는 재도전 단어 둘이 섞여 있다(하루 계획이 새 단어 5 · 복습 13 · 재도전 2) → 5개까지만 센다
    const impNew = r.imp ? Math.min(5, r.imp.newWords ?? 0) : 0;
    n += impNew + Math.max(0, (r.newWords ?? 0) - (r.imp?.newWords ?? 0));
  }
  return Math.max(0, need - n);
}
