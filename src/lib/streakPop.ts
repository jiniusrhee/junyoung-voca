/**
 * "N 연속 학습!" 창을 학습 화면에서 부르는 길.
 * 말해보카(플립 60fps 녹화 2026-11-28): 그날 처음 연속 학습을 달성한 학습에서 '학습 완료'를 누르면 창이 **학습 화면 위에** 뜬다.
 * '확인'을 누르면 0.2초 동안 걷히고, 학습 화면이 0.25초쯤 보인 뒤 다음 화면으로 넘어간다.
 * 창(components/StreakPopup.tsx)이 받는 쪽을 등록하고, 학습 화면은 `askStreakPop()` 이 풀릴 때까지 기다렸다가 나간다.
 */
type Handler = () => Promise<boolean>;
let handler: Handler | null = null;

export function setStreakPopHandler(h: Handler | null): void {
  handler = h;
}

/** 띄울 차례면 띄우고 닫힐 때까지 기다린다. 창이 떴으면 true */
export function askStreakPop(): Promise<boolean> {
  return handler ? handler().catch(() => false) : Promise.resolve(false);
}

/** 학습 화면의 '학습 완료': 창이 떴다면 닫힌 뒤 학습 화면을 0.25초 더 보여 주고 풀린다 */
export async function finishWithStreakPop(): Promise<void> {
  if (await askStreakPop()) await new Promise((r) => window.setTimeout(r, 250));
}

/** 창이 닫힌 뒤 홈이 한 번 보여 줄 '연속 학습 달성' 연출의 표시 (sessionStorage) */
export const STREAK_GAIN_KEY = 'homeStreakGain';
