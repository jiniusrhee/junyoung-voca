import { describe, expect, it } from 'vitest';
import { handsFreeSummary, isYes, judgeVoice } from '../handsFreeRules';
import { classifyNativeError } from '../nativeSpeech';
import { classifyWebError, speakMaxMs } from '../speech';

describe('"yes" 알아듣기', () => {
  it('여러 꼴의 yes 를 받는다', () => {
    for (const t of ['yes', 'Yes!', 'Yes.', 'yeah', 'yep', 'yes please', 'Yes, yes']) expect(isYes([t], 'apple')).toBe(true);
    expect(isYes(['yet', 'yes'], 'apple')).toBe(true);
  });
  it('yes 로 시작하는 다른 말은 아니다', () => {
    for (const t of ['yesterday', 'yes I do like it', 'yet', '']) expect(isYes([t], 'apple')).toBe(false);
  });
  it('정답이 yes 인 문제에서는 힌트가 아니다', () => {
    expect(isYes(['yes'], 'Yes')).toBe(false);
  });
});

describe('말로 답했을 때의 판정', () => {
  it('문장 속에 정답이 들어 있으면 정답', () => {
    expect(judgeVoice(['I think it is hearing'], 'hearing', 'hearing')).toEqual({ kind: 'correct', heard: 'I think it is hearing' });
    // 두 번째 후보에만 있어도
    expect(judgeVoice(['herring', 'hearing'], 'hearing', 'hearing')).toEqual({ kind: 'correct', heard: 'hearing' });
    // 띄어쓰기가 달라도 (up to date ↔ up-to-date)
    expect(judgeVoice(['up to date'], 'up-to-date', 'up-to-date').kind).toBe('correct');
  });
  it('정답이 yes 면 yes 는 정답이다 (힌트보다 정답을 먼저 본다)', () => {
    expect(judgeVoice(['yes'], 'yes', 'yes').kind).toBe('correct');
  });
  it('yes 는 힌트', () => {
    expect(judgeVoice(['Yes!'], 'hearing', 'hearing')).toEqual({ kind: 'hint' });
    expect(judgeVoice(['yeah'], 'hearing', 'hearing')).toEqual({ kind: 'hint' });
  });
  it('빈 결과 · 한국어 · 기호뿐이면 못 들은 것으로 친다', () => {
    expect(judgeVoice([], 'hearing', 'hearing')).toEqual({ kind: 'noise' });
    expect(judgeVoice([''], 'hearing', 'hearing')).toEqual({ kind: 'noise' });
    expect(judgeVoice(['안녕하세요', '...'], 'hearing', 'hearing')).toEqual({ kind: 'noise' });
  });
  it('짧은 다른 말은 오답으로 세고, 길게 들린 주변 말소리는 세지 않는다', () => {
    expect(judgeVoice(['herring'], 'hearing', 'hearing')).toEqual({ kind: 'wrong', heard: 'herring', penalize: true });
    expect(judgeVoice(['a red herring'], 'hearing', 'hearing')).toEqual({ kind: 'wrong', heard: 'a red herring', penalize: true });
    const long = judgeVoice(['so what do you want to have for dinner tonight'], 'hearing', 'hearing');
    expect(long).toMatchObject({ kind: 'wrong', penalize: false });
  });
});

describe('설정 요약 글', () => {
  it('실제 앱: "짧은 대기/음성 재생"', () => {
    expect(handsFreeSummary({ handsFreeWait: 'short', handsFreeAudio: 'play' })).toBe('짧은 대기/음성 재생');
    expect(handsFreeSummary({ handsFreeWait: 'long', handsFreeAudio: 'play' })).toBe('긴 대기/음성 재생');
    expect(handsFreeSummary({ handsFreeWait: 'short', handsFreeAudio: 'skip' })).toBe('짧은 대기/음성 건너뛰기');
    expect(handsFreeSummary({ handsFreeWait: 'long', handsFreeAudio: 'skip' })).toBe('긴 대기/음성 건너뛰기');
  });
});

describe('인식기 오류 가르기', () => {
  it('커뮤니티 플러그인의 문장들', () => {
    expect(classifyNativeError('No match')).toEqual({ kind: 'silence' });
    expect(classifyNativeError('No speech input')).toEqual({ kind: 'silence' });
    // 통신 시간 초과는 조용함이 아니다 (예전에는 /timeout/ 에 걸려 "못 들음"이 됐다)
    expect(classifyNativeError('Network timeout')).toMatchObject({ kind: 'error', code: 'network' });
    expect(classifyNativeError('Network error')).toMatchObject({ kind: 'error', code: 'network' });
    expect(classifyNativeError('RecognitionService busy')).toMatchObject({ kind: 'error', code: 'busy', retryable: true });
    expect(classifyNativeError('Client side error')).toMatchObject({ kind: 'error', code: 'client', retryable: true });
    expect(classifyNativeError('error from server')).toMatchObject({ kind: 'error', code: 'server', retryable: true });
    expect(classifyNativeError('Audio recording error')).toMatchObject({ kind: 'error', code: 'audio' });
    expect(classifyNativeError('Insufficient permissions')).toMatchObject({ kind: 'error', code: 'not-allowed', retryable: false });
    expect(classifyNativeError("Didn't understand, please try again.")).toMatchObject({ kind: 'error', code: 'unknown', retryable: true });
  });
  it('우리 플러그인의 이름들', () => {
    expect(classifyNativeError('no-speech')).toEqual({ kind: 'silence' });
    expect(classifyNativeError('no-match')).toEqual({ kind: 'silence' });
    expect(classifyNativeError('busy')).toMatchObject({ code: 'busy' });
    expect(classifyNativeError('not-allowed')).toMatchObject({ code: 'not-allowed', retryable: false });
    expect(classifyNativeError('unsupported')).toMatchObject({ code: 'unsupported', retryable: false });
    expect(classifyNativeError('cancelled')).toEqual({ kind: 'cancelled', by: 'controller' });
  });
  it('웹 Speech API 의 이름들', () => {
    expect(classifyWebError('no-speech')).toEqual({ kind: 'silence' });
    expect(classifyWebError('aborted')).toEqual({ kind: 'cancelled', by: 'controller' });
    expect(classifyWebError('not-allowed')).toMatchObject({ code: 'not-allowed', retryable: false });
    expect(classifyWebError('network')).toMatchObject({ code: 'network' });
    expect(classifyWebError(undefined)).toMatchObject({ code: 'unknown', retryable: true });
  });
});

describe('읽기 시간의 상한', () => {
  it('짧은 문장은 4초, 긴 문장 · 느린 속도는 더 길게, 20초를 넘지 않는다', () => {
    expect(speakMaxMs('Hi.', 0.98)).toBe(4000);
    expect(speakMaxMs('x'.repeat(80), 0.98)).toBeGreaterThan(9000);
    expect(speakMaxMs('x'.repeat(80), 0.72)).toBeGreaterThan(speakMaxMs('x'.repeat(80), 0.98));
    expect(speakMaxMs('x'.repeat(1000), 0.5)).toBe(20000);
  });
});
