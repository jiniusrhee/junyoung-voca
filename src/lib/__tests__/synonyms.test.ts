import { describe, expect, it } from 'vitest';
import type { Alt, WordEntry } from '../../types';
import { buildSynIndex, impliedAlt, isImpliedSynonym } from '../synonyms';
import { evaluate } from '../text';

const word = (id: string, forms: string[], sentences: { answer: string; alts?: Alt[] }[]): WordEntry => ({
  id,
  word: id,
  pos: 'v',
  level: 29,
  meanings: ['뜻'],
  sentences: sentences.map((s) => ({ en: 'They ___ him.', ko: '**뜻**', ...s })),
  forms,
});

const ok = (w: string): Alt => ({ w, t: 'ok', m: '설명이에요.' });
const near = (w: string): Alt => ({ w, t: 'near', m: '설명이에요.' });

// castigate 쪽에만 rebuke 가 적혀 있다(새로 쓴 낱말이 옛 낱말을 받아 준 꼴)
const castigate = word('castigate', ['castigated (과거·과거분사)', 'castigating (현재분사)', 'castigation (명사)'], [
  { answer: 'castigate', alts: [ok('rebuke'), ok('excoriate')] },
  { answer: 'castigated', alts: [ok('rebuked')] },
]);
const rebuke = word('rebuke', ['rebuked (과거·과거분사)', 'rebuking (현재분사)'], [
  { answer: 'rebuked', alts: [ok('scolded'), near('criticized')] },
  { answer: 'rebuke', alts: [near('blame')] },
]);
const excoriate = word('excoriate', ['excoriated (과거·과거분사)'], [{ answer: 'excoriated', alts: [near('castigated')] }, { answer: 'excoriate' }]);
const praise = word('praise', ['praised (과거·과거분사)'], [{ answer: 'praised' }, { answer: 'praise' }]);
const idx = buildSynIndex([castigate, rebuke, excoriate, praise]);

describe('팩의 낱말끼리 서로 받아 주는 답', () => {
  it('반대쪽에만 적힌 짝을 받는다 (꼴이 달라도)', () => {
    // rebuke 의 문장은 castigate 를 모르지만 castigate 의 문장이 rebuke 를 받는다
    expect(evaluate('castigated', rebuke.sentences[0], 'rebuke').kind).toBe('wrong');
    expect(isImpliedSynonym('castigated', 'rebuke', rebuke.sentences[0], idx)).toBe(true);
    expect(isImpliedSynonym('Castigate', 'rebuke', rebuke.sentences[1], idx)).toBe(true);
    expect(isImpliedSynonym('castigates', 'rebuke', rebuke.sentences[1], idx)).toBe(true);
  });

  it('같은 낱말의 다른 문장에 적힌 답 · 적힌 답의 다른 꼴을 받는다', () => {
    // scolded 는 첫 문장에만 적혀 있다
    expect(isImpliedSynonym('scolded', 'rebuke', rebuke.sentences[1], idx)).toBe(true);
    // castigate 의 둘째 문장에는 rebuked 만 적혀 있다 — excoriated 는 첫 문장의 excoriate 에서 온다
    expect(isImpliedSynonym('excoriated', 'castigate', castigate.sentences[1], idx)).toBe(true);
  });

  it('그 문장이 near · wrong 으로 따로 적어 둔 낱말은 건드리지 않는다', () => {
    // excoriate 의 첫 문장은 castigated 를 near 로 적었다 → 다른 꼴(castigate)도 올려 주지 않는다
    expect(isImpliedSynonym('castigate', 'excoriate', excoriate.sentences[0], idx)).toBe(false);
    // 둘째 문장에는 아무 판단이 없으므로 짝으로 받는다
    expect(isImpliedSynonym('castigate', 'excoriate', excoriate.sentences[1], idx)).toBe(true);
  });

  it('짝이 아닌 낱말 · 파생어 · 제 낱말의 다른 꼴 · 빈 입력은 받지 않는다', () => {
    expect(isImpliedSynonym('praised', 'rebuke', rebuke.sentences[0], idx)).toBe(false);
    expect(isImpliedSynonym('castigation', 'rebuke', rebuke.sentences[0], idx)).toBe(false);
    expect(isImpliedSynonym('rebuking', 'rebuke', rebuke.sentences[0], idx)).toBe(false);
    expect(isImpliedSynonym('banana', 'rebuke', rebuke.sentences[0], idx)).toBe(false);
    expect(isImpliedSynonym('  ', 'rebuke', rebuke.sentences[0], idx)).toBe(false);
    // 한 다리 건넌 짝(rebuke ↔ excoriate)은 받지 않는다 — 직접 적힌 짝만
    expect(isImpliedSynonym('excoriated', 'rebuke', rebuke.sentences[0], idx)).toBe(false);
  });

  it('감점 없는 초록 말풍선으로 돌려준다 (설명에 친 글자가 들어간다)', () => {
    const alt = impliedAlt('Castigated ', 'rebuke', rebuke.sentences[0], idx);
    expect(alt).toMatchObject({ w: 'castigated', t: 'ok' });
    expect(alt!.m).toContain('castigated');
    expect(impliedAlt('praised', 'rebuke', rebuke.sentences[0], idx)).toBeNull();
  });
});
