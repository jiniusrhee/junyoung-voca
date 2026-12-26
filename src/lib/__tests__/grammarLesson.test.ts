import { describe, expect, it } from 'vitest';
import { currentSection, lessonSections, progressSegments, sectionFill } from '../grammarLesson';

describe('lessonSections', () => {
  it('splits at heading blocks; section 0 is the intro titled with the topic', () => {
    const s = lessonSections('be동사', [
      { t: 'p', text: 'a' },
      { t: 'h', text: 'one' },
      { t: 'p', text: 'b' },
      { t: 'ex', en: 'I am', ko: '나는' },
      { t: 'h', text: 'two' },
    ]);
    expect(s.map((x) => [x.n, x.title, x.blocks.length])).toEqual([
      [0, 'be동사', 1],
      [1, 'one', 2],
      [2, 'two', 0],
    ]);
  });
  it('keeps an empty intro when the lesson starts with a heading', () => {
    expect(lessonSections('t', [{ t: 'h', text: 'h1' }]).map((x) => x.blocks.length)).toEqual([0, 0]);
  });
});

describe('progressSegments', () => {
  it('is proportional to heights', () => {
    expect(progressSegments([0, 300, 100])).toEqual([
      [0, 0],
      [0, 0.75],
      [0.75, 1],
    ]);
  });
  it('splits evenly when nothing has height', () => {
    expect(progressSegments([0, 0])).toEqual([
      [0, 0.5],
      [0.5, 1],
    ]);
  });
});

describe('sectionFill / currentSection', () => {
  it('fills by the lowest seen point', () => {
    expect(sectionFill([0, 100, 300], [100, 300, 400], 200)).toEqual([1, 0.5, 0]);
    expect(sectionFill([50], [50], 60)).toEqual([1]);
  });
  it('picks the section whose top is above the line', () => {
    expect(currentSection([0, 100, 300], 50)).toBe(0);
    expect(currentSection([0, 100, 300], 99)).toBe(1);
    expect(currentSection([0, 100, 300], 1000)).toBe(2);
  });
});
