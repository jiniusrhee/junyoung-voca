import { describe, expect, it } from 'vitest';
import { bestStreak, estimateVocab, goalMet, modeTotals, pctOf, pctOfRate, weekdayHabit } from '../stats';
import type { DailyRow, ImportedProgress } from '../../types';
import { formatAfter, formatAgo, shiftDate, weekOf } from '../time';

const day = (date: string, total: number, goal?: number) => ({ date, total, newWords: total, reviews: 0, correct: 0, timeMs: 0, goal });

describe('stats', () => {
  it('finds the longest run of studied days', () => {
    expect(bestStreak([day('2026-10-01', 10), day('2026-10-02', 6), day('2026-10-03', 2), day('2026-10-04', 9)])).toBe(2);
    expect(bestStreak([])).toBe(0);
  });

  it('judges the daily goal with the goal saved that day', () => {
    expect(goalMet(day('2026-10-01', 20, 20), 50)).toBe(true);
    expect(goalMet(day('2026-10-01', 20), 50)).toBe(false);
  });

  it('estimates vocabulary within the level band', () => {
    expect(estimateVocab(10, 0.5)).toBe(2600);
    expect(estimateVocab(1, null)).toBe(110);
  });

  it('formats badge times', () => {
    const now = new Date(2026, 9, 23, 12);
    expect(formatAfter(new Date(now.getTime() + 3 * 86_400_000), now)).toBe('3일 뒤');
    expect(formatAfter(new Date(now.getTime() + 60 * 86_400_000), now)).toBe('2개월 뒤');
    expect(formatAgo(new Date(now.getTime() - 86_400_000), now)).toBe('1일 전');
  });

  it('builds a Monday-first week like 말해보카', () => {
    const w = weekOf('2026-10-23'); // 금요일
    expect(w[0]).toBe('2026-10-19');
    expect(w[6]).toBe('2026-10-25');
    expect(weekOf('2026-10-25')[0]).toBe('2026-10-19'); // 일요일은 그 주의 끝
  });

  it('writes percentages rounded down, like the real app', () => {
    // 실제 앱 2026-12-07: 복습 13 가운데 8 → 61% (반올림이면 62), 11-27: 11 / 13 → 84%
    expect(pctOf(8, 13)).toBe(61);
    expect(pctOf(11, 13)).toBe(84);
    expect(pctOf(18, 20)).toBe(90);
    expect(pctOf(57, 100)).toBe(57);
    expect(pctOf(0, 0)).toBe(0);
    expect(pctOfRate(0.57)).toBe(57);
    expect(pctOfRate(8 / 13)).toBe(61);
    expect(pctOfRate(1)).toBe(100);
  });

  describe('보통 X요일에는?', () => {
    const row = (date: string, total: number, sec: number, extra?: Partial<DailyRow>): DailyRow => ({ date, total, newWords: 0, reviews: total, correct: total, timeMs: sec * 1000, ...extra });
    const TODAY = '2026-11-07'; // 토요일
    const weeksAgo = (n: number) => shiftDate(TODAY, -7 * n);
    const mapOf = (rows: DailyRow[]) => new Map(rows.map((r) => [r.date, r]));

    it('averages the same weekday over the last 13 weeks, without today', () => {
      // 실제 앱의 토요일(2026-11-07): 지난 13주 가운데 하루만 43문제, 나머지는 20문제 → 22문제. 오늘(30문제)은 세지 않는다
      const rows = Array.from({ length: 13 }, (_, i) => row(weeksAgo(i + 1), 20, 600));
      rows[1] = row(weeksAgo(2), 28, 6600, { byMode: { talk: { total: 14, newItems: 14, reviews: 0, correct: 14, timeMs: 0 }, listening: { total: 1, newItems: 1, reviews: 0, correct: 1, timeMs: 0 } } });
      const h = weekdayHabit(mapOf([...rows, row(TODAY, 30, 2312)]), TODAY)!;
      expect(h.q).toBe(22); // (43 + 20 x 12) / 13 = 21.8
      expect(h.days).toBe(13);
      expect(h.min).toBe(Math.round((6600 + 600 * 12) / 13 / 60));
    });

    it('ignores other weekdays, older weeks and days without study', () => {
      const rows = [row(weeksAgo(1), 20, 300), row(weeksAgo(2), 0, 0), row(weeksAgo(3), 40, 900), row(weeksAgo(14), 500, 90000), row(shiftDate(TODAY, -1), 300, 60000)];
      expect(weekdayHabit(mapOf(rows), TODAY)).toEqual({ min: 10, q: 30, days: 2 });
    });

    it('has nothing to say before the first same weekday', () => {
      expect(weekdayHabit(mapOf([row(TODAY, 20, 300)]), TODAY)).toBeNull();
    });
  });
});

describe('modeTotals (학습별 누적 · 표현 지도의 머리줄)', () => {
  const md = (total: number, solved = total, timeMs = 0) => ({ total, solved, newItems: 0, reviews: total, correct: solved, timeMs });
  // 12-01: 옮겨온 20문제(목표 달성) + 이 앱에서 5문제, 12-02: 이 앱에서만 15문제(달성), 12-03: 이 앱에서만 3문제
  const daily: DailyRow[] = [
    { date: '2026-12-01', total: 0, newWords: 0, reviews: 0, correct: 0, timeMs: 0, byMode: { expr: md(25, 25, 500) }, imp: { date: '2026-12-01', total: 0, newWords: 0, reviews: 0, correct: 0, timeMs: 0, byMode: { expr: md(20, 20, 400) } } },
    { date: '2026-12-02', total: 0, newWords: 0, reviews: 0, correct: 0, timeMs: 0, byMode: { expr: md(15, 15, 300) } },
    { date: '2026-12-03', total: 0, newWords: 0, reviews: 0, correct: 0, timeMs: 0, byMode: { expr: md(3, 3, 60) } },
  ];

  it('adds what the day records do not hold from the imported totals', () => {
    // 그 앱의 누적: 트로피 30 · 582문제 · 9000ms — 그 가운데 하루 기록으로 옮겨진 몫은 1 · 20 · 400
    const imp = { stats: { expr: { trophies: 30, questions: 582, timeMs: 9000 } } } as ImportedProgress;
    expect(modeTotals(daily, imp, 'expr', 15)).toEqual({ trophies: 2 + 29, questions: 43 + 562, timeMs: 860 + 8600 });
  });

  it('is the plain sum without imported totals', () => {
    expect(modeTotals(daily, null, 'expr', 15)).toEqual({ trophies: 2, questions: 43, timeMs: 860 });
    expect(modeTotals(daily, { stats: {} } as ImportedProgress, 'expr', 15)).toEqual({ trophies: 2, questions: 43, timeMs: 860 });
  });

  it('never goes below zero', () => {
    const imp = { stats: { expr: { trophies: 0, questions: 0, timeMs: 0 } } } as ImportedProgress;
    expect(modeTotals([daily[0]], imp, 'expr', 15)).toEqual({ trophies: 0, questions: 5, timeMs: 100 });
  });

  it('reads the vocabulary fields for the vocabulary mode', () => {
    const rows: DailyRow[] = [
      { date: '2026-12-01', total: 20, solved: 20, newWords: 5, reviews: 15, correct: 18, timeMs: 700, goal: 20 },
      { date: '2026-12-02', total: 4, solved: 4, newWords: 0, reviews: 4, correct: 4, timeMs: 100, goal: 20 },
    ];
    expect(modeTotals(rows, null, 'vocab', 20)).toEqual({ trophies: 1, questions: 24, timeMs: 800 });
  });
});
