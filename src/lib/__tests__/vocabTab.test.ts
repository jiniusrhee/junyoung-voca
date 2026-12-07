import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db';
import { applyImported } from '../imported';
import { gradeOf, newSinceMeasure } from '../stats';
import { askStreakPop, setStreakPopHandler } from '../streakPop';
import type { ImportedProgress } from '../../types';

/** [학습 시간(초), 어휘, 새로 배운, 이미 아는, 복습, 복습 정답, 문법, 표현, 회화, 리스닝] */
const prog: ImportedProgress = {
  source: '말해보카',
  asOf: '2026-11-28',
  streak: { days: 4, asOf: '2026-11-28' },
  goal: 20,
  measureNeed: 20,
  vocabHistory: [
    { date: '2023-11-27', vocab: 12043, pct: 1.54, grade: 'B1+' },
    { date: '2026-11-25', vocab: 20734, pct: 0.017, grade: 'B2+' },
  ],
  days: {
    '2026-11-25': [261, 20, 3, 4, 13, 12, 0, 0, 0, 0],
    '2026-11-26': [512, 20, 3, 4, 13, 12, 0, 0, 0, 0],
    '2026-11-27': [788, 20, 5, 2, 13, 11, 0, 0, 0, 0],
    '2026-11-28': [554, 20, 0, 7, 13, 13, 0, 0, 0, 0],
  },
};

describe('어휘력 탭의 규칙', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
  });

  it('어휘 수 → 등급 (측정 기록에서 본 값과 같다)', () => {
    expect(gradeOf(12043)).toBe('B1+');
    expect(gradeOf(18418)).toBe('B2');
    expect(gradeOf(20150)).toBe('B2+');
    expect(gradeOf(20734)).toBe('B2+');
    expect(gradeOf(300)).toBe('A1');
  });

  it('마지막 측정 뒤 새 단어 20개를 배워야 다시 잴 수 있다 — 옮겨온 날은 하루 5개까지 센다', async () => {
    await applyImported(prog);
    // 11-25 에 쟀고 26 · 27 · 28 에 새 단어 5개씩 → 5개 남음 (그날 실제 앱의 안내: "새로운 어휘 5개 더 학습 후 측정 가능")
    expect(await newSinceMeasure(prog)).toBe(5);
    // 이 앱에서 새 단어 3개를 더 배우면 2개 남는다
    const row = (await db.daily.get('2026-11-28'))!;
    await db.daily.put({ ...row, total: row.total + 3, newWords: row.newWords + 3 });
    expect(await newSinceMeasure(prog)).toBe(2);
    // 이 앱에서 다시 재면 처음부터
    await db.kv.put({ key: 'measured', value: { date: '2026-11-28', vocab: 20800, percentile: 0.016, comprehension: 0.96, level: 30 } });
    expect(await newSinceMeasure(prog)).toBe(20);
  });

  it('기록이 없으면 새 단어 20개가 필요하다', async () => {
    expect(await newSinceMeasure(null)).toBe(20);
  });

  it('실제 앱에서 읽어 온 남은 수가 있으면 그 값에서 이 앱의 새 단어만 뺀다', async () => {
    // 2026-12-07: 12-03 에 잰 뒤 나흘을 더 배웠는데 그 앱은 "2개 더" 라고 했다(하루치를 세는 규칙을 화면만으로는 다 알 수 없다)
    const p2: ImportedProgress = { ...prog, asOf: '2026-11-28', measureLeft: 2, measureLeftAsOf: '2026-11-28' };
    await applyImported(p2);
    expect(await newSinceMeasure(p2)).toBe(2);
    const row = (await db.daily.get('2026-11-28'))!;
    await db.daily.put({ ...row, total: row.total + 1, newWords: row.newWords + 1 });
    expect(await newSinceMeasure(p2)).toBe(1);
    await db.daily.put({ date: '2026-11-29', total: 3, newWords: 3, reviews: 0, correct: 3 } as never);
    expect(await newSinceMeasure(p2)).toBe(0);
    // 읽은 날 뒤에 이 앱에서 다시 재면 예전 규칙(새 단어 20개)으로 돌아간다
    await db.kv.put({ key: 'measured', value: { date: '2026-11-29', vocab: 20800, percentile: 0.016, comprehension: 0.96, level: 30 } });
    expect(await newSinceMeasure(p2)).toBe(20);
  });
});

describe('"N 연속 학습!" 을 학습 화면에서 부르기', () => {
  it('받는 쪽이 없으면 바로 풀린다', async () => {
    setStreakPopHandler(null);
    expect(await askStreakPop()).toBe(false);
  });
  it('받는 쪽이 띄웠다고 하면 true, 실패하면 false', async () => {
    setStreakPopHandler(async () => true);
    expect(await askStreakPop()).toBe(true);
    setStreakPopHandler(async () => {
      throw new Error('x');
    });
    expect(await askStreakPop()).toBe(false);
    setStreakPopHandler(null);
  });
});
