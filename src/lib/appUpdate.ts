import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

/**
 * 앱 자동 업데이트 (안드로이드 APK, 스토어 없이):
 * GitHub 릴리스 "latest" 의 설명에 적힌 versionCode 가 설치된 앱보다 크면 새 버전으로 보고,
 * 네이티브 플러그인(AppUpdaterPlugin.java)으로 APK 를 내려받아 설치 화면을 연다.
 * 릴리스는 `npm run release:apk` 가 올리며 설명을 "version=…\nversionCode=…" 로 쓴다.
 */
export const REPO = 'jiniusrhee/junyoung-voca';
export const APK_NAME = 'junyoung-voca.apk';
export const APP_VERSION_CODE: number = __APP_VERSION_CODE__;

interface AppUpdaterPlugin {
  canInstall(): Promise<{ ok: boolean }>;
  openInstallSettings(): Promise<void>;
  downloadAndInstall(o: { url: string }): Promise<void>;
  addListener(event: 'progress', fn: (e: { percent: number; bytes: number }) => void): Promise<PluginListenerHandle>;
}
const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

export interface UpdateInfo {
  version: string;
  versionCode: number;
  url: string;
  notes: string;
  publishedAt: string;
}

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

/** 버전 문자열 "0.3.1" → 코드 301 (android/app/build.gradle 과 같은 공식) */
export function versionCodeOf(version: string): number {
  const [a = 0, b = 0, c = 0] = version.split('.').map((x) => Number(x) || 0);
  return a * 10000 + b * 100 + c;
}

/** 릴리스 설명을 읽어 새 버전 정보를 돌려준다. 새 버전이 없으면 null */
export async function fetchLatest(): Promise<UpdateInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/latest`, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`릴리스 정보를 못 읽었어요 (HTTP ${res.status})`);
  const rel = (await res.json()) as { body?: string; published_at?: string; assets?: { name: string; browser_download_url: string; updated_at: string }[] };
  const body = rel.body ?? '';
  const code = Number(/versionCode\s*=\s*(\d+)/.exec(body)?.[1] ?? 0);
  const version = /version\s*=\s*([0-9.]+)/.exec(body)?.[1] ?? '';
  const asset = rel.assets?.find((a) => a.name === APK_NAME);
  if (!code || !asset) return null;
  const notes = body
    .split('\n')
    .filter((l) => !/^(version|versionCode)\s*=/.test(l.trim()))
    .join('\n')
    .trim();
  return { version, versionCode: code, url: asset.browser_download_url, notes, publishedAt: asset.updated_at ?? rel.published_at ?? '' };
}

export async function checkForUpdate(): Promise<UpdateInfo | null> {
  const info = await fetchLatest();
  return info && info.versionCode > APP_VERSION_CODE ? info : null;
}

/**
 * 웹앱(크롬으로 설치한 PWA)의 새 버전: 배포된 version.json(빌드 때 만든다 — vite.config.ts)의 버전이 지금 돌고 있는 것과 다르면 새 버전.
 * 웹앱은 서비스 워커가 새 파일을 받아 두었다가 다음에 열 때 바뀌는데, 그 사이에는 아무 표시가 없어서 '업데이트가 안 뜬다'고 보였다(2027-01-02).
 */
export function newerWebVersion(deployed: unknown, running: string): string | null {
  const v = typeof deployed === 'object' && deployed !== null ? (deployed as { version?: unknown }).version : undefined;
  if (typeof v !== 'string' || !/^\d+\.\d+\.\d+$/.test(v)) return null;
  return versionCodeOf(v) > versionCodeOf(running) ? v : null;
}

export async function checkWebUpdate(running: string = __APP_VERSION__): Promise<UpdateInfo | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`버전 정보를 못 읽었어요 (HTTP ${res.status})`);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return null; // 개발 서버에는 version.json 이 없다(index.html 이 온다)
  }
  const version = newerWebVersion(body, running);
  if (!version) return null;
  const notes = typeof (body as { notes?: unknown }).notes === 'string' ? (body as { notes: string }).notes : '';
  return { version, versionCode: versionCodeOf(version), url: '', notes, publishedAt: '' };
}

/** 웹앱을 새 버전으로: 서비스 워커가 새 파일을 다 받을 때까지(최대 20초) 기다렸다가 다시 연다 */
export async function applyWebUpdate(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.update();
      const w = reg.installing ?? reg.waiting;
      if (w && w.state !== 'activated') {
        await new Promise<void>((resolve) => {
          const t = window.setTimeout(resolve, 20000);
          w.addEventListener('statechange', () => {
            if (w.state === 'activated' || w.state === 'redundant') {
              window.clearTimeout(t);
              resolve();
            }
          });
        });
      }
    }
  } catch {
    /* 오프라인 등 — 그래도 다시 열어 본다 */
  }
  window.location.reload();
}

export async function canInstall(): Promise<boolean> {
  if (!isNativeApp()) return false;
  return (await AppUpdater.canInstall()).ok;
}

export async function openInstallSettings(): Promise<void> {
  if (isNativeApp()) await AppUpdater.openInstallSettings();
}

/** APK 를 내려받고 설치 화면을 연다. onProgress 는 0~100 */
export async function downloadAndInstall(url: string, onProgress?: (percent: number) => void): Promise<void> {
  if (!isNativeApp()) {
    window.open(url, '_blank');
    return;
  }
  const h = await AppUpdater.addListener('progress', (e) => onProgress?.(e.percent));
  try {
    await AppUpdater.downloadAndInstall({ url });
  } finally {
    await h.remove();
  }
}
