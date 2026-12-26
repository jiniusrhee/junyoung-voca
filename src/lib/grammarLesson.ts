import type { LessonBlock } from '../types';

/** 문법 설명 글의 한 구역 — 0 은 첫 소제목 앞(제목 = 주제 이름), 1..n 은 소제목('h' 블록)마다 */
export interface LessonSection {
  n: number;
  title: string;
  blocks: LessonBlock[];
}

/** 설명 글을 구역으로 나눈다 (실제 1.2.445: 아래 줄의 '0. 주제 이름 >' · 구역 시트의 '0. …' / '1. 첫 소제목' …) */
export function lessonSections(topicTitle: string, blocks: LessonBlock[]): LessonSection[] {
  const out: LessonSection[] = [{ n: 0, title: topicTitle, blocks: [] }];
  for (const b of blocks) {
    if (b.t === 'h') out.push({ n: out.length, title: b.text ?? '', blocks: [] });
    else out[out.length - 1].blocks.push(b);
  }
  return out;
}

/**
 * 진행 줄의 조각들 (기기 px 가 아니라 비율): 구역마다 한 조각, 폭은 그 구역 글의 높이에 비례.
 * 실제 1.2.445 (r26_glesson): 0 구역 조각은 거의 폭이 없다(1/1080) — 0 구역의 머리(꼬리표 · 제목 · 한 줄 요약)는 세지 않는다.
 * heights[i] = i 구역 본문의 높이. 반환: 조각마다 [시작, 끝] (0 ~ 1, 사이 틈은 그리는 쪽이 뺀다)
 */
export function progressSegments(heights: number[]): [number, number][] {
  const total = heights.reduce((s, h) => s + Math.max(0, h), 0);
  if (total <= 0) return heights.map((_, i) => [i / heights.length, (i + 1) / heights.length]);
  let at = 0;
  return heights.map((h) => {
    const s = at;
    at += Math.max(0, h) / total;
    return [s, at];
  });
}

/**
 * 읽은 정도: 구역마다 0 ~ 1. tops[i] = i 구역 본문의 위 끝, bottoms[i] = 아래 끝(문서 좌표), seen = 화면에 보인 가장 아래 자리(문서 좌표).
 */
export function sectionFill(tops: number[], bottoms: number[], seen: number): number[] {
  return tops.map((t, i) => {
    const b = bottoms[i];
    if (b <= t) return seen >= t ? 1 : 0;
    return Math.min(1, Math.max(0, (seen - t) / (b - t)));
  });
}

/** 지금 구역 = 화면 위 끝(머리줄 · 탭 아래)이 들어 있는 구역. 첫 소제목 전은 0 */
export function currentSection(tops: number[], y: number): number {
  let cur = 0;
  for (let i = 1; i < tops.length; i++) if (tops[i] <= y + 1) cur = i;
  return cur;
}
