import { useId } from 'react';

/* 목록 화면(좋아하는 문장 · 오답노트 · 단어장 · 북마크)의 작은 그림 — 실제 1.2.445 캡처(2026-12-26)의 치수로 직접 그린 단순한 도형. */

/** 톱니(편집): 이빨 여섯, 바깥 반지름 6.73 · 골 4.85 · 구멍 2.19 (css px, 가운데 7,7) — 캡처의 반지름 윤곽을 각도마다 잰 값 */
const GEAR_D =
  'M7.00 0.27 7.24 0.26 7.47 0.26 7.70 0.30 7.93 0.35 8.16 0.43 8.36 0.61 8.55 0.77 8.71 1.03 8.84 1.34 8.90 1.78 8.97 2.12 9.05 2.39 9.16 2.57 9.29 2.69 9.43 2.80 9.59 2.86 9.76 2.91 9.97 2.91 10.24 2.86 10.57 2.75 10.98 2.58 11.31 2.53 11.62 2.54 11.85 2.63 12.11 2.71 12.29 2.86 12.45 3.04 12.60 3.22 12.72 3.43 12.83 3.63 12.95 3.83 13.07 4.04 13.15 4.26 13.23 4.48 13.27 4.72 13.21 4.98 13.18 5.23 13.02 5.50 12.82 5.76 12.47 6.04 12.21 6.27 12.02 6.47 11.92 6.66 11.88 6.83 11.85 7.00 11.88 7.17 11.92 7.34 12.02 7.53 12.21 7.73 12.47 7.96 12.82 8.24 13.02 8.50 13.18 8.77 13.21 9.02 13.27 9.28 13.23 9.52 13.15 9.74 13.07 9.96 12.95 10.17 12.83 10.37 12.72 10.57 12.60 10.78 12.45 10.96 12.29 11.14 12.11 11.29 11.85 11.37 11.62 11.46 11.31 11.47 10.98 11.42 10.57 11.25 10.24 11.14 9.97 11.09 9.76 11.09 9.59 11.14 9.43 11.20 9.29 11.31 9.16 11.43 9.05 11.61 8.97 11.88 8.90 12.22 8.84 12.66 8.71 12.97 8.55 13.23 8.36 13.39 8.16 13.57 7.93 13.65 7.70 13.70 7.47 13.74 7.24 13.74 7.00 13.73 6.76 13.74 6.53 13.74 6.30 13.70 6.07 13.65 5.84 13.57 5.64 13.39 5.45 13.23 5.29 12.97 5.16 12.66 5.10 12.22 5.03 11.88 4.95 11.61 4.84 11.43 4.71 11.31 4.58 11.20 4.41 11.14 4.24 11.09 4.03 11.09 3.76 11.14 3.43 11.25 3.02 11.42 2.69 11.47 2.38 11.46 2.15 11.37 1.89 11.29 1.71 11.14 1.55 10.96 1.40 10.78 1.28 10.57 1.17 10.37 1.05 10.17 0.93 9.96 0.85 9.74 0.77 9.52 0.73 9.28 0.79 9.02 0.82 8.77 0.98 8.50 1.18 8.24 1.53 7.96 1.79 7.73 1.98 7.53 2.08 7.34 2.12 7.17 2.15 7.00 2.12 6.83 2.08 6.66 1.98 6.47 1.79 6.27 1.53 6.04 1.18 5.76 0.98 5.50 0.82 5.23 0.79 4.98 0.73 4.72 0.77 4.48 0.85 4.26 0.93 4.04 1.05 3.83 1.17 3.63 1.28 3.43 1.40 3.22 1.55 3.04 1.71 2.86 1.89 2.71 2.15 2.63 2.38 2.54 2.69 2.53 3.02 2.58 3.43 2.75 3.76 2.86 4.03 2.91 4.24 2.91 4.41 2.86 4.57 2.80 4.71 2.69 4.84 2.57 4.95 2.39 5.03 2.12 5.10 1.78 5.16 1.34 5.29 1.03 5.45 0.77 5.64 0.61 5.84 0.43 6.07 0.35 6.30 0.30 6.53 0.26 6.76 0.26Z' +
  'M7 4.81A2.19 2.19 0 0 0 7 9.19A2.19 2.19 0 0 0 7 4.81Z';

export function LsGear({ className }: { className?: string }) {
  return (
    <svg className={className} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" overflow="visible">
      <path d={GEAR_D} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** 주머니(머리줄 'N / 500'): 매듭 27.2 x 11.8 + 몸통 54 x 40 (기기 px, 상자 54 x 55) */
export function LsPouch({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18.333" viewBox="0 0 54 55" aria-hidden="true">
      <path d="M16 0H38Q40.9 0 40.45 3.2L36.4 10.3Q27 12.6 17.6 10.3L13.55 3.2Q13.1 0 16 0Z" fill="currentColor" />
      <path d="M14.5 14.3Q27 16.2 39.5 14.3C47 19 54 26 54 36.5C54 51 49 54.6 27 54.6C5 54.6 0 51 0 36.5C0 26 7 19 14.5 14.3Z" fill="currentColor" />
    </svg>
  );
}

/** 빈 상자의 느낌표 동그라미 (css px): 바깥 지름 20.45 · 테 1.36, 막대 1.97 x 6.35, 점 지름 1.92 — 12-26 검증(실제 동그라미 바깥 61.2 · 테 4.05 · 가운데가 상자 가운데보다 0.12 왼쪽 · 0.05 아래) */
export function LsAlert({ className }: { className?: string }) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" overflow="visible">
      <circle cx="10.88" cy="11.053" r="9.547" fill="none" stroke="currentColor" strokeWidth="1.36" />
      <path d="M10.88 6.637V11.009" stroke="currentColor" strokeWidth="1.97" strokeLinecap="round" />
      <circle cx="10.88" cy="15.43" r="0.96" fill="currentColor" />
    </svg>
  );
}

/** '+ 새 단어장 만들기' 의 더하기: 32 x 32(기기) · 획 3.7 */
export function LsPlus({ className }: { className?: string }) {
  return (
    <svg className={className} width="10.667" height="10.667" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 0V32M0 16H32" stroke="currentColor" strokeWidth="3.7" />
    </svg>
  );
}

/** '내가 학습한 문법' 줄의 그림: 칸 100 x 100(기기) 안의 책(#74acd1, x 26 ~ 74 · y 25 ~ 75, 표지 밑 y 65 ~ 70 에 틈) + 표지에 뚫린 G(가운데 51.75, 45.3 · 획 5.1, 가로 · 세로 반지름 8 · 9.5) */
export function LsGBook() {
  const id = useId();
  return (
    <svg width="33.333" height="33.333" viewBox="0 0 100 100" aria-hidden="true">
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <rect width="100" height="100" fill="#fff" />
        <path d="M58.55 40.1A8 9.5 0 1 0 59.75 45.8H52.75" fill="none" stroke="#000" strokeWidth="5.1" />
      </mask>
      <path
        d="M35 25H72.5Q74 25 74 26.5V65H35.5A2.5 2.5 0 0 0 35.5 70H74V73.5Q74 75 72.5 75H36Q26 75 26 65V34Q26 25 35 25Z"
        fill="#74acd1"
        mask={`url(#${id})`}
      />
    </svg>
  );
}

/** 카드 오른쪽 ⋮ : 점 지름 10 · 간격 17(기기) */
export function LsDots() {
  return (
    <svg width="3.333" height="14.667" viewBox="0 0 10 44" aria-hidden="true">
      <circle cx="5" cy="5" r="5" fill="currentColor" />
      <circle cx="5" cy="22" r="5" fill="currentColor" />
      <circle cx="5" cy="39" r="5" fill="currentColor" />
    </svg>
  );
}

/** '히스토리 학습 (N개) >' 의 꺾쇠: 기기 px 좌표(상자 18 x 33). 12-26 실제 — 잉크 x 957 ~ 972 · y 2475 ~ 2504, 획 2.7, 끝은 끊김 · 꼭지는 둥긂 */
export function LsChev({ className }: { className?: string }) {
  return (
    <svg className={className} width="6" height="11" viewBox="0 0 18 33" aria-hidden="true">
      <polyline points="3.25,1.9 15.95,16 3.25,30.1" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
    </svg>
  );
}
