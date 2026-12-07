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
  /** 지금까지 시작된 듣기 수 · 동시에 열려 있던 최대 수(1 을 넘으면 안 된다) */
  listens: number;
  maxActive: number;
  cancels: number;
  stops: number;
  lastOptions: ListenOptions | null;
  /** 앱이 문장을 읽는 중인 것처럼 (whenQuiet 가 기다린다) */
  speaking: boolean;
  log: string[];
  /** 인식 결과가 왔다 */
  say(...alts: string[]): boolean;
  /** 아무 말 없이 끝났다 */
  silence(): boolean;
  error(code: ListenErrorCode, retryable?: boolean): boolean;
  /** 문장 읽기가 끝났다 */
  endSpeech(): void;
}

export function createFakeEngine(now: () => number = () => Date.now()): FakeEngine {
  let cur: { finish(e: ListenEnd): void; open: boolean } | null = null;
  let active = 0;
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
    maxActive: 0,
    cancels: 0,
    stops: 0,
    lastOptions: null,
    speaking: false,
    log: [],
    canListen: () => true,
    ensurePermission: async () => f.permission,
    listen(o = {}): ListenHandle {
      // 듣기는 한 번에 하나: 앞의 것은 취소된다
      if (cur?.open) cur.finish({ kind: 'cancelled', by: 'controller' });
      let resolve!: (e: ListenEnd) => void;
      const done = new Promise<ListenEnd>((r) => (resolve = r));
      const me = {
        open: true,
        finish(e: ListenEnd) {
          if (!me.open) return;
          me.open = false;
          active -= 1;
          f.listening = active > 0;
          note(`end ${e.kind}${e.kind === 'error' ? ':' + e.code : ''}`);
          resolve(e);
        },
      };
      cur = me;
      active += 1;
      f.listens += 1;
      f.maxActive = Math.max(f.maxActive, active);
      f.listening = true;
      f.lastOptions = o;
      note(`listen ${o.silence ?? '-'}`);
      return {
        done,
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
