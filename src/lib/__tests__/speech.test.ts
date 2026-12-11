// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { heardNothing, stopListeningByTap } from '../speech';

describe('듣기가 "못 들음"으로 끝났는지 (실제 앱: 시간이 다 됐을 때와 마이크 원을 눌러 멈췄을 때 같은 안내가 뜬다)', () => {
  it('시간이 다 되면 못 들은 것이다', () => {
    expect(heardNothing(new Error('no-speech'))).toBe(true);
  });

  it('화면이 바뀌어 끊긴 것(aborted)은 못 들은 것이 아니다', () => {
    expect(heardNothing(new Error('aborted'))).toBe(false);
    expect(heardNothing(new Error('not-allowed'))).toBe(false);
    expect(heardNothing('aborted')).toBe(false);
  });

  it('마이크 원을 눌러 멈추면 못 들은 것으로 본다 — 한 번만', () => {
    const onStop = vi.fn();
    window.addEventListener('voca:stop-listening', onStop);
    stopListeningByTap();
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(heardNothing(new Error('aborted'))).toBe(true);
    // 표시는 한 번 쓰면 지워진다
    expect(heardNothing(new Error('aborted'))).toBe(false);
    window.removeEventListener('voca:stop-listening', onStop);
  });
});

describe('한 번 듣기(recognizeOnce): 문장을 말하는 화면들이 쓰는 길', () => {
  // 가짜 엔진 + 가짜 시계
  const setup = async () => {
    const { createFakeEngine } = await import('../fakeSpeech');
    const { setSpeechEngine } = await import('../speechEngine');
    const { recognizeOnce } = await import('../speech');
    const eng = createFakeEngine();
    setSpeechEngine(eng);
    return { eng, recognizeOnce, done: () => setSpeechEngine(null) };
  };

  it('9초 동안 아무 말도 없으면 "못 들음"으로 끝나고 인식기를 닫는다', async () => {
    vi.useFakeTimers();
    const { eng, recognizeOnce, done } = await setup();
    const p = recognizeOnce().then(
      (a) => a,
      (e: Error) => e.message,
    );
    await vi.advanceTimersByTimeAsync(8999);
    expect(eng.listening).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toBe('no-speech');
    expect(eng.listening).toBe(false);
    done();
    vi.useRealTimers();
  });

  it('9초에 말하는 중이면 끊지 않는다 — 잘린 문장이 채점되지 않게 인식기가 끝낼 때까지 기다린다', async () => {
    vi.useFakeTimers();
    const { eng, recognizeOnce, done } = await setup();
    const p = recognizeOnce();
    await vi.advanceTimersByTimeAsync(8000);
    eng.beginSpeech();
    await vi.advanceTimersByTimeAsync(3000);
    // 11초: 아직 듣고 있다
    expect(eng.listening).toBe(true);
    eng.say('I would like a cup of coffee');
    expect(await p).toEqual(['I would like a cup of coffee']);
    // 끝을 못 잡는 인식기라도 20초에는 마무리한다
    const q = recognizeOnce().then(
      (a) => a,
      (e: Error) => e.message,
    );
    await vi.advanceTimersByTimeAsync(5000);
    eng.beginSpeech();
    await vi.advanceTimersByTimeAsync(15000);
    expect(await q).toBe('no-speech');
    expect(eng.stops).toBe(1);
    done();
    vi.useRealTimers();
  });

  it('마이크 원을 눌러 멈추면 "aborted" 로 끝나고 "못 들음" 안내를 띄울 수 있다', async () => {
    const { eng, recognizeOnce, done } = await setup();
    const p = recognizeOnce().catch((e: Error) => e);
    await Promise.resolve();
    await Promise.resolve();
    expect(eng.listening).toBe(true);
    stopListeningByTap();
    const e = await p;
    expect((e as Error).message).toBe('aborted');
    expect(heardNothing(e)).toBe(true);
    expect(eng.listening).toBe(false);
    done();
  });

  it('권한이 없으면 듣지 않는다', async () => {
    const { eng, recognizeOnce, done } = await setup();
    eng.permission = false;
    await expect(recognizeOnce()).rejects.toThrow('not-allowed');
    expect(eng.listens).toBe(0);
    done();
  });
});
