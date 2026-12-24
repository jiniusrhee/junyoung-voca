import { Capacitor, registerPlugin } from '@capacitor/core';
import { isNativeApp, nativeEnsurePermission, nativeListen } from './nativeSpeech';
import { ttsVolume, voicePref } from './sfx';
import { endedHandle, getSpeechEngine, makeHandle, registerRealEngine, type ListenEnd, type ListenHandle, type ListenOptions, type SpeechEngine } from './speechEngine';

interface RecognitionResultLike {
  length: number;
  [index: number]: { transcript: string };
}
interface RecognitionEventLike {
  results: { [index: number]: RecognitionResultLike };
}
interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionLike;

function ctor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** 웹 Speech API 의 오류 이름을 한 가지 뜻으로 가른다 */
export function classifyWebError(code: string | undefined): ListenEnd {
  switch (code) {
    case 'no-speech':
      return { kind: 'silence' };
    case 'aborted':
      return { kind: 'cancelled', by: 'controller' };
    case 'not-allowed':
    case 'service-not-allowed':
      return { kind: 'error', code: 'not-allowed', retryable: false, raw: code };
    case 'network':
      return { kind: 'error', code: 'network', retryable: true, raw: code };
    case 'audio-capture':
      return { kind: 'error', code: 'audio', retryable: true, raw: code };
    case 'language-not-supported':
      return { kind: 'error', code: 'unsupported', retryable: false, raw: code };
    default:
      return { kind: 'error', code: 'unknown', retryable: true, raw: code };
  }
}

function webListen(o: ListenOptions = {}): ListenHandle {
  const C = ctor();
  if (!C) return endedHandle({ kind: 'error', code: 'unsupported', retryable: false });
  return makeHandle((finish, _isDone, markSpeech) => {
    const r = new C();
    r.lang = o.lang ?? 'en-US';
    r.interimResults = false;
    r.maxAlternatives = 5;
    r.onspeechstart = markSpeech;
    // 어떤 길로 끝나든 처리기를 떼어 낸다 (예전에는 끝난 인식기가 듣기마다 하나씩 남았다)
    const end = (e: ListenEnd) => {
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      r.onspeechstart = null;
      finish(e);
    };
    r.onresult = (ev) => {
      const res = ev.results[0];
      const alts: string[] = [];
      for (let i = 0; i < (res?.length ?? 0); i++) alts.push(res[i].transcript);
      end(alts.length ? { kind: 'result', alts } : { kind: 'silence' });
    };
    r.onerror = (ev) => end(classifyWebError(ev.error));
    r.onend = () => end({ kind: 'silence' });
    try {
      r.start();
    } catch (e) {
      end({ kind: 'error', code: 'client', retryable: true, raw: e instanceof Error ? e.message : String(e) });
    }
    return {
      cancel: () => {
        r.onresult = null;
        r.onerror = null;
        r.onend = null;
        r.onspeechstart = null;
        r.abort();
      },
      stop: () => r.stop(),
    };
  });
}

/** 읽기가 끝난 시각 · 읽는 중인 것들 — 듣기를 시작하기 전에 조용해질 때까지 기다리는 데 쓴다 */
const speaking = new Set<Promise<SpeakEnd>>();
let lastSpeakEnd = 0;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function whenQuiet(guardMs: number, maxWaitMs = 4000): Promise<void> {
  const t0 = Date.now();
  while (speaking.size && Date.now() - t0 < maxWaitMs) {
    await Promise.race([...speaking, sleep(Math.max(1, maxWaitMs - (Date.now() - t0)))]);
  }
  const since = Date.now() - lastSpeakEnd;
  if (since < guardMs) await sleep(guardMs - since);
}

/** 지금 듣고 있는 것 (한 번에 하나) */
let active: ListenHandle | null = null;

const realEngine: SpeechEngine = {
  canListen: () => isNativeApp() || !!ctor(),
  // 웹은 듣기를 시작할 때 브라우저가 묻는다
  ensurePermission: () => (isNativeApp() ? nativeEnsurePermission() : Promise.resolve(!!ctor())),
  listen(o) {
    active?.cancel('controller');
    const h = isNativeApp() ? nativeListen(o) : webListen(o);
    active = h;
    void h.done.then(() => {
      if (active === h) active = null;
    });
    return h;
  },
  whenQuiet,
};
registerRealEngine(realEngine);

export function canRecognize(): boolean {
  return getSpeechEngine().canListen();
}

/** 한 번 듣는 길이. 실제 앱은 아무 말도 없으면 약 9초 뒤에 듣기를 끝낸다(60fps 녹화 2026-11-29: 2.62초에 시작 → 11.60초에 끝) */
export const LISTEN_TIMEOUT_MS = 9000;
/** 시간이 다 돼 멈춘 뒤, 말하던 것이 결과로 오기를 기다리는 길이 */
export const LISTEN_GRACE_MS = 1500;
/** 말하는 중이면 9초가 지나도 끊지 않는다 — 인식기가 스스로 끝낼 때까지, 길어도 이만큼 */
export const LISTEN_HARD_MS = 20000;

/** 마이크 원을 눌러 듣기를 멈췄는가 — 실제 앱은 이때도 시간이 다 됐을 때처럼 '듣지 못했어요'를 보여 준다 */
let tapStopped = false;
/** `recognizeOnce` 로 듣고 있는 것 */
let once: ListenHandle | null = null;

/** 듣기를 그만둔다 (화면이 바뀔 때 등). 결과는 버려진다 */
export function cancelListening(by: 'tap' | 'controller' = 'controller'): void {
  once?.cancel(by);
}
export function stopListeningByTap(): void {
  tapStopped = true;
  window.dispatchEvent(new Event('voca:stop-listening'));
}
// 정답 패널의 정지 단추(□) · 마이크 원이 보내는 이벤트로 듣기를 멈춘다 (듣기마다 처리기를 붙였다 떼지 않고 하나만 둔다)
if (typeof window !== 'undefined') window.addEventListener('voca:stop-listening', () => cancelListening('tap'));

/** 듣기가 '못 들음'으로 끝났는가: 시간이 다 됐거나, 마이크 원을 눌러 멈췄다 */
export function heardNothing(e: unknown): boolean {
  const byTap = tapStopped;
  tapStopped = false;
  if (!(e instanceof Error)) return false;
  return e.message === 'no-speech' || (e.message === 'aborted' && byTap);
}

/**
 * 한 번 듣고 인식 후보 문장들을 돌려준다. 실패 시 Error(message=에러 코드: 'no-speech' · 'aborted' · 'not-allowed' · 'unsupported' · 'network' …)
 * 어휘 퀴즈의 문제 단계는 이 함수 대신 핸즈프리 컨트롤러(lib/handsFree.ts)가 엔진을 직접 쓴다.
 */
export async function recognizeOnce(lang = 'en-US', maxMs = LISTEN_TIMEOUT_MS, silence: ListenOptions['silence'] = null): Promise<string[]> {
  tapStopped = false;
  const eng = getSpeechEngine();
  if (!eng.canListen()) throw new Error('unsupported');
  if (!(await eng.ensurePermission())) throw new Error('not-allowed');
  const h = eng.listen({ lang, silence });
  once = h;
  let timedOut = false;
  let hard: ReturnType<typeof setTimeout> | undefined;
  const timer = setTimeout(() => {
    if (h.speechBegan()) {
      // 말하는 중: 끊으면 문장이 잘린 채 채점된다 → 인식기가 스스로 끝낼 때까지 둔다 (끝을 못 잡는 경우에만 한참 뒤에 마무리)
      hard = setTimeout(() => h.stop(LISTEN_GRACE_MS), Math.max(1000, LISTEN_HARD_MS - maxMs));
    } else {
      // 아무 말도 없었다: 예전처럼 '못 들음'으로 끝낸다
      timedOut = true;
      h.cancel('controller');
    }
  }, maxMs);
  const end = await h.done;
  clearTimeout(timer);
  if (hard != null) clearTimeout(hard);
  if (once === h) once = null;
  if (end.kind === 'result') return end.alts;
  if (end.kind === 'silence') throw new Error('no-speech');
  if (end.kind === 'cancelled') throw new Error(timedOut ? 'no-speech' : 'aborted');
  throw new Error(end.code);
}

export function voiceErrorMessage(e: unknown): string {
  const code = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  if (code === 'no-speech') return '음성이 들리지 않았어요. 다시 말해 보세요.';
  if (code === 'not-allowed' || code === 'service-not-allowed') return '마이크 권한을 허용해 주세요.';
  if (code === 'unsupported') return '이 기기에서는 음성 인식을 쓸 수 없어요.';
  if (code === 'network') return '인터넷 연결을 확인해 주세요.';
  return '음성 인식에 실패했어요. 다시 시도해 주세요.';
}

/**
 * 안드로이드 앱(WebView)에는 웹의 speechSynthesis 가 없다 → 폰 내장 음성 엔진을 부르는 네이티브 플러그인(TtsPlugin.java)을 쓴다.
 * (2026-11-11: APK 에서 문장 듣기가 전혀 소리가 나지 않던 원인)
 */
interface NativeTts {
  speak(o: { text: string; rate?: number; lang?: string; volume?: number; voice?: string }): Promise<{ done: boolean }>;
  stop(): Promise<void>;
  voices(): Promise<{ ready: boolean; voices: { name: string; lang: string }[] }>;
}
const Tts = registerPlugin<NativeTts>('Tts');
const useNativeTts = () => typeof window !== 'undefined' && Capacitor.isNativePlatform() && !('speechSynthesis' in window);
let nativeVoices: { name: string; lang: string }[] | null = null;

/** 다 읽었으면 참, 도중에 끊겼으면(다른 읽기 · 멈춤) 거짓 */
async function nativeSpeak(text: string, rate: number): Promise<boolean> {
  if (!nativeVoices) {
    try {
      const r = await Tts.voices();
      // 삼성 음성 엔진은 언어 표시가 'eng-x-lvariant-f00' 같은 꼴이라, 이름 앞머리(en-US-SMTf00 → en-US)에서 언어를 읽는다
      if (r.ready && r.voices.length)
        nativeVoices = r.voices.map((v) => {
          const m = /^([a-z]{2})[-_]([a-z]{2})\b/i.exec(v.name);
          return { name: v.name, lang: m ? `${m[1].toLowerCase()}-${m[2].toUpperCase()}` : v.lang };
        });
    } catch {
      /* 음성 목록 없이도 기본 음성으로 읽는다 */
    }
  }
  const v = nativeVoices ? pickVoice(nativeVoices as unknown as SpeechSynthesisVoice[]) : undefined;
  const lang = v && /^en-[A-Z]{2}$/.test(v.lang) ? v.lang : voicePref().accent === 'uk' ? 'en-GB' : 'en-US';
  const opts = { text, rate, lang, volume: ttsVolume(), voice: v?.name };
  try {
    return (await Tts.speak(opts))?.done !== false;
  } catch (e) {
    // 앱을 막 켠 직후에는 음성 엔진이 아직 준비 중일 수 있다 → 잠깐 뒤 한 번 더
    if (!String((e as Error)?.message ?? e).includes('tts-not-ready')) throw e;
    await new Promise((r) => setTimeout(r, 700));
    return (await Tts.speak(opts))?.done !== false;
  }
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && ('speechSynthesis' in window || useNativeTts());
}

/** 읽던 것을 멈춘다 */
export function stopSpeaking(): void {
  if (typeof window === 'undefined') return;
  if (useNativeTts()) void Tts.stop().catch(() => undefined);
  else window.speechSynthesis?.cancel?.();
}

/** 읽기가 어떻게 끝났는가: 다 읽음 / 도중에 끊김(다른 읽기 · 멈춤) / 실패 / 읽지 않음(소리 0 · 음성 없음) */
export type SpeakEnd = 'done' | 'interrupted' | 'failed' | 'skipped';
export interface SpeakHandle {
  done: Promise<SpeakEnd>;
  cancel(): void;
}

/** 끝났다는 신호가 오지 않는 기기를 대비한 상한: 글자 수와 속도로 어림한다 */
export function speakMaxMs(text: string, rate: number): number {
  return Math.min(20000, Math.max(4000, Math.round(1500 + (110 * text.length) / Math.max(0.3, rate))));
}

/**
 * 폰 내장 음성으로 읽고, 끝난 까닭을 알려 준다. slow=듣기평가 속도, factor=추가 배속(0.5, 0.8).
 * `done` 은 거부되지 않고 반드시 한 번 끝난다.
 */
export function speakAsync(text: string, slow = false, factor = 1, opts: { maxMs?: number } = {}): SpeakHandle {
  if (!canSpeak()) return { done: Promise.resolve('skipped'), cancel: () => undefined };
  const rate = (slow ? 0.72 : 0.98) * factor;
  if (useNativeTts() && ttsVolume() <= 0) return { done: Promise.resolve('skipped'), cancel: () => undefined };
  let settled = false;
  let settle!: (e: SpeakEnd) => void;
  const done = new Promise<SpeakEnd>((res) => (settle = res));
  const cap = setTimeout(() => finish('failed'), opts.maxMs ?? speakMaxMs(text, rate));
  function finish(e: SpeakEnd) {
    if (settled) return;
    settled = true;
    clearTimeout(cap);
    speaking.delete(done);
    lastSpeakEnd = Date.now();
    settle(e);
  }
  speaking.add(done);
  if (useNativeTts()) {
    nativeSpeak(text, rate).then(
      (ok) => finish(ok ? 'done' : 'interrupted'),
      () => finish('failed'),
    );
  } else {
    try {
      window.speechSynthesis.cancel();
      const u = makeUtterance(text);
      u.lang = 'en-US';
      u.rate = rate;
      u.onend = () => finish('done');
      u.onerror = (ev) => finish(ev.error === 'interrupted' || ev.error === 'canceled' ? 'interrupted' : 'failed');
      const voice = pickVoice(window.speechSynthesis.getVoices());
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
      window.speechSynthesis.speak(u);
    } catch {
      finish('failed');
    }
  }
  return {
    done,
    cancel() {
      if (settled) return;
      stopSpeaking();
      finish('interrupted');
    },
  };
}

/**
 * 폰 내장 음성으로 읽기. onEnd 는 어떻게 끝났든 한 번 불리고, 끝난 까닭을 받는다 —
 * 이어서 다른 것을 읽는 쪽(발음 구분 연습)은 'done' 일 때만 잇는다(다른 읽기에 끊긴 것까지 '끝'으로 보면 엉뚱한 소리가 이어진다).
 */
export function speak(text: string, slow = false, factor = 1, onEnd?: (end: SpeakEnd) => void): void {
  const h = speakAsync(text, slow, factor);
  if (onEnd) void h.done.then((end) => onEnd(end));
}

const FEMALE = /female|woman|girl|tpf|sfg|iog|iob|smtf\d|zira|aria|jenny|samantha|karen|moira|tessa|fiona|libby|sonia|ana|emma|olivia/i;
const MALE = /male|man|tpd|iom|iol|tpc|smt[md]\d|david|mark|guy|ryan|daniel|oliver|fred|alex|george|thomas|arthur/i;

/** 설정의 발음(미국식/영국식)·성별에 맞는 폰 내장 영어 음성 고르기 */
export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  const { accent, gender } = voicePref();
  const want = accent === 'uk' ? 'en-GB' : 'en-US';
  const norm = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-');
  let pool = voices.filter((v) => norm(v).startsWith(want));
  if (!pool.length) pool = voices.filter((v) => norm(v).startsWith('en'));
  if (!pool.length) return undefined;
  if (gender !== 'random') {
    const re = gender === 'female' ? FEMALE : MALE;
    const other = gender === 'female' ? MALE : FEMALE;
    const hit = pool.find((v) => re.test(v.name) && !other.test(v.name)) ?? pool.find((v) => re.test(v.name));
    if (hit) return hit;
  }
  return pool[0];
}

function makeUtterance(text: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text);
  u.volume = ttsVolume();
  return u;
}
