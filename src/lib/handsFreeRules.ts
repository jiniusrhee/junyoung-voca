import type { Settings } from '../types';
import { answerWords, containsAnswer, normalize } from './text';

/**
 * 음성으로 답할 때의 판정 규칙 (순수 함수 — 시험: handsFreeRules.test.ts).
 * 실제 앱의 핸즈프리 안내: "힌트를 보고 싶다면 yes라고 말해보세요." (힌트 보기 → 정답 보기 순서)
 */
const YES = new Set(['yes', 'yeah', 'yep', 'yup', 'yea', 'yes please', 'yes yes', 'yes yes yes', 'yeah yeah', 'oh yes', 'yes sir']);

/** 인식 후보 가운데 "yes" 가 있는가. 정답이 yes 인 문제에서는 힌트로 보지 않는다 */
export function isYes(alts: string[], answer: string): boolean {
  if (normalize(answer) === 'yes') return false;
  return alts.some((a) => YES.has(normalize(a)));
}

export type VoiceVerdict =
  | { kind: 'correct'; heard: string }
  | { kind: 'hint' }
  /** penalize: 오답으로 셀 것인가 — 한두 낱말의 답 시도만 센다(길게 들린 주변 말소리는 보여 주기만 한다) */
  | { kind: 'wrong'; heard: string; penalize: boolean }
  /** 뜻 있는 영어가 없다(빈 결과 · 한국어 · 잡음) → 못 들은 것으로 친다 */
  | { kind: 'noise' };

/**
 * 순서가 중요하다: ① 정답이 들어 있으면 정답(정답이 yes 인 문제 포함) ② yes 면 힌트 ③ 나머지는 오답.
 * 예전에는 yes 를 먼저 봐서 "Yes!" · "yeah" 가 오답으로 채점되거나 정답이 yes 인 문제를 말로 풀 수 없었다.
 */
export function judgeVoice(alts: string[], answer: string, word: string): VoiceVerdict {
  const heard = alts.filter((a) => typeof a === 'string' && normalize(a) !== '');
  if (!heard.length) return { kind: 'noise' };
  if (containsAnswer(heard, answer, word)) {
    const a = normalize(answer);
    const w = normalize(word);
    const hit = heard.find((t) => {
      const n = ` ${normalize(t)} `;
      return n.includes(` ${a} `) || n.includes(` ${w} `) || n.replace(/ /g, '') === a.replace(/ /g, '');
    });
    return { kind: 'correct', heard: (hit ?? heard[0]).trim() };
  }
  if (isYes(heard, answer)) return { kind: 'hint' };
  const top = heard[0].trim();
  const words = normalize(top).split(' ').filter(Boolean).length;
  return { kind: 'wrong', heard: top, penalize: words <= answerWords(answer).length + 2 };
}

/** 설정 화면의 요약 글: 실제 앱 "짧은 대기/음성 재생" */
export function handsFreeSummary(s: Pick<Settings, 'handsFreeWait' | 'handsFreeAudio'>): string {
  return `${s.handsFreeWait === 'long' ? '긴 대기' : '짧은 대기'}/${s.handsFreeAudio === 'skip' ? '음성 건너뛰기' : '음성 재생'}`;
}
