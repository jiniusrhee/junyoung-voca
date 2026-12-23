import { useEffect, useLayoutEffect, type ReactNode, type RefObject } from 'react';
import { applyEnLayout, applyEnWords, applyEqChips, applyLabelCeil, applySegCeil, applyWordSlots, EX_GAP, resetEnMeasure, splitEnWord } from '../lib/enLayout';

/**
 * 영어 학습 문장의 낱말 하나 — 실제 앱처럼 낱말마다 따로 놓이는 판(.ew).
 * 끝 문장부호와 줄임말의 뒤 조각은 판 안에서 따로 그린다(자리는 `useEnLayout` 이 입힌다 — lib/enLayout.ts).
 */
export function EnWord({ word }: { word: string }) {
  const pc = splitEnWord(word);
  return (
    <span className="ew">
      <span className="ew-a">{pc.a}</span>
      {pc.b && <span className="ew-b">{pc.b}</span>}
      {pc.p && <span className="ew-p">{pc.p}</span>}
    </span>
  );
}

export type EnItem = { space: true } | { space?: false; node: ReactNode };

/**
 * 통째로 그리는 낱말 판 — '다른 예문' 카드. 그 카드에서는 문장부호 · 줄임말이 낱말에 붙은 채 한 라벨이다
 * (예전 실제 캡처 p_other · e_q_examples: 'like,' 의 쉼표 · 'York?' 의 물음표가 커닝까지 제자리).
 */
export function EnPlate({ word, cls }: { word: string; cls?: string }) {
  return (
    <span className={cls ? `ew ${cls}` : 'ew'}>
      <span className="ew-a">{word}</span>
    </span>
  );
}

/** 글 한 토막(띄어쓰기 포함)을 통째 판 · 띄어쓰기로 푼다 */
export function enPlainItems(text: string, keyBase: string, cls?: string): EnItem[] {
  const out: EnItem[] = [];
  text.split(/(\s+)/).forEach((part, k) => {
    if (!part) return;
    if (/^\s+$/.test(part)) out.push({ space: true });
    else out.push({ node: <EnPlate key={`${keyBase}.${k}`} word={part} cls={cls} /> });
  });
  return out;
}

/** 글 한 토막(띄어쓰기 포함)을 낱말 판 · 띄어쓰기로 푼다 */
export function enTextItems(text: string, keyBase: string): EnItem[] {
  const out: EnItem[] = [];
  text.split(/(\s+)/).forEach((part, k) => {
    if (!part) return;
    if (/^\s+$/.test(part)) out.push({ space: true });
    else out.push({ node: <EnWord key={`${keyBase}.${k}`} word={part} /> });
  });
  return out;
}

/**
 * 낱말 판 · 빈칸을 줄에 놓을 차례로 묶는다: 띄어쓰기 없이 붙은 것끼리(빈칸 + 's, 하이픈으로 이은 빈칸들)는 한 덩이라
 * 줄 끝에서 갈라지지 않는다.
 */
export function enRuns(items: EnItem[]): ReactNode[] {
  const out: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = () => {
    if (run.length === 1) out.push(run[0]);
    else if (run.length > 1)
      out.push(
        <span key={`run${out.length}`} className="en-run">
          {run}
        </span>,
      );
    run = [];
  };
  for (const it of items) {
    if (it.space) {
      flush();
      out.push(' ');
    } else run.push(it.node);
  }
  flush();
  return out;
}

/** 그릴 때마다 `apply` 로 폭 · 자리를 다시 입힌다. 글꼴이 늦게 실리면 그때 한 번 더 */
function useFit(ref: RefObject<HTMLElement | null>, apply: (el: HTMLElement) => void): void {
  useLayoutEffect(() => {
    if (ref.current) apply(ref.current);
  });
  useEffect(() => {
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fonts) return;
    const again = () => {
      resetEnMeasure();
      if (ref.current) apply(ref.current);
    };
    fonts.ready.then(again).catch(() => {});
    fonts.addEventListener?.('loadingdone', again);
    return () => fonts.removeEventListener?.('loadingdone', again);
  }, [ref, apply]);
}

/** 영어 문장(<p class="en enw">): 낱말 판의 폭 · 자리 + 빈칸의 폭 (어휘 카드) */
export function useEnLayout(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applyEnLayout);
}

const applyWordsOnly = (el: HTMLElement) => {
  applyEnWords(el);
};
/** 영어 문장: 낱말 판만 (빈칸의 폭은 화면이 스스로 정한다 — 표현 카드) */
export function useEnWords(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applyWordsOnly);
}

const applyExWords = (el: HTMLElement) => {
  applyEnWords(el, EX_GAP);
};
const applyEqWords = (el: HTMLElement) => {
  applyEnWords(el);
  applyEqChips(el);
};
/** 표현 카드의 영어 문장: 낱말 판 + 낱말 칩(`data-eqw`)의 폭 */
export function useEqWords(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applyEqWords);
}

/** '다른 예문' 카드의 영어 문장(<p class="ex-en enw">): 낱말 판, 판 사이 14.37 */
export function useExWords(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applyExWords);
}

/** 색이 다른 조각이 이어진 문장(한국어 문장): 조각마다 폭을 올림 */
export function useSegCeil(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applySegCeil);
}

/** 오른쪽 맞춤 라벨 하나(출처 줄): 글의 끝을 올림하고 남는 몫만큼 앞에 */
export function useLabelCeil(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applyLabelCeil);
}

/** 리스닝 문장(<p class="en lq-en">): 낱말 칸 = 어휘 카드와 같은 낱말 판(폭 올림 + 18). 11월 버전의 '잉크 끝' 규칙은 lib/enLayout.ts 의 applyInkPlates */
export function useLqSlots(ref: RefObject<HTMLElement | null>): void {
  useFit(ref, applyWordSlots);
}
