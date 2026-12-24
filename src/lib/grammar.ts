import { db } from '../db';
import type { GrammarSentence, MCardRow } from '../types';
import { cardId } from './modeStudy';

export interface Tokenized {
  tokens: string[];
  end: string;
}

export function tokenize(en: string): Tokenized {
  const m = en.trim().match(/^(.*?)([.?!])$/);
  if (!m) return { tokens: en.trim().split(/\s+/), end: '' };
  return { tokens: m[1].trim().split(/\s+/), end: m[2] };
}

export interface WordCard {
  id: number;
  text: string;
}

const isProperish = (w: string, first: boolean) => w === 'I' || /^I'/.test(w) || (!first && /^[A-Z]/.test(w));

/** 카드 글자: 문장 첫 단어는 소문자로 (I, 고유명사 제외), 알파벳순 정렬 */
export function buildCards(s: GrammarSentence): WordCard[] {
  const { tokens } = tokenize(s.en);
  const texts = tokens.map((w, i) => {
    if (i === 0 && !isProperish(w, true) && !keepFirstCap(w, s)) return w.charAt(0).toLowerCase() + w.slice(1);
    return w;
  });
  const all = [...texts, ...s.distractors];
  return all
    .map((text) => ({ text }))
    .sort((a, b) => a.text.toLowerCase().localeCompare(b.text.toLowerCase()) || a.text.localeCompare(b.text))
    .map((c, i) => ({ id: i, text: c.text }));
}

/** 첫 단어가 고유명사인지: 같은 단어가 문장 중간에서도 대문자로 나오거나, 흔한 소문자 단어가 아니면 유지 */
function keepFirstCap(w: string, s: GrammarSentence): boolean {
  const rest = tokenize(s.en).tokens.slice(1);
  if (rest.includes(w)) return true;
  return /^[A-Z][a-z]+$/.test(w) && PROPER_FIRST.has(w);
}
const PROPER_FIRST = new Set(['Tom', 'Jane', 'Mina', 'Jisu', 'Minho', 'Seoul', 'Korea', 'Paris', 'London', 'John', 'Mary', 'Sarah', 'David', 'Emma', 'Jake', 'Busan', 'Japan', 'America', 'Mike', 'Anna', 'Chris', 'Kevin', 'Lisa', 'Sam', 'Ben', 'Amy', 'Alex', 'Jenny', 'Peter', 'Tony', 'Eric', 'Sora', 'Yuna', 'Junho']);

/** 화면 표시용: 답 줄의 첫 단어는 대문자로 */
export function displayAnswer(words: string[]): string[] {
  return words.map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w));
}

export type Mark = 'wrong' | 'swap' | null;

export interface GrammarCheck {
  status: 'correct' | 'extra' | 'missing' | 'order' | 'empty';
  /** 정답이 된 문장 (모범답안 또는 복수정답) */
  matched?: string;
  marks: Mark[];
  /** ⊕ 표시할 카드 id */
  plus: number[];
  message: string;
}

const norm = (w: string) => w.toLowerCase();

function multisetDiff(a: string[], b: string[]): string[] {
  const pool = b.map(norm);
  const out: string[] = [];
  for (const w of a) {
    const i = pool.indexOf(norm(w));
    if (i >= 0) pool.splice(i, 1);
    else out.push(w);
  }
  return out;
}

/** 사용자가 고른 카드 순서를 정답들과 비교 */
export function checkGrammar(s: GrammarSentence, picked: WordCard[], cards: WordCard[]): GrammarCheck {
  const user = picked.map((c) => c.text);
  if (!user.length) return { status: 'empty', marks: [], plus: [], message: '' };
  const candidates = [s.en, ...(s.alts ?? []).map((a) => a.en)];
  for (const en of candidates) {
    const t = tokenize(en).tokens;
    if (t.length === user.length && t.every((w, i) => norm(w) === norm(user[i]))) {
      return { status: 'correct', matched: en, marks: user.map(() => null), plus: [], message: '' };
    }
  }
  // 가장 가까운 정답 기준으로 피드백
  let best = tokenize(s.en).tokens;
  let bestScore = Infinity;
  for (const en of candidates) {
    const t = tokenize(en).tokens;
    const score = multisetDiff(user, t).length * 2 + multisetDiff(t, user).length;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  const extra = multisetDiff(user, best);
  const missing = multisetDiff(best, user);
  const unused = cards.filter((c) => !picked.some((p) => p.id === c.id));
  const plus: number[] = [];
  for (const w of missing) {
    const c = unused.find((u) => norm(u.text) === norm(w) && !plus.includes(u.id));
    if (c) plus.push(c.id);
  }
  if (extra.length) {
    const pool = [...extra.map(norm)];
    const marks: Mark[] = user.map((w) => {
      const i = pool.indexOf(norm(w));
      if (i >= 0) {
        pool.splice(i, 1);
        return 'wrong';
      }
      return null;
    });
    return { status: 'extra', marks, plus, message: '표시된 단어들을 옮겨서 문장을 다시 만들어 보세요.' };
  }
  if (missing.length) {
    return {
      status: 'missing',
      marks: user.map(() => null),
      plus,
      message: `아래 보기에서 ${missing.length}개 단어를 더 사용해서 문장을 완성해 보세요.`,
    };
  }
  return { status: 'order', marks: orderMarks(user, best), plus: [], message: '단어의 순서를 바꿔보세요.' };
}

/**
 * 순서만 틀렸을 때 옮겨야 할 낱말: 정답과 가장 길게 겹치는 순서(최장 공통 부분열)에 들지 않는 낱말만 표시한다.
 * 말해보카 실측(2026-11-14): 'There is no I promise risk' → risk 하나만 표시 (자리마다 비교하면 I·promise·risk 셋이 된다).
 * 길이가 같은 후보가 여럿이면 뒤쪽 낱말을 옮기는 쪽을 고른다.
 */
export function orderMarks(user: string[], best: string[]): Mark[] {
  const a = user.map(norm);
  const b = best.map(norm);
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const keep = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j] && dp[i][j] === dp[i + 1][j + 1] + 1) {
      keep.add(i);
      i++;
      j++;
    } else if (dp[i][j + 1] >= dp[i + 1][j]) j++;
    else i++;
  }
  return user.map((_, k) => (keep.has(k) ? null : 'swap'));
}

/** 정답 문장 속 다른 단어를 빨간색으로 보여주기 위해, 모범답안과 다른 위치 */
export function diffWords(base: string, other: string): { w: string; diff: boolean }[] {
  const a = tokenize(base).tokens.map(norm);
  const b = tokenize(other);
  return b.tokens.map((w, i) => ({ w: i === b.tokens.length - 1 ? w + b.end : w, diff: a[i] !== norm(w) }));
}

export interface GrammarQuestion {
  s: GrammarSentence;
  isNew: boolean;
  card: MCardRow | null;
}

/**
 * 문법 출제: 복습 기한이 된 문장 먼저, 새 문장은 내 문법 레벨 주변 주제 순서대로.
 * 둘 다 있을 때 — 기본: 복습 넷에 새 문장 하나(새 문장이 적어도 20%), 복습 위주(reviewFirst): 복습할 문장이 다 떨어져야 새 문장
 * (말해보카 설정 '복습 문장 비율' 의 두 값, 2026-12-24 — 설명글은 직접 썼다).
 */
/** 기본 비율에서 새 문장 앞에 이어 내는 복습 문장의 수 (4 → 새 문장이 적어도 1/5) */
export const GRAMMAR_REVIEW_RUN = 4;

export class GrammarPicker {
  private seen = new Set<string>();
  private recent: string[] = [];
  private streak = 0;
  /** list 를 주면 그 문장들만 순서대로 출제 (히스토리 학습) */
  constructor(
    private level: number,
    private list: string[] | null = null,
    private reviewFirst = false,
  ) {}

  async init() {
    const ids = (await db.mcards.where('mode').equals('grammar').toArray()).map((c) => c.itemId);
    this.seen = new Set(ids);
  }

  note(id: string) {
    this.seen.add(id);
    this.recent.push(id);
    if (this.recent.length > 2) this.recent.shift();
  }

  async counts(now: Date = new Date()) {
    const due = await db.mcards.where('[mode+due]').between(['grammar', new Date(0)], ['grammar', now], true, true).count();
    const total = await db.gsentences.count();
    return { due, fresh: Math.max(0, total - this.seen.size) };
  }

  async next(now: Date = new Date()): Promise<GrammarQuestion | null> {
    if (this.list) {
      const id = this.list.shift();
      if (!id) return null;
      const s = await db.gsentences.get(id);
      if (!s) return this.next(now);
      return { s, isNew: false, card: (await grammarCard(id)) ?? null };
    }
    const due = (await db.mcards.where('[mode+due]').between(['grammar', new Date(0)], ['grammar', now], true, true).toArray()).filter(
      (c) => !this.recent.includes(c.itemId),
    );
    const fresh = await this.pickNew();
    if (due.length && (this.reviewFirst || this.streak < GRAMMAR_REVIEW_RUN || !fresh)) {
      this.streak++;
      const c = due[0];
      const s = await db.gsentences.get(c.itemId);
      if (s) return { s, isNew: false, card: c };
      await db.mcards.delete(c.id);
      return this.next(now);
    }
    if (fresh) {
      this.streak = 0;
      return fresh;
    }
    return null;
  }

  private async pickNew(): Promise<GrammarQuestion | null> {
    const topics = await db.gtopics.orderBy('order').toArray();
    const near = [...topics].sort((a, b) => Math.abs(a.levelNum - this.level) - Math.abs(b.levelNum - this.level) || a.order - b.order);
    for (const t of near) {
      const list = (await db.gsentences.where('topic').equals(t.id).toArray()).filter((s) => !this.seen.has(s.id));
      if (list.length) {
        list.sort((a, b) => a.id.localeCompare(b.id));
        return { s: list[0], isNew: true, card: null };
      }
    }
    return null;
  }
}

export async function grammarCard(itemId: string) {
  return db.mcards.get(cardId('grammar', itemId));
}
