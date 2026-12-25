import { describe, expect, it } from 'vitest';
import { formIpa, inflectIpa, isRegular, parseForm, thirdPerson, wordForms } from '../wordForms';

describe('wordForms', () => {
  it('parseForm', () => {
    expect(parseForm('prepared (과거·과거분사)')).toEqual(['prepared', '과거·과거분사']);
    expect(parseForm('nothing')).toBeNull();
  });

  it('prepare: 과거·과거분사 splits, 3인칭 단수 is derived, derivatives are dropped', () => {
    const s = wordForms({ word: 'prepare', ipa: '/prɪˈpɛr/', forms: ['prepared (과거·과거분사)', 'preparing (현재분사)', 'preparation (명사)'] });
    expect(s).toHaveLength(1);
    expect(s[0].title).toBe('동사 변화');
    expect(s[0].rows).toEqual([
      { label: '과거형', form: 'prepared', ipa: '/prɪˈpɛrd/' },
      { label: '과거분사', form: 'prepared', ipa: '/prɪˈpɛrd/' },
      { label: '현재분사', form: 'preparing', ipa: '/prɪˈpɛrɪŋ/' },
      { label: '3인칭 단수', form: 'prepares', ipa: '/prɪˈpɛrz/' },
    ]);
  });

  it('big: comparative / superlative with doubled consonant', () => {
    const s = wordForms({ word: 'big', ipa: '/bɪɡ/', forms: ['bigger (비교급)', 'biggest (최상급)'] });
    expect(s.map((x) => x.title)).toEqual(['형용사, 부사 변화']);
    expect(s[0].rows).toEqual([
      { label: '비교급', form: 'bigger', ipa: '/bɪɡər/' },
      { label: '최상급', form: 'biggest', ipa: '/bɪɡəst/' },
    ]);
  });

  it('only derivatives → no sections', () => {
    expect(wordForms({ word: 'resilient', ipa: '/rɪˈzɪliənt/', forms: ['resilience (명사)'] })).toEqual([]);
    expect(wordForms({ word: 'x', forms: undefined })).toEqual([]);
  });

  it('go: irregular forms from the table, given 3rd person kept', () => {
    const s = wordForms({ word: 'go', ipa: '/ɡoʊ/', forms: ['went (과거)', 'gone (과거분사)', 'going (현재분사)', 'goes (3인칭 단수)'] });
    expect(s[0].rows.map((r) => [r.label, r.form, r.ipa])).toEqual([
      ['과거형', 'went', '/wɛnt/'],
      ['과거분사', 'gone', '/ɡɔːn/'],
      ['현재분사', 'going', '/ɡoʊɪŋ/'],
      ['3인칭 단수', 'goes', '/ɡoʊz/'],
    ]);
  });

  it('past tense sound', () => {
    expect(inflectIpa('/wɑːnt/', 'ed')).toBe('/wɑːntɪd/');
    expect(inflectIpa('/hɛlp/', 'ed')).toBe('/hɛlpt/');
    expect(inflectIpa('/wɑːtʃ/', 'ed')).toBe('/wɑːtʃt/');
    expect(inflectIpa('/pleɪ/', 'ed')).toBe('/pleɪd/');
  });

  it('plural / 3rd sound', () => {
    expect(inflectIpa('/haʊs/', 's')).toBe('/haʊsɪz/');
    expect(inflectIpa('/bʊk/', 's')).toBe('/bʊks/');
    expect(inflectIpa('/dɒɡ/', 's')).toBe('/dɒɡz/');
    expect(inflectIpa('/a, b/', 'ing')).toBe('/aɪŋ, bɪŋ/');
  });

  it('thirdPerson', () => {
    expect(thirdPerson('go')).toBe('goes');
    expect(thirdPerson('do')).toBe('does');
    expect(thirdPerson('watch')).toBe('watches');
    expect(thirdPerson('study')).toBe('studies');
    expect(thirdPerson('play')).toBe('plays');
    expect(thirdPerson('have')).toBe('has');
    expect(thirdPerson('be')).toBe('is');
    expect(thirdPerson('look after')).toBe('looks after');
  });

  it('isRegular', () => {
    expect(isRegular('stop', 'stopped', 'ed')).toBe(true);
    expect(isRegular('study', 'studied', 'ed')).toBe(true);
    expect(isRegular('lie', 'lying', 'ing')).toBe(true);
    expect(isRegular('make', 'making', 'ing')).toBe(true);
    expect(isRegular('happy', 'happier', 'er')).toBe(true);
    expect(isRegular('nice', 'nicest', 'est')).toBe(true);
    expect(isRegular('buy', 'bought', 'ed')).toBe(false);
  });

  it('formIpa: irregular unknown → none, multi-word → none, table overrides', () => {
    expect(formIpa({ word: 'run', ipa: '/rʌn/' }, 'past', 'ran')).toBeUndefined();
    expect(formIpa({ word: 'look after', ipa: '/lʊk ˈæftɚ/' }, 'past', 'looked after')).toBeUndefined();
    expect(formIpa({ word: 'do', ipa: '/duː/' }, 's3', 'does')).toBe('/dʌz/');
  });
});
