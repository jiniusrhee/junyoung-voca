/**
 * 사전(pages/Dictionary.tsx)의 검색 판정. 결과 목록과 '최근 검색에 남길까' 가 같은 판정을 쓴다
 * (말해보카 1.2.445 실측 2026-12-25: 결과가 없는 검색어 'bigprepare' 는 최근 검색에 남지 않았다).
 */

/** 검색어를 판정에 쓰는 꼴로 (앞뒤 빈칸 없앰 · 소문자) */
export const normTerm = (term: string) => term.trim().toLowerCase();

/** 단어 검색: 낱말에 검색어가 들어 있거나 뜻 하나에 들어 있다 (q 는 normTerm 한 것) */
export function wordHit(w: { word: string; meanings: string[] }, q: string): boolean {
  return !!q && (w.word.toLowerCase().includes(q) || w.meanings.some((m) => m.includes(q)));
}

const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 문장 검색: 영어는 낱말 단위로(big 이 ambiguous 에 걸리지 않게 — 말해보카와 같다), 한글은 포함 (q 는 normTerm 한 것) */
export function sentenceHit(s: { en: string; answer: string; ko: string }, q: string): boolean {
  if (!q) return false;
  const en = s.en.replace('___', s.answer).toLowerCase();
  return /^[a-z' ]+$/.test(q) ? q.split(/\s+/).every((t) => new RegExp('(^|[^a-z])' + esc(t) + '([^a-z]|$)').test(en)) : s.ko.replace(/\*\*/g, '').includes(q);
}

/** 그 탭에서 결과가 하나라도 있는가 — 있을 때만 최근 검색에 남긴다 */
export function termHasHits(
  words: { word: string; meanings: string[]; sentences: { en: string; answer: string; ko: string }[] }[],
  term: string,
  tab: 'word' | 'sentence',
): boolean {
  const q = normTerm(term);
  if (!q) return false;
  return tab === 'word' ? words.some((w) => wordHit(w, q)) : words.some((w) => w.sentences.some((s) => sentenceHit(s, q)));
}
