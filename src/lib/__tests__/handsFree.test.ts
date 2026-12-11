import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeEngine, type FakeEngine } from '../fakeSpeech';
import { HF_CONFIG, createHandsFreeRunner, hfInit, hfReduce, hfUi, type HfCmd, type HfEventBody, type HfIo, type HfState, type HfUi, type HfVerdict } from '../handsFree';
import type { SpeakEnd } from '../speech';

/** 사건을 차례로 넣고 마지막 상태와 그동안 나온 할 일을 돌려준다 */
function feed(s0: HfState, events: (HfEventBody & { now: number })[]): { s: HfState; out: HfCmd[] } {
  let s = s0;
  const out: HfCmd[] = [];
  for (const e of events) {
    const r = hfReduce(s, e);
    s = r.s;
    out.push(...r.out);
  }
  return { s, out };
}
const cmds = (out: HfCmd[], c: HfCmd['c']) => out.filter((x) => x.c === c);
/** 음성 모드에서 카드가 떠 듣기 시작한 상태 */
function listening(now = 0): HfState {
  return feed(hfInit(), [
    { t: 'MODE', voice: true, now },
    { t: 'CARD', card: 1, now },
    { t: 'TIMER', id: 'arm', now: now + 200 },
  ]).s;
}

describe('핸즈프리 상태 기계 (순수 함수)', () => {
  it('음성 모드에서 카드가 뜨면 0.2초 뒤 듣기 시작하고, 한 번 듣기는 9초 창을 갖는다', () => {
    const a = feed(hfInit(), [
      { t: 'MODE', voice: true, now: 0 },
      { t: 'CARD', card: 1, now: 0 },
    ]);
    expect(a.s.phase).toBe('arming');
    expect(a.out).toContainEqual({ c: 'timer', id: 'arm', ms: 200 });
    expect(a.out).toContainEqual({ c: 'timer', id: 'window', ms: 9000 });
    const b = hfReduce(a.s, { t: 'TIMER', id: 'arm', now: 200 });
    expect(b.s.phase).toBe('listening');
    expect(b.out).toEqual([{ c: 'listen', session: b.s.session, hands: false }]);
    // 화면은 듣기 시작 전의 틈에도 '듣는 중'
    expect(hfUi(a.s).listening).toBe(true);
  });

  it('첫 카드가 뜨기 전에는 음성 모드여도 듣지 않는다 (불러오는 화면 · 풀 문제가 없는 화면에서 마이크가 켜지지 않게)', () => {
    const m = hfReduce(hfInit(), { t: 'MODE', voice: true, now: 0 });
    expect(m.s.phase).toBe('idle');
    expect(m.out).toEqual([]);
    expect(hfReduce(m.s, { t: 'MIC_TAP', now: 10 }).out).toEqual([]);
    expect(hfReduce(m.s, { t: 'HANDS_ON', now: 10 }).s.hands).toBe(false);
    // 카드가 뜨면 듣는다
    expect(hfReduce(m.s, { t: 'CARD', card: 1, now: 500 }).s.phase).toBe('arming');
  });

  it('덮는 창이 아직 닫히지 않은 채 새 카드가 떠도, 창이 닫히면 그 카드를 듣는다', () => {
    // 화면은 창을 닫으며 카드를 바꾸는데 "닫혔다"는 사건이 카드보다 늦게 온다 (오답 노트를 연 채 카드를 밀어 넘길 때 · 건너뛰기 막대)
    const blocked = hfReduce(listening(), { t: 'BLOCK', on: true, now: 1000 }).s;
    const card = hfReduce(blocked, { t: 'CARD', card: 2, now: 1500 });
    expect(card.s).toMatchObject({ phase: 'idle', resume: true, deadline: null });
    expect(cmds(card.out, 'listen')).toEqual([]);
    const open = hfReduce(card.s, { t: 'BLOCK', on: false, now: 1600 });
    expect(open.s).toMatchObject({ phase: 'arming', deadline: 10600, resume: false });
    // 앱이 뒤로 가 있는 동안 뜬 카드는 돌아와도 저절로 듣지 않는다
    const bg = hfReduce(listening(), { t: 'BACKGROUND', now: 1000 }).s;
    expect(hfReduce(bg, { t: 'CARD', card: 2, now: 1500 }).s.resume).toBe(false);
  });

  it('자판 모드에서는 듣지 않는다', () => {
    const a = feed(hfInit(), [{ t: 'CARD', card: 1, now: 0 }]);
    expect(a.s.phase).toBe('idle');
    expect(cmds(a.out, 'listen')).toEqual([]);
    // 핸즈프리도 켜지지 않는다
    expect(hfReduce(a.s, { t: 'HANDS_ON', now: 1 }).s.hands).toBe(false);
  });

  it('손 단추: 쉬고 있었으면 바로 듣기 시작하고 30초 창을 연다. 화면이 꺼지지 않게 한다', () => {
    const idle = feed(listening(), [{ t: 'MIC_TAP', now: 1000 }]).s;
    expect(idle.phase).toBe('idle');
    const on = hfReduce(idle, { t: 'HANDS_ON', now: 2000 });
    expect(on.s.hands).toBe(true);
    expect(on.s.notice).toBeNull();
    expect(on.out).toContainEqual({ c: 'screen', on: true });
    expect(on.out).toContainEqual({ c: 'timer', id: 'window', ms: 30000 });
    expect(on.out).toContainEqual({ c: 'timer', id: 'arm', ms: 0 });
    expect(hfUi(on.s).pill).toBe('tip');
  });

  it('손 단추: 이미 듣고 있으면 그 듣기를 이어 간다', () => {
    const s = listening();
    const on = hfReduce(s, { t: 'HANDS_ON', now: 500 });
    expect(on.s.session).toBe(s.session);
    expect(on.s.phase).toBe('listening');
    expect(on.s.deadline).toBe(30500);
    expect(cmds(on.out, 'listen')).toEqual([]);
  });

  it('조용히 끝난 듣기는 0.2초 뒤 다시 시작되고, 그 사이 화면은 계속 듣는 중 · 안내 없음', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 500 }).s;
    const end = hfReduce(on, { t: 'LISTEN_END', session: on.session, end: { kind: 'silence' }, now: 5500 });
    expect(end.s.phase).toBe('arming');
    expect(end.out).toEqual([{ c: 'timer', id: 'arm', ms: 200 }]);
    expect(hfUi(end.s)).toMatchObject({ listening: true, notice: null, hands: true });
    const again = hfReduce(end.s, { t: 'TIMER', id: 'arm', now: 5700 });
    expect(again.s.phase).toBe('listening');
    expect(again.s.session).toBe(on.session + 1);
  });

  it('30초 동안 아무것도 못 알아들으면 꺼지고 "듣지 못했어요" — 마지막 듣기는 마무리를 기다린다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const w = hfReduce(on, { t: 'TIMER', id: 'window', now: 30000 });
    expect(w.out).toEqual([{ c: 'stopListen', session: on.session, grace: true }]);
    expect(w.s.hands).toBe(true);
    const end = hfReduce(w.s, { t: 'LISTEN_END', session: on.session, end: { kind: 'silence' }, now: 31000 });
    expect(end.s).toMatchObject({ hands: false, phase: 'idle', notice: 'nospeech' });
    expect(end.out).toContainEqual({ c: 'off', reason: 'timeout', code: undefined });
    expect(end.out).toContainEqual({ c: 'screen', on: false });
  });

  it('마지막 순간에 말한 것은 창이 닫힌 뒤에 와도 채점한다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const w = hfReduce(on, { t: 'TIMER', id: 'window', now: 30000 }).s;
    const end = hfReduce(w, { t: 'LISTEN_END', session: on.session, end: { kind: 'result', alts: ['apple'] }, now: 30800 });
    expect(end.s.phase).toBe('judging');
    expect(end.out).toEqual([{ c: 'judge', session: on.session, card: 1, alts: ['apple'] }]);
  });

  it('창 타이머가 일찍 울리면 남은 시간만큼 다시 건다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const w = hfReduce(on, { t: 'TIMER', id: 'window', now: 29000 });
    expect(w.out).toEqual([{ c: 'timer', id: 'window', ms: 1000 }]);
  });

  it('틀린 답 · 힌트(yes)는 30초 창을 새로 열고, 잡음은 열지 않는다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const judging = hfReduce(on, { t: 'LISTEN_END', session: on.session, end: { kind: 'result', alts: ['banana'] }, now: 29000 }).s;
    const wrong = hfReduce(judging, { t: 'VERDICT', session: judging.session, kind: 'wrong', now: 29000 });
    expect(wrong.s.deadline).toBe(59000);
    // 오답 효과음이 마이크에 들어가지 않게 조금 기다렸다 듣는다
    expect(wrong.out).toContainEqual({ c: 'timer', id: 'arm', ms: HF_CONFIG.wrongGuardMs });
    const hint = hfReduce(judging, { t: 'VERDICT', session: judging.session, kind: 'hint', now: 29000 });
    expect(hint.s.deadline).toBe(59000);
    expect(hint.s.phase).toBe('arming');
    const noise = hfReduce(judging, { t: 'VERDICT', session: judging.session, kind: 'noise', now: 29000 });
    expect(noise.s.deadline).toBe(30000);
    expect(noise.s.phase).toBe('arming');
  });

  it('한 번 듣기: yes(힌트) 뒤에도 이어서 듣는다 — 예전에는 여기서 듣기가 끝났다', () => {
    const s = listening();
    const judging = hfReduce(s, { t: 'LISTEN_END', session: s.session, end: { kind: 'result', alts: ['yes'] }, now: 3000 }).s;
    const hint = hfReduce(judging, { t: 'VERDICT', session: judging.session, kind: 'hint', now: 3000 });
    expect(hint.s.phase).toBe('arming');
    expect(hint.s.deadline).toBe(12000);
  });

  it('한 번 듣기: 틀린 답 뒤에는 멈춘다 (다시 하려면 마이크를 누른다)', () => {
    const s = listening();
    const judging = hfReduce(s, { t: 'LISTEN_END', session: s.session, end: { kind: 'result', alts: ['banana'] }, now: 3000 }).s;
    const wrong = hfReduce(judging, { t: 'VERDICT', session: judging.session, kind: 'wrong', now: 3000 });
    expect(wrong.s).toMatchObject({ phase: 'idle', notice: null, deadline: null });
  });

  it('한 번 듣기: 인식기가 일찍 조용히 끝나도 9초가 될 때까지는 다시 듣고, 9초에 "듣지 못했어요"', () => {
    const s = listening();
    const e1 = hfReduce(s, { t: 'LISTEN_END', session: s.session, end: { kind: 'silence' }, now: 5200 });
    expect(e1.s.phase).toBe('arming');
    const l2 = hfReduce(e1.s, { t: 'TIMER', id: 'arm', now: 5400 }).s;
    const w = hfReduce(l2, { t: 'TIMER', id: 'window', now: 9000 }).s;
    const end = hfReduce(w, { t: 'LISTEN_END', session: l2.session, end: { kind: 'silence' }, now: 9300 });
    expect(end.s).toMatchObject({ phase: 'idle', notice: 'nospeech' });
  });

  it('지난 듣기의 결과는 버린다 (다른 카드 · 다시 시작한 뒤)', () => {
    const s = listening();
    const next = hfReduce(s, { t: 'CARD', card: 2, now: 1000 });
    expect(next.out).toContainEqual({ c: 'stopListen', session: s.session, grace: false });
    const late = hfReduce(next.s, { t: 'LISTEN_END', session: s.session, end: { kind: 'result', alts: ['apple'] }, now: 1100 });
    expect(late.s).toEqual(next.s);
    expect(late.out).toEqual([]);
    const lateVerdict = hfReduce(next.s, { t: 'VERDICT', session: s.session, kind: 'wrong', now: 1100 });
    expect(lateVerdict.s).toEqual(next.s);
  });

  it('단추를 누르면(TOUCH) 핸즈프리가 꺼지지만, 듣던 것은 한 번 듣기로 이어진다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const t = hfReduce(on, { t: 'TOUCH', now: 4000 });
    expect(t.s.hands).toBe(false);
    expect(t.s.session).toBe(on.session);
    expect(t.s.phase).toBe('listening');
    expect(t.s.deadline).toBe(13000);
    expect(t.out).toContainEqual({ c: 'off', reason: 'tool', code: undefined });
    expect(cmds(t.out, 'stopListen')).toEqual([]);
    // 꺼져 있을 때의 TOUCH 는 아무 일도 하지 않는다
    expect(hfReduce(t.s, { t: 'TOUCH', now: 4100 }).out).toEqual([]);
  });

  it('도구(힌트 보기)를 누르면 핸즈프리가 꺼지고 듣기도 멈추며 안내가 뜬다 — 쉬고 있을 때 눌러도 안내가 다시 뜬다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const t = hfReduce(on, { t: 'TOOL', now: 4000 });
    expect(t.s).toMatchObject({ hands: false, phase: 'idle', notice: 'nospeech', deadline: null });
    expect(t.out).toContainEqual({ c: 'stopListen', session: on.session, grace: false });
    expect(t.out).toContainEqual({ c: 'off', reason: 'tool', code: undefined });
    const again = hfReduce(t.s, { t: 'TOOL', now: 7000 });
    expect(again.s.notice).toBe('nospeech');
    expect(again.s.noticeSeq).toBe(t.s.noticeSeq + 1);
    expect(hfUi(again.s).noticeSeq).toBe(again.s.noticeSeq);
    // 자판 모드 · 이미 푼 카드에서는 아무 일도 없다
    expect(hfReduce(hfInit(), { t: 'TOOL', now: 1 }).s.notice).toBeNull();
    const answered = hfReduce(on, { t: 'ACCEPTED', card: 1, now: 100 }).s;
    expect(hfReduce(answered, { t: 'TOOL', now: 200 }).s.notice).toBeNull();
  });

  it('듣는 중에 마이크 원을 누르면 멈추고 "듣지 못했어요", 쉬는 중에 누르면 다시 듣는다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const stop = hfReduce(on, { t: 'MIC_TAP', now: 2000 });
    expect(stop.s).toMatchObject({ hands: false, phase: 'idle', notice: 'nospeech' });
    expect(stop.out).toContainEqual({ c: 'stopListen', session: on.session, grace: false });
    const again = hfReduce(stop.s, { t: 'MIC_TAP', now: 5000 });
    expect(again.s).toMatchObject({ phase: 'arming', notice: null, deadline: 14000 });
  });

  it('인식기 오류: 간격을 늘려 가며 다시 시도하다가 그만둔다', () => {
    let s = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const delays: number[] = [];
    let now = 1000;
    for (let i = 0; i < 5; i++) {
      const r = hfReduce(s, { t: 'LISTEN_END', session: s.session, end: { kind: 'error', code: 'busy', retryable: true }, now });
      const arm = r.out.find((x) => x.c === 'timer' && x.id === 'arm') as { ms: number } | undefined;
      if (!arm) {
        s = r.s;
        expect(r.out).toContainEqual({ c: 'off', reason: 'error', code: 'busy' });
        break;
      }
      delays.push(arm.ms);
      now += arm.ms;
      s = hfReduce(r.s, { t: 'TIMER', id: 'arm', now }).s;
      now += 1000;
    }
    expect(delays).toEqual([400, 800, 1600, 3200]);
    expect(s).toMatchObject({ hands: false, phase: 'idle', notice: { error: 'busy' } });
  });

  it('권한 없음은 바로, 통신 오류는 두 번째에 그만둔다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const denied = hfReduce(on, { t: 'LISTEN_END', session: on.session, end: { kind: 'error', code: 'not-allowed', retryable: false }, now: 500 });
    expect(denied.s).toMatchObject({ hands: false, phase: 'idle', notice: { error: 'not-allowed' } });
    const n1 = hfReduce(on, { t: 'LISTEN_END', session: on.session, end: { kind: 'error', code: 'network', retryable: true }, now: 500 });
    expect(n1.s.phase).toBe('arming');
    const l2 = hfReduce(n1.s, { t: 'TIMER', id: 'arm', now: 900 }).s;
    const n2 = hfReduce(l2, { t: 'LISTEN_END', session: l2.session, end: { kind: 'error', code: 'network', retryable: true }, now: 1500 });
    expect(n2.s).toMatchObject({ hands: false, phase: 'idle', notice: { error: 'network' } });
    // 사이에 멀쩡한 듣기가 있었으면 다시 센다 (통신이 잠깐 끊겼다 돌아온 것으로 핸즈프리가 꺼지지 않게)
    const ok = hfReduce(l2, { t: 'LISTEN_END', session: l2.session, end: { kind: 'silence' }, now: 6000 }).s;
    const l3 = hfReduce(ok, { t: 'TIMER', id: 'arm', now: 6200 }).s;
    const n3 = hfReduce(l3, { t: 'LISTEN_END', session: l3.session, end: { kind: 'error', code: 'network', retryable: true }, now: 9000 });
    expect(n3.s).toMatchObject({ hands: true, phase: 'arming', netErrors: 1 });
  });

  it('시작하자마자 끝나는 듣기가 되풀이되면(인식기 고장) 바쁘게 돌지 않고 간격을 늘린다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const r = hfReduce(on, { t: 'LISTEN_END', session: on.session, end: { kind: 'silence' }, now: on.startedAt + 50 });
    expect(r.out).toEqual([{ c: 'timer', id: 'arm', ms: 400 }]);
  });

  it('정답이 받아들여지면 듣기를 끊고 쉰다. 정답 패널이 뜨면 문장을 읽고, 다 읽으면 다음 문제로', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const acc = hfReduce(on, { t: 'ACCEPTED', card: 1, now: 3000 });
    expect(acc.out).toContainEqual({ c: 'stopListen', session: on.session, grace: false });
    expect(acc.s).toMatchObject({ phase: 'hold', answered: true, deadline: null });
    expect(hfUi(acc.s).pill).toBe('next');
    const panel = hfReduce(acc.s, { t: 'PANEL_READY', card: 1, audio: 'play', now: 3700 });
    expect(panel.s.phase).toBe('speaking');
    expect(panel.out).toEqual([{ c: 'speak', card: 1, speakId: panel.s.speakId }]);
    // 지난 읽기의 끝은 무시한다
    expect(hfReduce(panel.s, { t: 'SPEAK_END', speakId: panel.s.speakId - 1, end: 'done', now: 4000 }).s.phase).toBe('speaking');
    const done = hfReduce(panel.s, { t: 'SPEAK_END', speakId: panel.s.speakId, end: 'done', now: 6000 });
    expect(done.out).toEqual([{ c: 'timer', id: 'next', ms: HF_CONFIG.afterSpeakMs }]);
    const go = hfReduce(done.s, { t: 'TIMER', id: 'next', now: 6600 });
    expect(go.s.phase).toBe('advancing');
    expect(go.out).toContainEqual({ c: 'advance', card: 1 });
    // 다음 카드가 뜨면 다시 듣는다 (핸즈프리는 켜진 채, 30초 창)
    const card = hfReduce(go.s, { t: 'CARD', card: 2, now: 6700 });
    expect(card.s).toMatchObject({ hands: true, phase: 'arming', answered: false, deadline: 36700 });
  });

  it('"음성 건너뛰기": 읽지 않고 곧 다음 문제로', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const acc = hfReduce(on, { t: 'ACCEPTED', card: 1, now: 3000 }).s;
    const panel = hfReduce(acc, { t: 'PANEL_READY', card: 1, audio: 'skip', now: 3700 });
    expect(panel.s.phase).toBe('nextWait');
    expect(panel.out).toEqual([{ c: 'timer', id: 'next', ms: HF_CONFIG.skipDwellMs }]);
  });

  it('다음 문제가 뜨지 않으면 한 번 더 시도하고, 그래도 안 되면 꺼진다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const s = feed(on, [
      { t: 'ACCEPTED', card: 1, now: 3000 },
      { t: 'PANEL_READY', card: 1, audio: 'skip', now: 3700 },
      { t: 'TIMER', id: 'next', now: 4200 },
    ]).s;
    const again = hfReduce(s, { t: 'TIMER', id: 'advance', now: 7200 });
    expect(cmds(again.out, 'advance')).toHaveLength(1);
    const giveUp = hfReduce(again.s, { t: 'TIMER', id: 'advance', now: 10200 });
    expect(giveUp.s).toMatchObject({ hands: false, phase: 'hold' });
    expect(giveUp.out).toContainEqual({ c: 'off', reason: 'error', code: 'next' });
  });

  it('정답 뒤에 단추를 누르면 자동 넘김이 취소된다 (읽던 문장은 끊지 않는다)', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const s = feed(on, [
      { t: 'ACCEPTED', card: 1, now: 3000 },
      { t: 'PANEL_READY', card: 1, audio: 'play', now: 3700 },
    ]).s;
    const t = hfReduce(s, { t: 'TOUCH', now: 4000 });
    expect(t.s).toMatchObject({ hands: false, phase: 'hold' });
    expect(t.out).toContainEqual({ c: 'clearTimer', id: 'next' });
    expect(cmds(t.out, 'stopSpeak')).toEqual([]);
    // 그 뒤 읽기가 끝나도 넘어가지 않는다
    expect(hfReduce(t.s, { t: 'SPEAK_END', speakId: t.s.speakId, end: 'done', now: 6000 }).out).toEqual([]);
  });

  it('자판으로 푼 카드도 "풀었다"로 알고, 그 뒤 음성 모드로 바꿔도 듣지 않는다', () => {
    const s = feed(hfInit(), [
      { t: 'CARD', card: 1, now: 0 },
      { t: 'ACCEPTED', card: 1, now: 3000 },
      { t: 'MODE', voice: true, now: 3100 },
    ]);
    expect(cmds(s.out, 'timer').filter((x) => x.c === 'timer' && x.id === 'arm')).toEqual([]);
    expect(s.s.phase).toBe('hold');
  });

  it('덮는 창이 뜨면 듣기를 끊는다: 한 번 듣기는 닫힌 뒤 다시 듣고, 핸즈프리는 꺼진다', () => {
    const one = listening();
    const b = hfReduce(one, { t: 'BLOCK', on: true, now: 1000 });
    expect(b.out).toContainEqual({ c: 'stopListen', session: one.session, grace: false });
    expect(b.s).toMatchObject({ phase: 'idle', resume: true });
    const back = hfReduce(b.s, { t: 'BLOCK', on: false, now: 5000 });
    expect(back.s).toMatchObject({ phase: 'arming', deadline: 14000 });

    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const hb = hfReduce(on, { t: 'BLOCK', on: true, now: 1000 });
    expect(hb.s).toMatchObject({ hands: false, phase: 'idle', resume: false });
    expect(hb.out).toContainEqual({ c: 'off', reason: 'overlay', code: undefined });
    expect(hfReduce(hb.s, { t: 'BLOCK', on: false, now: 5000 }).s.phase).toBe('idle');
  });

  it('앱이 뒤로 가면 듣기 · 읽기를 멈추고, 돌아와도 저절로 듣지 않는다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const bg = hfReduce(on, { t: 'BACKGROUND', now: 1000 });
    expect(bg.s).toMatchObject({ hands: false, phase: 'idle' });
    expect(bg.out).toContainEqual({ c: 'stopSpeak' });
    expect(bg.out).toContainEqual({ c: 'off', reason: 'background', code: undefined });
    const fg = hfReduce(bg.s, { t: 'FOREGROUND', now: 9000 });
    expect(fg.s.phase).toBe('idle');
    expect(fg.out).toEqual([]);
    // 돌아온 뒤에는 마이크를 눌러 다시 들을 수 있다
    expect(hfReduce(fg.s, { t: 'MIC_TAP', now: 9500 }).s.phase).toBe('arming');
  });

  it('자판 모드로 바꾸면 듣기를 끊고 핸즈프리도 꺼진다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const m = hfReduce(on, { t: 'MODE', voice: false, now: 1000 });
    expect(m.s).toMatchObject({ hands: false, phase: 'idle', voice: false });
    expect(m.out).toContainEqual({ c: 'stopListen', session: on.session, grace: false });
    expect(m.out).toContainEqual({ c: 'off', reason: 'mode', code: undefined });
  });

  it('채점 저장에 실패하면 다시 듣는다 — 화면이 보내는 순서 그대로(채점 중에 실패 → 그 뒤에 "정답" 판정)', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const judging = hfReduce(on, { t: 'LISTEN_END', session: on.session, end: { kind: 'result', alts: ['apple'] }, now: 3000 }).s;
    const failed = hfReduce(judging, { t: 'FINALIZE_FAILED', card: 1, now: 3000 });
    expect(failed.s).toMatchObject({ answered: false, phase: 'arming', hands: true });
    // 뒤따라 오는 '정답' 판정은 이미 다시 듣기로 돌아갔으므로 무시된다
    const late = hfReduce(failed.s, { t: 'VERDICT', session: judging.session, kind: 'correct', now: 3000 });
    expect(late.s).toEqual(failed.s);
    expect(late.out).toEqual([]);
  });

  it('치운 뒤에는 어떤 사건에도 아무 일도 하지 않는다', () => {
    const on = hfReduce(listening(), { t: 'HANDS_ON', now: 0 }).s;
    const d = hfReduce(on, { t: 'DISPOSE', now: 1000 });
    expect(d.out).toContainEqual({ c: 'stopListen', session: on.session, grace: false });
    expect(d.out).toContainEqual({ c: 'stopSpeak' });
    expect(d.s.phase).toBe('disposed');
    for (const e of [{ t: 'CARD', card: 3 }, { t: 'HANDS_ON' }, { t: 'MIC_TAP' }, { t: 'TIMER', id: 'arm' }] as HfEventBody[]) {
      expect(hfReduce(d.s, { ...e, now: 2000 } as never).out).toEqual([]);
    }
  });
});

describe('핸즈프리 실행기 (가짜 엔진 + 가짜 시계)', () => {
  let eng: FakeEngine;
  let ui: HfUi[];
  let offs: string[];
  let verdict: HfVerdict;
  let judged: string[][];
  let judgedCards: number[];
  let advanced: number[];
  let speakEnd: ((e: SpeakEnd) => void) | null;
  let screens: boolean[];
  const make = (cfg = {}) =>
    createHandsFreeRunner({
      engine: () => eng,
      now: () => Date.now(),
      setTimer: (fn, ms) => setTimeout(fn, ms),
      clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      cfg,
      io: (): HfIo => ({
        judge: (alts, card) => {
          judged.push(alts);
          judgedCards.push(card);
          return verdict;
        },
        speak: () => new Promise<SpeakEnd>((r) => (speakEnd = r)),
        stopSpeak: () => undefined,
        advance: (c) => void advanced.push(c),
        wait: () => 'long',
        onUi: (u) => void ui.push(u),
        onOff: (r, c) => void offs.push(c ? `${r}:${c}` : r),
        screen: (on) => void screens.push(on),
      }),
    });
  const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

  beforeEach(() => {
    vi.useFakeTimers();
    eng = createFakeEngine();
    ui = [];
    offs = [];
    judged = [];
    judgedCards = [];
    advanced = [];
    screens = [];
    verdict = 'wrong';
    speakEnd = null;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('30초 동안 조용하면: 듣기가 여러 번 다시 시작되지만 한 번에 하나뿐이고, 정확히 30초에 꺼진다', async () => {
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(200);
    expect(eng.listens).toBe(1);
    await hf.toggle();
    expect(hf.isOn()).toBe(true);
    expect(screens).toEqual([true]);
    // 인식기는 5초쯤마다 조용히 끝난다
    for (let t = 0; t < 5; t++) {
      await tick(5000);
      eng.silence();
      await tick(0);
      expect(hf.ui().listening).toBe(true);
      expect(hf.ui().notice).toBeNull();
    }
    expect(hf.isOn()).toBe(true);
    await tick(4900);
    // 29.9초까지는 켜져 있고
    expect(hf.isOn()).toBe(true);
    expect(eng.listening).toBe(true);
    await tick(100);
    // 30초: 마지막 듣기에 마무리를 부탁하고(가짜 엔진은 곧 조용함으로 끝난다) 꺼진다
    expect(hf.isOn()).toBe(false);
    expect(offs).toEqual(['timeout']);
    expect(hf.ui()).toMatchObject({ listening: false, notice: 'nospeech', pill: null });
    // 앞의 듣기가 열려 있는데 새 듣기를 시작한 적이 없다
    expect(eng.overlaps).toBe(0);
    expect(eng.listening).toBe(false);
    expect(screens).toEqual([true, false]);
    expect(eng.lastOptions).toEqual({ silence: 'long' });
    await tick(60000);
    expect(eng.listens).toBe(6);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('yes → 힌트 뒤에도 계속 듣고, 정답이면 문장을 읽은 뒤 다음 문제로 간다 (읽는 동안에는 듣지 않는다)', async () => {
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(200);
    await hf.toggle();
    verdict = 'hint';
    eng.say('yes');
    await tick(0);
    expect(judged).toEqual([['yes']]);
    expect(hf.ui().listening).toBe(true);
    await tick(200);
    expect(eng.listens).toBe(2);
    verdict = 'correct';
    eng.say('apple');
    await tick(0);
    hf.send({ t: 'ACCEPTED', card: 1 });
    expect(hf.ui()).toMatchObject({ listening: false, pill: 'next' });
    hf.send({ t: 'PANEL_READY', card: 1, audio: 'play' });
    expect(speakEnd).not.toBeNull();
    await tick(5000);
    expect(eng.listens).toBe(2);
    expect(advanced).toEqual([]);
    speakEnd?.('done');
    await tick(HF_CONFIG.afterSpeakMs);
    expect(advanced).toEqual([1]);
    hf.send({ t: 'CARD', card: 2 });
    await tick(200);
    expect(eng.listens).toBe(3);
    expect(hf.isOn()).toBe(true);
    expect(hf.ui().pill).toBe('tip');
  });

  it('앱이 문장을 읽는 중이면 다 읽을 때까지 인식기를 켜지 않는다', async () => {
    const hf = make();
    eng.speaking = true;
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(1000);
    expect(eng.listens).toBe(0);
    expect(hf.ui().listening).toBe(true);
    eng.endSpeech();
    await tick(0);
    expect(eng.listens).toBe(1);
  });

  it('치우면 타이머가 남지 않고 인식기가 닫힌다. 그 뒤의 사건은 아무 일도 하지 않는다', async () => {
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(200);
    await hf.toggle();
    hf.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(eng.listening).toBe(false);
    expect(eng.say('apple')).toBe(false);
    await tick(1000);
    expect(judged).toEqual([]);
    hf.send({ t: 'CARD', card: 2 });
    await tick(1000);
    expect(eng.listens).toBe(1);
  });

  it('인식기를 켜기 전의 기다림(문장 읽기가 끝나기를 기다림) 중에 치우거나 카드가 바뀌면, 기다림이 끝나도 그 듣기는 시작되지 않는다', async () => {
    const hf = make();
    eng.speaking = true;
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(300);
    expect(eng.listens).toBe(0);
    // 카드가 바뀐다: 앞 카드의 듣기는 버려지고, 새 카드의 듣기만 (기다림이 풀린 뒤) 한 번 시작된다
    hf.send({ t: 'CARD', card: 2 });
    await tick(300);
    eng.endSpeech();
    await tick(0);
    expect(eng.listens).toBe(1);
    expect(eng.overlaps).toBe(0);
    eng.say('pear');
    await tick(0);
    expect(judgedCards).toEqual([2]);
    // 치운 뒤에 풀리는 기다림
    const eng2 = createFakeEngine();
    eng = eng2;
    const hf2 = make();
    eng2.speaking = true;
    hf2.send({ t: 'MODE', voice: true });
    hf2.send({ t: 'CARD', card: 1 });
    await tick(300);
    hf2.dispose();
    eng2.endSpeech();
    await tick(100);
    expect(eng2.listens).toBe(0);
  });

  it('카드가 바뀌면 듣던 것을 버리고 새로 듣는다 — 지난 카드의 말이 새 카드에 채점되지 않는다', async () => {
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(200);
    hf.send({ t: 'CARD', card: 2 });
    expect(eng.cancels).toBe(1);
    await tick(200);
    expect(eng.listens).toBe(2);
    eng.say('pear');
    await tick(0);
    expect(judged).toEqual([['pear']]);
    // 채점은 새 카드의 번호로 불린다
    expect(judgedCards).toEqual([2]);
    expect(eng.overlaps).toBe(0);
  });

  it('권한을 거절하면 듣지 않고 안내를 띄운다', async () => {
    eng.permission = false;
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(500);
    expect(eng.listens).toBe(0);
    expect(hf.ui().notice).toEqual({ error: 'not-allowed' });
    await hf.toggle();
    expect(hf.isOn()).toBe(false);
  });

  it('권한 창이 떠 있는 동안의 "앱이 뒤로 감"은 무시한다', async () => {
    let grant!: (ok: boolean) => void;
    eng.ensurePermission = () => new Promise<boolean>((r) => (grant = r));
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(200);
    hf.send({ t: 'BACKGROUND' });
    hf.send({ t: 'FOREGROUND' });
    grant(true);
    await tick(0);
    expect(eng.listens).toBe(1);
  });

  it('채점하는 동안 화면이 다시 사건을 보내도(ACCEPTED) 상태가 꼬이지 않고, 그 카드는 더 듣지 않는다', async () => {
    const hf = make();
    hf.send({ t: 'MODE', voice: true });
    hf.send({ t: 'CARD', card: 1 });
    await tick(200);
    await hf.toggle();
    verdict = 'correct';
    // judge 안에서 ACCEPTED 를 보내는 화면을 흉내 낸다
    const orig = judged.push.bind(judged);
    judged.push = (...a: string[][]) => {
      hf.send({ t: 'ACCEPTED', card: 1 });
      return orig(...a);
    };
    eng.say('apple');
    await tick(0);
    expect(hf.state()).toMatchObject({ phase: 'hold', answered: true, hands: true });
    await tick(60000);
    expect(eng.listens).toBe(1);
  });
});
