import { useSyncExternalStore } from 'react';
import { DAY_START_HOUR, studyDateOf } from './time';

/**
 * 지금의 학습일(04:00 에 바뀐다)을 돌려주고, 날이 바뀌면 화면을 다시 그리게 한다.
 *
 * 폰에서는 앱을 끄지 않고 이튿날 다시 여는 일이 보통이다. 그때 아무 기록도 바뀌지 않았으므로 조회가 다시 돌지 않아
 * 홈이 어제 모습(다 찬 고리 · 어제까지의 연속 학습 · 어제 기준 주간 불꽃)으로 남아 있었다.
 * 화면이 다시 보일 때 · 창이 초점을 받을 때 · 다음 04:00 에 날짜를 다시 본다.
 */
let current = studyDateOf();
const subs = new Set<() => void>();
let armed = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** 날이 바뀌었는지 보고, 바뀌었으면 구독한 화면에 알린다 (앱이 앞으로 돌아왔을 때 main.tsx 에서도 부른다) */
export function checkStudyDay(now: Date = new Date()): boolean {
  const d = studyDateOf(now);
  if (d === current) return false;
  current = d;
  subs.forEach((f) => f());
  return true;
}

function schedule(): void {
  if (timer) clearTimeout(timer);
  const now = new Date();
  const next = new Date(now);
  next.setHours(DAY_START_HOUR, 0, 1, 0);
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  timer = setTimeout(() => {
    checkStudyDay();
    schedule();
  }, next.getTime() - now.getTime());
}

function arm(): void {
  if (armed || typeof document === 'undefined') return;
  armed = true;
  const look = () => {
    if (document.visibilityState !== 'visible') return;
    checkStudyDay();
    // 화면이 꺼져 있는 동안에는 타이머가 밀린다 — 돌아왔을 때 다음 04:00 에 맞춰 다시 건다
    schedule();
  };
  document.addEventListener('visibilitychange', look);
  window.addEventListener('focus', look);
  window.addEventListener('pageshow', look);
  schedule();
}

function subscribe(f: () => void): () => void {
  arm();
  subs.add(f);
  return () => subs.delete(f);
}

export function useStudyDay(): string {
  // 알림을 놓쳤더라도(타이머가 밀린 채 화면이 다시 그려질 때) 그리는 순간의 날짜를 쓴다
  return useSyncExternalStore(subscribe, () => studyDateOf());
}
