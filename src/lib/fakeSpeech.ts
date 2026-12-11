import type { ListenEnd, ListenErrorCode, ListenHandle, ListenOptions, SpeechEngine } from './speechEngine';

/**
 * 가짜 음성 엔진 — 시험과 기기 점검용 (마이크 · 스피커 없이 "들었다 / 조용했다 / 오류" 를 손으로 일으킨다).
 *  - 시험: `setSpeechEngine(createFakeEngine())`
 *  - 기기(개발 서버): `localStorage.fakeSpeech = '1'` 로 켜면 main.tsx 가 `window.__fakeSpeech` 에 넣는다.
 *      __fakeSpeech.say('yes')   __fakeSpeech.silence()   __fakeSpeech.error('busy')   __fakeSpeech.endSpeech()
 */
export interface FakeEngine extends SpeechEngine {
  engine: SpeechEngine;
  permission: boolean;
  /** 지금 듣고 있는가 */
  listening: boolean;
  /** 지금까지 시작된 듣기 수 · 앞의 듣기가 아직 열려 있는데 새로 시작한 횟수(0 이어야 한다 — 컨트롤러는 늘 먼저 끊고 시작한다) */
  listens: number;
  overlaps: number;
  cancels: number;
  stops: number;
  lastOptions: ListenOptions | null;
  /** 앱이 문장을 읽는 중인 것처럼 (whenQuiet 가 기다린다) */
  speaking: boolean;
  log: string[];
  /** 인식 결과가 왔다 */
  say(...alts: string[]): boolean;
  /** 말소리가 들리기 시작했다 (결과는 아직) */
  beginSpeech(): void;
  /** 아무 말 없이 끝났다 */
  silence(): boolean;
  error(code: ListenErrorCode, retryable?: boolean): boolean;
  /** 문장 읽기가 끝났다 */
  endSpeech(): void;
}

export function createFakeEngine(now: () => number = () => Date.now()): FakeEngine {
  let cur: { finish(e: ListenEnd): void; open: boolean; speech: boolean } | null = null;
  let quiet: (() => void)[] = [];
  const t0 = now();
  const note = (m: string) => f.log.push(`${now() - t0} ${m}`);
  const settle = (e: ListenEnd): boolean => {
    const c = cur;
    if (!c || !c.open) return false;
    c.finish(e);
    return true;
  };
  const f: FakeEngine = {
    get engine() {
      return f;
    },
    permission: true,
    listening: false,
    listens: 0,
    overlaps: 0,
    cancels: 0,
    stops: 0,
    lastOptions: null,
    speaking: false,
    log: [],
    canListen: () => true,
    ensurePermission: async () => f.permission,
    listen(o = {}): ListenHandle {
      // 듣기는 한 번에 하나: 앞의 것이 열려 있으면 취소된다 — 그런 일이 있었는지 세어 둔다
      if (cur?.open) {
        f.overlaps += 1;
        cur.finish({ kind: 'cancelled', by: 'controller' });
      }
      let resolve!: (e: ListenEnd) => void;
      const done = new Promise<ListenEnd>((r) => (resolve = r));
      const me = {
        open: true,
        speech: false,
        finish(e: ListenEnd) {
          if (!me.open) return;
          me.open = false;
          f.listening = false;
          note(`end ${e.kind}${e.kind === 'error' ? ':' + e.code : ''}`);
          resolve(e);
        },
      };
      cur = me;
      f.listens += 1;
      f.listening = true;
      f.lastOptions = o;
      note(`listen ${o.silence ?? '-'}`);
      return {
        done,
        speechBegan: () => me.speech,
        cancel(by = 'controller') {
          if (!me.open) return;
          f.cancels += 1;
          me.finish({ kind: 'cancelled', by });
        },
        stop() {
          if (!me.open) return;
          f.stops += 1;
          note('stop');
          // 진짜 인식기처럼: 마무리를 부탁받으면 (말이 없었으니) 조용함으로 끝난다
          me.finish({ kind: 'silence' });
        },
      };
    },
    whenQuiet: () => (f.speaking ? new Promise<void>((r) => quiet.push(r)) : Promise.resolve()),
    say: (...alts) => settle({ kind: 'result', alts }),
    beginSpeech() {
      if (cur?.open) cur.speech = true;
    },
    silence: () => settle({ kind: 'silence' }),
    error: (code, retryable = code !== 'not-allowed' && code !== 'unsupported') => settle({ kind: 'error', code, retryable }),
    endSpeech() {
      f.speaking = false;
      const q = quiet;
      quiet = [];
      q.forEach((r) => r());
    },
  };
  return f;
}
