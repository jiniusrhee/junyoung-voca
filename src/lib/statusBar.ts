import { Capacitor, registerPlugin } from '@capacitor/core';
import { useEffect } from 'react';
import { useScreenActive } from './screenActive';

/**
 * 안드로이드 앱의 시스템 막대 색.
 * - 상태바: 학습 화면(어휘 퀴즈)은 말해보카처럼 하늘색 + 어두운 아이콘, 그 밖에는 앱 배경색.
 * - 내비게이션 바(화면 맨 아래 제스처 막대 자리): 말해보카는 자판·하단 탭 배경이 화면 끝까지 이어져 보이므로 화면 아래쪽 배경색과 같게 맞춘다.
 * 웹(PWA)에서는 아무것도 하지 않는다.
 */
interface SystemUiPlugin {
  setNavigationBarColor(o: { color: string; lightBackground?: boolean }): Promise<void>;
  haptic(o: { type?: number }): Promise<{ performed: boolean }>;
  keepScreenOn(o: { on: boolean }): Promise<void>;
  share(o: { text: string }): Promise<void>;
}
const SystemUi = registerPlugin<SystemUiPlugin>('SystemUi');

/**
 * 자판 키를 누를 때의 시스템 햅틱 (android HapticFeedbackConstants.KEYBOARD_TAP = 3).
 * 말해보카가 키마다 내는 것과 같은 종류(플립에서 SemHaptic 50025)다. 임의 길이 진동(Haptics.impact)은 느낌이 다르다.
 * 네이티브가 아니면 false 를 돌려준다.
 */
/**
 * 글을 다른 앱으로 보낸다('^' 시트의 공유하기). 앱: 시스템 공유 창, 웹: Web Share, 둘 다 없으면 클립보드에 복사.
 * 돌려주는 값: 'shared'(공유 창을 열었음) · 'copied'(복사함) · 'failed'.
 */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'failed'> {
  if (Capacitor.isNativePlatform()) {
    try {
      await SystemUi.share({ text });
      return 'shared';
    } catch {
      /* 예전 앱(공유 기능이 없는 설치본)이면 아래로 */
    }
  }
  const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
  if (nav.share) {
    try {
      await nav.share({ text });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'shared';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function keyHaptic(): boolean {
  if (!Capacitor.isNativePlatform()) return false;
  void SystemUi.haptic({ type: 3 }).catch(() => undefined);
  return true;
}

/**
 * 화면이 저절로 꺼지지 않게 한다 — 핸즈프리 학습 중에는 화면을 건드리지 않으므로 그대로 두면 화면이 꺼지며 학습이 끊긴다.
 * 앱: 창에 FLAG_KEEP_SCREEN_ON, 웹: Screen Wake Lock (없으면 아무 일도 하지 않는다).
 */
let wake: { release(): Promise<void> } | null = null;
let wantAwake = false;
export function keepScreenOn(on: boolean): void {
  if (on === wantAwake) return;
  wantAwake = on;
  if (Capacitor.isNativePlatform()) {
    void SystemUi.keepScreenOn({ on }).catch(() => undefined);
    return;
  }
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> } }) : null;
  if (on) {
    void nav?.wakeLock
      ?.request('screen')
      .then((w) => {
        // 그 사이 꺼 달라고 했으면 바로 놓는다
        if (wantAwake) wake = w;
        else void w.release().catch(() => undefined);
      })
      .catch(() => undefined);
  } else {
    void wake?.release().catch(() => undefined);
    wake = null;
  }
}

const isDark = () => document.documentElement.dataset.theme === 'dark';

/** 마지막으로 칠한 상태바 (색, 밝은 글자 여부). 스플래시가 걷힐 때·앱으로 돌아올 때 다시 칠하려고 기억한다 */
let lastStatus: { color: string; lightText: boolean } | null = null;
/** 화면 전체를 덮는 창이 막대 색을 잠시 맡고 있는가 (overlayBars) */
let overlay = false;

/** 상태바를 칠한다. lightText: 막대 위 시계·아이콘을 밝게(어두운 배경용) */
export function setStatusBar(color: string, lightText: boolean): void {
  lastStatus = { color, lightText };
  if (!Capacitor.isNativePlatform()) {
    paintThemeMeta(color);
    return;
  }
  if (overlay) return;
  paintStatus(color, lightText);
}
/** 웹앱(크롬으로 설치한 것)에서는 theme-color 가 상태바 색이다 — 화면마다 설치형 앱과 같은 색이 되게 따라 바꾼다 */
function paintThemeMeta(color: string): void {
  if (typeof document === 'undefined') return;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m && m.getAttribute('content') !== color) m.setAttribute('content', color);
}
function paintStatus(color: string, lightText: boolean): void {
  void import('@capacitor/status-bar').then(({ StatusBar, Style }) => {
    void StatusBar.setBackgroundColor({ color }).catch(() => undefined);
    void StatusBar.setStyle({ style: lightText ? Style.Dark : Style.Light }).catch(() => undefined);
  });
}

const defaultStatus = () => setStatusBar(isDark() ? '#121212' : '#f4f5f9', isDark());

export function useStatusBarColor(color: string | null, lightIcons = false): void {
  // 숨어 있는 학습 화면(하위 화면에 가 있는 동안)은 칠하지 않는다. 다시 보이면 그때 칠한다 (lib/screenActive.ts)
  const active = useScreenActive();
  useEffect(() => {
    if (!active) return;
    if (color) setStatusBar(color, lightIcons);
    else defaultStatus();
    return defaultStatus;
  }, [color, lightIcons, active]);
}

/** 내비게이션 바 색을 한 번 바꾼다 (같은 색이면 건너뜀) */
let lastNav = '';
function sendNav(color: string): void {
  const c = color.replace('#', '');
  const lum = (parseInt(c.slice(0, 2), 16) * 299 + parseInt(c.slice(2, 4), 16) * 587 + parseInt(c.slice(4, 6), 16) * 114) / 1000;
  void SystemUi.setNavigationBarColor({ color, lightBackground: lum > 150 }).catch(() => undefined);
}
export function setNavBarColor(color: string): void {
  if (!Capacitor.isNativePlatform() || color === lastNav) return;
  lastNav = color;
  if (!overlay) sendNav(color);
}

/**
 * 화면 전체를 덮는 창("N 연속 학습!")이 떠 있는 동안만 막대 색을 바꾼다. 돌려주는 함수를 부르면 그 아래 화면의 색으로 돌아간다.
 * 그동안 아래 화면이 칠하려는 색은 기억만 해 두었다가 돌아갈 때 칠한다.
 */
export function overlayBars(status: string, nav: string): () => void {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  overlay = true;
  paintStatus(status, true);
  sendNav(nav);
  return () => {
    overlay = false;
    if (lastStatus) paintStatus(lastStatus.color, lastStatus.lightText);
    if (lastNav) sendNav(lastNav);
  };
}

/**
 * 기억해 둔 막대 색을 다시 칠한다.
 * 안드로이드는 스플래시가 걷히는 순간 테마의 막대 색을 창에 다시 입혀서, 앱을 켠 직후 웹에서 칠한 색이 지워진다
 * (2026-11-11 플립: 켠 직후 상태바·내비게이션 바가 검정). 켠 뒤 몇 번, 그리고 앱으로 돌아올 때마다 부른다.
 */
export function reassertBars(): void {
  if (!Capacitor.isNativePlatform()) return;
  if (overlay) return;
  if (lastStatus) setStatusBar(lastStatus.color, lastStatus.lightText);
  if (lastNav) sendNav(lastNav);
}

/** 이 화면이 떠 있는 동안 내비게이션 바를 이 색으로 (null 이면 건드리지 않음) */
export function useNavBarColor(color: string | null): void {
  const active = useScreenActive();
  useEffect(() => {
    if (color && active) setNavBarColor(color);
  }, [color, active]);
}
