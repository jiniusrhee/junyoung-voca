import { useEffect, useLayoutEffect, type ReactNode, type RefObject } from 'react';
import { applyEnLayout, resetEnMeasure, splitEnWord } from '../lib/enLayout';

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

/** 그릴 때마다 낱말 판의 폭 · 자리를 다시 입힌다. 글꼴이 늦게 실리면 그때 한 번 더 */
export function useEnLayout(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    if (ref.current) applyEnLayout(ref.current);
  });
  useEffect(() => {
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fonts) return;
    const again = () => {
      resetEnMeasure();
      if (ref.current) applyEnLayout(ref.current);
    };
    fonts.ready.then(again).catch(() => {});
    fonts.addEventListener?.('loadingdone', again);
    return () => fonts.removeEventListener?.('loadingdone', again);
  }, [ref]);
}
