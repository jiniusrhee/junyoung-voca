import { Capacitor } from '@capacitor/core';

/** 안드로이드 앱(WebView)에는 Web Speech 인식이 없어서, 네이티브 음성 인식 플러그인을 쓴다 */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

type Plugin = typeof import('@capacitor-community/speech-recognition').SpeechRecognition;
let plugin: Plugin | null = null;
/** 플러그인 프록시는 모든 속성을 메서드로 취급해서(then 포함) 직접 await 하면 'SpeechRecognition.then is not implemented' 가 난다 → 객체로 감싸서 돌려준다 */
async function load(): Promise<{ p: Plugin }> {
  if (!plugin) plugin = (await import('@capacitor-community/speech-recognition')).SpeechRecognition;
  return { p: plugin };
}

export async function nativeCanRecognize(): Promise<boolean> {
  if (!isNativeApp()) return false;
  try {
    const { p } = await load();
    return (await p.available()).available;
  } catch {
    return false;
  }
}

/** 한 번 듣고 후보 문장들을 돌려준다. 권한이 없으면 'not-allowed', 못 들으면 'no-speech' 오류 */
export async function nativeRecognizeOnce(lang = 'en-US', timeoutMs = 7000): Promise<string[]> {
  const { p } = await load();
  const perm = await p.checkPermissions();
  if (perm.speechRecognition !== 'granted') {
    const r = await p.requestPermissions();
    if (r.speechRecognition !== 'granted') throw new Error('not-allowed');
  }
  let done = false;
  let onStop: (() => void) | null = null;
  const timer = new Promise<string[]>((_, reject) => {
    const t = window.setTimeout(() => {
      if (done) return;
      void p.stop().catch(() => undefined);
      reject(new Error('no-speech'));
    }, timeoutMs);
    // 마이크 원(□) · 정답 패널의 정지 단추가 보내는 이벤트로 듣기를 멈춘다 (웹 쪽 recognizeOnce 와 같은 약속)
    onStop = () => {
      if (done) return;
      window.clearTimeout(t);
      void p.stop().catch(() => undefined);
      reject(new Error('aborted'));
    };
    window.addEventListener('voca:stop-listening', onStop);
  });
  const cleanup = () => {
    done = true;
    if (onStop) window.removeEventListener('voca:stop-listening', onStop);
  };
  const run = p
    .start({ language: lang, maxResults: 5, partialResults: false, popup: false })
    .then((r) => {
      const m = r.matches ?? [];
      if (!m.length) throw new Error('no-speech');
      return m;
    })
    .catch((e: unknown) => {
      // 안드로이드 인식기: 말이 없으면 'No match' / 'Speech timeout', 권한 없으면 'Insufficient permissions'
      const msg = e instanceof Error ? e.message : String(e);
      if (/no match|timeout|no speech/i.test(msg)) throw new Error('no-speech');
      if (/permission/i.test(msg)) throw new Error('not-allowed');
      throw e instanceof Error ? e : new Error(msg);
    });
  return Promise.race([run, timer]).finally(cleanup);
}
