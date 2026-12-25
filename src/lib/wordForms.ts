import type { WordEntry } from '../types';

/** 낱말 상세의 '변화형' 팝업: word.forms('form (라벨)') 가운데 굴절형만 골라 구역 · 줄로 나눈다.
 *  파생어(명사 · 부사 · 반의어 · '명사: …')는 넣지 않는다 — 실제 앱의 변화형 탭은 굴절형만 보여 준다(resilient 는 탭이 꺼져 있다). */

export type FormKind = 'verb' | 'adj' | 'noun';

export interface FormRow {
  /** 배지 글자: 과거형 · 과거분사 · 현재분사 · 3인칭 단수 · 비교급 · 최상급 · 복수형 */
  label: string;
  form: string;
  /** 발음 기호('/…/'). 규칙 변화에서 끌어내지 못하면 없음 */
  ipa?: string;
}

export interface FormSection {
  kind: FormKind;
  title: string;
  rows: FormRow[];
}

export type Slot = 'past' | 'pp' | 'ing' | 's3' | 'cmp' | 'sup' | 'pl';

const SLOT_OF: Record<string, Slot[]> = {
  '과거·과거분사': ['past', 'pp'],
  과거: ['past'],
  과거분사: ['pp'],
  현재분사: ['ing'],
  '3인칭 단수': ['s3'],
  복수: ['pl'],
  비교급: ['cmp'],
  최상급: ['sup'],
};

const LABEL: Record<Slot, string> = { past: '과거형', pp: '과거분사', ing: '현재분사', s3: '3인칭 단수', cmp: '비교급', sup: '최상급', pl: '복수형' };

const SECTIONS: { kind: FormKind; title: string; slots: Slot[] }[] = [
  { kind: 'verb', title: '동사 변화', slots: ['past', 'pp', 'ing', 's3'] },
  { kind: 'adj', title: '형용사, 부사 변화', slots: ['cmp', 'sup'] },
  { kind: 'noun', title: '명사 변화', slots: ['pl'] },
];

/** 규칙으로 끌어낼 수 없는 굴절형의 발음 (우리 자료에 있는 것 + 3인칭 단수로 만들어 내는 것) */
export const IRREGULAR_IPA: Record<string, string> = {
  went: '/wɛnt/',
  gone: '/ɡɔːn/',
  came: '/keɪm/',
  come: '/kʌm/',
  ate: '/eɪt/',
  eaten: '/ˈiːtən/',
  drank: '/dræŋk/',
  drunk: '/drʌŋk/',
  bought: '/bɔːt/',
  left: '/lɛft/',
  'more often': '/mɔːr ˈɔːfən/',
  'most often': '/moʊst ˈɔːfən/',
  forgot: '/fɚˈɡɑːt/',
  forgotten: '/fɚˈɡɑːtən/',
  withstood: '/wɪðˈstʊd/',
  has: '/hæz/',
  is: '/ɪz/',
  does: '/dʌz/',
  says: '/sɛz/',
  houses: '/ˈhaʊzɪz/',
};

/** 'prepared (과거·과거분사)' → ['prepared', '과거·과거분사'] */
export function parseForm(s: string): [string, string] | null {
  const m = s.match(/^(.*?)\s*\((.*)\)$/);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

/** 3인칭 단수: s · x · z · ch · sh · o 뒤 +es, 자음 + y → ies, have → has, be → is, 나머지 +s. 여러 낱말이면 첫 낱말만 바꾼다 */
export function thirdPerson(verb: string): string {
  const [head, ...rest] = verb.split(' ');
  const tail = rest.length ? ' ' + rest.join(' ') : '';
  const h = head.toLowerCase();
  let out: string;
  if (h === 'have') out = 'has';
  else if (h === 'be') out = 'is';
  else if (/(s|x|z|ch|sh|o)$/.test(h)) out = head + 'es';
  else if (/[^aeiou]y$/.test(h)) out = head.slice(0, -1) + 'ies';
  else out = head + 's';
  return out + tail;
}

type Suffix = 'ed' | 'ing' | 's' | 'er' | 'est';

/** form 이 base 의 규칙 변화(suf)인가 */
export function isRegular(base: string, form: string, suf: Suffix): boolean {
  const b = base.toLowerCase();
  const f = form.toLowerCase();
  const last = b.slice(-1);
  const dbl = b + last;
  const yStem = /[^aeiou]y$/.test(b) ? b.slice(0, -1) + 'i' : null;
  switch (suf) {
    case 'ed':
      return f === b + 'ed' || (last === 'e' && f === b + 'd') || f === dbl + 'ed' || (yStem !== null && f === yStem + 'ed');
    case 'ing':
      return f === b + 'ing' || (last === 'e' && f === b.slice(0, -1) + 'ing') || f === dbl + 'ing' || (b.endsWith('ie') && f === b.slice(0, -2) + 'ying');
    case 's':
      return f === b + 's' || f === b + 'es' || (yStem !== null && f === yStem + 'es');
    case 'er':
    case 'est': {
      const e = suf;
      return f === b + e || (last === 'e' && f === b + e.slice(1)) || f === dbl + e || (yStem !== null && f === yStem + e);
    }
  }
}

const STRIP = /[ːˈˌ]/g;

/** 발음 기호 하나(빗금 없이)의 끝소리 */
function lastSound(core: string): string {
  const c = core.replace(STRIP, '');
  const two = c.slice(-2);
  if (two === 'tʃ' || two === 'dʒ') return two;
  return c.slice(-1);
}

function addSound(core: string, suf: Suffix): string {
  const end = lastSound(core);
  switch (suf) {
    case 'ed':
      if (end === 't' || end === 'd') return core + 'ɪd';
      if (['p', 'k', 'f', 'θ', 's', 'ʃ', 'tʃ'].includes(end)) return core + 't';
      return core + 'd';
    case 'ing':
      return core + 'ɪŋ';
    case 's':
      if (['s', 'z', 'ʃ', 'ʒ', 'tʃ', 'dʒ'].includes(end)) return core + 'ɪz';
      if (['p', 't', 'k', 'f', 'θ'].includes(end)) return core + 's';
      return core + 'z';
    case 'er':
      return core + 'ər';
    case 'est':
      return core + 'əst';
  }
}

/** 기본형의 발음('/prɪˈpɛr/', 쉼표로 여럿일 수 있음)에 굴절 어미의 소리를 붙인다 */
export function inflectIpa(baseIpa: string, suf: Suffix): string {
  const inner = baseIpa.trim().replace(/^\/|\/$/g, '');
  return (
    '/' +
    inner
      .split(',')
      .map((v) => addSound(v.trim(), suf))
      .join(', ') +
    '/'
  );
}

const SUFFIX_OF: Record<Slot, Suffix> = { past: 'ed', pp: 'ed', ing: 'ing', s3: 's', pl: 's', cmp: 'er', sup: 'est' };

/** 한 굴절형의 발음: 불규칙 표 → 규칙 변화(한 낱말일 때만) → 없음 */
export function formIpa(word: Pick<WordEntry, 'word' | 'ipa'>, slot: Slot, form: string): string | undefined {
  const irr = IRREGULAR_IPA[form.toLowerCase()];
  if (irr) return irr;
  if (!word.ipa || /\s/.test(word.word) || /\s/.test(form)) return undefined;
  const suf = SUFFIX_OF[slot];
  if (!isRegular(word.word, form, suf)) return undefined;
  return inflectIpa(word.ipa, suf);
}

/** 변화형 팝업의 구역들. 굴절형이 하나도 없으면 [] (탭이 꺼진다) */
export function wordForms(word: Pick<WordEntry, 'word' | 'ipa' | 'forms'>): FormSection[] {
  const got = new Map<Slot, string>();
  for (const s of word.forms ?? []) {
    const p = parseForm(s);
    if (!p) continue;
    for (const slot of SLOT_OF[p[1]] ?? []) if (!got.has(slot)) got.set(slot, p[0]);
  }
  const isVerb = (['past', 'pp', 'ing', 's3'] as Slot[]).some((s) => got.has(s));
  if (isVerb && !got.has('s3')) got.set('s3', thirdPerson(word.word));
  const out: FormSection[] = [];
  for (const sec of SECTIONS) {
    const rows = sec.slots.filter((s) => got.has(s)).map((s) => ({ label: LABEL[s], form: got.get(s)!, ipa: formIpa(word, s, got.get(s)!) }));
    if (rows.length) out.push({ kind: sec.kind, title: sec.title, rows });
  }
  return out;
}

/** 변화형 줄의 수(퀵버튼 · 탭을 켤지) */
export function hasForms(word: Pick<WordEntry, 'word' | 'ipa' | 'forms'>): boolean {
  return wordForms(word).length > 0;
}
