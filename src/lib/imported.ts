import { db } from '../db';
import type { DailyRow, ImportedProgress, ModeDay, Settings, StudyMode } from '../types';
import { knownCardRow } from './scheduler';
import { saveSettings } from './settings';
import { shiftDate, studyDateOf } from './time';

const KEY = 'imported';

/** 저장된 그대로의 옮겨온 기록 (연속 학습 구간을 늘리지 않은 것) */
export async function getImportedRaw(): Promise<ImportedProgress | null> {
  return ((await db.kv.get(KEY))?.value as ImportedProgress | undefined) ?? null;
}

/**
 * 옮겨온 기록은 어느 하루의 사진이라, 말해보카에서 계속 공부하고 있어도 이 앱에서는 이튿날부터 연속 학습이 끊긴 것으로 보였다(홈의 '연속 학습 0일').
 * 그 앱을 같이 쓰는 동안(until 이 비어 있음)에는 이 앱에 기록이 없는 날도 그 앱에서 공부한 것으로 보고 구간을 어제까지 늘린다.
 * until 에 날짜가 있으면 그날까지만 늘린다. 오늘은 늘리지 않는다(오늘 몫은 이 앱에서 풀어야 센다).
 */
export function withAssumedStreak(p: ImportedProgress, until: string | null | undefined, now: Date = new Date()): ImportedProgress {
  if (!p.streak || p.streak.days <= 0) return p;
  const yesterday = shiftDate(studyDateOf(now), -1);
  const to = until && until < yesterday ? until : yesterday;
  if (to <= p.streak.asOf) return p;
  const gap = Math.round((Date.parse(to) - Date.parse(p.streak.asOf)) / 86_400_000);
  return { ...p, streak: { days: p.streak.days + gap, asOf: to } };
}

/** 말해보카에서 옮겨온 기록 (연속 학습 구간은 withAssumedStreak 으로 늘린 것) */
export async function getImported(now: Date = new Date()): Promise<ImportedProgress | null> {
  const raw = await getImportedRaw();
  if (!raw) return null;
  const until = ((await db.kv.get('settings'))?.value as Partial<Settings> | undefined)?.realAppUntil;
  return withAssumedStreak(raw, until, now);
}

export interface DayRange {
  from: string;
  to: string;
}

/** 들여온 연속 학습 구간 */
export function importedRange(p: ImportedProgress | null | undefined): DayRange | null {
  if (!p?.streak || p.streak.days <= 0) return null;
  return { from: shiftDate(p.streak.asOf, -(p.streak.days - 1)), to: p.streak.asOf };
}

export function inRange(r: DayRange | null | undefined, date: string): boolean {
  return !!r && date >= r.from && date <= r.to;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z' -]/g, '').trim();

type Part = Omit<DailyRow, 'imp'>;
const DAY_MODES: StudyMode[] = ['grammar', 'expr', 'talk', 'listening'];
/** 모드별 문제당 평균 시간(초) — 하루 학습 시간을 모드에 나눌 때의 비중 (말해보카 누적 시간 / 누적 문제) */
const SEC_PER_Q: Record<string, number> = { vocab: 21.7, grammar: 24.7, expr: 16.2, talk: 307, listening: 39.8 };

/** 들여온 하루 기록 한 줄 → 이 앱의 하루 기록 꼴 */
export function importedDayPart(p: ImportedProgress, date: string): Part | null {
  const a = p.days?.[date];
  if (!a) return null;
  const [sec, vq, vNew, vKnown, vRev, vRc] = a;
  const det = p.dayDetail?.[date];
  const modeQ = DAY_MODES.map((_, i) => a[6 + i] ?? 0);
  // 하루 학습 시간은 모드별 (문제 수 x 문제당 평균 시간) 비율로 나눈다
  const weights = [vq * SEC_PER_Q.vocab, ...DAY_MODES.map((m, i) => (det?.[m]?.[0] ?? modeQ[i]) * SEC_PER_Q[m])];
  const wsum = weights.reduce((s, w) => s + w, 0) || 1;
  const ms = weights.map((w) => Math.round((sec * 1000 * w) / wsum));
  const part: Part = { date, total: vq, newWords: vNew + vKnown, knownNew: vKnown, reviews: vRev, correct: vNew + vKnown + vRc, rvCorrect: vRc, timeMs: ms[0], solved: vq, goal: p.goal ?? 20 };
  const byMode: Partial<Record<StudyMode, ModeDay>> = {};
  DAY_MODES.forEach((m, i) => {
    const d = det?.[m];
    const solved = d ? d[4] : modeQ[i];
    const total = d ? d[0] : modeQ[i];
    if (!total) return;
    const fresh = m === 'talk' || m === 'listening' ? total : Math.round(total * 0.3);
    byMode[m] = d
      ? { total, solved, newItems: d[1], reviews: d[2], correct: Math.min(total, solved), rvCorrect: d[3], timeMs: ms[i + 1] }
      : { total, solved, newItems: fresh, reviews: total - fresh, correct: total, timeMs: ms[i + 1] };
  });
  if (Object.keys(byMode).length) part.byMode = byMode;
  return part;
}

const NUMS = ['total', 'newWords', 'reviews', 'correct', 'timeMs'] as const;
const OPT = ['knownNew', 'solved', 'rvCorrect'] as const;
const MNUMS = ['total', 'newItems', 'reviews', 'correct', 'timeMs'] as const;
const MOPT = ['solved', 'rvCorrect'] as const;

/** 하루 기록에 몫을 더하거나(sign 1) 뺀다(sign -1). 빼서 0 아래로 내려가지는 않는다 */
export function addPart(row: Part, part: Part, sign: 1 | -1): Part {
  const out: Part = { ...row };
  for (const k of NUMS) out[k] = Math.max(0, row[k] + sign * part[k]);
  for (const k of OPT) {
    if (row[k] == null && part[k] == null) continue;
    // solved 가 없는 옛 줄은 total 이 곧 solved 다
    const base = row[k] ?? (k === 'solved' ? row.total : 0);
    const add = part[k] ?? (k === 'solved' ? part.total : 0);
    out[k] = Math.max(0, base + sign * add);
  }
  const modes = new Set([...Object.keys(row.byMode ?? {}), ...Object.keys(part.byMode ?? {})]) as Set<StudyMode>;
  if (modes.size) {
    const byMode: Partial<Record<StudyMode, ModeDay>> = {};
    for (const m of modes) {
      const a = row.byMode?.[m];
      const b = part.byMode?.[m];
      if (!b) {
        if (a) byMode[m] = a;
        continue;
      }
      const o: ModeDay = { total: 0, newItems: 0, reviews: 0, correct: 0, timeMs: 0, ...(a ?? {}) };
      for (const k of MNUMS) o[k] = Math.max(0, (a?.[k] ?? 0) + sign * b[k]);
      for (const k of MOPT) {
        if (a?.[k] == null && b[k] == null) continue;
        const base = a?.[k] ?? (k === 'solved' ? (a?.total ?? 0) : 0);
        const add = b[k] ?? (k === 'solved' ? b.total : 0);
        o[k] = Math.max(0, base + sign * add);
      }
      if (o.total > 0 || sign === 1) byMode[m] = o;
    }
    if (Object.keys(byMode).length) out.byMode = byMode;
    else delete out.byMode;
  }
  if (sign === 1 && part.goal != null && row.goal == null) out.goal = part.goal;
  return out;
}

const emptyPart = (date: string): Part => ({ date, total: 0, newWords: 0, reviews: 0, correct: 0, timeMs: 0 });

/**
 * 들여온 날짜별 기록을 하루 기록(db.daily)에 넣는다.
 * 이 앱에서 푼 몫은 그대로 두고 옮겨온 몫(imp)만 새것으로 바꾼다 — 여러 번 들여와도 두 번 더해지지 않는다.
 */
export async function applyImportedDays(p: ImportedProgress): Promise<number> {
  const days = p.days ?? {};
  const rows = await db.daily.toArray();
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const dates = new Set([...Object.keys(days), ...rows.filter((r) => r.imp).map((r) => r.date)]);
  const put: DailyRow[] = [];
  const del: string[] = [];
  for (const date of dates) {
    const cur = byDate.get(date);
    const { imp: oldImp, ...curPart } = cur ?? { ...emptyPart(date), imp: undefined };
    const local = oldImp ? addPart(curPart, oldImp, -1) : curPart;
    const part = importedDayPart(p, date);
    if (!part) {
      // 더는 들여온 기록에 없는 날: 이 앱의 몫만 남긴다
      if (local.total > 0 || Object.keys(local.byMode ?? {}).length) put.push(local);
      else del.push(date);
      continue;
    }
    put.push({ ...addPart(local, part, 1), imp: part });
  }
  await db.transaction('rw', db.daily, async () => {
    if (del.length) await db.daily.bulkDelete(del);
    if (put.length) await db.daily.bulkPut(put);
  });
  return put.length;
}

/** 들여온 '학습한 단어' 중 이 앱에 있는 단어를 아는 단어 카드로 만든다 (이미 카드가 있으면 건드리지 않음) */
export async function applyImportedKnown(p?: ImportedProgress | null): Promise<number> {
  const data = p ?? (await getImportedRaw());
  if (!data?.learnedWords?.length) return 0;
  const known = new Set(data.learnedWords.map(norm));
  const words = await db.words.toArray();
  const have = new Set((await db.cards.toCollection().primaryKeys()) as string[]);
  const now = new Date();
  const rows = words.filter((w) => !have.has(w.id) && known.has(norm(w.word))).map((w) => knownCardRow(w.id, now));
  if (rows.length) await db.cards.bulkAdd(rows);
  return rows.length;
}

/** 새 progress.json 을 받았을 때 한 번 적용: 레벨, 아는 단어 */
export async function applyImported(data: ImportedProgress): Promise<void> {
  // 기록은 받은 그대로 둔다. 기록일 뒤의 날들을 이어 세는 것은 읽을 때(getImported → withAssumedStreak) 한다
  // — 예전에는 처음 받는 날 한 번만 어제까지 늘려 적어 두어서, 그 뒤로 이 앱을 열지 않은 날마다 끊긴 것으로 보였다.
  await db.kv.put({ key: KEY, value: data });
  const patch: Partial<Settings> = {};
  if (data.levels?.vocab) patch.level = data.levels.vocab;
  if (data.levels?.grammar) patch.grammarLevel = data.levels.grammar;
  if (data.levels?.listening) {
    patch.listeningLevel = data.levels.listening;
    const best = ((await db.kv.get('listeningBest'))?.value as number | undefined) ?? 0;
    if (data.levels.listening > best) await db.kv.put({ key: 'listeningBest', value: data.levels.listening });
  }
  if (Object.keys(patch).length) await saveSettings(patch);
  if (data.repairPens != null && (await db.kv.get('repairPens')) == null) await db.kv.put({ key: 'repairPens', value: data.repairPens });
  // 복구펜으로 채운 날
  const fixed = Object.entries(data.marks ?? {})
    .filter(([, v]) => v === 'R')
    .map(([d]) => d);
  if (fixed.length) {
    const have = ((await db.kv.get('repairedDays'))?.value as string[] | undefined) ?? [];
    await db.kv.put({ key: 'repairedDays', value: [...new Set([...have, ...fixed])] });
  }
  await applyImportedDays(data);
  await applyImportedKnown(data);
}
