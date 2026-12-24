import { describe, expect, it } from 'vitest';
import { ceilGap, enBlankWidth, enSlot, eqChipWidthNov, segGap, splitEnWord } from './enLayout';

/**
 * 글자 폭(단위 = 1/1080 화면 폭, Roboto 2014년판 64 단위) — 폰의 canvas 로 잰 값.
 * 기대값은 실제 앱의 캡처 · 녹화에서 읽은 조각의 자리다(2026-12-23).
 */
const WIDTHS: Record<string, number> = {
  the: 90.062,
  decide: 189.031,
  writing: 192.938,
  War: 112.219,
  '.': 16.844,
  'War.': 125.219,
  higher: 177.5,
  'higher.': 190.5,
  angry: 158.531,
  'angry.': 172.031,
  rent: 111.188,
  '?': 30.219,
  'rent?': 141.406,
  desires: 206.5,
  'desires.': 223.344,
  "What's": 189.406,
  "'s": 41.656,
  "it's": 78.094,
  "I'm": 84.031,
  "'m": 66.625,
  "can't": 132.438,
  "n't": 64.125,
  "they're": 186.531,
  "'re": 66.125,
  "Don't": 142.594,
  "It's": 79.969,
  hearing: 212.375,
  doctoral: 233.625,
};
const W = (s: string) => {
  const w = WIDTHS[s];
  if (w === undefined) throw new Error(`폭을 모르는 글: ${s}`);
  return w;
};
const slot = (word: string) => enSlot(splitEnWord(word), W);

describe('splitEnWord', () => {
  it('끝 문장부호를 떼어 낸다', () => {
    expect(splitEnWord('War.')).toEqual({ a: 'War', p: '.' });
    expect(splitEnWord('rent?')).toEqual({ a: 'rent', p: '?' });
    expect(splitEnWord('well,')).toEqual({ a: 'well', p: ',' });
    expect(splitEnWord('decide')).toEqual({ a: 'decide', p: undefined });
  });
  it('줄임말을 두 조각으로 나눈다', () => {
    expect(splitEnWord("can't")).toEqual({ a: 'ca', b: "n't", p: undefined });
    expect(splitEnWord("Don't")).toEqual({ a: 'Do', b: "n't", p: undefined });
    expect(splitEnWord("it's")).toEqual({ a: 'it', b: "'s", p: undefined });
    expect(splitEnWord("they're")).toEqual({ a: 'they', b: "'re", p: undefined });
    expect(splitEnWord("I'm")).toEqual({ a: 'I', b: "'m", p: undefined });
    expect(splitEnWord("isn't.")).toEqual({ a: 'is', b: "n't", p: '.' });
  });
  it('빈칸 뒤에 붙는 토막(\'s · 마침표)은 통째로 한 조각이다', () => {
    expect(splitEnWord("'s")).toEqual({ a: "'s", p: undefined });
    expect(splitEnWord('.')).toEqual({ a: '.', p: undefined });
    expect(splitEnWord('...')).toEqual({ a: '...', p: undefined });
  });
});

describe('enSlot — 실제 앱에서 읽은 자리', () => {
  it('낱말 하나: 폭을 올림한다', () => {
    expect(slot('the')).toEqual({ width: 91, a: 0, b: undefined });
    expect(slot('decide')).toEqual({ width: 190, a: 0, b: undefined });
    expect(slot('writing')).toEqual({ width: 193, a: 0, b: undefined });
  });
  it('끝 문장부호: 부호는 오른쪽 끝, 몸통은 남은 자리의 가운데', () => {
    expect(slot('War.')).toEqual({ width: 126, a: -2, b: undefined, p: 109 });
    expect(slot('higher.')).toEqual({ width: 191, a: -2, b: undefined, p: 174 });
    expect(slot('angry.')).toEqual({ width: 173, a: -1, b: undefined, p: 156 });
    expect(slot('rent?')).toEqual({ width: 142, a: 0, b: undefined, p: 111 });
    expect(slot('desires.')).toEqual({ width: 224, a: 0, b: undefined, p: 207 });
  });
  it('줄임말: 뒤 조각은 통째로 그렸을 때의 자리(내림)', () => {
    expect(slot("What's")).toEqual({ width: 189, a: 0, b: 147 });
    expect(slot("it's")).toEqual({ width: 78, a: 0, b: 36 });
    expect(slot("I'm")).toEqual({ width: 84, a: 0, b: 17 });
    expect(slot("can't")).toEqual({ width: 133, a: 0, b: 68 });
    expect(slot("they're")).toEqual({ width: 187, a: 0, b: 120 });
    expect(slot("Don't")).toEqual({ width: 143, a: 0, b: 78 });
    expect(slot("It's")).toEqual({ width: 80, a: 0, b: 38 });
  });
  it('정수 폭은 그대로 둔다(부동소수 오차로 1 이 더해지지 않게)', () => {
    expect(enSlot({ a: 'x' }, () => 42.00000001)).toEqual({ width: 42, a: 0, b: undefined });
    expect(enSlot({ a: 'x' }, () => 42.01)).toEqual({ width: 43, a: 0, b: undefined });
  });
});

describe('enBlankWidth', () => {
  it('정답 폭(올림) + 32', () => {
    expect(enBlankWidth('hearing', W)).toBe(245);
    expect(enBlankWidth('doctoral', W)).toBe(266);
  });
});

describe('ceilGap — 라벨 폭을 올림하고 남는 몫', () => {
  it('실제 어휘 카드의 한국어 문장: 강조 낱말 뒤가 1.05 밀린다', () => {
    // '내일 ' = 한글 2자(44.6 x 2) + 띄어쓰기 12.55 = 101.75 → 102, '공판' 89.2 → 90
    expect(ceilGap(101.75)).toBeCloseTo(0.25, 5);
    expect(ceilGap(89.2)).toBeCloseTo(0.8, 5);
  });
  it('정수 폭은 남는 몫이 없다', () => {
    expect(ceilGap(483)).toBe(0);
    expect(ceilGap(483.00000001)).toBe(0);
    expect(ceilGap(482.6)).toBeCloseTo(0.4, 5);
  });
});

describe('segGap — 조각 끝의 띄어쓰기는 따로 센다(글의 올림 + 띄어쓰기의 내림)', () => {
  const of = (widths: Record<string, number>) => (s: string) => {
    const w = widths[s];
    if (w === undefined) throw new Error(`폭을 모르는 글: ${s}`);
    return w;
  };
  it('표현 카드의 뜻 줄(2026-12-24 실제 캡처): 342.16 → 342', () => {
    const W = of({ '그럼, 적어도 우비는 ': 342.163, '그럼, 적어도 우비는': 331.622, ' ': 10.541 });
    expect(segGap('그럼, 적어도 우비는 ', W)).toBeCloseTo(-0.163, 3);
  });
  it('통째로 올림한 것과 같은 곳: 181.60 → 182, 101.75 → 102', () => {
    expect(segGap('나도 그래. ', of({ '나도 그래. ': 181.602, '나도 그래.': 171.061, ' ': 10.541 }))).toBeCloseTo(0.398, 3);
    expect(segGap('내일 ', of({ '내일 ': 101.75, 내일: 89.2, ' ': 12.55 }))).toBeCloseTo(0.25, 3);
  });
  it('띄어쓰기로 끝나지 않으면 올림', () => {
    expect(segGap('공판', of({ 공판: 89.2 }))).toBeCloseTo(0.8, 5);
    expect(segGap('가져가는 게 좋을 거야', of({ '가져가는 게 좋을 거야': 368.799 }))).toBeCloseTo(0.201, 3);
  });
});

describe('eqChipWidthNov — 11월 버전의 표현 낱말 칩(예전 실제 캡처 e_q_answered · e_q_clean14 에서 읽은 폭)', () => {
  // Roboto 2014, 64 단위: 글자 폭과 오른쪽 잉크 끝(끝 글자로 쓰인 것만)
  const ADV: Record<string, number> = { I: 17.406, s: 33, t: 20.906, h: 35.25, i: 15.531, e: 33.906, b: 35.906, u: 35.281, o: 36.5, T: 38.188, a: 34.813, g: 35.906, r: 21.656, n: 35.313, w: 48.094 };
  const INK: Record<string, number> = { s: 30, e: 32, o: 34, t: 19 };
  const adv = (c: string) => ADV[c];
  const ink = (c: string) => INK[c];
  it.each([
    ['Is', 83],
    ['this', 138],
    ['the', 124],
    ['bus', 137],
    ['to', 91],
    ['That', 163],
    ['s', 66],
    ['great', 182],
    ['news', 183],
  ])('%s → %d', (word, width) => {
    expect(eqChipWidthNov(word, adv, ink)).toBe(width);
  });
  it('빈 낱말은 0', () => {
    expect(eqChipWidthNov('', adv, ink)).toBe(0);
  });
});
