import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db';
import { addPart, applyImported, applyImportedDays, importedDayPart } from '../imported';
import { accParts, computeStreak, dayAmount, dayTotal, getRepairedDays, goalsMet, heatLevels, localTotal, stampOf } from '../stats';
import type { ImportedProgress } from '../../types';

/** [학습 시간(초), 어휘, 새로 배운, 이미 아는, 복습, 복습 정답, 문법, 표현, 회화, 리스닝] */
const prog: ImportedProgress = {
  source: '말해보카',
  asOf: '2026-11-28',
  streak: { days: 3, asOf: '2026-11-27' },
  goal: 20,
  days: {
    '2026-11-24': [300, 20, 3, 4, 13, 11, 0, 0, 0, 0],
    '2026-11-25': [261, 20, 3, 4, 13, 12, 0, 0, 0, 0],
    '2026-11-26': [900, 20, 4, 3, 13, 13, 10, 1, 7, 5],
    '2026-11-27': [788, 20, 5, 2, 13, 11, 0, 0, 0, 0],
  },
  dayDetail: { '2026-11-26': { grammar: [12, 2, 10, 8, 10], expr: [2, 0, 2, 1, 1] } },
  marks: { '2026-11-23': 'R', '2026-11-24': 'T', '2026-11-25': 'T', '2026-11-26': 'S', '2026-11-27': 'T' },
};
const NOW = new Date('2026-11-28T12:00:00');

describe('옮겨온 날짜별 기록', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });

  it('하루 줄을 이 앱의 하루 기록 꼴로 바꾼다', () => {
    const p = importedDayPart(prog, '2026-11-26')!;
    expect(p.total).toBe(20);
    expect(p.newWords).toBe(7);
    expect(p.knownNew).toBe(3);
    expect(p.reviews).toBe(13);
    expect(p.rvCorrect).toBe(13);
    expect(p.solved).toBe(20);
    expect(p.goal).toBe(20);
    // 모드별 내용을 아는 날은 탭의 값(전체 12)과 그래프가 세는 수(한 번에 맞힌 10)를 따로 둔다
    expect(p.byMode?.grammar).toMatchObject({ total: 12, solved: 10, newItems: 2, reviews: 10, rvCorrect: 8 });
    expect(p.byMode?.expr).toMatchObject({ total: 2, solved: 1 });
    expect(p.byMode?.talk).toMatchObject({ total: 7, solved: 7, newItems: 7 });
    // 하루 학습 시간은 모드에 남김없이 나뉜다
    const ms = p.timeMs + Object.values(p.byMode!).reduce((s, m) => s + m!.timeMs, 0);
    expect(Math.abs(ms - 900_000)).toBeLessThan(5);
    expect(dayAmount(p)).toBe(20 + 10 + 1 + 7 + 5);
    expect(dayTotal(p)).toBe(20 + 12 + 2 + 7 + 5);
    expect(importedDayPart(prog, '2026-11-20')).toBeNull();
  });

  it('하루 기록에 넣고, 다시 들여와도 두 번 더해지지 않는다', async () => {
    await applyImported(prog, NOW);
    let rows = await db.daily.orderBy('date').toArray();
    expect(rows.map((r) => r.date)).toEqual(['2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27']);
    expect(rows[0].total).toBe(20);
    expect(rows[0].imp?.total).toBe(20);
    await applyImported(prog, NOW);
    rows = await db.daily.orderBy('date').toArray();
    expect(rows.map((r) => r.total)).toEqual([20, 20, 20, 20]);
    expect([...(await getRepairedDays())]).toEqual(['2026-11-23']);
  });

  it('이 앱에서 푼 몫은 그대로 두고 옮겨온 몫만 바꾼다', async () => {
    // 같은 날 이 앱에서도 5문제를 풀었다
    await db.daily.put({ date: '2026-11-27', total: 5, newWords: 2, reviews: 3, correct: 4, timeMs: 60_000, solved: 5, goal: 20 });
    await applyImportedDays(prog);
    let row = (await db.daily.get('2026-11-27'))!;
    expect(row.total).toBe(25);
    expect(row.solved).toBe(25);
    expect(localTotal(row)).toBe(5);
    // 그 뒤 이 앱에서 한 문제 더
    await db.daily.put({ ...row, total: 26, solved: 26, reviews: row.reviews + 1 });
    // 기록을 새로 읽어 왔더니 그날 말해보카 쪽이 30문제였다
    const next: ImportedProgress = { ...prog, days: { ...prog.days, '2026-11-27': [900, 30, 6, 4, 20, 18, 0, 0, 0, 0] } };
    delete next.days!['2026-11-24'];
    await applyImportedDays(next);
    row = (await db.daily.get('2026-11-27'))!;
    expect(row.total).toBe(36);
    expect(localTotal(row)).toBe(6);
    // 더는 없는 날은 지워진다 (이 앱의 몫이 없으므로)
    expect(await db.daily.get('2026-11-24')).toBeUndefined();
  });

  it('더하고 빼면 제자리', () => {
    const local = { date: 'd', total: 5, newWords: 2, reviews: 3, correct: 4, timeMs: 1000, byMode: { grammar: { total: 3, solved: 2, newItems: 1, reviews: 2, correct: 2, timeMs: 500 } } };
    const part = importedDayPart(prog, '2026-11-26')!;
    const back = addPart(addPart(local, part, 1), part, -1);
    expect(back.total).toBe(5);
    expect(back.byMode?.grammar).toMatchObject({ total: 3, solved: 2, newItems: 1, reviews: 2 });
    expect(back.byMode?.talk).toBeUndefined();
  });

  it('연속 학습은 옮겨온 구간의 수를 그대로 따른다', async () => {
    await applyImported(prog, NOW);
    // 달력에는 11-24 도 표시가 있지만(4칸) 그 앱의 연속 학습일은 3이다
    expect(await computeStreak(NOW)).toBe(3);
    await db.daily.put({ date: '2026-11-28', total: 5, newWords: 5, reviews: 0, correct: 5, timeMs: 1000 });
    expect(await computeStreak(NOW)).toBe(4);
  });

  it('새 기록을 받은 날까지 비는 날은 그 앱에서 공부한 것으로 이어 준다', async () => {
    await applyImported({ ...prog, asOf: '2026-11-20', streak: { days: 1, asOf: '2026-11-19' }, days: {} }, new Date('2026-11-20T12:00:00'));
    // 12-02 에 새 기록(11-27 까지 3일)을 받았다 → 12-01 까지 이어진 것으로 본다
    await applyImported(prog, new Date('2026-12-02T12:00:00'));
    expect(await computeStreak(new Date('2026-12-02T12:00:00'))).toBe(7);
  });

  it('달력 표시: 옮겨온 날은 그 앱의 표시, 이 앱의 날은 목표를 채운 모드 수', () => {
    const goals = { vocab: 20, grammar: 10, expr: 15, talk: 10, listening: 10 };
    expect(stampOf(undefined, 'S', goals)).toBe('star');
    expect(stampOf(undefined, 'T', goals)).toBe('gold');
    const one = { date: 'd', total: 20, solved: 20, newWords: 0, reviews: 20, correct: 20, timeMs: 0 };
    expect(goalsMet(one, goals)).toBe(1);
    expect(stampOf(one, undefined, goals)).toBe('gold');
    const two = { ...one, byMode: { grammar: { total: 12, solved: 10, newItems: 0, reviews: 12, correct: 10, timeMs: 0 } } };
    expect(goalsMet(two, goals)).toBe(2);
    expect(stampOf(two, undefined, goals)).toBe('star');
    // 문법 12문제를 풀었어도 한 번에 맞힌 것이 9개면 목표(10)에 못 미친다
    const short = { ...one, byMode: { grammar: { total: 12, solved: 9, newItems: 0, reviews: 12, correct: 9, timeMs: 0 } } };
    expect(stampOf(short, undefined, goals)).toBe('gold');
  });

  it('정답률은 복습 정답 / 복습', () => {
    expect(accParts({ total: 20, correct: 18, reviews: 13, rvCorrect: 11 })).toEqual([11, 13]);
    expect(accParts({ total: 20, correct: 18, reviews: 13 })).toEqual([18, 20]);
  });
});

describe('연간 학습 칸의 단계', () => {
  it('학습한 날을 문제 수 순으로 세워 넷으로 나눈다 (331일 → 82 · 83 · 83 · 83)', () => {
    const m = new Map<string, number>();
    for (let i = 0; i < 331; i++) m.set(`d${String(i).padStart(3, '0')}`, 20 + (i % 50));
    m.set('zero', 0);
    const lv = heatLevels(m);
    const n = [1, 2, 3, 4].map((k) => [...lv.values()].filter((v) => v === k).length);
    expect(n).toEqual([82, 83, 83, 83]);
    expect(lv.has('zero')).toBe(false);
  });

  it('수가 같으면 늦은 날이 낮은 단계', () => {
    const m = new Map<string, number>([
      ['2026-01-01', 20],
      ['2026-01-02', 20],
      ['2026-01-03', 20],
      ['2026-01-04', 20],
      ['2026-01-05', 20],
      ['2026-01-06', 20],
      ['2026-01-07', 30],
      ['2026-01-08', 31],
    ]);
    const lv = heatLevels(m);
    expect(lv.get('2026-01-06')).toBe(1);
    expect(lv.get('2026-01-05')).toBe(1);
    expect(lv.get('2026-01-04')).toBe(2);
    expect(lv.get('2026-01-01')).toBe(3);
    expect(lv.get('2026-01-07')).toBe(4);
    expect(lv.get('2026-01-08')).toBe(4);
  });
});
