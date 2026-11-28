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
