export type Pos = 'n' | 'v' | 'adj' | 'adv' | 'prep' | 'conj' | 'pron' | 'det' | 'num' | 'interj' | 'phr';

export const POS_KO: Record<Pos, string> = {
  n: '명사',
  v: '동사',
  adj: '형용사',
  adv: '부사',
  prep: '전치사',
  conj: '접속사',
  pron: '대명사',
  det: '한정사',
  num: '수사',
  interj: '감탄사',
  phr: '표현',
};

/** 오답 설명: ok=정답으로 인정되는 유의어(초록), near=비슷하지만 정답이 아닌 말(노랑), wrong=오답(빨강) */
export interface Alt {
  w: string;
  t: 'ok' | 'near' | 'wrong';
  m: string;
}

export interface WordSentence {
  /** 빈칸은 ___ (밑줄 3개). 1개이거나 answer 단어 수만큼 */
  en: string;
  /** 정답에 해당하는 뜻은 **굵게** */
  ko: string;
  /** 빈칸에 들어갈 정확한 형태 */
  answer: string;
  /** 한국어 문장 위에 작게 보이는 상황 설명 */
  ctx?: string;
  /** 뜻 구분 메모 (※ 로 표시) */
  note?: string;
  alts?: Alt[];
}

/** 어원의 한 조각: 앞붙이 're-', 어근 'sili', 뒷붙이 '-ent'. root 는 어근(팝업 머리에서 초록) */
export interface EtymPart {
  t: string;
  m: string;
  root?: boolean;
}

export interface Etym {
  parts: EtymPart[];
  /** 해요체 풀이 두세 문장 */
  text: string;
}

export interface WordEntry {
  id: string;
  word: string;
  pos: Pos;
  level: number;
  meanings: string[];
  sentences: WordSentence[];
  nuance?: string;
  etymology?: string;
  /** 어원 팝업(낱말 상세의 '어원' 탭): 말을 이루는 조각과 풀이. 조각의 t 가 같은 다른 낱말이 '같은 어원 단어'로 묶인다 */
  etym?: Etym;
  tags?: string[];
  /** 미국식 발음 기호 (/…/) */
  ipa?: string;
  /** 영영 풀이 */
  def?: string;
  /** 변화형: "abandoned (과거·과거분사)" */
  forms?: string[];
}

export interface StoredWord extends WordEntry {
  pack: string;
}

/** ts-fsrs Card 필드 + 식별자 */
export interface CardRow {
  wordId: string;
  due: Date;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: Date;
  /** 처음 본 순간 힌트 없이 맞혀 '이미 아는 단어'로 분류됨 */
  known?: boolean;
}

export type Tone = 'green' | 'yellow' | 'red' | 'info';

export interface WrongNote {
  w: string;
  tone: Tone;
  m: string;
}

export interface ReviewRow {
  id?: number;
  wordId: string;
  ts: number;
  studyDate: string;
  rating: number;
  firstTry: boolean;
  hints: number;
  showedAnswer: boolean;
  wrongAttempts: number;
  mode: 'keyboard' | 'voice';
  elapsedMs: number;
  isNew: boolean;
  isTest?: boolean;
  /** 어휘 외 학습 모드 (없으면 어휘) */
  studyMode?: StudyMode;
  sentenceIdx?: number;
  wrongs?: WrongNote[];
}

export type StudyMode = 'vocab' | 'grammar' | 'listening' | 'pairs' | 'expr' | 'talk';

export interface ModeDay {
  total: number;
  /** 목표에 쳐 주는 수. 문법은 한 번에 맞힌 문제만 오른다(말해보카 실측 2026-11-14: 틀렸다 맞히거나 정답 보기를 쓰면 진행 수가 그대로). 없으면 total */
  solved?: number;
  newItems: number;
  reviews: number;
  correct: number;
  /** 복습 문제 가운데 맞힌 수 (정답률 = rvCorrect / reviews). 없으면 correct / total */
  rvCorrect?: number;
  timeMs: number;
}

/** 문법·리스닝 등 어휘 외 모드의 복습 카드 (FSRS) */
export interface MCardRow {
  /** `${mode}:${itemId}` */
  id: string;
  mode: StudyMode;
  itemId: string;
  due: Date;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  state: number;
  last_review?: Date;
}

export interface BookmarkRow {
  /** `${mode}:${itemId}` */
  key: string;
  mode: StudyMode;
  itemId: string;
  ts: number;
}

export interface LessonBlock {
  t: 'p' | 'ex' | 'tip' | 'chunks' | 'h';
  text?: string;
  en?: string;
  ko?: string;
  hl?: string;
  parts?: { text: string; label?: string }[];
}

export interface GrammarTopic {
  id: string;
  /** "16-2" */
  level: string;
  levelNum: number;
  title: string;
  category: string;
  /** key: 요약 카드의 회색 머리말(그 주제의 문법 용어, 20자 이하) */
  lesson: { summary: string; key?: string; blocks: LessonBlock[] };
  pack: string;
  order: number;
}

export interface GrammarSentence {
  id: string;
  topic: string;
  ko: string;
  en: string;
  distractors: string[];
  alts?: { en: string; note: string }[];
  levelNum: number;
  pack: string;
}

export interface ExprCourse {
  id: string;
  title: string;
  group: string;
  stars: number;
  icon?: string;
  order: number;
  pack: string;
}

export interface ExprPattern {
  /** `${course}:${id}` */
  key: string;
  id: string;
  course: string;
  ko: string;
  en: string;
  meaning: string;
  note: string;
  order: number;
}

export interface ExprItem {
  id: string;
  course: string;
  /** 패턴 key (`${course}:${pattern}`) */
  pkey: string;
  partner: { en: string; ko: string };
  en: string;
  answer: string;
  ko: string;
  alts?: Alt[];
  order: number;
}

export interface TalkKey {
  k: string;
  tip: string;
}

export interface TalkLine {
  who: 'npc' | 'me';
  en?: string;
  ko: string;
  answer?: string;
  accept?: string[];
  keys?: TalkKey[];
  hint?: string;
  words?: { ko: string; en: string }[];
  expr?: { en: string; ko: string; note: string };
}

export interface TalkEpisode {
  id: string;
  title: string;
  partner: string;
  mission: string;
  lines: TalkLine[];
}

export interface TalkStory {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  cefr: string;
  scene: string;
  episodes: TalkEpisode[];
  pack: string;
  order: number;
}

export interface DailyRow {
  date: string;
  total: number;
  newWords: number;
  reviews: number;
  correct: number;
  timeMs: number;
  /** 새 단어 중 처음부터 알던 단어 수 */
  knownNew?: number;
  /** 힌트·정답 보기 없이 맞힌 문제 수 — 상단 n/목표·홈 링·트로피 판정에 쓴다 (말해보카: 힌트/정답 보기를 쓰면 카운트가 오르지 않음) */
  solved?: number;
  /** 그날의 하루 목표 (트로피 판정용) */
  goal?: number;
  /** 복습 문제 가운데 맞힌 수 (말해보카의 정답률 = 복습 정답 / 복습). 없으면 correct / total 로 본다 */
  rvCorrect?: number;
  /** 어휘 외 모드별 기록 */
  byMode?: Partial<Record<StudyMode, ModeDay>>;
  /**
   * 말해보카에서 옮겨온 몫. 위의 값들에 이미 더해져 있다(이 앱에서 푼 것 = 전체 − imp).
   * 다시 들여올 때 이 몫만 새것으로 바꾼다.
   */
  imp?: Omit<DailyRow, 'imp'>;
}

export interface PackRow {
  file: string;
  hash: string;
  count: number;
  updatedAt: number;
}

export interface KvRow {
  key: string;
  value: unknown;
}

export interface FavoriteRow {
  /** 어휘 예문은 `${wordId}#${sentenceIdx}`, 표현의 문장은 `expr:${문장 id}`(wordId 도 같은 값, sentenceIdx 0) */
  key: string;
  wordId: string;
  sentenceIdx: number;
  ts: number;
}

export interface Settings {
  level: number | null;
  dailyGoal: number;
  inputMode: 'keyboard' | 'voice';
  blankMatchesLength: boolean;
  /** 정답을 다 입력하면 확인 없이 바로 채점 */
  autoCheck: boolean;
  /** 정답 후 문장 읽어주기 */
  autoSpeak: boolean;
  speechRate: 'real' | 'slow';
  newWordDifficulty: 'easy' | 'normal' | 'hard';
  /** 발음인식 기준 (말해보기 채점) */
  speechLevel: 'loose' | 'normal' | 'strict';
  /** 핸즈프리 모드 옵션 — 음성 인식 대기시간: 말을 멈춘 뒤 인식이 끝나기까지 (짧게 / 길게) */
  handsFreeWait: 'short' | 'long';
  /** 핸즈프리 모드 옵션 — 문장 음성 재생: 문제를 풀면 문장을 읽어 줄지(play), 바로 다음 문제로 넘어갈지(skip) */
  handsFreeAudio: 'play' | 'skip';
  /** 복습 단어 비율: 새 단어 대비 복습 출제 비중 */
  reviewRatio: 'less' | 'normal' | 'more';
  /** 음성 속도 및 크기 (말해보카): 0~1 */
  ttsVolume: number;
  sfxVolume: number;
  keySoundVolume: number;
  keyVibrate: boolean;
  streakVibrate: boolean;
  muteStart: boolean;
  /** 다크 모드: 시스템 설정 따르기 / 켜기 / 끄기 */
  theme: 'system' | 'dark' | 'light';
  /** 홈 왼쪽 위에 보이는 이름 */
  nickname: string;
  grammarGoal: number;
  grammarLevel: number | null;
  listeningGoal: number;
  listeningLevel: number | null;
  listeningMode: 'mc' | 'subjective';
  listeningInput: 'voice' | 'keyboard';
  listeningSpeed: 'real' | 'slow';
  /** 문법 '복습 문장 비율': 기본(새 문장이 적어도 5문제에 하나) / 복습 위주(복습할 문장이 남아 있으면 새 문장을 내지 않음) */
  grammarReview: 'base' | 'review';
  /** 문법: 보기 칩을 누를 때 진동 · 올릴 때 · 내릴 때 그 낱말 읽기 (실제 앱의 설정 줄 그대로, 기본은 모두 켬) */
  grammarHaptic: boolean;
  grammarSpeakUp: boolean;
  grammarSpeakDown: boolean;
  /** 리스닝 주관식 음성: 말을 멈춘 뒤 듣기를 마치기까지 (설정 > 리스닝 학습 > 음성 인식 대기시간) */
  listeningWait: 'short' | 'long';
  /** 리스닝: 첫 문제의 보기 · 단추 옆 키캡(U I J K · 1 · 0) 보이기 (설정 > 리스닝 학습 > 키보드 단축키 표시) */
  listeningKeyHints: boolean;
  /** 학습 화면 배경 테마 */
  studyTheme: 'sky' | 'dino';
  /** 원어민 발음(미국식/영국식)·음성 성별: 폰에 설치된 영어 음성 중에서 고른다 */
  voiceAccent: 'us' | 'uk';
  voiceGender: 'random' | 'male' | 'female';
  /** 알림: 학습 알림 시각, 방해 금지 시간 */
  notifyStudy: boolean;
  notifyTime: string;
  dndOn: boolean;
  dndFrom: string;
  dndTo: string;
  /** 홈 메인 카드에 보이는 학습 모드 */
  homeMode: StudyMode;
  /** 연속 학습 목표(일). 없으면 다음 단계 자동 */
  streakGoal?: number;
  /** 연속 학습 목표를 정했을 때의 연속 학습일 (목표 막대가 여기서부터 찬다) */
  streakGoalFrom?: number;
  /** 홈에 표시할 학습 모드 탭 (없으면 전부) */
  homeTabs?: StudyMode[];
  /** 왼손 사용자 모드: 홈의 모드 탭 기둥을 카드 왼쪽에 둔다 (설정 > 즐겨찾기 > 위치 설정) */
  leftHanded?: boolean;
  /**
   * 말해보카를 같이 쓰는 동안에는 비워 둔다: 이 앱에 기록이 없는 날도 그 앱에서 공부한 것으로 보고 옮겨온 연속 학습을 어제까지 이어 센다.
   * 날짜가 있으면 그날까지만 그렇게 본다(이 앱으로 완전히 옮긴 날의 전날 — 설정 > 계정 관리에서 끈 날).
   */
  realAppUntil?: string | null;
  exprGoal: number;
  exprCourse: string | null;
  talkGoal: number;
  talkLevel: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  talkInput: 'voice' | 'keyboard';
}

/** 말해보카에서 옮겨온 학습 기록 (public/data/progress.json) */
export interface ImportedProgress {
  source: string;
  /** 기록을 읽은 날 (YYYY-MM-DD) */
  asOf: string;
  streak?: { days: number; asOf: string };
  levels?: { vocab?: number; grammar?: number; listening?: number };
  vocabSize?: number;
  /** 대한민국 상위 N% */
  percentile?: number;
  /** 어휘 이해도 (0~1) */
  comprehension?: number;
  /** 어휘력 측정 기록. pct = 상위 N%, grade = 등급(B2+ 등).
   *  plot = 측정 그래프가 이 기록을 그리는 자리 [날짜에서 며칠 옮겨, 상위 %] — 실제 앱(1.2.441)이 몇몇 기록을 날짜 · 값의 자리와 다르게 그려서, 캡처에서 잰 자리를 따로 적어 둔다 */
  vocabHistory?: { date: string; vocab: number; level?: number; pct?: number; grade?: string; plot?: [number, number] }[];
  learnedCount?: number;
  /** 보유한 복구펜 */
  repairPens?: number;
  learnedWords?: string[];
  /** 날짜별(YYYY-MM-DD) 학습한 단어 */
  learnedDays?: Record<string, string[]>;
  /** 학습별 탭의 누적(기록을 읽은 날까지). days 로 옮긴 몫이 여기 들어 있다 */
  stats?: Partial<Record<StudyMode, { trophies?: number; questions?: number; timeMs?: number }>>;
  /** 등급(B2+ 등) */
  grade?: string;
  /** 총 학습 단어의 숙련도별 수 */
  mastery?: { master: number; solid: number; weak: number; relearn: number };
  /** 레벨 1~30: [학습한 어휘의 몫, 학습 전이지만 알 가능성이 높은 어휘의 몫] (0~1, 그 레벨의 어휘 수 기준) — 어휘력 탭의 막대 */
  levelStats?: [number, number][];
  /** 숙련도별 학습 단어 수의 지난 기록: end 까지 days 일 동안, at(0~1) 자리마다 네 가지 수 — 어휘력 탭의 영역 그래프 */
  masteryHistory?: { end: string; days: number; at: number[]; master: number[]; solid: number[]; weak: number[]; relearn: number[] };
  /** 측정이 다시 열리는 데 필요한 새 단어 수 (마지막 측정 뒤) */
  measureNeed?: number;
  /** 읽은 날(measureLeftAsOf)에 실제 앱이 보여 준 '새로운 어휘 N개 더 학습 후 측정 가능'의 N — 있으면 이 값에서 그 뒤로 이 앱에서 새로 배운 단어만 뺀다 */
  measureLeft?: number;
  measureLeftAsOf?: string;
  /** 그 기록의 어휘 하루 목표 */
  goal?: number;
  /** 연속 학습 목표를 정했을 때의 연속 학습일 (목표 막대가 여기서부터 찬다) */
  streakGoalFrom?: number;
  /**
   * 날짜별 기록: [학습 시간(초), 어휘 문제, 새로 배운, 이미 아는, 복습, 복습 정답, 문법, 표현, 실전 회화, 리스닝].
   * 모드 칸은 학습량 그래프가 세는 수(문법 · 표현은 한 번에 맞힌 문제).
   */
  days?: Record<string, number[]>;
  /** 모드별 내용을 정확히 아는 날: [전체, 새로 배운, 복습, 복습 정답, 한 번에 맞힌 수] */
  dayDetail?: Record<string, Partial<Record<StudyMode, number[]>>>;
  /** 연속 학습 달력의 표시: T 금화(한 모드 목표 달성) · S 별 금화(두 모드 이상) · R 복구펜으로 채운 날 */
  marks?: Record<string, 'T' | 'S' | 'R'>;
  notes?: string[];
}
