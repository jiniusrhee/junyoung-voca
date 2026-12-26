import type { Alt, WordEntry, WordSentence } from '../types';
import { normalize } from './text';
import { wordForms } from './wordForms';

/**
 * 팩의 낱말끼리 서로 받아 주는 답.
 *
 * 문장마다 '맞는 다른 답'(alts 의 ok)을 적어 두지만, 낱말이 늘수록 한쪽에만 적힌 짝이 생긴다
 * (castigate 의 문장은 rebuke 를 받는데 rebuke 의 문장은 castigate 를 모른다 → 맞는 말을 치고도 오답).
 * 그래서 등록되지 않은 답이 들어오면 팩 전체에서 짝을 찾는다:
 *   ① 같은 낱말의 다른 문장이 그 답을 ok 로 적어 두었다
 *   ② 그 답이 팩의 다른 낱말 X 의 꼴이고, X 의 문장이 지금 낱말을 ok 로 적어 두었다(반대쪽에서 적은 짝)
 *   ③ 그 답이 X 의 꼴이고, 지금 낱말의 문장이 X 의 다른 꼴을 ok 로 적어 두었다(castigate 는 적혀 있는데 castigated 를 침)
 * 지금 문장이 X 를 near · wrong 으로 따로 적어 두었으면 그 판단을 따른다(끼어들지 않는다).
 * 결과는 감점 없는 초록 말풍선이다 — 문장에 꼭 맞는 말인지는 알 수 없으므로 설명은 한 가지 글로 낸다.
 */

export interface SynIndex {
  /** 꼴(정규화) → 그 꼴을 가진 낱말 id 들 */
  owners: Map<string, string[]>;
  /** 낱말 id → 그 낱말의 꼴들(표제어 · 문장의 답 · 굴절형) */
  shapes: Map<string, Set<string>>;
  /** 낱말 id → 그 낱말의 문장들이 ok 로 적어 둔 답들 */
  oks: Map<string, Set<string>>;
}

type SynWord = Pick<WordEntry, 'id' | 'word' | 'sentences' | 'forms' | 'ipa'>;

function shapesOf(w: SynWord): Set<string> {
  const out = new Set<string>();
  const add = (s: string) => {
    const n = normalize(s);
    if (n) out.add(n);
  };
  add(w.word);
  for (const s of w.sentences) add(s.answer);
  for (const sec of wordForms(w)) for (const r of sec.rows) add(r.form);
  return out;
}

export function buildSynIndex(words: SynWord[]): SynIndex {
  const owners = new Map<string, string[]>();
  const shapes = new Map<string, Set<string>>();
  const oks = new Map<string, Set<string>>();
  for (const w of words) {
    const sh = shapesOf(w);
    shapes.set(w.id, sh);
    for (const s of sh) {
      const list = owners.get(s);
      if (list) list.push(w.id);
      else owners.set(s, [w.id]);
    }
    const ok = new Set<string>();
    for (const s of w.sentences) for (const a of s.alts ?? []) if (a.t === 'ok') ok.add(normalize(a.w));
    oks.set(w.id, ok);
  }
  return { owners, shapes, oks };
}

const overlaps = (a: Set<string> | undefined, b: Set<string> | undefined) => {
  if (!a || !b) return false;
  for (const x of a) if (b.has(x)) return true;
  return false;
};

/** 등록되지 않은 답이 팩에서 짝으로 묶인 말인가 (설명은 따로 `impliedAlt`) */
export function isImpliedSynonym(input: string, wordId: string, sentence: WordSentence, idx: SynIndex): boolean {
  const i = normalize(input);
  if (!i) return false;
  const mine = idx.shapes.get(wordId);
  if (!mine || mine.has(i)) return false;
  // 지금 문장에 적힌 답은 `evaluate` 가 이미 다뤘다
  if (sentence.alts?.some((a) => normalize(a.w) === i)) return false;
  const myOks = idx.oks.get(wordId);
  if (myOks?.has(i)) return true;
  const judged = (sentence.alts ?? []).filter((a) => a.t !== 'ok').map((a) => normalize(a.w));
  for (const x of idx.owners.get(i) ?? []) {
    if (x === wordId) continue;
    const theirs = idx.shapes.get(x);
    if (judged.some((j) => theirs?.has(j))) continue;
    if (overlaps(idx.oks.get(x), mine) || overlaps(myOks, theirs)) return true;
  }
  return false;
}

/** 짝으로 묶인 말이면 감점 없는 '맞는 다른 답' 으로 돌려준다 */
export function impliedAlt(input: string, wordId: string, sentence: WordSentence, idx: SynIndex): Alt | null {
  if (!isImpliedSynonym(input, wordId, sentence, idx)) return null;
  const shown = input.trim().toLowerCase();
  return { w: shown, t: 'ok', m: `${shown}도 뜻이 통하는 말이에요. 이 문장에서 찾는 단어는 따로 있어요.` };
}
