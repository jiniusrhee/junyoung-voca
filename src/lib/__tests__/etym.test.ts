import { describe, expect, it } from 'vitest';
import type { WordEntry } from '../../types';
import { firstChip, isAffix, partLabel, partSpan, relatedWords, samePart } from '../etym';

const w = (id: string, level: number, parts: [string, string, boolean?][]): WordEntry =>
  ({ id, word: id, pos: 'v', level, meanings: ['뜻'], sentences: [], etym: { parts: parts.map(([t, m, root]) => ({ t, m, root })), text: '' } }) as WordEntry;

describe('etym', () => {
  it('isAffix', () => {
    expect(isAffix('re-')).toBe(true);
    expect(isAffix('-ent')).toBe(true);
    expect(isAffix('sili')).toBe(false);
  });

  it('affix matches by t only, piece needs the same meaning', () => {
    expect(samePart({ t: 're-', m: '다시' }, { t: 're-', m: '되돌리는' })).toBe(true);
    expect(samePart({ t: 'main', m: '손' }, { t: 'main', m: '머무르다' })).toBe(false);
    expect(samePart({ t: 'port', m: '나르다' }, { t: 'Port', m: '나르다' })).toBe(true);
  });

  it('relatedWords: other words, level then word, at most 3', () => {
    const all = [
      w('resilient', 15, [
        ['re-', '다시'],
        ['sili', '뛰다', true],
        ['-ent', '~하는'],
      ]),
      w('return', 3, [
        ['re-', '되돌리는'],
        ['turn', '돌다'],
      ]),
      w('remain', 5, [
        ['re-', '뒤에'],
        ['main', '머무르다'],
      ]),
      w('maintain', 8, [
        ['main', '손'],
        ['tain', '잡다'],
      ]),
      w('recall', 3, [
        ['re-', '다시'],
        ['call', '부르다'],
      ]),
      w('repeat', 4, [
        ['re-', '다시'],
        ['peat', '구하다'],
      ]),
    ];
    expect(relatedWords(all[0], { t: 're-', m: '다시' }, all).map((x) => x.id)).toEqual(['recall', 'return', 'repeat']);
    expect(relatedWords(all[0], { t: 'sili', m: '뛰다' }, all)).toEqual([]);
    expect(relatedWords(all[2], { t: 'main', m: '머무르다' }, all)).toEqual([]);
  });

  it('partSpan', () => {
    expect(partSpan('return', { t: 're-', m: '' })).toEqual([0, 2]);
    expect(partSpan('student', { t: '-ent', m: '' })).toEqual([4, 7]);
    expect(partSpan('transport', { t: 'port', m: '' })).toEqual([5, 9]);
    expect(partSpan('upset', { t: 're-', m: '' })).toBeNull();
    expect(partSpan('entry', { t: '-ent', m: '' })).toBeNull();
  });

  it('partLabel · firstChip', () => {
    expect(partLabel({ t: 're-', m: '되돌리는' })).toBe('re-(되돌리는)');
    expect(firstChip([0, 2, 1])).toBe(1);
    expect(firstChip([0, 0])).toBe(0);
  });
});
