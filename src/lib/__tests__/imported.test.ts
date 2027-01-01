import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../../db';
import { applyImported, importedRange, inRange, getImported, getImportedRaw, withAssumedStreak } from '../imported';
import { getSettings, saveSettings } from '../settings';
import { computeStreak, displayVocab } from '../stats';
import type { ImportedProgress } from '../../types';

const prog: ImportedProgress = {
  source: '말해보카',
  asOf: '2026-10-23',
  streak: { days: 440, asOf: '2026-10-23' },
  levels: { vocab: 30, grammar: 16, listening: 41 },
  vocabSize: 20489,
  learnedWords: ['Abandon', 'thrive'],
};

describe('imported progress', () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.words.bulkPut([
      { id: 'w1', word: 'abandon', pos: 'v', level: 12, meanings: ['버리다'], sentences: [], pack: 'p' },
      { id: 'w2', word: 'cat', pos: 'n', level: 1, meanings: ['고양이'], sentences: [], pack: 'p' },
    ]);
  });

  it('applies levels and marks known words', async () => {
    await applyImported(prog);
    const s = await getSettings();
    expect(s.level).toBe(30);
    expect(s.listeningLevel).toBe(41);
    const cards = await db.cards.toArray();
    expect(cards.map((c) => c.wordId)).toEqual(['w1']);
    expect(cards[0].known).toBe(true);
    // 다시 적용해도 카드가 늘지 않는다
    await applyImported(prog);
    expect(await db.cards.count()).toBe(1);
  });

  it('continues the streak from the imported range', async () => {
    await applyImported(prog);
    const r = importedRange(prog)!;
    expect(r.from).toBe('2025-08-10');
    expect(inRange(r, '2026-10-23')).toBe(true);
    expect(inRange(r, '2026-10-24')).toBe(false);
    // 다음 날 아직 공부 안 했으면 440일
    expect(await computeStreak(new Date('2026-10-24T12:00:00'))).toBe(440);
    await db.daily.put({ date: '2026-10-24', total: 10, newWords: 5, reviews: 5, correct: 8, timeMs: 60000 });
    expect(await computeStreak(new Date('2026-10-24T12:00:00'))).toBe(441);
  });

  it('keeps counting while the other app is still in use', async () => {
    // 10/23 기준 440일 기록. 이 앱을 열지 않은 날도 그 앱에서 공부한 것으로 보고 어제까지 이어 센다
    await applyImported(prog);
    expect((await getImported(new Date('2026-11-07T12:00:00')))?.streak).toEqual({ days: 454, asOf: '2026-11-06' });
    expect(await computeStreak(new Date('2026-11-07T12:00:00'))).toBe(454);
    // 며칠 뒤에 다시 열어도 끊기지 않는다 (예전에는 처음 받은 날 한 번만 늘려서 이튿날부터 0일이었다)
    expect(await computeStreak(new Date('2026-12-01T12:00:00'))).toBe(478);
    // 저장된 기록은 받은 그대로다
    expect((await getImportedRaw())?.streak).toEqual({ days: 440, asOf: '2026-10-23' });
    // 오늘은 늘리지 않는다: 오늘 이 앱에서 풀면 하루가 는다
    await db.daily.put({ date: '2026-12-01', total: 10, newWords: 5, reviews: 5, correct: 8, timeMs: 60000 });
    expect(await computeStreak(new Date('2026-12-01T12:00:00'))).toBe(479);
    // 이 앱에서 공부한 날이 사이에 끼어 있어도 두 번 세지 않는다
    expect(await computeStreak(new Date('2026-12-05T12:00:00'))).toBe(482);
  });

  it('stops assuming once the user has moved over', async () => {
    await applyImported(prog);
    // 11/7 에 '말해보카와 함께 쓰는 중'을 껐다 → 11/6 까지만 그 앱에서 공부한 것으로 본다
    await saveSettings({ realAppUntil: '2026-11-06' });
    expect((await getImported(new Date('2026-12-01T12:00:00')))?.streak).toEqual({ days: 454, asOf: '2026-11-06' });
    expect(await computeStreak(new Date('2026-11-07T12:00:00'))).toBe(454);
    // 11/7 에 이 앱에서 풀지 않으면 이튿날 끊긴다
    expect(await computeStreak(new Date('2026-11-08T12:00:00'))).toBe(0);
    await db.daily.put({ date: '2026-11-07', total: 10, newWords: 5, reviews: 5, correct: 8, timeMs: 60000 });
    expect(await computeStreak(new Date('2026-11-08T12:00:00'))).toBe(455);
    // 다시 켜면 어제까지 이어 센다
    await saveSettings({ realAppUntil: null });
    expect(await computeStreak(new Date('2026-11-20T12:00:00'))).toBe(467);
  });

  it('never stretches the range into today or backwards', () => {
    const now = new Date('2026-10-24T12:00:00');
    expect(withAssumedStreak(prog, null, now).streak).toEqual(prog.streak);
    expect(withAssumedStreak(prog, '2026-09-01', new Date('2026-12-01T12:00:00')).streak).toEqual(prog.streak);
    // 하루는 04:00 에 바뀐다: 10/25 03:00 은 아직 10/24
    expect(withAssumedStreak(prog, null, new Date('2026-10-25T03:00:00')).streak).toEqual(prog.streak);
    expect(withAssumedStreak(prog, null, new Date('2026-10-25T05:00:00')).streak).toEqual({ days: 441, asOf: '2026-10-24' });
    expect(withAssumedStreak({ ...prog, streak: { days: 0, asOf: '2026-10-23' } }, null, new Date('2026-12-01T12:00:00')).streak?.days).toBe(0);
  });

  it('shows the imported vocabulary size until a newer test', () => {
    expect(displayVocab(30, null, prog, null)).toBe(20489);
    expect(displayVocab(30, null, prog, '2026-10-01')).toBe(20489);
    expect(displayVocab(30, 0.7, prog, '2026-11-01')).not.toBe(20489);
  });
});
