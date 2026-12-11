/**
 * 음성 인식의 경계(seam). 화면 · 컨트롤러는 여기의 타입만 보고, 실제 구현(웹 Speech API · 안드로이드 플러그인)은 speech.ts 가 등록한다.
 * 시험에서는 `setSpeechEngine(가짜)` 로 바꿔 끼운다 (src/lib/fakeSpeech.ts).
 *
 * 약속:
 *  - `listen()` 이 돌려주는 `done` 은 절대 거부되지 않고 반드시 한 번 끝난다.
 *  - `cancel()` 은 그 자리에서(같은 틱에) `done` 을 끝낸다. 인식기가 실제로 멈추는 것은 조금 뒤일 수 있다.
 *  - `stop(grace)` 는 "이제 그만 듣고 지금까지 들은 것으로 마무리해 달라" — grace 안에 결과가 안 오면 조용함으로 끝난다.
 *  - 듣기는 한 번에 하나: 새로 `listen()` 을 부르면 앞의 것은 취소된다.
 */
export type ListenErrorCode = 'not-allowed' | 'unsupported' | 'network' | 'busy' | 'client' | 'audio' | 'server' | 'unknown';

export type ListenEnd =
  | { kind: 'result'; alts: string[] }
  /** 아무 말도 못 들었다 (인식기의 시간 초과 · 일치 없음) */
  | { kind: 'silence' }
  | { kind: 'cancelled'; by: 'tap' | 'controller' }
  | { kind: 'error'; code: ListenErrorCode; retryable: boolean; raw?: string };

export interface ListenOptions {
  lang?: string;
  /** 말을 멈춘 뒤 인식이 끝나기까지: 짧게 / 길게 (지원하지 않는 엔진은 무시한다) */
  silence?: 'short' | 'long' | null;
}

export interface ListenHandle {
  done: Promise<ListenEnd>;
  cancel(by?: 'tap' | 'controller'): void;
  stop(graceMs?: number): void;
  /** 말소리가 들리기 시작했는가 — 시간이 다 됐을 때 말하는 중이면 끊지 않으려고 본다 (알 수 없는 엔진은 늘 거짓) */
  speechBegan(): boolean;
}

export interface SpeechEngine {
  canListen(): boolean;
  /** 마이크 권한을 확인하고, 없으면 한 번 묻는다 */
  ensurePermission(): Promise<boolean>;
  listen(o?: ListenOptions): ListenHandle;
  /** 앱이 내는 소리(문장 읽기)가 끝나고 guardMs 가 지날 때까지 기다린다 — 마이크가 앱의 목소리를 듣지 않게 */
  whenQuiet(guardMs: number, maxWaitMs?: number): Promise<void>;
}

let real: SpeechEngine | null = null;
let override: SpeechEngine | null = null;

/** speech.ts 가 모듈을 불러올 때 실제 엔진을 등록한다 */
export function registerRealEngine(e: SpeechEngine): void {
  real = e;
}

/** 시험 · 기기 점검용: 가짜 엔진을 끼운다 (null 이면 되돌린다) */
export function setSpeechEngine(e: SpeechEngine | null): void {
  override = e;
}

const NONE: SpeechEngine = {
  canListen: () => false,
  ensurePermission: async () => false,
  listen: () => ({ done: Promise.resolve({ kind: 'error', code: 'unsupported', retryable: false }), cancel: () => undefined, stop: () => undefined, speechBegan: () => false }),
  whenQuiet: async () => undefined,
};

export function getSpeechEngine(): SpeechEngine {
  if (override) return override;
  const w = typeof window !== 'undefined' ? (window as unknown as { __fakeSpeech?: { engine: SpeechEngine } }) : null;
  return w?.__fakeSpeech?.engine ?? real ?? NONE;
}

/** 이미 끝난 손잡이 (지원하지 않을 때 등) */
export function endedHandle(end: ListenEnd): ListenHandle {
  return { done: Promise.resolve(end), cancel: () => undefined, stop: () => undefined, speechBegan: () => false };
}

/** 손잡이 만들기 도우미: 한 번만 끝나게 한다 */
export function makeHandle(
  start: (finish: (e: ListenEnd) => void, isDone: () => boolean, markSpeech: () => void) => { cancel(): void; stop(): void },
): ListenHandle {
  let settled = false;
  let speech = false;
  let settle!: (e: ListenEnd) => void;
  let grace: ReturnType<typeof setTimeout> | undefined;
  const done = new Promise<ListenEnd>((res) => (settle = res));
  const finish = (e: ListenEnd) => {
    if (settled) return;
    settled = true;
    if (grace != null) clearTimeout(grace);
    settle(e);
  };
  const ctl = start(
    finish,
    () => settled,
    () => {
      if (!settled) speech = true;
    },
  );
  return {
    done,
    speechBegan: () => speech,
    cancel(by = 'controller') {
      if (settled) return;
      finish({ kind: 'cancelled', by });
      try {
        ctl.cancel();
      } catch {
        /* 이미 멈춘 인식기 */
      }
    },
    stop(graceMs = 1500) {
      if (settled || grace != null) return;
      try {
        ctl.stop();
      } catch {
        /* 이미 멈춘 인식기 */
      }
      grace = setTimeout(() => {
        finish({ kind: 'silence' });
        try {
          ctl.cancel();
        } catch {
          /* ignore */
        }
      }, graceMs);
    },
  };
}
