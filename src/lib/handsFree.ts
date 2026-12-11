import type { ListenEnd, SpeechEngine } from './speechEngine';
import type { SpeakEnd } from './speech';
import type { VoiceVerdict } from './handsFreeRules';

/**
 * 어휘 퀴즈의 음성 듣기를 한 군데서 맡는 컨트롤러 — 음성 모드의 '한 번 듣기'와 핸즈프리(계속 듣기 · 자동으로 다음 문제)를 같이 다룬다.
 *
 * 실제 앱(2026-12-07 플립 관찰 + 공식 안내글):
 *  - 손 단추를 누르면 바로 듣기 시작하고, 조용히 끝난 듣기는 0.2초쯤 뒤 다시 시작된다(화면은 계속 '듣는 중').
 *  - 아무것도 못 알아들은 채 30초가 지나면 핸즈프리가 저절로 꺼지고 '듣지 못했어요 → 다시 해 보세요'.
 *  - "yes" 라고 말하면 힌트(→ 정답 보기), 문제를 풀면 문장을 읽어 준 뒤 저절로 다음 문제로 넘어간다.
 *  - 도구 단추(힌트 보기 · 정답 보기)를 누르면 핸즈프리가 꺼지고 듣기도 멈추며 '듣지 못했어요' 안내가 뜬 뒤 그 동작을 한다
 *    (쉬고 있을 때 눌러도 안내가 다시 뜬다 — 2026-12-07 녹화 hf4). 다음 학습(학습 완료 뒤)으로는 저절로 이어지지 않는다.
 *
 * 구조: `hfReduce` 는 순수 함수(상태 + 사건 → 새 상태 + 할 일 목록)이고, `createHandsFreeRunner` 가 할 일(듣기 · 타이머 · 읽기)을 실제로 한다.
 * 늦게 온 결과가 엉뚱한 카드에 적용되지 않게 모든 사건에 번호(session · card · speakId)를 달아 지금 것과 다르면 버린다.
 */
export type HfPhase =
  /** 듣고 있지 않다 */
  | 'idle'
  /** 곧 듣기 시작한다 (시작 · 다시 시작 사이의 짧은 틈 — 화면은 '듣는 중') */
  | 'arming'
  | 'listening'
  /** 들은 말을 화면이 채점하는 중 */
  | 'judging'
  /** 정답 뒤: 듣지 않는다 */
  | 'hold'
  /** 핸즈프리: 문장을 읽어 주는 중 */
  | 'speaking'
  /** 핸즈프리: 다 읽고 다음 문제로 넘어가기 직전 */
  | 'nextWait'
  /** 핸즈프리: 다음 문제를 부르는 중 */
  | 'advancing'
  | 'disposed';

export type HfNotice = null | 'nospeech' | { error: string };

export interface HfState {
  /** 음성 모드인가 */
  voice: boolean;
  /** 핸즈프리가 켜져 있는가 */
  hands: boolean;
  /** 덮는 창(설정 · 나가기 확인 …)이 떠 있다 */
  blocked: boolean;
  /** 앱이 뒤로 가 있다 */
  bg: boolean;
  /** 지금 카드를 이미 풀었다 */
  answered: boolean;
  /** 덮는 창이 닫히면 다시 들을 것인가 (한 번 듣기 도중에 창이 떴을 때) */
  resume: boolean;
  phase: HfPhase;
  card: number;
  session: number;
  speakId: number;
  /** 이 시각까지 아무것도 못 알아들으면 그만 듣는다 (한 번 듣기 9초 · 핸즈프리 30초) */
  deadline: number | null;
  startedAt: number;
  /** 시간이 다 돼 인식기에 마무리를 부탁해 둔 상태 */
  closing: boolean;
  errors: number;
  netErrors: number;
  tries: number;
  notice: HfNotice;
  /** '듣지 못했어요' 안내를 띄울 때마다 오른다 (같은 안내를 다시 띄울 때 움직임을 처음부터 돌리려고) */
  noticeSeq: number;
}

export interface HfConfig {
  /** 문제가 뜬 뒤 듣기 시작까지 (음성 막대가 올라오는 동안) */
  startMs: number;
  /** 조용히 끝난 듣기를 다시 시작하기까지 */
  restartMs: number;
  /** 핸즈프리: 아무것도 못 알아들으면 꺼지는 시간 */
  windowMs: number;
  /** 한 번 듣기의 길이 */
  oneShotMs: number;
  /** 시간이 다 된 뒤, 말하던 것이 결과로 오기를 기다리는 길이 */
  graceMs: number;
  /** 오답 효과음이 마이크에 들어가지 않게 기다리는 길이 */
  wrongGuardMs: number;
  /** 문장 읽기가 끝난 뒤 듣기를 시작하기 전의 틈 */
  quietGuardMs: number;
  /** 문장을 다 읽은 뒤 다음 문제로 넘어가기까지 */
  afterSpeakMs: number;
  /** '음성 건너뛰기': 정답 패널이 뜬 뒤 다음 문제로 넘어가기까지 */
  skipDwellMs: number;
  /** 다음 문제가 뜨지 않으면 한 번 더 시도하기까지 */
  advanceGuardMs: number;
  maxErrors: number;
  backoffMaxMs: number;
  /** 이보다 빨리 끝난 듣기는 인식기가 바로 실패한 것으로 보고 다시 시작을 늦춘다 */
  fastFailMs: number;
}

export const HF_CONFIG: HfConfig = {
  startMs: 200,
  restartMs: 200,
  windowMs: 30000,
  oneShotMs: 9000,
  graceMs: 1500,
  wrongGuardMs: 700,
  quietGuardMs: 250,
  afterSpeakMs: 600,
  skipDwellMs: 500,
  advanceGuardMs: 3000,
  maxErrors: 4,
  backoffMaxMs: 3200,
  fastFailMs: 400,
};

export type HfTimer = 'arm' | 'window' | 'next' | 'advance';
export type HfOff = 'user' | 'tool' | 'mode' | 'overlay' | 'background' | 'timeout' | 'error' | 'end';
export type HfVerdict = VoiceVerdict['kind'] | 'stale';

export type HfEventBody =
  | { t: 'MODE'; voice: boolean }
  | { t: 'CARD'; card: number }
  | { t: 'HANDS_ON' }
  | { t: 'HANDS_OFF'; reason: HfOff }
  /** 화면의 단추를 눌렀다: 핸즈프리가 켜져 있으면 끈다 */
  | { t: 'TOUCH' }
  /** 음성 모드의 도구(힌트 보기 · 정답 보기)를 눌렀다: 듣기를 멈추고 '듣지 못했어요' 안내를 띄운다 */
  | { t: 'TOOL' }
  | { t: 'MIC_TAP' }
  | { t: 'BLOCK'; on: boolean }
  | { t: 'BACKGROUND' }
  | { t: 'FOREGROUND' }
  | { t: 'DENIED' }
  | { t: 'LISTEN_END'; session: number; end: ListenEnd }
  | { t: 'VERDICT'; session: number; kind: HfVerdict }
  | { t: 'ACCEPTED'; card: number }
  | { t: 'FINALIZE_FAILED'; card: number }
  | { t: 'PANEL_READY'; card: number; audio: 'play' | 'skip' }
  | { t: 'SPEAK_END'; speakId: number; end: SpeakEnd }
  | { t: 'TIMER'; id: HfTimer }
  | { t: 'DISPOSE' };
export type HfEvent = HfEventBody & { now: number };

export type HfCmd =
  | { c: 'listen'; session: number; hands: boolean }
  /** grace: 지금까지 들은 것으로 마무리(늦은 결과를 기다린다) / 아니면 버린다 */
  | { c: 'stopListen'; session: number; grace: boolean }
  | { c: 'timer'; id: HfTimer; ms: number }
  | { c: 'clearTimer'; id: HfTimer }
  | { c: 'judge'; session: number; card: number; alts: string[] }
  | { c: 'speak'; card: number; speakId: number }
  | { c: 'stopSpeak' }
  | { c: 'advance'; card: number }
  | { c: 'off'; reason: HfOff; code?: string }
  | { c: 'screen'; on: boolean };

export function hfInit(): HfState {
  return {
    voice: false,
    hands: false,
    blocked: false,
    bg: false,
    answered: false,
    resume: false,
    phase: 'idle',
    card: 0,
    session: 0,
    speakId: 0,
    deadline: null,
    startedAt: 0,
    closing: false,
    errors: 0,
    netErrors: 0,
    tries: 0,
    notice: null,
    noticeSeq: 0,
  };
}

const LISTENISH: HfPhase[] = ['arming', 'listening', 'judging'];
const AFTER: HfPhase[] = ['hold', 'speaking', 'nextWait', 'advancing'];

export function hfReduce(prev: HfState, e: HfEvent, c: HfConfig = HF_CONFIG): { s: HfState; out: HfCmd[] } {
  if (prev.phase === 'disposed') return { s: prev, out: [] };
  const s: HfState = { ...prev };
  const out: HfCmd[] = [];
  const now = e.now;
  const stopped = () => s.blocked || s.bg;

  /** 곧(ms 뒤) 듣기 시작 */
  const arm = (ms: number) => {
    s.phase = 'arming';
    out.push({ c: 'timer', id: 'arm', ms });
  };
  /** 새 듣기 창: 이 시각까지 못 알아들으면 그만둔다 */
  const window = () => {
    const ms = s.hands ? c.windowMs : c.oneShotMs;
    s.deadline = now + ms;
    s.closing = false;
    out.push({ c: 'timer', id: 'window', ms });
  };
  const open = () => {
    s.session += 1;
    s.phase = 'listening';
    s.startedAt = now;
    s.closing = false;
    out.push({ c: 'listen', session: s.session, hands: s.hands });
  };
  /** 듣던 것을 버린다 (늦게 오는 결과는 번호가 달라 무시된다) */
  const close = () => {
    if (s.phase === 'listening') out.push({ c: 'stopListen', session: s.session, grace: false });
    s.session += 1;
    s.closing = false;
    out.push({ c: 'clearTimer', id: 'arm' });
  };
  const noWindow = () => {
    s.deadline = null;
    out.push({ c: 'clearTimer', id: 'window' });
  };
  const off = (reason: HfOff, code?: string) => {
    if (!s.hands) return;
    s.hands = false;
    out.push({ c: 'clearTimer', id: 'next' }, { c: 'clearTimer', id: 'advance' }, { c: 'off', reason, code }, { c: 'screen', on: false });
  };
  /** 마이크 아래에 '듣지 못했어요 → 다시 해 보세요' */
  const miss = () => {
    s.notice = 'nospeech';
    s.noticeSeq += 1;
  };
  /** 끝내 못 들었다: 핸즈프리는 꺼지고 안내가 뜬다 */
  const giveUp = () => {
    off('timeout');
    out.push({ c: 'clearTimer', id: 'arm' });
    noWindow();
    s.phase = 'idle';
    miss();
  };
  const failed = (code: string) => {
    off('error', code);
    out.push({ c: 'clearTimer', id: 'arm' });
    noWindow();
    s.phase = 'idle';
    s.notice = { error: code };
  };
  /** 들을 수 있는 때: 음성 모드 · 카드가 떠 있음 · 아직 안 풂 · 덮는 창 없음 (첫 카드가 뜨기 전에는 듣지 않는다) */
  const canListen = () => s.voice && s.card > 0 && !stopped() && !s.answered;
  /** 문제 단계에서 듣기를 (다시) 시작한다 */
  const begin = (ms: number) => {
    window();
    arm(ms);
  };
  const backoff = () => Math.min(c.restartMs * 2 ** s.errors, c.backoffMaxMs);

  switch (e.t) {
    case 'MODE': {
      if (e.voice === s.voice) break;
      s.voice = e.voice;
      s.notice = null;
      if (!e.voice) {
        close();
        off('mode');
        noWindow();
        if (LISTENISH.includes(s.phase)) s.phase = 'idle';
        else if (AFTER.includes(s.phase)) s.phase = 'hold';
      } else if (canListen()) {
        s.errors = 0;
        s.netErrors = 0;
        begin(c.startMs);
      }
      break;
    }
    case 'CARD': {
      close();
      s.card = e.card;
      s.answered = false;
      s.errors = 0;
      s.netErrors = 0;
      s.notice = null;
      out.push({ c: 'clearTimer', id: 'next' }, { c: 'clearTimer', id: 'advance' });
      s.phase = 'idle';
      if (canListen()) {
        s.resume = false;
        begin(c.startMs);
      } else {
        noWindow();
        // 덮는 창이 아직 닫히지 않은 채 새 카드가 떴다(화면은 창을 닫으며 카드를 바꾸는데, '닫혔다'는 사건이 한 박자 늦게 온다)
        // → 닫히는 대로 이 카드를 듣는다. 예전에는 여기서 기억을 지워 새 카드가 끝내 듣지 않았다.
        s.resume = s.voice && s.blocked && !s.bg;
      }
      break;
    }
    case 'HANDS_ON': {
      if (s.hands || !canListen()) break;
      s.hands = true;
      s.notice = null;
      s.errors = 0;
      s.netErrors = 0;
      out.push({ c: 'screen', on: true });
      window();
      // 이미 듣고 있으면 그 듣기를 이어 가고, 아니면 바로 듣기 시작한다
      if (s.phase === 'idle') arm(0);
      break;
    }
    case 'HANDS_OFF':
    case 'TOUCH': {
      if (!s.hands) break;
      off(e.t === 'HANDS_OFF' ? e.reason : 'tool');
      if (AFTER.includes(s.phase)) s.phase = 'hold';
      // 문제 단계: 듣던 것은 끊지 않고 '한 번 듣기'로 이어 간다
      else if (LISTENISH.includes(s.phase)) window();
      break;
    }
    case 'TOOL': {
      if (!s.voice || s.answered || stopped()) break;
      off('tool');
      close();
      noWindow();
      if (LISTENISH.includes(s.phase)) s.phase = 'idle';
      miss();
      break;
    }
    case 'MIC_TAP': {
      if (LISTENISH.includes(s.phase)) {
        // 듣는 중에 원을 누르면 멈춘다 (실제 앱: 이때도 '듣지 못했어요' 안내가 뜬다)
        off('user');
        close();
        noWindow();
        s.phase = 'idle';
        miss();
      } else if (s.phase === 'idle' && canListen()) {
        s.notice = null;
        s.errors = 0;
        s.netErrors = 0;
        begin(0);
      }
      break;
    }
    case 'BLOCK': {
      if (e.on === s.blocked) break;
      s.blocked = e.on;
      if (e.on) {
        s.resume = !s.hands && LISTENISH.includes(s.phase);
        close();
        off('overlay');
        noWindow();
        if (LISTENISH.includes(s.phase)) s.phase = 'idle';
        else if (AFTER.includes(s.phase)) s.phase = 'hold';
      } else if (s.resume && canListen()) {
        s.resume = false;
        begin(c.startMs);
      }
      break;
    }
    case 'BACKGROUND': {
      if (s.bg) break;
      s.bg = true;
      s.resume = false;
      close();
      off('background');
      noWindow();
      out.push({ c: 'clearTimer', id: 'next' }, { c: 'clearTimer', id: 'advance' }, { c: 'stopSpeak' });
      if (LISTENISH.includes(s.phase)) s.phase = 'idle';
      else if (AFTER.includes(s.phase)) s.phase = 'hold';
      break;
    }
    case 'FOREGROUND': {
      s.bg = false;
      break;
    }
    case 'DENIED': {
      close();
      failed('not-allowed');
      break;
    }
    case 'TIMER': {
      if (e.id === 'arm') {
        if (s.phase !== 'arming') break;
        if (!canListen()) {
          s.phase = 'idle';
          break;
        }
        if (s.deadline != null && now >= s.deadline) giveUp();
        else {
          // 창 없이 듣는 일은 없어야 한다 (끝없이 다시 듣게 된다)
          if (s.deadline == null) window();
          open();
        }
      } else if (e.id === 'window') {
        if (s.deadline == null) break;
        if (now < s.deadline) {
          out.push({ c: 'timer', id: 'window', ms: s.deadline - now });
        } else if (s.phase === 'listening') {
          // 마지막 순간에 말하고 있었을 수 있다 → 인식기에 마무리를 부탁하고 결과를 조금 기다린다
          if (!s.closing) {
            s.closing = true;
            out.push({ c: 'stopListen', session: s.session, grace: true });
          }
        } else if (s.phase === 'arming') {
          giveUp();
        }
      } else if (e.id === 'next') {
        if (s.phase !== 'nextWait' || !s.hands) break;
        s.phase = 'advancing';
        s.tries = 1;
        out.push({ c: 'advance', card: s.card }, { c: 'timer', id: 'advance', ms: c.advanceGuardMs });
      } else if (e.id === 'advance') {
        if (s.phase !== 'advancing' || !s.hands) break;
        if (s.tries < 2) {
          s.tries += 1;
          out.push({ c: 'advance', card: s.card }, { c: 'timer', id: 'advance', ms: c.advanceGuardMs });
        } else {
          off('error', 'next');
          s.phase = 'hold';
        }
      }
      break;
    }
    case 'LISTEN_END': {
      if (e.session !== s.session || s.phase !== 'listening') break;
      const end = e.end;
      const lasted = now - s.startedAt;
      const late = s.closing || (s.deadline != null && now >= s.deadline);
      if (end.kind === 'result' && end.alts.some((a) => a && a.trim())) {
        s.phase = 'judging';
        out.push({ c: 'judge', session: s.session, card: s.card, alts: end.alts });
        break;
      }
      if (end.kind === 'error' && !end.retryable) {
        failed(end.code);
        break;
      }
      if (late) {
        giveUp();
        break;
      }
      if (end.kind === 'error' && end.code === 'network') {
        // 잇따라 두 번이면 그만둔다 (사이에 멀쩡한 듣기가 있었으면 다시 센다)
        s.netErrors += 1;
        if (s.netErrors >= 2) failed('network');
        else arm(c.restartMs * 2);
        break;
      }
      // 되풀이해도 되는 오류, 뜻밖의 취소, 그리고 시작하자마자 끝난 듣기는 간격을 늘려 가며 다시 시도한다
      const bad = end.kind === 'error' || end.kind === 'cancelled' || lasted < c.fastFailMs;
      if (bad) {
        s.errors += 1;
        if (s.errors > c.maxErrors) failed(end.kind === 'error' ? end.code : 'unknown');
        else arm(backoff());
      } else {
        s.errors = 0;
        s.netErrors = 0;
        arm(c.restartMs);
      }
      break;
    }
    case 'VERDICT': {
      if (e.session !== s.session || s.phase !== 'judging') break;
      s.errors = 0;
      s.netErrors = 0;
      if (e.kind === 'correct') {
        // 화면이 정답으로 받아들였다 — 곧 ACCEPTED 가 온다 (이미 왔으면 이 사건은 위에서 걸러진다)
        noWindow();
        s.phase = 'hold';
      } else if (e.kind === 'hint') {
        // "yes": 힌트를 보여 주고 이어서 듣는다 (예전에는 여기서 듣기가 끝나 버렸다)
        begin(c.restartMs);
      } else if (e.kind === 'wrong') {
        if (s.hands) begin(c.wrongGuardMs);
        else {
          noWindow();
          s.phase = 'idle';
        }
      } else if (s.deadline != null && now >= s.deadline) {
        giveUp();
      } else {
        // 잡음 · 늦은 결과: 못 들은 셈 치고 남은 시간 동안 계속 듣는다
        arm(c.restartMs);
      }
      break;
    }
    case 'ACCEPTED': {
      if (e.card !== s.card) break;
      s.answered = true;
      s.notice = null;
      s.resume = false;
      close();
      noWindow();
      s.phase = 'hold';
      break;
    }
    case 'FINALIZE_FAILED': {
      if (e.card !== s.card) break;
      s.answered = false;
      if (canListen()) begin(c.restartMs);
      else s.phase = 'idle';
      break;
    }
    case 'PANEL_READY': {
      if (e.card !== s.card || !s.hands || s.phase !== 'hold' || !s.answered) break;
      if (e.audio === 'play') {
        s.speakId += 1;
        s.phase = 'speaking';
        out.push({ c: 'speak', card: s.card, speakId: s.speakId });
      } else {
        s.phase = 'nextWait';
        out.push({ c: 'timer', id: 'next', ms: c.skipDwellMs });
      }
      break;
    }
    case 'SPEAK_END': {
      if (e.speakId !== s.speakId || s.phase !== 'speaking' || !s.hands) break;
      s.phase = 'nextWait';
      out.push({ c: 'timer', id: 'next', ms: c.afterSpeakMs });
      break;
    }
    case 'DISPOSE': {
      close();
      out.push({ c: 'clearTimer', id: 'window' }, { c: 'clearTimer', id: 'next' }, { c: 'clearTimer', id: 'advance' }, { c: 'stopSpeak' });
      if (s.hands) out.push({ c: 'screen', on: false });
      s.hands = false;
      s.deadline = null;
      s.phase = 'disposed';
      break;
    }
  }
  return { s, out };
}

export interface HfUi {
  hands: boolean;
  /** 마이크 원이 '듣는 중' 모습인가 — 듣기 사이의 짧은 틈에도 참이라 깜박이지 않는다 */
  listening: boolean;
  /** 알약 글: 문제 단계의 안내 / 정답 뒤 "자동으로 다음 화면으로 넘어가요." */
  pill: null | 'tip' | 'next';
  notice: HfNotice;
  noticeSeq: number;
}

export function hfUi(s: HfState): HfUi {
  return {
    hands: s.hands,
    listening: LISTENISH.includes(s.phase),
    pill: !s.hands ? null : s.answered || AFTER.includes(s.phase) ? 'next' : 'tip',
    notice: s.notice,
    noticeSeq: s.noticeSeq,
  };
}

const sameUi = (a: HfUi, b: HfUi) =>
  a.hands === b.hands && a.listening === b.listening && a.pill === b.pill && a.noticeSeq === b.noticeSeq && JSON.stringify(a.notice) === JSON.stringify(b.notice);

/** 화면이 컨트롤러에 해 주는 일 */
export interface HfIo {
  /** 들은 말을 채점해 화면에 반영하고, 어떻게 됐는지 알려 준다 */
  judge(alts: string[], card: number): HfVerdict;
  /** 정답 문장을 읽어 준다 */
  speak(card: number): Promise<SpeakEnd>;
  stopSpeak(): void;
  /** 다음 문제로 */
  advance(card: number): void;
  /** 핸즈프리의 '음성 인식 대기시간' 설정 */
  wait(): 'short' | 'long';
  onUi(ui: HfUi): void;
  onOff(reason: HfOff, code?: string): void;
  /** 핸즈프리 동안 화면이 꺼지지 않게 */
  screen?(on: boolean): void;
}

export interface HfDeps {
  engine(): SpeechEngine;
  now(): number;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(h: unknown): void;
  io(): HfIo;
  cfg?: Partial<HfConfig>;
  /** 점검용 기록 (개발 서버에서 window.__hfLog 로 본다) */
  log?(msg: string): void;
}

export interface HandsFreeRunner {
  send(e: HfEventBody): void;
  /** 손 단추: 켜고 끄기. 켤 때 마이크 권한을 한 번 확인한다 */
  toggle(): Promise<void>;
  /** 마이크 권한 확인 (음성 모드로 바꾸기 전에) */
  permit(): Promise<boolean>;
  isOn(): boolean;
  ui(): HfUi;
  state(): HfState;
  dispose(): void;
}

export function createHandsFreeRunner(d: HfDeps): HandsFreeRunner {
  const cfg: HfConfig = { ...HF_CONFIG, ...(d.cfg ?? {}) };
  let st = hfInit();
  let lastUi = hfUi(st);
  const timers = new Map<HfTimer, unknown>();
  let handle: { session: number; h: ReturnType<SpeechEngine['listen']> } | null = null;
  const queue: HfEventBody[] = [];
  let draining = false;
  /** 권한 창이 떠 있는 동안에는 앱이 잠깐 뒤로 간 것처럼 보인다 → 그 사건은 무시한다 */
  let asking = false;
  let permitted = false;
  /** 마이크 권한을 확인한다(없으면 한 번 묻는다). 권한 창이 떠 있는 동안의 '앱이 뒤로 감'은 무시한다 */
  const permit = async (): Promise<boolean> => {
    if (permitted) return true;
    asking = true;
    try {
      permitted = await d.engine().ensurePermission();
    } catch {
      permitted = false;
    } finally {
      asking = false;
    }
    return permitted;
  };

  const clear = (id: HfTimer) => {
    const h = timers.get(id);
    if (h != null) d.clearTimer(h);
    timers.delete(id);
  };

  const listen = async (session: number, hands: boolean) => {
    try {
      const eng = d.engine();
      if (!(await permit())) {
        if (st.session === session) send({ t: 'DENIED' });
        return;
      }
      // 앱이 문장을 읽는 중이면 끝날 때까지 기다린다 (마이크가 앱의 목소리를 듣지 않게)
      await eng.whenQuiet(cfg.quietGuardMs, 4000);
      if (st.session !== session || st.phase !== 'listening') return;
      const h = eng.listen({ silence: hands ? d.io().wait() : null });
      handle = { session, h };
      d.log?.(`listen #${session}${hands ? ' hands' : ''}`);
      const end = await h.done;
      if (handle?.h === h) handle = null;
      d.log?.(`end #${session} ${end.kind}${end.kind === 'error' ? `:${end.code}${end.raw ? ` (${end.raw})` : ''}` : ''}`);
      send({ t: 'LISTEN_END', session, end });
    } catch (err) {
      send({ t: 'LISTEN_END', session, end: { kind: 'error', code: 'unknown', retryable: true, raw: String(err) } });
    }
  };

  const run = (cmd: HfCmd) => {
    switch (cmd.c) {
      case 'listen':
        void listen(cmd.session, cmd.hands);
        break;
      case 'stopListen':
        if (handle && handle.session === cmd.session) {
          if (cmd.grace) handle.h.stop(cfg.graceMs);
          else {
            const h = handle.h;
            handle = null;
            h.cancel('controller');
          }
        } else if (cmd.grace) {
          // 아직 인식기를 켜기 전(문장 읽기가 끝나기를 기다리는 중)이면 기다릴 결과가 없다
          send({ t: 'LISTEN_END', session: cmd.session, end: { kind: 'silence' } });
        }
        break;
      case 'timer':
        clear(cmd.id);
        timers.set(
          cmd.id,
          d.setTimer(() => {
            timers.delete(cmd.id);
            send({ t: 'TIMER', id: cmd.id });
          }, cmd.ms),
        );
        break;
      case 'clearTimer':
        clear(cmd.id);
        break;
      case 'judge': {
        let kind: HfVerdict = 'stale';
        try {
          kind = d.io().judge(cmd.alts, cmd.card);
        } catch (err) {
          console.error('voice judge failed', err);
        }
        send({ t: 'VERDICT', session: cmd.session, kind });
        break;
      }
      case 'speak': {
        const id = cmd.speakId;
        d.io()
          .speak(cmd.card)
          .then(
            (end) => send({ t: 'SPEAK_END', speakId: id, end }),
            () => send({ t: 'SPEAK_END', speakId: id, end: 'failed' }),
          );
        break;
      }
      case 'stopSpeak':
        d.io().stopSpeak();
        break;
      case 'advance':
        d.io().advance(cmd.card);
        break;
      case 'off':
        d.log?.(`off ${cmd.reason}${cmd.code ? `:${cmd.code}` : ''}`);
        d.io().onOff(cmd.reason, cmd.code);
        break;
      case 'screen':
        d.io().screen?.(cmd.on);
        break;
    }
  };

  function send(e: HfEventBody) {
    if (asking && (e.t === 'BACKGROUND' || e.t === 'FOREGROUND')) return;
    queue.push(e);
    if (draining) return;
    draining = true;
    try {
      while (queue.length) {
        const ev = queue.shift() as HfEventBody;
        const { s, out } = hfReduce(st, { ...ev, now: d.now() } as HfEvent, cfg);
        st = s;
        for (const cmd of out) run(cmd);
      }
    } finally {
      draining = false;
    }
    const ui = hfUi(st);
    if (!sameUi(ui, lastUi)) {
      lastUi = ui;
      d.io().onUi(ui);
    }
  }

  return {
    send,
    async toggle() {
      if (st.hands) {
        send({ t: 'HANDS_OFF', reason: 'user' });
        return;
      }
      if (!(await permit())) {
        send({ t: 'DENIED' });
        return;
      }
      send({ t: 'HANDS_ON' });
    },
    permit,
    isOn: () => st.hands,
    ui: () => lastUi,
    state: () => st,
    dispose() {
      send({ t: 'DISPOSE' });
      for (const id of [...timers.keys()]) clear(id);
      if (handle) {
        const h = handle.h;
        handle = null;
        h.cancel('controller');
      }
    },
  };
}

/** 앱이 뒤로 가거나 화면이 꺼지면 듣기 · 읽기를 멈춘다. 돌려주는 함수로 구독을 푼다 */
export function bindLifecycle(send: HandsFreeRunner['send']): () => void {
  if (typeof document === 'undefined') return () => undefined;
  const onVis = () => send({ t: document.visibilityState === 'hidden' ? 'BACKGROUND' : 'FOREGROUND' });
  document.addEventListener('visibilitychange', onVis);
  let gone = false;
  const subs: { remove(): unknown }[] = [];
  void import('@capacitor/core')
    .then(async ({ Capacitor }) => {
      if (!Capacitor.isNativePlatform()) return;
      const { App } = await import('@capacitor/app');
      const a = await App.addListener('pause', () => send({ t: 'BACKGROUND' }));
      const b = await App.addListener('resume', () => send({ t: 'FOREGROUND' }));
      if (gone) {
        void a.remove();
        void b.remove();
      } else subs.push(a, b);
    })
    .catch(() => undefined);
  return () => {
    gone = true;
    document.removeEventListener('visibilitychange', onVis);
    for (const s of subs) void s.remove();
  };
}
