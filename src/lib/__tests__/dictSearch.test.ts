import { describe, expect, it } from 'vitest';
import { normTerm, sentenceHit, termHasHits, wordHit } from '../dictSearch';

const big = { word: 'big', meanings: ['큰', '중요한'], sentences: [{ en: 'That is a ___ house.', answer: 'big', ko: '저것은 **큰** 집이다.' }] };
const amb = { word: 'ambiguous', meanings: ['애매한'], sentences: [{ en: 'His answer was ___.', answer: 'ambiguous', ko: '그의 대답은 애매했다.' }] };
const words = [big, amb];

describe('dictSearch', () => {
  it('normalises the term', () => {
    expect(normTerm('  Big ')).toBe('big');
  });
  it('word tab: word or meaning contains the term', () => {
    expect(wordHit(big, 'bi')).toBe(true);
    expect(wordHit(amb, '애매')).toBe(true);
    expect(wordHit(big, 'bigprepare')).toBe(false);
    expect(wordHit(big, '')).toBe(false);
  });
  it('sentence tab: English by whole word, Korean by substring', () => {
    expect(sentenceHit(big.sentences[0], 'big')).toBe(true);
    expect(sentenceHit(amb.sentences[0], 'big')).toBe(false);
    expect(sentenceHit(big.sentences[0], 'big house')).toBe(true);
    expect(sentenceHit(big.sentences[0], '큰 집')).toBe(true);
  });
  it('only terms with hits are worth saving', () => {
    expect(termHasHits(words, 'big', 'word')).toBe(true);
    expect(termHasHits(words, 'bigprepare', 'word')).toBe(false);
    expect(termHasHits(words, 'ambig', 'sentence')).toBe(false);
    expect(termHasHits(words, ' Answer ', 'sentence')).toBe(true);
    expect(termHasHits(words, '   ', 'word')).toBe(false);
  });
});
