import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/**
 * 영영사전 화면의 사전 사이트를 띄우는 판 (android/.../WebPanePlugin.java).
 * 옥스퍼드 · 콜린스 사이트는 X-Frame-Options: SAMEORIGIN 이라 iframe 에 넣을 수 없어서, 앱에서는 앱 화면 위에 따로 띄운 WebView 를 쓴다.
 * 판은 앱 화면의 top(css px) 아래를 모두 덮는다 — 그 위에 웹의 창 · 시트를 띄우면 판에 가린다.
 */
interface WebPanePlugin {
  show(o: { url: string; top: number; vw: number }): Promise<void>;
  load(o: { url: string }): Promise<void>;
  hide(): Promise<void>;
  addListener(ev: 'state', cb: (e: { loading: boolean }) => void): Promise<PluginListenerHandle>;
}

const WebPane = registerPlugin<WebPanePlugin>('WebPane');

/** 앱(안드로이드)이고 판 플러그인이 들어 있을 때만 참 — 웹(PWA · 헤드리스)에서는 iframe 또는 '새 창에서 열기' 로 대신한다 */
export function hasWebPane(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('WebPane');
}

export async function showWebPane(url: string, top: number): Promise<void> {
  if (!hasWebPane()) return;
  await WebPane.show({ url, top, vw: window.innerWidth });
}

export async function loadWebPane(url: string): Promise<void> {
  if (!hasWebPane()) return;
  await WebPane.load({ url });
}

export async function hideWebPane(): Promise<void> {
  if (!hasWebPane()) return;
  await WebPane.hide();
}

/** 사이트를 불러오는 중인지 (칩의 도는 표시). 돌려준 함수로 듣기를 끝낸다 */
export function onWebPaneState(cb: (loading: boolean) => void): () => void {
  if (!hasWebPane()) return () => undefined;
  const h = WebPane.addListener('state', (e) => cb(e.loading));
  return () => void h.then((x) => x.remove());
}
