import { createContext, useContext } from 'react';

/**
 * 이 화면이 지금 보이는가.
 * 학습 화면에서 설정 · 사전 · 낱말 정보 같은 하위 화면으로 가면 학습 화면은 지워지지 않고 숨은 채로 남는다(App.tsx 의 StudyKeep) —
 * 돌아오면 보던 문제 · 고른 낱말 · 정답 패널이 그대로다(말해보카 실측 2026-12-24: 리스닝에서 설정에 다녀와도 같은 문제 · 같은 진행).
 * 숨어 있는 동안에는 막대 색을 칠하지 않고(statusBar.ts) 자판 입력 · 듣기를 받지 않는다.
 */
export const ScreenActive = createContext(true);

export function useScreenActive(): boolean {
  return useContext(ScreenActive);
}

/**
 * 지금 화면 밑에 숨어 있는 학습 화면의 경로 (없으면 null). 학습 중에 연 설정은 바꿀 수 없는 줄을 흐리게 보인다
 * (말해보카 실측 2026-12-24: 리스닝 학습 중의 설정 — 1일 학습 목표 · 학습 모드 · 원어민 음성 성별 · 속도).
 */
export const StudyBelow = createContext<string | null>(null);

export function useStudyBelow(): string | null {
  return useContext(StudyBelow);
}
