import { Capacitor, registerPlugin } from '@capacitor/core';
import { makeHandle, type ListenEnd, type ListenHandle, type ListenOptions } from './speechEngine';

/** 안드로이드 앱(WebView)에는 Web Speech 인식이 없어서, 네이티브 음성 인식 플러그인을 쓴다 */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * 우리 플러그인(android/.../VoiceRecPlugin.java): 인식기를 다시 쓰고, 진짜 취소(cancel)가 있고, 말이 끝난 뒤 기다리는 길이를 넘길 수 있다.
 * 오류는 `Error.message` 가 안드로이드 SpeechRecognizer 의 오류 이름('no-speech' · 'busy' · 'network' …)으로 온다.
 */
interface VoiceRecPlugin {
  available(): Promise<{ available: boolean }>;
  start(o: { lang: string; maxResults: number; silenceMs?: number }): Promise<{ matches: string[] }>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  checkPermissions(): Promise<{ mic: string }>;
  requestPermissions(): Promise<{ mic: string }>;
  /** 'speech': 지금 듣기에서 말소리가 들리기 시작했다 */
  addListener(event: 'speech', cb: () => void): Promise<{ remove(): Promise<void> }>;
}
const VoiceRec = registerPlugin<VoiceRecPlugin>('VoiceRec');
const hasVoiceRec = () => Capacitor.isPluginAvailable('VoiceRec');

/** 지금 듣기의 '말소리 시작' 표시 (플러그인의 사건 하나를 계속 구독하고, 듣기마다 받는 쪽만 바꾼다) */
let onSpeech: (() => void) | null = null;
let speechHooked = false;
function hookSpeech(): void {
  if (speechHooked) return;
  speechHooked = true;
  VoiceRec.addListener('speech', () => onSpeech?.()).catch(() => {
    speechHooked = false;
  });
}

/** 예전 껍데기 앱(우리 플러그인이 없는 APK)에서는 커뮤니티 플러그인으로 듣는다 */
type Community = typeof import('@capacitor-community/speech-recognition').SpeechRecognition;
let community: Community | null = null;
/** 플러그인 프록시는 모든 속성을 메서드로 취급해서(then 포함) 직접 await 하면 'SpeechRecognition.then is not implemented' 가 난다 → 객체로 감싸서 돌려준다 */
async function loadCommunity(): Promise<{ p: Community }> {
  if (!community) community = (await import('@capacitor-community/speech-recognition')).SpeechRecognition;
  return { p: community };
}

export async function nativeCanRecognize(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    if (hasVoiceRec()) return (await VoiceRec.available()).available;
    const { p } = await loadCommunity();
    return (await p.available()).available;
  } catch {
    return false;
  }
}

let granted = false;
/** 마이크 권한: 이미 받았으면 바로 참. 없으면 한 번 묻는다 (듣기를 시작할 때마다 묻지 않는다) */
export async function nativeEnsurePermission(): Promise<boolean> {
  if (granted) return true;
  try {
    if (hasVoiceRec()) {
      let s = (await VoiceRec.checkPermissions()).mic;
      if (s !== 'granted') s = (await VoiceRec.requestPermissions()).mic;
      granted = s === 'granted';
    } else {
      const { p } = await loadCommunity();
      let s = (await p.checkPermissions()).speechRecognition;
      if (s !== 'granted') s = (await p.requestPermissions()).speechRecognition;
      granted = s === 'granted';
    }
  } catch {
    granted = false;
  }
  return granted;
}

/**
 * 인식기의 오류 글을 한 가지 뜻으로 가른다 (순수 함수 — 시험: nativeSpeech.test.ts).
 * 우리 플러그인의 이름('no-speech' · 'no-match' · 'busy' …)과 커뮤니티 플러그인의 문장('No match' · 'RecognitionService busy' …)을 모두 받는다.
 * "Network timeout" 은 조용함이 아니라 통신 문제다 → 'network' 를 시간 초과보다 먼저 본다.
 */
export function classifyNativeError(msg: string): ListenEnd {
  const m = msg.toLowerCase();
  if (/cancel/.test(m)) return { kind: 'cancelled', by: 'controller' };
  if (/permission|not-allowed/.test(m)) return { kind: 'error', code: 'not-allowed', retryable: false, raw: msg };
  if (/network/.test(m)) return { kind: 'error', code: 'network', retryable: true, raw: msg };
  if (/no[- ]match|no[- ]speech|speech timeout|timeout/.test(m)) return { kind: 'silence' };
  if (/busy|too many/.test(m)) return { kind: 'error', code: 'busy', retryable: true, raw: msg };
  if (/client/.test(m)) return { kind: 'error', code: 'client', retryable: true, raw: msg };
  if (/server/.test(m)) return { kind: 'error', code: 'server', retryable: true, raw: msg };
  if (/audio/.test(m)) return { kind: 'error', code: 'audio', retryable: true, raw: msg };
  if (/unsupported|not available|unavailable|language/.test(m)) return { kind: 'error', code: 'unsupported', retryable: false, raw: msg };
  return { kind: 'error', code: 'unknown', retryable: true, raw: msg };
}

/** 말이 끝난 뒤 인식을 끝내기까지 기다리는 길이(ms) — 인식기에 주는 귀띔이라 기기에 따라 무시될 수 있다 */
export const SILENCE_MS = { short: 700, long: 2000 } as const;

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** 한 번 듣기. 권한은 미리 받아 둘 것(`nativeEnsurePermission`) */
export function nativeListen(o: ListenOptions = {}): ListenHandle {
  const lang = o.lang ?? 'en-US';
  if (hasVoiceRec()) {
    return makeHandle((finish, isDone, markSpeech) => {
      hookSpeech();
      onSpeech = markSpeech;
      VoiceRec.start({ lang, maxResults: 5, ...(o.silence ? { silenceMs: SILENCE_MS[o.silence] } : {}) }).then(
        (r) => {
          const m = (r?.matches ?? []).filter((t) => typeof t === 'string');
          finish(m.length ? { kind: 'result', alts: m } : { kind: 'silence' });
        },
        (e) => finish(classifyNativeError(errText(e))),
      );
      return {
        cancel: () => void VoiceRec.cancel().catch(() => undefined),
        stop: () => void (isDone() ? undefined : VoiceRec.stop().catch(() => undefined)),
      };
    });
  }
  return makeHandle((finish, isDone) => {
    let started = false;
    void (async () => {
      try {
        const { p } = await loadCommunity();
        if (isDone()) return;
        started = true;
        const r = await p.start({ language: lang, maxResults: 5, partialResults: false, popup: false });
        const m = r?.matches ?? [];
        finish(m.length ? { kind: 'result', alts: m } : { kind: 'silence' });
      } catch (e) {
        finish(classifyNativeError(errText(e)));
      }
    })();
    // 이 플러그인의 stop() 은 끝났다는 답을 주지 않는다 → 기다리지 않는다. 진짜 취소도 없어서 멈춰 달라고만 한다
    const halt = () => {
      if (!started) return;
      void loadCommunity().then(({ p }) => {
        void p.stop().catch(() => undefined);
      });
    };
    return { cancel: halt, stop: halt };
  });
}
