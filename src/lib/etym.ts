import type { EtymPart, WordEntry } from '../types';

/** 낱말 상세의 '어원' 팝업: 조각(앞붙이 · 어근 · 뒷붙이)이 같은 다른 낱말 찾기와 초록 강조 자리 */

/** 're-' · '-ent' 처럼 붙이(하이픈이 앞이나 뒤에 있음)인가 */
export function isAffix(t: string): boolean {
  return t.startsWith('-') || t.endsWith('-');
}

const norm = (s: string) => s.trim().toLowerCase();

/** 같은 조각인가: 붙이는 t 만 같으면, 하이픈 없는 조각은 t 와 뜻 m 이 모두 같아야 한다(maintain 'main' = 손 · remain 'main' = 머무르다) */
export function samePart(a: EtymPart, b: EtymPart): boolean {
  if (norm(a.t) !== norm(b.t)) return false;
  if (isAffix(a.t)) return true;
  return norm(a.m) === norm(b.m);
}

/** part 를 가진 다른 낱말들: 레벨 → 낱말 순, 많아야 limit 개 */
export function relatedWords(word: Pick<WordEntry, 'id'>, part: EtymPart, all: WordEntry[], limit = 3): WordEntry[] {
  return all
    .filter((w) => w.id !== word.id && w.etym?.parts.some((p) => samePart(p, part)))
    .sort((a, b) => a.level - b.level || a.word.localeCompare(b.word))
    .slice(0, limit);
}

/** 관련 낱말에서 조각에 해당하는 글자의 [시작, 끝). 앞붙이는 맨 앞, 뒷붙이는 맨 끝, 어근은 처음 나오는 자리. 없으면 null */
export function partSpan(word: string, part: EtymPart): [number, number] | null {
  const w = word.toLowerCase();
  const core = norm(part.t).replace(/^-+|-+$/g, '');
  if (!core) return null;
  if (part.t.trim().endsWith('-') && !part.t.trim().startsWith('-')) return w.startsWith(core) ? [0, core.length] : null;
  if (part.t.trim().startsWith('-') && !part.t.trim().endsWith('-')) return w.endsWith(core) ? [w.length - core.length, w.length] : null;
  const i = w.indexOf(core);
  return i >= 0 ? [i, i + core.length] : null;
}

/** 조각 줄의 글: 're-(되돌리는)' */
export function partLabel(p: EtymPart): string {
  return `${p.t}(${p.m})`;
}

/** 처음 고를 칩: 관련 낱말이 있는 첫 칩, 없으면 첫 칩 */
export function firstChip(counts: number[]): number {
  const i = counts.findIndex((n) => n > 0);
  return i >= 0 ? i : 0;
}
