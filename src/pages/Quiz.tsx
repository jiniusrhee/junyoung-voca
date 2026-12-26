import { useLiveQuery } from 'dexie-react-hooks';
import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent as RTouchEvent } from 'react';
import { State } from 'ts-fsrs';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AfterPanel, { type MoreAction } from '../components/AfterPanel';
import DinoScene from '../components/DinoScene';
import SeaScene from '../components/SeaScene';
import InfoCard from '../components/InfoCard';
import LevelHelp from '../components/LevelHelp';
import StudyInfoSheet from '../components/StudyInfoSheet';
import Pterodactyls from '../components/Pterodactyls';
import FavTip from '../components/FavTip';
import Icon from '../components/Icon';
import Keyboard from '../components/Keyboard';
import Mascot from '../components/Mascot';
import VocabSettings from '../components/VocabSettings';
import { QBack, QBonus, QBookOutline, QGear, QHead, QHint, QKeyboard, QMic, QReveal, QSpeakAi, QStreak, QSwap, QTrophy } from '../components/QuizIcons';
import { VOICE_BAR_D, VOICE_HAND_D } from '../components/voiceBarArt';
import VoiceMic from '../components/VoiceMic';
import { useStreakDone } from '../components/QuizShell';
import KoText from '../components/KoText';
import QuizCard, { ExSentence, type CardBadge, type CardFlash } from '../components/QuizCard';
import { Backdrop, useLeaveGuard } from '../components/StudyChrome';
import { db } from '../db';
import { comprehension, computeStreak, estimateVocab, grantRepairPen, daySolved } from '../lib/stats';
import { syncContent } from '../lib/content';
import { maybeAdjustLevel } from '../lib/level';
import { LEVEL_TEST_QUESTIONS } from '../lib/levelLogic';
import { applyReview, newCardRow, type Outcome } from '../lib/scheduler';
import { LevelTest, ListPicker, StudyPicker, type Question } from '../lib/session';
import { saveSettings, useSettings } from '../lib/settings';
import { sfx } from '../lib/sfx';
import { favNoteKey, toggleFavNote, useFavNotes } from '../lib/favnotes';
import { pushInbox } from '../lib/inbox';
import { markPronunciation } from '../lib/learned';
import { canRecognize, cancelListening, recognizeOnce, speak, speakAsync, stopSpeaking, voiceErrorMessage, type SpeakEnd } from '../lib/speech';
import { getSpeechEngine } from '../lib/speechEngine';
import { bindLifecycle, createHandsFreeRunner, type HandsFreeRunner, type HfIo, type HfUi } from '../lib/handsFree';
import { useScreenActive } from '../lib/screenActive';
import { judgeVoice } from '../lib/handsFreeRules';
import { finishWithStreakPop } from '../lib/streakPop';
import { answerWords, evaluate, feedbackFor, fullSentence, normalize, revealPrefix, speechMatchRate, typoOf } from '../lib/text';
import { buildSynIndex, impliedAlt } from '../lib/synonyms';
import { toggleWordbook, useWordbook } from '../lib/wordbook';
import { keepScreenOn, useNavBarColor, useStatusBarColor } from '../lib/statusBar';
import { formatAfter, formatAgo, studyDateOf } from '../lib/time';
import { POS_KO, type Settings, type StoredWord, type Tone, type WrongNote } from '../types';

type Phase = 'loading' | 'question' | 'answered' | 'empty' | 'nowords' | 'testResult';
type Overlay = 'examples' | 'wrongs' | 'info' | null;

interface Live {
  q: Question;
  input: string;
  /** 힌트로 보여 준 앞글자 (말해보카 실측: 지울 수 있고, 다 지우면 칸에 주황 고스트로 남는다) */
  hintText: string;
  /** 지금까지 보여 준 글자 수: 힌트 보기 +2, 보너스 힌트 +1 */
  revealed: number;
  /** '힌트 보기'를 이미 썼는지 (썼으면 버튼은 '정답 보기') */
  hintUsed: boolean;
  /** 맞는 다른 답(초록 말풍선)을 내면 '보너스 힌트'(한 글자 더)를 한 번 쓸 수 있다 */
  bonusReady: boolean;
  hints: number;
  showedAnswer: boolean;
  wrongAttempts: number;
  wrongs: WrongNote[];
  feedback: { tone: Tone; msg: string; mask?: { text: string; bad: boolean }[] } | null;
  /** 오타 제출 뒤: 고치는 동안 말풍선의 글자 수 차이가 실시간으로 바뀐다 (말해보카) */
  typoLive: boolean;
  startedAt: number;
}

interface Answered {
  q: Question;
  outcome: Outcome;
  known: boolean;
  due: Date;
  wrongs: WrongNote[];
}

const freshLive = (q: Question): Live => ({
  q,
  input: '',
  hintText: '',
  revealed: 0,
  hintUsed: false,
  bonusReady: false,
  hints: 0,
  showedAnswer: false,
  wrongAttempts: 0,
  wrongs: [],
  feedback: null,
  typoLive: false,
  startedAt: Date.now(),
});


export default function Quiz({ mode }: { mode: 'study' | 'test' }) {
  const settings = useSettings();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const extraTarget = Number(params.get('target')) || 0;
  const listIds = params.get('ids')?.split(',').filter(Boolean) ?? null;
  const [phase, setPhase] = useState<Phase>('loading');
  const [live, setLive] = useState<Live | null>(null);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [inputMode, setInputModeRaw] = useState<'keyboard' | 'voice'>('keyboard');
  // 입력 방식을 바꾼 직후 0.3초: 새로 뜨는 쪽(자판 또는 음성 막대)이 아래에서 올라온다
  const [modeSwitched, setModeSwitched] = useState(false);
  /** 음성 모드의 키캡(Enter · 1 · 0 · H)은 첫 카드에서, 화면을 누르기 전까지만 보인다. 입력 방식을 바꾸면 다시 보인다 (실제 앱 그대로) */
  const [vzTouched, setVzTouched] = useState(false);
  const applyInputMode = (m: 'keyboard' | 'voice') => {
    setInputModeRaw(m);
    setVzTouched(false);
    setModeSwitched(true);
    window.setTimeout(() => setModeSwitched(false), 320);
    setHeard(null);
    // 자판 모드로 가면 듣던 것을 끊고(핸즈프리도 꺼진다), 음성 모드로 오면 곧 듣기 시작한다
    hfRef.current?.send({ t: 'MODE', voice: m === 'voice' });
  };
  const setInputMode = (m: 'keyboard' | 'voice') => {
    if (m === 'keyboard' || !hfRef.current) return applyInputMode(m);
    // 음성 모드: 마이크 권한을 먼저 확인한다 (거절하면 자판 모드에 머문다)
    void hfRef.current.permit().then((ok) => (ok ? applyInputMode('voice') : showToast('마이크 권한을 허용해 주세요.')));
  };
  const [todayTotal, setTodayTotal] = useState(0);
  const [testAsked, setTestAsked] = useState(0);
  const [testLevel, setTestLevel] = useState<number | null>(null);
  const [flash, setFlash] = useState<CardFlash>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [sayResult, setSayResult] = useState<{ tone: Tone; msg: string } | null>(null);
  // 말해보기에서 아무 말도 못 들었으면 정답 말풍선을 감춘다 (다음 카드에서 되돌림)
  const [saidNothing, setSaidNothing] = useState(false);
  // 예문 카드를 한 번 열면 정답 말풍선은 그 카드에서 다시 나오지 않는다 (실제 앱 2026-12-24: 열기 전에는 12초가 지나도 떠 있고, 열었다 닫으면 없다)
  const [exSeen, setExSeen] = useState(false);
  /** 말해보기(정답 뒤)로 듣는 중 */
  const [saying, setSaying] = useState(false);
  /**
   * 문제 단계의 듣기는 컨트롤러(lib/handsFree.ts)가 맡고, 화면은 그 모습만 받아 그린다:
   * hands = 핸즈프리 켜짐, listening = 마이크 원이 '듣는 중', pill = 알약 글, notice = '듣지 못했어요' 또는 오류
   */
  const [hf, setHf] = useState<HfUi>({ hands: false, listening: false, pill: null, notice: null, noticeSeq: 0 });
  const [heard, setHeard] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  /** 이 학습을 시작할 때 이미 풀어 둔 수. 하루 목표를 이번 학습 중에 채웠을 때만 '학습 완료' 단추가 뜬다 */
  const [startTotal, setStartTotal] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const speakSeq = useRef(0);
  const toastTimer = useRef<number | undefined>(undefined);
  const [levelHelp, setLevelHelp] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const vzKeys = cardKey === 1 && !vzTouched;
  const [favTip, setFavTip] = useState<0 | 1 | 2>(0);
  /** 정답 후 자판이 1초쯤 남았다가 패널로 바뀜 (말해보카) */
  const [panelReady, setPanelReady] = useState(false);
  /** 푼 카드 기록: 오른쪽으로 밀면 이전 카드 다시 보기 */
  const [history, setHistory] = useState<Answered[]>([]);
  const [histIdx, setHistIdx] = useState<number | null>(null);
  const [slideBack, setSlideBack] = useState(false);
  /** 배지를 누르면 뜨는 '학습 정보' 팝업 */
  const [infoOpen, setInfoOpen] = useState(false);
  /** 왼쪽으로 밀어 미루기: '건너뛰었다가 다시 도전할까요?' 확인 막대 */
  const [skipAsk, setSkipAsk] = useState(false);
  /** 오른쪽으로 밀어 뒤로 미룬 카드: 몇 장 뒤에 다시 낸다 */
  const deferred = useRef<{ q: Question; after: number }[]>([]);
  const cardsSeen = useRef(0);
  /** 정답 0.55초 뒤: 배지가 'N 뒤 복습'으로 바뀌고 ♥ 이 나타남 (말해보카 실측) */
  const [revealDue, setRevealDue] = useState(false);
  /** 자판↔정답 패널 교체 슬라이드(0.35초) 동안 둘 다 그린다 */
  const [kbLeaving, setKbLeaving] = useState(false);
  /** 패널이 올라오는 중(말풍선이 올라갔다 자리 잡는 0.45초 동안 'enter') */
  const [panelEnter, setPanelEnter] = useState(false);
  // 학습 화면에 처음 들어왔을 때: 자판이 아래에서 올라온다 (첫 문제가 준비된 순간부터 0.5초 동안만 클래스를 건다)
  const [firstIn, setFirstIn] = useState(false);
  const firstDone = useRef(false);
  useEffect(() => {
    if (phase === 'loading' || firstDone.current) return;
    firstDone.current = true;
    setFirstIn(true);
    const id = window.setTimeout(() => setFirstIn(false), 520);
    return () => window.clearTimeout(id);
  }, [phase]);
  const [panelLeaving, setPanelLeaving] = useState(false);
  /** 다음 문제: 이전 카드가 왼쪽으로 빠지는 0.3초 동안 같이 그린다 */
  const [exiting, setExiting] = useState<{ key: number; item: Answered } | null>(null);
  /** 정답마다 익룡이 한 번 날아간다 */
  const [flights, setFlights] = useState(0);
  /** 말풍선 옆 '^' 추가 동작 시트 */
  const [moreOpen, setMoreOpen] = useState(false);
  /** 시작할 때 진행 막대가 0에서 차오르도록 */
  const [barReady, setBarReady] = useState(false);
  const [sceneVariant] = useState(() => Math.floor(Math.random() * 3));
  const wordbook = useWordbook();
  const favorites = useLiveQuery(() => db.favorites.toCollection().primaryKeys(), []) as string[] | undefined;
  // 입력 말풍선: 사전(단어 팩)에 있는 단어면 밑줄 + 누르면 뜻 (말해보카)
  const dictWords = useLiveQuery(async () => new Map((await db.words.toArray()).map((w) => [w.word.toLowerCase(), w])), []);
  // 팩의 낱말끼리 서로 받아 주는 답(한쪽 문장에만 적힌 동의어 짝을 반대쪽에서도 받는다 — lib/synonyms.ts)
  const synIndex = useMemo(() => (dictWords ? buildSynIndex([...dictWords.values()]) : null), [dictWords]);
  // 입력 말풍선 밑줄: 사전에 있는 낱말이면 밑줄. 말해보카는 큰 사전이라 웬만한 낱말·알파벳 한 글자도 밑줄이 붙는다 → 우리는 단어 팩의 표제어·예문·등록 답에 나온 낱말 + 알파벳
  const knownTokens = useLiveQuery(async () => {
    const set = new Set<string>('abcdefghijklmnopqrstuvwxyz'.split(''));
    for (const w of await db.words.toArray()) {
      set.add(w.word.toLowerCase());
      for (const s of w.sentences) {
        const text = `${s.en} ${s.answer} ${(s.alts ?? []).map((a) => a.w).join(' ')}`.toLowerCase();
        for (const tok of text.match(/[a-z']+/g) ?? []) set.add(tok);
      }
    }
    return set;
  }, []);
  const [typedPop, setTypedPop] = useState(false);
  const tipSeen = useLiveQuery(async () => !!(await db.kv.get('typedTipSeen')), []);
  const [tipOpen, setTipOpen] = useState(true);
  const guard = useLeaveGuard(() => nav('/'));
  /** 하위 화면(사전 · 낱말 정보)에 가 있는 동안은 숨은 채 남아 있다 (lib/screenActive.ts) */
  const active = useScreenActive();
  /** 머리줄 동그라미: 오늘의 연속 학습을 달성하기 전에는 트로피, 달성하면 불꽃 */
  const streakDone = useStreakDone();
  // 말해보카: 학습 화면에서는 상태바까지 하늘색 (다이노 테마), 하늘 테마는 연한 파랑
  // 학습 화면의 상태바는 하늘색. 설정 오버레이가 덮고 있는 동안은 앱 기본색으로
  useStatusBarColor(showSettings ? null : settings?.studyTheme === 'sky' ? '#96cbf5' : '#bce4e0', false);
  // 내비게이션 바: 자판이 떠 있으면 자판 배경(#2b2c2b), 정답 패널이면 패널 배경(#252627) — 화면 맨 아래까지 같은 색으로 이어진다
  useNavBarColor(phase === 'question' || phase === 'answered' ? ((phase === 'answered' && panelReady) || (phase === 'question' && inputMode === 'voice') ? '#252627' : '#2b2c2b') : null);

  const settingsRef = useRef<Settings | null>(null);
  settingsRef.current = settings ?? null;
  const pickerRef = useRef<StudyPicker | ListPicker | null>(null);
  const testRef = useRef<LevelTest | null>(null);
  const started = useRef(false);
  /** 카드 끌기 (말해보카: 카드가 손가락을 따라 움직이고, 옆 카드가 같이 딸려 들어온다) */
  const drag = useRef<{ x0: number; y0: number; dx: number; side: 'prev' | 'next' | null; decided: boolean } | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const settling = useRef(false);
  const pendingSettle = useRef<number | null>(null);
  const [peek, setPeek] = useState<'prev' | 'next' | null>(null);
  /** 끌어서 넘긴 직후의 카드는 들어오는 애니메이션 없이 제자리에 있어야 한다 */
  const [still, setStill] = useState(false);
  /** 끌어서 넘겼을 때는 자판·패널 전환을 기다림 없이 바로 */
  const [noDelay, setNoDelay] = useState(false);
  /** 정답 직후 미리 골라 둔 다음 문제 */
  const [upcoming, setUpcoming] = useState<{ q: Question | null; msg?: string; testDone?: boolean } | null>(null);
  const upcomingRef = useRef<typeof upcoming>(null);
  upcomingRef.current = upcoming;
  const prefetching = useRef<Promise<void> | null>(null);
  const lastPanelItem = useRef<Answered | null>(null);
  const finalizing = useRef(false);
  /** '학습 완료'를 눌러 나가는 중 (두 번 눌리지 않게) */
  const leaving = useRef(false);
  /**
   * 늦게 도착하는 것들(음성 인식 결과 · 타이머)이 '지금' 상태를 보도록 ref 로도 들고 있는다.
   * 예전에는 듣기를 시작할 때의 live 를 9초 뒤에 그대로 써서, 그 사이 누른 힌트가 사라지거나 지난 카드가 채점됐다.
   */
  const liveRef = useRef<Live | null>(null);
  liveRef.current = live;
  const phaseRef = useRef<Phase>('loading');
  phaseRef.current = phase;
  const answeredRef = useRef<Answered | null>(null);
  answeredRef.current = answered;
  const putLive = (l: Live) => {
    liveRef.current = l;
    setLive(l);
  };
  /** 카드 번호 (cardKey 와 같은 값, 바로 읽을 수 있게) */
  const cardSeq = useRef(0);
  /** 이번 카드가 목표를 채운 마지막 카드인가 ('학습 완료') · 다음 문제로 넘어가는 중인가 */
  const finishRef = useRef(false);
  const nexting = useRef(false);
  const advanceRef = useRef<((src: 'tap' | 'key' | 'auto') => void) | null>(null);
  const hfIo = useRef<HfIo | null>(null);
  const hfRef = useRef<HandsFreeRunner | null>(null);
  /** 말해보기의 번호: 듣기를 시작하기 전의 짧은 기다림 중에 멈춤 · 다음 문제 · 화면 떠남이 오면 시작하지 않는다 */
  const sayTok = useRef(0);
  const inputModeRef = useRef(inputMode);
  inputModeRef.current = inputMode;
  if (!hfRef.current) {
    hfRef.current = createHandsFreeRunner({
      engine: getSpeechEngine,
      now: () => Date.now(),
      setTimer: (fn, ms) => window.setTimeout(fn, ms),
      clearTimer: (h) => window.clearTimeout(h as number),
      io: () => hfIo.current as HfIo,
      // 개발 서버에서만: 듣기의 시작 · 끝을 window.__hfLog 에 남긴다 (기기에서 실제 인식기의 움직임을 볼 때)
      log: import.meta.env.DEV
        ? (m) => {
            const w = window as unknown as { __hfLog?: string[] };
            (w.__hfLog ??= []).push(`${(performance.now() / 1000).toFixed(2)} ${m}`);
          }
        : undefined,
    });
  }
  const hfr = hfRef.current;
  // 화면을 떠나면(뒤로 · 사전 · 단어 정보 · 학습 완료) 듣기 · 읽기를 멈춘다. 앱이 뒤로 가거나 화면이 꺼질 때도.
  useEffect(() => {
    const un = bindLifecycle(hfr.send);
    // 새로 만든 실행기인데 화면은 이미 카드가 떠 있다(개발 서버에서 코드를 고쳐 화면만 다시 그려진 경우) → 지금 상태를 알려 준다
    if (cardSeq.current > 0 && hfr.state().card === 0) {
      hfr.send({ t: 'MODE', voice: inputModeRef.current === 'voice' });
      if (phaseRef.current === 'question') hfr.send({ t: 'CARD', card: cardSeq.current });
    }
    return () => {
      un();
      hfr.dispose();
      // 치운 실행기는 다시 쓸 수 없다 → 화면이 살아 있으면(Fast Refresh) 다음에 새로 만든다
      if (hfRef.current === hfr) hfRef.current = null;
      sayTok.current += 1;
      cancelListening();
      stopSpeaking();
      keepScreenOn(false);
    };
  }, [hfr]);

  /** 자판 → 정답 패널: 패널이 올라와 자판을 덮는 0.24초 동안만 자판을 남겨 두고, 말풍선이 자리 잡을 때까지(0.103 + 0.362초) 'enter' */
  const toPanel = () => {
    setKbLeaving(true);
    setPanelEnter(true);
    window.setTimeout(() => setKbLeaving(false), 250);
    window.setTimeout(() => setPanelEnter(false), 480);
  };
  const showToast = (msg: string) => {
    // 같은 문구를 다시 띄워도 애니메이션이 처음부터 돌도록 한 번 비운다. 2.63초 뒤 사라진다 (말해보카 실측)
    setToast(null);
    window.setTimeout(() => setToast(msg), 0);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2650);
  };

  const present = (q: Question, keepStill = false) => {
    finalizing.current = false;
    putLive(freshLive(q));
    setAnswered(null);
    answeredRef.current = null;
    setOverlay(null);
    setSayResult(null);
    setSaidNothing(false);
    setExSeen(false);
    setHeard(null);
    setFlash(null);
    setLevelHelp(false);
    const card = ++cardSeq.current;
    setCardKey(card);
    setHistIdx(null);
    setSlideBack(false);
    setStill(keepStill);
    setSpeaking(false);
    setPeek(null);
    setUpcoming(null);
    upcomingRef.current = null;
    prefetching.current = null;
    setPanelReady(false);
    setRevealDue(false);
    setMoreOpen(false);
    setInfoOpen(false);
    setSkipAsk(false);
    setPhase('question');
    phaseRef.current = 'question';
    // 지난 카드의 듣기를 버리고, 음성 모드면 이 카드의 듣기를 시작한다
    hfRef.current?.send({ t: 'CARD', card });
  };

  const finishTest = useCallback(async (t: LevelTest) => {
    const lvl = t.finalLevel();
    await saveSettings({ level: lvl });
    await db.kv.put({ key: 'levelTestDate', value: studyDateOf() });
    const hist = ((await db.kv.get('vocabHistory'))?.value as { date: string; level: number; vocab: number }[] | undefined) ?? [];
    await db.kv.put({ key: 'vocabHistory', value: [...hist, { date: studyDateOf(), level: lvl, vocab: estimateVocab(lvl, await comprehension()) }] });
    setTestLevel(lvl);
    setPhase('testResult');
  }, []);

  const loadNext = useCallback(async () => {
    if (mode === 'test') {
      const t = testRef.current;
      if (!t) return;
      if (t.done) return finishTest(t);
      const q = await t.pick();
      if (!q) return finishTest(t);
      present(q);
      return;
    }
    cardsSeen.current += 1;
    const due = deferred.current.find((d) => d.after <= cardsSeen.current);
    if (due) {
      deferred.current = deferred.current.filter((d) => d !== due);
      present(due.q);
      return;
    }
    const q = (await pickerRef.current?.next()) ?? deferred.current.shift()?.q ?? null;
    if (!q) {
      setPhase('empty');
      return;
    }
    present(q);
  }, [mode, finishTest]);

  /**
   * 정답 직후 다음 문제를 미리 고른다 (말해보카: 정답 화면에서 카드를 왼쪽으로 끌면 다음 카드가 이미 딸려 들어온다).
   * 레벨 조정 → 미뤄 둔 카드 → 출제기 순서는 '다음 문제'를 눌렀을 때와 같다.
   */
  const prefetchNext = useCallback((): Promise<void> => {
    // 기다리던 쪽이 바로 읽을 수 있게 ref 에도 적는다 (다시 그리기 전에 읽으면 비어 있어 '다음 문제'가 헛돌았다)
    const putUpcoming = (u: NonNullable<typeof upcoming>) => {
      upcomingRef.current = u;
      setUpcoming(u);
    };
    const run = async () => {
      if (mode === 'test') {
        const t = testRef.current;
        if (!t) return;
        const q = t.done ? null : await t.pick();
        putUpcoming(q ? { q } : { q: null, testDone: true });
        return;
      }
      let msg: string | undefined;
      if (mode === 'study') {
        const { message, level } = await maybeAdjustLevel();
        msg = message ?? undefined;
        pickerRef.current?.setLevel(level);
      }
      cardsSeen.current += 1;
      const due = deferred.current.find((d) => d.after <= cardsSeen.current);
      if (due) {
        deferred.current = deferred.current.filter((d) => d !== due);
        putUpcoming({ q: due.q, msg });
        return;
      }
      const q = (await pickerRef.current?.next()) ?? deferred.current.shift()?.q ?? null;
      putUpcoming({ q, msg });
    };
    const p = run().catch((e) => console.error('prefetch failed', e));
    prefetching.current = p;
    return p;
  }, [mode]);

  useEffect(() => {
    if (!settings || started.current) return;
    started.current = true;
    (async () => {
      if ((await db.words.count()) === 0) {
        setPhase('nowords');
        return;
      }
      // 음성 모드로 시작: 인식기가 있고 마이크 권한이 있을 때만
      const voice = settings.inputMode === 'voice' && canRecognize() && (await hfr.permit());
      setInputModeRaw(voice ? 'voice' : 'keyboard');
      hfr.send({ t: 'MODE', voice });
      const solved0 = daySolved(await db.daily.get(studyDateOf()));
      setTodayTotal(solved0);
      setStartTotal(solved0);
      if (mode === 'test') {
        const t = new LevelTest();
        await t.init();
        testRef.current = t;
      } else {
        const p = listIds ? new ListPicker(listIds) : new StudyPicker(settings.level ?? 10, settings.newWordDifficulty, settings.reviewRatio);
        await p.init();
        pickerRef.current = p;
      }
      await loadNext();
    })().catch(console.error);
  }, [settings, mode, loadNext]);

  const sentenceOf = (q: Question) => q.word.sentences[q.sentenceIdx];

  /** 문장을 읽어 준다. 어떻게 끝났는지(다 읽음 · 끊김 · 실패 · 소리 없음)를 알려 준다 — 핸즈프리는 다 읽은 뒤에 다음 문제로 넘어간다 */
  const speakSentence = (q: Question, slow?: boolean): Promise<SpeakEnd> => {
    const s = sentenceOf(q);
    // 읽는 동안 '다시 듣기' 스피커의 호가 차례로 켜진다 (말해보카). 끝났다는 신호가 안 오는 기기는 speakAsync 가 글 길이로 어림해 끝낸다
    const id = ++speakSeq.current;
    setSpeaking(true);
    return speakAsync(fullSentence(s.en, s.answer), slow ?? settingsRef.current?.speechRate === 'slow').done.then((end) => {
      // 그 사이 다른 읽기가 시작됐으면 그쪽이 끝날 때 끈다
      if (speakSeq.current === id) setSpeaking(false);
      return end;
    });
  };

  const finalize = useCallback(
    async (l: Live, m: 'keyboard' | 'voice') => {
      const s = settingsRef.current;
      if (!s || finalizing.current) return;
      finalizing.current = true;
      const card = cardSeq.current;
      let shown = false;
      try {
        const now = new Date();
        const outcome: Outcome = {
          firstTry: l.wrongAttempts === 0 && !l.showedAnswer,
          hints: l.hints,
          showedAnswer: l.showedAnswer,
          wrongAttempts: l.wrongAttempts,
          elapsedMs: Date.now() - l.startedAt,
        };
        const base = l.q.card ?? newCardRow(l.q.word.id, now);
        const { row, grade, known } = applyReview(base, outcome, now);
        const clean = outcome.firstTry && outcome.hints === 0;
        const date = studyDateOf(now);

        // 말해보카는 마지막 글자를 누른 바로 그 프레임에 칸이 초록이 되고 위 숫자가 오른다 → 화면 상태를 먼저 바꾸고 저장은 뒤에 한다
        const counts = !outcome.showedAnswer && outcome.hints === 0;
        pickerRef.current?.noteAnswered(l.q.word.id);
        if (testRef.current) {
          testRef.current.record(clean);
          setTestAsked(testRef.current.asked);
        }
        if (counts) setTodayTotal((t) => t + 1);
        putLive({ ...l, feedback: null, typoLive: false });
        const item: Answered = { q: l.q, outcome, known, due: row.due, wrongs: l.wrongs };
        setAnswered(item);
        answeredRef.current = item;
        setHistory((h) => [...h.slice(-19), item]);
        setFlash({ kind: 'correct', key: Date.now() });
        sfx('correct');
        setPhase('answered');
        phaseRef.current = 'answered';
        shown = true;
        // 듣던 것을 끊는다 (자판으로 풀었어도 — 음성 모드로 바꿔도 이 카드는 더 듣지 않는다)
        hfRef.current?.send({ t: 'ACCEPTED', card });
        // 익룡은 정답 0.6초 뒤 진행 막대 아래로 (말해보카)
        window.setTimeout(() => setFlights((f) => f + 1), 600);

        const { total, metNow } = await db.transaction('rw', db.cards, db.reviews, db.daily, async () => {
          await db.cards.put(row);
          await db.reviews.add({
            wordId: l.q.word.id,
            ts: now.getTime(),
            studyDate: date,
            rating: grade,
            firstTry: outcome.firstTry,
            hints: outcome.hints,
            showedAnswer: outcome.showedAnswer,
            wrongAttempts: outcome.wrongAttempts,
            mode: m,
            elapsedMs: outcome.elapsedMs,
            isNew: l.q.isNew,
            isTest: mode === 'test',
            sentenceIdx: l.q.sentenceIdx,
            wrongs: l.wrongs,
          });
          const d = (await db.daily.get(date)) ?? { date, total: 0, newWords: 0, reviews: 0, correct: 0, timeMs: 0, rvCorrect: 0 };
          if (d.solved == null) d.solved = d.total;
          const before = d.solved;
          d.total += 1;
          // 말해보카: 힌트 보기·정답 보기를 쓴 카드는 상단 카운트가 오르지 않는다 (오답 뒤 정답은 오른다)
          if (counts) d.solved += 1;
          if (l.q.isNew) d.newWords += 1;
          else d.reviews += 1;
          if (known) d.knownNew = (d.knownNew ?? 0) + 1;
          if (clean) d.correct += 1;
          // 정답률은 복습 문제로만 낸다(말해보카). 이 수를 세기 전의 줄은 그대로 둔다
          if (clean && !l.q.isNew && d.rvCorrect != null) d.rvCorrect += 1;
          d.timeMs += Math.min(outcome.elapsedMs, 5 * 60_000);
          d.goal = s.dailyGoal;
          await db.daily.put(d);
          return { total: d.solved, metNow: before < s.dailyGoal && d.solved >= s.dailyGoal };
        });
        void computeStreak().then(grantRepairPen).catch(() => undefined);
        setTodayTotal(total);
        // 다음 문제를 미리 골라 둔다 (정답 화면에서 카드를 왼쪽으로 끌면 다음 카드가 바로 따라 들어온다 — 말해보카)
        if (finalizing.current && !prefetching.current) void prefetchNext();
        // 말해보카 실측(2026-11-13): 목표를 채워도 창은 뜨지 않는다. '다음 문제' 단추가 초록 '학습 완료' 로 바뀔 뿐이다
        if (metNow && mode === 'study') {
          void pushInbox('🏆 오늘 목표 달성!', '하루 목표를 채웠어요. 추가 학습으로 더 나아가 보세요.', '/');
        }
      } catch (err) {
        // 채점·저장 중 예외가 나도 화면이 그대로 멈추지 않게: 잠금을 풀고 알린다 (2026-11-11: 들여온 단어 카드에서 FSRS 예외로 멈춘 적 있음)
        finalizing.current = false;
        console.error('finalize failed', err);
        setToast(m === 'voice' ? '채점 중 문제가 생겼어요. 다시 말해 보세요.' : '채점 중 문제가 생겼어요. 확인을 한 번 더 눌러 주세요.');
        window.setTimeout(() => setToast(null), 2650);
        // 정답 화면으로 넘어가기 전에 실패했으면 다시 듣는다
        if (!shown) hfRef.current?.send({ t: 'FINALIZE_FAILED', card });
      }
    },
    [mode, prefetchNext],
  );

  // 정답을 다 입력하면 바로 채점 (말해보카처럼 확인을 누르지 않아도 됨)
  useEffect(() => {
    if (phase !== 'question' || !live || !settings?.autoCheck || finalizing.current) return;
    const s = sentenceOf(live.q);
    if (live.input && normalize(live.input) === normalize(s.answer)) void finalize(live, 'keyboard');
  }, [live, phase, settings?.autoCheck, finalize]);

  const editInput = (fn: (cur: string) => string) => {
    if (phase !== 'question') return;
    setLive((l) => {
      if (!l) return l;
      const max = sentenceOf(l.q).answer.length + 16;
      let next = fn(l.input).slice(0, max);
      // 여러 단어 정답에서 이미 맞아 잠긴 앞 단어들도 지워지지 않는다 (말해보카)
      const aw = answerWords(sentenceOf(l.q).answer);
      if (aw.length > 1) {
        const cur = l.input.replace(/^\s+/, '').split(' ');
        let lockedWords = '';
        for (let k = 0; k < aw.length - 1 && k < cur.length - 1; k++) {
          if (cur[k].toLowerCase() === aw[k].toLowerCase()) lockedWords += cur[k] + ' ';
          else break;
        }
        if (lockedWords && !next.startsWith(lockedWords)) next = lockedWords + next.slice(lockedWords.length);
      }
      // 정답이 여러 단어면, 한 단어가 맞는 순간 다음 칸으로 자동 이동 (말해보카)
      const words = answerWords(sentenceOf(l.q).answer);
      if (words.length > 1 && next.length > l.input.length && !next.endsWith(' ')) {
        const parts = next.replace(/^\s+/, '').split(' ');
        const idx = parts.length - 1;
        if (idx < words.length - 1 && parts[idx].toLowerCase() === words[idx].toLowerCase()) next += ' ';
      }
      // 오타 말풍선은 고치는 동안 실시간으로 바뀐다 (말해보카: 글자 수 차이 갱신, 3글자를 넘으면 그대로, 다 지우면 사라짐)
      let feedback = next === l.input ? l.feedback : null;
      let typoLive = l.typoLive;
      if (l.typoLive && next !== l.input) {
        // 그 칸을 다 지우면 말풍선이 사라지고, 3글자 넘게 달라지면 마지막 내용이 남는다
        const t = typoOf(next, sentenceOf(l.q).answer);
        if (!next.trim() || !t) {
          typoLive = false;
          feedback = null;
        } else {
          feedback = t.distance <= 3 ? { tone: 'info', msg: `정답과 ${t.distance}글자 달라요.`, mask: t.mask } : l.feedback;
        }
      }
      return { ...l, input: next, feedback, typoLive };
    });
  };

  /** 다음 글자가 대문자여야 하면 자판도 대문자 (문장 첫머리, 정답 보기 중 다음 글자가 대문자일 때) */
  const capNext = (() => {
    if (!live) return false;
    const s = sentenceOf(live.q);
    if (live.showedAnswer) {
      const nextCh = s.answer[live.input.length] ?? '';
      return nextCh !== nextCh.toLowerCase();
    }
    const before = s.en.split('___')[0].trimEnd();
    const atStart = before === '' || /[.?!]$/.test(before);
    // 말해보카: 문장 첫머리이거나 정답이 대문자로 시작(고유명사·제목)하면 첫 글자는 대문자 자판
    const capAnswer = /^[A-Z]/.test(s.answer);
    return (atStart || capAnswer) && live.input === '';
  })();
  const typeChar = (c: string) => editInput((cur) => cur + c);
  /** 말해보카: 스페이스는 제출. 정답이 여러 단어면 다음 칸으로 */
  const space = () => {
    if (!live) return;
    const need = answerWords(sentenceOf(live.q).answer).length;
    const have = live.input.trim().split(/\s+/).filter(Boolean).length;
    if (need > 1 && have < need && live.input) {
      // 여러 낱말 답: 낱말 사이의 띄어쓰기. 맞게 친 낱말은 저절로 다음 칸으로 넘어가 있으므로(입력 끝이 이미 빈칸)
      // 그때 누른 띄어쓰기는 실제 앱처럼 아무 일도 하지 않는다 (2026-11-13 같은 입력으로 녹화 대조: 실제 앱은 무시, 예전 구현은 오답 반응)
      if (!live.input.endsWith(' ')) editInput((cur) => cur + ' ');
      return;
    }
    submit();
  };
  const backspace = () => editInput((cur) => cur.slice(0, -1));

  const markWrong = (
    l: Live,
    w: string,
    tone: Tone,
    msg: string,
    penalize: boolean,
    showPill = true,
    mask?: { text: string; bad: boolean }[],
    opts: { typo?: boolean; bonus?: boolean } = {},
  ) => {
    putLive({
      ...l,
      feedback: showPill ? { tone, msg, mask } : null,
      typoLive: !!opts.typo,
      bonusReady: opts.bonus ? true : l.bonusReady,
      wrongAttempts: l.wrongAttempts + (penalize ? 1 : 0),
      wrongs: [...l.wrongs, { w, tone, m: msg }],
    });
    // 말해보카 실측(2026-11-10): 오타를 포함한 모든 오답에서 '!' 도장이 찍히고 카드가 1초 붉어진다
    setFlash({ kind: 'wrong', key: Date.now() });
    sfx('wrong');
  };

  const submit = () => {
    const live = liveRef.current;
    if (!live || phaseRef.current !== 'question') return;
    if (!live.input.trim()) {
      // 말해보카 실측(2026-11-11): 아무것도 안 치고 확인·띄어쓰기를 눌러도 느낌표 도장이 찍히고 카드가 붉어진다. 오답으로 세지는 않는다(그 뒤에도 미루기 가능)
      setFlash({ kind: 'wrong', key: Date.now() });
      sfx('wrong');
      return;
    }
    const s = sentenceOf(live.q);
    let e = evaluate(live.input, s, live.q.word.word);
    if (e.kind === 'correct') {
      void finalize(live, 'keyboard');
      return;
    }
    // 등록되지 않은 답이라도 팩에서 짝으로 묶인 말이면 '맞는 다른 답'(초록 말풍선 · 감점 없음)으로 본다
    if ((e.kind === 'wrong' || e.kind === 'typo') && synIndex) {
      const alt = impliedAlt(live.input, live.q.word.id, s, synIndex);
      if (alt) e = { kind: 'alt', alt };
    }
    const fb = feedbackFor(e);
    // 말풍선은 등록된 답(정답·비슷·오답 설명)과 오타(칸 단위, 길이에 따라 1~3글자)에만 뜬다. 기본형(relocate↔relocating)이나 다른 단어는 말풍선 없음.
    // 맞는 다른 답(초록 말풍선)을 내면 힌트 버튼이 '보너스 힌트'로 바뀐다
    const showPill = e.kind === 'alt' || e.kind === 'typo';
    markWrong(live, live.input.trim(), fb.tone, fb.msg, !fb.bonus, showPill, fb.mask, { typo: e.kind === 'typo', bonus: e.kind === 'alt' && e.alt.t === 'ok' });
  };

  const hint = () => {
    // 늦게 불려도(말로 "yes") 지금의 카드 상태에 적용되게 ref 에서 읽는다
    const live = liveRef.current;
    if (!live || phaseRef.current !== 'question' || live.showedAnswer) return;
    const answer = sentenceOf(live.q).answer;
    if (live.bonusReady) {
      // 보너스 힌트: 지금까지 보여 준 것보다 한 글자 더 (힌트 전이면 1글자, 힌트 2글자 뒤면 3글자). 쓰고 나면 버튼은 원래 단계로
      const n = live.revealed + 1;
      const pre = revealPrefix(answer, n);
      putLive({ ...live, hints: live.hints + 1, revealed: n, hintText: pre, bonusReady: false, input: pre, feedback: null, typoLive: false });
    } else if (!live.hintUsed) {
      // 힌트 보기: 두 글자 더 (보너스 1글자 뒤면 3글자). 치던 글자는 힌트 글자로 바뀌고, 힌트 글자도 지울 수 있다(다 지우면 칸에 주황 고스트로 남음)
      const n = live.revealed + 2;
      const pre = revealPrefix(answer, n);
      putLive({ ...live, hints: live.hints + 1, hintUsed: true, revealed: n, hintText: pre, input: pre, feedback: null, typoLive: false });
    } else {
      // 정답 보기: 입력이 비워지고 캐럿이 칸 맨 앞으로, 정답 전체가 비친다(힌트 글자 초록 + 나머지 주황). 처음부터 다시 쳐야 한다
      putLive({ ...live, showedAnswer: true, input: '', feedback: null, typoLive: false });
    }
  };

  /** 음성 모드의 힌트 단추: 듣기가 멈추고 '듣지 못했어요' 안내가 뜬 뒤 힌트가 나온다 (실제 앱 2026-12-07 — 핸즈프리 중이면 핸즈프리도 꺼진다) */
  const voiceHint = () => {
    hfr.send({ t: 'TOOL' });
    hint();
  };

  /**
   * 컨트롤러가 화면에 시키는 일. 렌더할 때마다 새로 만들어 ref 에 넣는다(늘 지금의 함수 · 상태를 쓴다).
   * judge: 들은 말을 지금 카드에 채점한다 — 카드가 바뀌었거나 이미 풀었으면 버린다('stale').
   */
  hfIo.current = {
    judge: (alts, card) => {
      const l = liveRef.current;
      if (card !== cardSeq.current || phaseRef.current !== 'question' || !l || finalizing.current) return 'stale';
      const s = sentenceOf(l.q);
      const v = judgeVoice(alts, s.answer, l.q.word.word);
      if (v.kind === 'noise') return 'noise';
      if (v.kind === 'hint') {
        // 말해보카 핸즈프리: "yes"라고 말하면 힌트 (→ 한 번 더 말하면 정답 보기)
        setHeard(null);
        hint();
        return 'hint';
      }
      setHeard(v.heard);
      if (v.kind === 'correct') {
        void finalize(l, 'voice');
        return 'correct';
      }
      // 한두 낱말의 답 시도만 오답으로 센다. 길게 들린 주변 말소리는 말풍선에 보여 주기만 한다
      if (v.penalize) markWrong(l, v.heard, 'red', `'${v.heard}'(이)라고 들렸어요. 다시 말해 보세요.`, true);
      return 'wrong';
    },
    speak: () => {
      const a = answeredRef.current;
      return a ? speakSentence(a.q) : Promise.resolve<SpeakEnd>('skipped');
    },
    stopSpeak: stopSpeaking,
    advance: (card) => {
      if (card === cardSeq.current) advanceRef.current?.('auto');
    },
    wait: () => settingsRef.current?.handsFreeWait ?? 'short',
    onUi: setHf,
    onOff: (reason, code) => {
      if (reason === 'error' && code === 'next') showToast('다음 문제를 불러오지 못했어요.');
    },
    screen: keepScreenOn,
  };

  const favNotes = useFavNotes();
  const past = phase === 'answered' ? history.slice(0, -1) : history;
  const hist = histIdx != null ? (past[histIdx] ?? null) : null;
  const shown: Answered | null = hist ?? (phase === 'answered' ? answered : null);
  /** 오답 말풍선 ♥ 용: 지금 카드의 마지막 등록 오답 */
  const lastWrong = !hist && live && live.wrongs.length ? live.wrongs[live.wrongs.length - 1] : null;

  const sayIt = async () => {
    const target = shown;
    if (!target || saying) return;
    setOverlay(null);
    setSayResult(null);
    setSaidNothing(false);
    setSaying(true);
    const card = cardSeq.current;
    const tok = ++sayTok.current;
    try {
      // 읽어 주던 문장을 멈추고, 그 소리가 마이크에 들어가지 않게 잠깐 기다렸다가 듣는다
      stopSpeaking();
      await getSpeechEngine().whenQuiet(200, 1500);
      // 기다리는 사이 멈춤 단추 · 다음 문제 · 화면 떠남이 있었으면 마이크를 켜지 않는다
      if (tok !== sayTok.current || card !== cardSeq.current) return;
      const alts = await recognizeOnce();
      // 듣는 사이 다음 카드로 넘어갔으면 버린다
      if (card !== cardSeq.current) return;
      const s = sentenceOf(target.q);
      const full = fullSentence(s.en, s.answer);
      let best = 0;
      let bestText = alts[0] ?? '';
      for (const a of alts) {
        const r = speechMatchRate(a, full);
        if (r > best) {
          best = r;
          bestText = a;
        }
      }
      const pct = Math.round(best * 100);
      const lv = settingsRef.current?.speechLevel ?? 'loose';
      const [pPerfect, pGreat, pGood] = lv === 'strict' ? [0.98, 0.9, 0.75] : lv === 'normal' ? [0.95, 0.8, 0.6] : [0.9, 0.7, 0.5];
      const label = best >= pPerfect ? 'Perfect!' : best >= pGreat ? 'Great!' : best >= pGood ? 'Good!' : 'Nice try!';
      setSayResult({ tone: best >= 0.8 ? 'green' : best >= 0.6 ? 'yellow' : 'red', msg: `${label} ${pct}% 일치 · '${bestText}'` });
      void markPronunciation(target.q.word.id, best >= pGood);
    } catch (e) {
      // 정지 버튼(□)으로 멈춘 경우는 결과 없이 조용히 돌아간다.
      // 아무 말도 못 들은 경우(약 9.6초 뒤)도 실제 앱은 알림 없이 도구줄로 돌아가고, 정답 말풍선만 사라진다 (2026-11-13 녹화)
      if (card !== cardSeq.current) return;
      if (e instanceof Error && e.message === 'no-speech') setSaidNothing(true);
      else if (!(e instanceof Error && e.message === 'aborted')) setSayResult({ tone: 'red', msg: voiceErrorMessage(e) });
    } finally {
      setSaying(false);
    }
  };

  /**
   * 다음 문제로. fromDrag: 카드를 끌어서 넘긴 경우(이미 옆으로 나가 있으므로 나가는 카드 애니메이션을 만들지 않는다).
   * 말해보카 실측(2026-11-11, 60fps): 버튼으로 넘기면 이전 카드는 왼쪽으로 빠지고 새 카드가 오른쪽에서 들어오며(0.3초 + 살짝 넘쳤다 돌아옴),
   * 0.17초 뒤 자판이 올라와 패널을 덮는다(0.12초).
   */
  const next = useCallback(
    async (fromDrag = false) => {
      // 두 군데서(자동 넘김 + 손으로 누름) 같이 불려도 한 번만 넘어간다
      if (phase !== 'answered' || phaseRef.current !== 'answered' || nexting.current) return;
      nexting.current = true;
      const card = cardSeq.current;
      // 끝날 때까지 잠가 둔다 (레벨 테스트의 마지막 문제에서 두 번 눌리면 결과가 두 번 저장되던 틈 포함)
      try {
        stopSpeaking();
        // 말해보기로 듣던 중(또는 듣기를 시작하려던 참)이면 그만둔다
        sayTok.current += 1;
        cancelListening();
        setMoreOpen(false);
        setOverlay(null);
        if (prefetching.current) await prefetching.current;
        if (!upcomingRef.current) await prefetchNext();
        // 그래도 없으면(고르다 오류) 한 번 더
        if (!upcomingRef.current) await prefetchNext();
        // 기다리는 사이 다른 경로로 이미 넘어갔으면 그만
        if (card !== cardSeq.current) return;
        const up = upcomingRef.current;
        if (!up) {
          showToast('다음 문제를 불러오지 못했어요.');
          hfRef.current?.send({ t: 'HANDS_OFF', reason: 'error' });
          return;
        }
        // 더 낼 문제가 없으면 핸즈프리도 여기서 끝난다
        if (up.testDone || !up.q) hfRef.current?.send({ t: 'HANDS_OFF', reason: 'end' });
        if (answered && !fromDrag) {
          const snap = { key: cardKey, item: answered };
          setExiting(snap);
          window.setTimeout(() => setExiting((e) => (e?.key === snap.key ? null : e)), 300);
        }
        setNoDelay(fromDrag);
        setPanelLeaving(true);
        window.setTimeout(() => setPanelLeaving(false), 300);
        if (up.msg) showToast(up.msg);
        if (up.testDone) {
          setUpcoming(null);
          upcomingRef.current = null;
          if (testRef.current) await finishTest(testRef.current);
          return;
        }
        if (!up.q) {
          setUpcoming(null);
          upcomingRef.current = null;
          setPhase('empty');
          phaseRef.current = 'empty';
          return;
        }
        present(up.q, fromDrag);
      } finally {
        nexting.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phase, answered, cardKey, prefetchNext, finishTest],
  );

  const addFavorite = async () => {
    if (!shown) return;
    const key = `${shown.q.word.id}#${shown.q.sentenceIdx}`;
    if (favorites?.includes(key)) await db.favorites.delete(key);
    else await db.favorites.put({ key, wordId: shown.q.word.id, sentenceIdx: shown.q.sentenceIdx, ts: Date.now() });
  };
  const toggleFavorite = async () => {
    if (!shown) return;
    // 처음 누를 때는 말해보카처럼 활용 Tip 2장을 보여준다
    if (!(await db.kv.get('favTipShown'))) {
      setFavTip(1);
      return;
    }
    await addFavorite();
  };

  // 말해보카 실측(2026-11-11, 60fps): 정답 0.4초 뒤 배지가 바뀌고 ♥ 등장, 0.8초 뒤 패널이 올라와 자판을 덮고(0.1초) 그때 문장을 읽어 준다
  useEffect(() => {
    if (phase !== 'answered') {
      setPanelReady(false);
      setRevealDue(false);
      return;
    }
    const t1 = window.setTimeout(() => setRevealDue(true), 300);
    const t2 = window.setTimeout(() => {
      setPanelReady(true);
      toPanel();
      const a = answeredRef.current;
      if (hfr.isOn()) {
        // 핸즈프리: 문장을 읽어 준 뒤(또는 '음성 건너뛰기'면 곧바로) 저절로 다음 문제로 넘어간다 — 이때는 핸즈프리의 설정만 따른다.
        // 목표를 채운 마지막 카드('학습 완료')에서는 넘어가지 않고 핸즈프리가 끝난다 (실제 앱: 다음 학습으로 저절로 이어지지 않는다)
        if (!finishRef.current) {
          hfr.send({ t: 'PANEL_READY', card: cardSeq.current, audio: settingsRef.current?.handsFreeAudio === 'skip' ? 'skip' : 'play' });
          return;
        }
        hfr.send({ t: 'HANDS_OFF', reason: 'end' });
      }
      if (settingsRef.current?.autoSpeak && a) void speakSentence(a.q);
    }, 700);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, cardKey]);

  // 글자를 칠 때마다 입력 말풍선이 4.45/1080 만큼 튀어 올랐다 돌아온다 (실제 1.2.441 녹화 ans1: 글자가 바뀐 프레임에는 제자리, 다음 프레임에 −3.6 → −4.45,
  // 0.085초까지 머물다 0.115초에 제자리. 손가락을 누르고 있는 시간과는 상관없다 — adb 의 한 프레임짜리 탭에서도 같다)
  const typedBubble = useRef<HTMLButtonElement>(null);
  const typedText = live?.input ?? '';
  useLayoutEffect(() => {
    const el = typedBubble.current;
    if (!el || !typedText || !el.animate) return;
    el.animate(
      [
        { transform: 'translateY(0)', easing: 'cubic-bezier(0, 0, 0.2, 1)' },
        { transform: 'translateY(-1.483px)', offset: 0.34, easing: 'linear' },
        { transform: 'translateY(-1.483px)', offset: 0.72, easing: 'cubic-bezier(0.42, 0, 1, 1)' },
        { transform: 'translateY(0)' },
      ],
      { duration: 117 },
    );
  }, [typedText]);

  // 넘긴 뒤: 새 카드가 4.7px 넘친 자리에서 잠깐 머물다 제자리로 돌아온다
  useLayoutEffect(() => {
    const ov = pendingSettle.current;
    if (ov == null) return;
    pendingSettle.current = null;
    const el = trackRef.current;
    if (!el) {
      settling.current = false;
      return;
    }
    el.getAnimations?.().forEach((a) => a.cancel());
    el.style.transform = '';
    const anim = el.animate?.(
      [
        { transform: `translateX(${ov}px)`, offset: 0 },
        { transform: `translateX(${ov}px)`, offset: 0.4, easing: 'ease-in-out' },
        { transform: 'translateX(0)', offset: 1 },
      ],
      { duration: 200 },
    );
    if (anim) anim.onfinish = () => (settling.current = false);
    settling.current = !!anim;
  }, [histIdx, cardKey]);

  // 건너뛰기 확인 막대는 3초 뒤 저절로 닫힌다 (말해보카 실측)
  useEffect(() => {
    if (!skipAsk) return;
    const t = window.setTimeout(() => setSkipAsk(false), 3000);
    return () => window.clearTimeout(t);
  }, [skipAsk]);

  useEffect(() => {
    const t = window.setTimeout(() => setBarReady(true), 60);
    return () => window.clearTimeout(t);
  }, []);

  // 음성 모드에서 문제가 나오면 바로 듣기 시작하는 일은 컨트롤러가 한다(present → CARD). 실제 앱은 음성 막대가 올라오는 동안 이미 '듣고 있어요' 상태다.
  // 덮는 창(설정 · 나가기 확인 · 이전 카드 보기 …)이 떠 있는 동안에는 듣지 않는다: 한 번 듣기는 닫힌 뒤 다시 듣고, 핸즈프리는 꺼진다
  // '편집' 시트(moreOpen)는 정답 패널이 보일 때만 뜬다 — 이전 카드에서 열어 둔 채 문제로 돌아오면 값만 남아 있으므로 보이는 때만 친다
  const hfBlocked = !active || showSettings || guard.asking || histIdx != null || levelHelp || infoOpen || skipAsk || favTip > 0 || (moreOpen && phase === 'answered') || overlay != null;
  useEffect(() => {
    hfr.send({ t: 'BLOCK', on: hfBlocked });
  }, [hfBlocked, hfr]);

  // 실제 키보드(블루투스/PC)도 지원
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || showSettings || !active) return;
      if (phase === 'question' && inputMode === 'voice') {
        if (e.key === '1') voiceHint();
        else if (e.key === '0') setInputMode('keyboard');
        else if (e.key === 'Enter') hfr.send({ t: 'MIC_TAP' });
        else if (e.key === 'h' || e.key === 'H') void hfr.toggle();
        return;
      }
      if (phase === 'answered') {
        if (e.key === 'Enter') {
          e.preventDefault();
          hfr.send({ t: 'TOUCH' });
          // 단추를 누른 것과 같은 길로 (이전 카드 보기 · 학습 완료 포함)
          advanceRef.current?.('key');
        }
        return;
      }
      if (phase !== 'question' || inputMode !== 'keyboard') return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === ' ') {
        e.preventDefault();
        space();
      } else if (/^[a-zA-Z'-]$/.test(e.key)) {
        e.preventDefault();
        typeChar(capNext ? e.key.toUpperCase() : e.key);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  if (!settings || phase === 'loading') {
    // 준비하는 동안은 글자 없이 학습 화면의 하늘색만 (실제 앱은 준비가 끝난 뒤 한 번에 학습 화면으로 바뀐다)
    return <div className={`quiz-screen vocab-quiz quiz-loading theme-${settings?.studyTheme ?? 'dino'}`} aria-busy="true" />;
  }

  if (phase === 'nowords') {
    return (
      <div className="quiz-screen center col gap">
        <Mascot size={110} />
        <p className="quiz-msg">단어 데이터가 아직 없어요.</p>
        <button
          className="btn primary"
          onClick={() =>
            syncContent()
              .then(() => window.location.reload())
              .catch(() => alert('받기에 실패했어요. 연결을 확인해 주세요.'))
          }
        >
          단어 데이터 받기
        </button>
        <button className="btn ghost-light" onClick={() => nav('/')}>
          홈으로
        </button>
      </div>
    );
  }

  if (phase === 'empty' && listIds) {
    return (
      <div className="quiz-screen center col gap">
        <Mascot size={110} mood="cheer" />
        <p className="quiz-msg">히스토리 학습을 마쳤어요</p>
        <p className="muted-light small">고른 단어 {listIds.length}개를 모두 풀었어요.</p>
        <button className="btn primary" onClick={() => nav(-1)}>
          돌아가기
        </button>
      </div>
    );
  }
  if (phase === 'empty') {
    return (
      <div className="quiz-screen center col gap">
        <Mascot size={110} />
        <p className="quiz-msg">지금 풀 문제가 없어요</p>
        <p className="muted-light small">복습할 단어가 아직 때가 안 됐고, 지금 레벨 근처의 새 단어도 다 학습했어요. 새 단어 팩이 추가되면 이어서 학습할 수 있어요.</p>
        <button className="btn primary" onClick={() => nav('/')}>
          홈으로
        </button>
      </div>
    );
  }

  if (phase === 'testResult') {
    return (
      <div className="result-screen">
        <Mascot size={130} mood="cheer" />
        <p className="result-sub">레벨 테스트 완료!</p>
        <p className="result-level">레벨 {testLevel}</p>
        <p className="result-desc">이 레벨 근처의 단어부터 오늘의 어휘를 시작해요. 학습 결과에 따라 레벨은 자동으로 조정되고, 설정에서 직접 바꿀 수도 있어요.</p>
        <button className="btn primary big" onClick={() => nav('/', { replace: true })}>
          학습 시작하기
        </button>
      </div>
    );
  }

  if (!live) return null;
  const q = hist ? hist.q : live.q;
  const sentence = sentenceOf(q);
  const goal = settings.dailyGoal;
  const total = mode === 'test' ? LEVEL_TEST_QUESTIONS : Math.max(goal, extraTarget);
  const count = mode === 'test' ? testAsked : todayTotal;
  /** 이번 학습의 목표(하루 목표 또는 시작 창에서 고른 추가 목표)를 채웠는가. 낱말 목록 학습(ids)이나 목표를 이미 넘긴 채 들어온 학습에는 끝이 없다 */
  const reachedTarget = mode === 'study' && !listIds && todayTotal >= total && (extraTarget > 0 || (startTotal != null && startTotal < total));
  const fill = Math.min(1, count / total);
  const isAnswered = shown;
  // 말해보카 실측(2026-11-10): 오른쪽으로 밀면 이전(푼) 카드, 왼쪽으로 밀면 이 문제 미루기.
  // 새 단어는 미룰 수 없고(토스트), 힌트·오답 뒤에도 안 된다(토스트). 깨끗한 복습 카드는 풍경 위에 확인 막대가 3초 동안 뜬다
  const askSkip = () => {
    if (!live || phase !== 'question' || mode === 'test') return;
    if (live.q.isNew) {
      showToast('새로 배우는 단어는 미룰 수 없습니다.');
      return;
    }
    if (live.hints > 0 || live.showedAnswer || live.wrongs.length > 0) {
      showToast('이 문제는 더 이상 미룰 수 없습니다.');
      return;
    }
    setSkipAsk(true);
  };
  const doSkip = () => {
    if (!live) return;
    setSkipAsk(false);
    deferred.current.push({ q: live.q, after: cardsSeen.current + 3 });
    void loadNext();
  };
  // ----- 카드 끌기 (말해보카 실측 2026-11-11, 손가락을 단계별로 멈춰 가며 측정) -----
  // 이전 카드는 딱 한 장만 볼 수 있다. 카드 간격(피치) 394px. 카드가 움직이는 거리 = 394 × (1 − (1 − 끈 거리/350)³).
  // 18px 넘게 끌고 놓으면 넘어가고(남은 거리에 따라 0.1~0.3초, 4.7px 넘쳤다 0.2초에 걸쳐 돌아옴), 그보다 짧으면 바로 제자리.
  // 넘길 카드가 없는 방향으로는 카드가 따라오지 않는다 (문제 카드를 왼쪽으로 끌면 놓을 때 미루기 확인/안내만 뜬다).
  const PITCH = 394;
  const REACH = 355;
  const FLIP = 18;
  const OVER = 4.667;
  const prevItem = past.length ? past[past.length - 1] : null;
  const canPrev = histIdx == null && !!prevItem && (phase === 'question' || phase === 'answered');
  const canNext = histIdx != null || (phase === 'answered' && panelReady && !finish0() && !!upcoming?.q);
  function finish0() {
    return reachedTarget && histIdx == null;
  }
  const offsetFor = (dx: number) => {
    const t = Math.min(Math.abs(dx), REACH) / REACH;
    return Math.sign(dx) * PITCH * (1 - Math.pow(1 - t, 3));
  };
  const setTrack = (x: number) => {
    if (trackRef.current) trackRef.current.style.transform = x ? `translateX(${x}px)` : '';
  };
  const commitFlip = (side: 'prev' | 'next', from: number) => {
    const el = trackRef.current;
    const dir = side === 'prev' ? 1 : -1;
    const apply = () => {
      pendingSettle.current = dir * OVER;
      const wasHist = histIdx != null;
      if (side === 'prev') {
        // 문제를 풀던 중이면 자판 → 패널
        if (phase === 'question') toPanel();
        setOverlay(null);
        setMoreOpen(false);
        setHistIdx(past.length - 1);
        setStill(true);
        setPeek(null);
      } else if (wasHist) {
        if (phase === 'question') {
          setNoDelay(true);
          setPanelLeaving(true);
          window.setTimeout(() => setPanelLeaving(false), 300);
        }
        setOverlay(null);
        setMoreOpen(false);
        setHistIdx(null);
        setStill(true);
        setPeek(null);
      } else {
        void next(true);
      }
      // 상태가 바뀌지 않아 마무리 효과가 돌지 않는 경우에도 끌기가 잠기지 않게
      window.setTimeout(() => {
        if (pendingSettle.current == null) return;
        pendingSettle.current = null;
        settling.current = false;
        el?.getAnimations?.().forEach((a) => a.cancel());
        setTrack(0);
        setPeek(null);
      }, 700);
    };
    if (!el || typeof el.animate !== 'function') {
      apply();
      return;
    }
    settling.current = true;
    const target = dir * (PITCH + OVER);
    const remaining = Math.abs(dir * PITCH - from);
    const anim = el.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${target}px)` }], {
      duration: 100 + 0.52 * remaining,
      easing: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
      fill: 'forwards',
    });
    anim.onfinish = apply;
    anim.oncancel = () => {
      settling.current = false;
    };
  };
  /** 손가락이 처음 가로로 움직였을 때 어느 쪽 카드를 딸려 오게 할지 정한다 */
  const decideSide = (dx: number): 'prev' | 'next' | null => (dx > 0 ? (canPrev ? 'prev' : null) : dx < 0 ? (canNext ? 'next' : null) : null);
  const onDragStart = (e: RTouchEvent) => {
    if (settling.current || e.touches.length !== 1) {
      drag.current = null;
      return;
    }
    drag.current = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, dx: 0, side: null, decided: false };
  };
  const onDragMove = (e: RTouchEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.touches[0].clientX - d.x0;
    const dy = e.touches[0].clientY - d.y0;
    d.dx = dx;
    if (!d.decided) {
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
      d.decided = true;
      // 세로로 움직이기 시작했으면(예문 카드 스크롤 등) 끌기가 아니다
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        return;
      }
      d.side = decideSide(dx);
      if (d.side) setPeek(d.side);
      // 카드를 손으로 넘기기 시작하면 핸즈프리는 꺼진다
      hfr.send({ t: 'TOUCH' });
    }
    if (!d.side) return;
    const ok = d.side === 'prev' ? dx > 0 : dx < 0;
    setTrack(ok ? offsetFor(dx) : 0);
  };
  const onDragEnd = (e: RTouchEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const dx = e.changedTouches[0].clientX - d.x0;
    let side = d.side;
    // 움직임 이벤트 없이 끝난 경우(아주 빠른 밀기)에도 방향을 정한다
    if (!d.decided && Math.abs(dx) >= FLIP) side = decideSide(dx);
    if (side) {
      const ok = side === 'prev' ? dx >= FLIP : dx <= -FLIP;
      if (ok) {
        if (!peek) setPeek(side);
        const from = d.side ? offsetFor(dx) : 0;
        // 옆 카드가 그려진 다음 프레임에 움직이기 시작한다
        if (d.side) commitFlip(side, from);
        else window.setTimeout(() => commitFlip(side as 'prev' | 'next', 0), 34);
      } else {
        setTrack(0);
        setPeek(null);
      }
      return;
    }
    if (dx <= -FLIP && histIdx == null) {
      if (phase === 'question') askSkip();
      else if (phase === 'answered' && panelReady && !finish0()) void next();
    }
  };

  const favKey = `${q.word.id}#${q.sentenceIdx}`;

  // 배지: New / N일 전 / 재도전(틀렸다가 다시 나온 단어) → 정답 0.55초 뒤 'N 뒤 복습' (말해보카)
  const questionBadge = (qq: Question): CardBadge =>
    !qq.isNew && qq.card?.state === State.Relearning ? { kind: 'retry' } : !qq.isNew && qq.card?.last_review ? { kind: 'ago', text: formatAgo(qq.card.last_review) } : { kind: 'new' };
  const badge: CardBadge = isAnswered && (hist || revealDue) ? { kind: 'due', text: `${formatAfter(isAnswered.due)} 복습` } : questionBadge(q);
  /** 옆에서 딸려 들어오는 카드(끌기 중): 이미 푼 카드 */
  const answeredCard = (it: Answered) => (
    <QuizCard
      word={it.q.word}
      sentence={sentenceOf(it.q)}
      state="answered"
      input={sentenceOf(it.q).answer}
      showedAnswer={false}
      showCaret={false}
      blankMatchesLength={settings.blankMatchesLength}
      flash={null}
      feedback={null}
      badge={{ kind: 'due', text: `${formatAfter(it.due)} 복습` }}
      heart
      favorite={favorites?.includes(`${it.q.word.id}#${it.q.sentenceIdx}`) ?? false}
      onToggleFavorite={() => undefined}
      onLevelHelp={() => undefined}
    />
  );
  /** 옆에서 딸려 들어오는 카드(끌기 중): 아직 안 푼 문제 (풀던 문제로 돌아갈 때는 입력한 글자까지 그대로) */
  const questionCard = (qq: Question, lv: Live | null) => (
    <QuizCard
      word={qq.word}
      sentence={sentenceOf(qq)}
      state="question"
      input={lv?.input ?? ''}
      showedAnswer={lv?.showedAnswer ?? false}
      hintText={lv?.hintText ?? ''}
      showCaret={inputMode === 'keyboard'}
      blankMatchesLength={settings.blankMatchesLength}
      flash={null}
      feedback={lv?.feedback ?? null}
      badge={questionBadge(qq)}
      heart={false}
      favorite={false}
      onToggleFavorite={() => undefined}
      onLevelHelp={() => undefined}
    />
  );
  const peekCard =
    peek === 'prev' && prevItem
      ? answeredCard(prevItem)
      : peek === 'next'
        ? histIdx != null
          ? phase === 'answered' && answered
            ? answeredCard(answered)
            : live
              ? questionCard(live.q, live)
              : null
          : upcoming?.q
            ? questionCard(upcoming.q, null)
            : null
        : null;

  const feedback = isAnswered ? sayResult : live.feedback;

  // 말해보카: '다른 예문'·'오답 노트'는 퀴즈 카드 자리에 다른 카드가 대신 나온다 (빅데이터 예문 카드)
  let infoCard: ReactNode = null;
  if (isAnswered && overlay === 'examples') {
    const w = isAnswered.q.word;
    const others = w.sentences.map((s, i) => ({ s, i })).filter(({ i }) => i !== isAnswered.q.sentenceIdx);
    const female = settings.voiceGender === 'female';
    infoCard = (
      <InfoCard
        icon={<QBookOutline />}
        title="다른 예문"
        right={
          <button className="info-card-ctl" onClick={() => void saveSettings({ voiceGender: female ? 'male' : 'female' })}>
            <QSwap />
            <span>{female ? '여자 음성' : '남자 음성'}</span>
          </button>
        }
      >
        {others.length === 0 && <p className="overlay-empty">예문을 준비중입니다.</p>}
        {others.map(({ s, i }) => (
          <div key={i} className="ex-item big">
            {/* 실제 앱(ref/flip/p_other.png): 영어(낱말 판) · 뜻(왼쪽) · 출처(작은 회색, 오른쪽) · 가는 선 · 스피커. 출처는 어휘 카드의 출처 줄과 같은 글 */}
            <ExSentence sentence={s} />
            <p className="ex-ko">
              <KoText text={s.ko.split('**').join('')} />
            </p>
            <p className="ex-src">준영보카 레벨 {w.level} 단어장</p>
            <button className="ex-play" onClick={() => speak(fullSentence(s.en, s.answer), settings.speechRate === 'slow')} aria-label="듣기">
              <QSpeakAi />
            </button>
          </div>
        ))}
      </InfoCard>
    );
  }
  // 오답 노트 (말해보카 실측 2026-11-10): 카드를 대신하지 않고 카드 아래쪽에 겹쳐 뜬다. 그 문장에 등록된 답(정답/비슷/오답)과 설명 목록, 항목마다 ♥
  const notes = sentence.alts ?? [];
  const notePanel =
    isAnswered && overlay === 'wrongs' ? (
      <div className="note-panel">
        {notes.length === 0 && <p className="note-empty">이 문장에는 오답 노트가 없어요.</p>}
        {notes.map((a, i) => {
          const tone: Tone = a.t === 'ok' ? 'green' : a.t === 'near' ? 'yellow' : 'red';
          const fav = favNotes?.some((n) => n.key === favNoteKey(q.word.id, q.sentenceIdx, a.w)) ?? false;
          return (
            <div key={i} className="note-item">
              <div className="note-head">
                <span className={`note-chip ${a.t}`}>{a.t === 'ok' ? '정답' : a.t === 'near' ? '비슷' : '오답'}</span>
                <b lang="en">{a.w}</b>
                <button className={`note-heart ${fav ? 'on' : ''}`} onClick={() => void toggleFavNote({ wordId: q.word.id, sentenceIdx: q.sentenceIdx, w: a.w, tone, m: a.m })} aria-label="좋아하는 오답노트">
                  <Icon name="heartFill" size={20} />
                </button>
              </div>
              <p>
                <KoText text={a.m} />
              </p>
            </div>
          );
        })}
      </div>
    ) : null;

  const showPanel = !!isAnswered && (panelReady || !!hist);
  /** 목표를 채운 마지막 카드: '다음 문제' 대신 초록 '학습 완료' (말해보카) */
  const finish = reachedTarget && !hist;
  finishRef.current = finish;
  /**
   * 다음으로: 단추('tap') · Enter 키('key') · 핸즈프리의 자동 넘김('auto')이 같은 길을 쓴다.
   * 자동 넘김은 '다음 문제'만 한다 — 이전 카드를 보고 있거나 '학습 완료' 차례면 넘기지 않고 핸즈프리가 끝난다.
   */
  advanceRef.current = (src) => {
    if (src === 'auto') {
      if (hist || finish) hfr.send({ t: 'HANDS_OFF', reason: 'end' });
      else void next();
      return;
    }
    if (hist) {
      setPeek('next');
      window.setTimeout(() => commitFlip('next', 0), 34);
    } else if (finish) {
      // 그날 처음 연속 학습을 달성했다면 "N 연속 학습!" 이 학습 화면 위에 뜨고, 닫힌 뒤에 홈으로 (말해보카 2026-11-28)
      if (leaving.current) return;
      leaving.current = true;
      stopSpeaking();
      sayTok.current += 1;
      cancelListening();
      hfr.send({ t: 'HANDS_OFF', reason: 'end' });
      void finishWithStreakPop().then(() => nav('/'));
    } else void next();
  };
  // 힌트 버튼 (말해보카 실측 2026-11-10): 힌트 보기(?) → 정답 보기(✓). 맞는 다른 답(초록 말풍선)을 내면 잠깐 '보너스 힌트'(상자)가 되고, 쓰면 원래 단계로 돌아간다
  const hintLabel = live.bonusReady ? '보너스 힌트' : !live.hintUsed ? '힌트 보기' : '정답 보기';
  const hintIcon = live.bonusReady ? <QBonus /> : !live.hintUsed ? <QHint /> : <QReveal />;
  const bubbleHit = dictWords?.get(sentence.answer.toLowerCase());
  const fullEn = fullSentence(sentence.en, sentence.answer);
  if (showPanel && isAnswered) lastPanelItem.current = isAnswered;
  const panelItem = showPanel ? isAnswered : panelLeaving ? exiting?.item ?? lastPanelItem.current : null;
  const inWordbook = wordbook?.includes(q.word.id) ?? false;
  // '편집' 시트의 줄들 (패널 도구줄에 이미 있는 다른 예문·오답 노트·말해보기·단어 정보는 넣지 않는다 — 말해보카도 도구줄 위에 다른 동작들만 쌓인다)
  const female = settings.voiceGender === 'female';
  const moreRows: MoreAction[][] = isAnswered
    ? [
        [
          { key: 'due', icon: 'sliders', label: '복습 주기', onClick: () => { setMoreOpen(false); setInfoOpen(true); } },
          { key: 'voice', icon: 'voices', label: '다른 성별 음성', onClick: () => void saveSettings({ voiceGender: female ? 'male' : 'female' }).then(() => speakSentence(q)) },
        ],
        [
          { key: 'dict', icon: 'search', label: '사전 검색', onClick: () => nav(`/dict?q=${encodeURIComponent(q.word.word)}`) },
          { key: 'wb', icon: 'star', label: '내 단어장', active: inWordbook, onClick: () => void toggleWordbook(q.word.id).then((on) => showToast(on ? '내 단어장에 담았어요.' : '내 단어장에서 뺐어요.')) },
          { key: 'word', icon: 'headphones', label: '단어 듣기', onClick: () => speak(q.word.word) },
          { key: 'x05', icon: 'play', label: 'x0.5 듣기', onClick: () => speak(fullEn, false, 0.5) },
          { key: 'x08', icon: 'play', label: 'x0.8 듣기', onClick: () => speak(fullEn, false, 0.8) },
        ],
      ]
    : [];

  return (
    <div
      className={`quiz-screen vocab-quiz theme-${settings.studyTheme}${isAnswered ? ' answered' : ''}${notePanel ? ' notes-open' : ''}${infoCard ? ' examples-open' : ''}`}
      // 핸즈프리 중에 단추를 누르면 핸즈프리가 꺼지고 그 동작을 한다 (실제 앱 2026-12-07: 힌트 보기를 누르면 알약이 사라지고 힌트가 뜬다). 손 단추 자신은 뺀다
      onPointerDownCapture={(e) => {
        if (!hfr.isOn()) return;
        const el = e.target as HTMLElement | null;
        if (el?.closest?.('button, a, input, label, .dict-pop') && !el.closest('[data-hf-keep]')) hfr.send({ t: 'TOUCH' });
      }}
    >
      {settings.studyTheme === 'sky' ? (
        <Backdrop theme="sky" />
      ) : (
        <>
          {/* 물속: 풍경의 물가 아래와 자판·패널 뒤에 깔려 있다 (풍경 그림은 물가 아래가 뚫려 있으므로 물속을 먼저 그린다) */}
          <div className="sea-layer" aria-hidden="true">
            <SeaScene />
          </div>
          <div className="scene-layer dino-bg" aria-hidden="true">
            <DinoScene variant={sceneVariant} />
          </div>
        </>
      )}
      {/* '다른 예문' 이 열린 동안 카드 둘레가 어두워진다 (실제 앱 — styles/quiz.css 의 .ex-dim) */}
      {infoCard && <div className="ex-dim" aria-hidden="true" />}
      <header className="quiz-top">
        {guard.modal}
        <button className="qt-btn qt-back" onClick={mode === 'test' ? () => nav('/') : guard.leave} aria-label="나가기">
          <QBack />
        </button>
        {/* 말해보카 실측: 채움 끝 x = 82 + 210 × (푼 수 / 목표) (화면 폭 360 기준), 그 오른쪽에 작은 공룡 */}
        <div className={`quiz-progress${count === 0 ? ' zero' : ''}`} style={{ '--f': barReady ? fill : 0 } as CSSProperties}>
          <div className="progress-track">
            <div className="progress-fill" />
            <span className="progress-head" aria-hidden="true">
              <QHead />
            </span>
          </div>
          <span className={`trophy-badge ${count >= total ? 'gold' : ''}`}>
            {streakDone ? <QStreak /> : <QTrophy />}
          </span>
          <span className="progress-label">
            {count}/{total}
          </span>
        </div>
        <button className="qt-btn qt-gear" onClick={() => setShowSettings(true)} aria-label="설정">
          <QGear />
        </button>
      </header>
      {mode === 'test' && <p className="test-caption">레벨 테스트 · 모르면 힌트나 정답 보기를 눌러도 괜찮아요</p>}
      {toast && <div className="toast">{toast}</div>}

      <main className="quiz-stage">
        <div className="sky-row">
          <Pterodactyls flights={flights} />
        </div>
        <div className="card-row">
          <div className="card-stage" onTouchStart={onDragStart} onTouchMove={onDragMove} onTouchEnd={onDragEnd} onTouchCancel={onDragEnd}>
           <div className="card-track" ref={trackRef}>
            {peek && peekCard && (
              <div className={`card-slide peek ${peek}`} aria-hidden="true">
                {peekCard}
              </div>
            )}
            {exiting && (
              <div className="card-slide exit" key={`x${exiting.key}`} aria-hidden="true">
                <QuizCard
                  word={exiting.item.q.word}
                  sentence={sentenceOf(exiting.item.q)}
                  state="answered"
                  input={sentenceOf(exiting.item.q).answer}
                  showedAnswer={false}
                  showCaret={false}
                  blankMatchesLength={settings.blankMatchesLength}
                  flash={null}
                  feedback={null}
                  badge={{ kind: 'due', text: `${formatAfter(exiting.item.due)} 복습` }}
                  heart
                  favorite={favorites?.includes(`${exiting.item.q.word.id}#${exiting.item.q.sentenceIdx}`) ?? false}
                  onToggleFavorite={() => undefined}
                  onLevelHelp={() => undefined}
                />
              </div>
            )}
            <div className={`card-slide ${slideBack ? 'back' : ''} ${still ? 'still' : ''}`} key={hist ? `h${histIdx}` : cardKey}>
              <div className="card-rel">
                {infoCard ?? (
                  <QuizCard
                    word={q.word}
                    sentence={sentence}
                    state={isAnswered ? 'answered' : 'question'}
                    input={hist ? sentence.answer : live.input}
                    showedAnswer={hist ? false : live.showedAnswer}
                    hintText={hist ? '' : live.hintText}
                    showCaret={inputMode === 'keyboard' && phase === 'question' && !hist}
                    blankMatchesLength={settings.blankMatchesLength}
                    flash={flash}
                    feedback={feedback}
                    noteFavorite={!!lastWrong && (favNotes?.some((n) => n.key === favNoteKey(q.word.id, q.sentenceIdx, lastWrong.w)) ?? false)}
                    onFavoriteNote={lastWrong ? () => void toggleFavNote({ wordId: q.word.id, sentenceIdx: q.sentenceIdx, w: lastWrong.w, tone: lastWrong.tone, m: lastWrong.m }) : undefined}
                    badge={badge}
                    heart={!!isAnswered && (!!hist || revealDue)}
                    favorite={favorites?.includes(favKey) ?? false}
                    onToggleFavorite={() => void toggleFavorite()}
                    onLevelHelp={() => setLevelHelp((v) => !v)}
                    onBadgeHelp={() => setInfoOpen(true)}
                  />
                )}
                {notePanel}
                {inputMode === 'voice' && !hist && (phase === 'question' || hf.pill === 'next') && (
                  // 핸즈프리 단추 (말해보카: 카드 오른쪽 아래 밖, 지름 34.67 어두운 동그라미에 '손 + 빗금'(손대지 않음) 그림, 위에 'H' 키캡)
                  //   2026-11-29 실측: 고리 반지름 14.5 · 굵기 2.3(#3c3e41), 빗금은 가운데를 지나는 39도 선, 손은 캡처에서 딴 윤곽
                  // 켜면(2026-12-07 실측) 같은 높이에 알약(x 45.33~314.67 · 높이 32.67 · #252627)이 되고 그림이 보라로 켜진다:
                  //   문제 단계 "힌트를 보고 싶다면 yes라고 말해보세요." / 정답 뒤 "자동으로 다음 화면으로 넘어가요."
                  <button
                    className={`hands-btn${hf.hands ? ' on' : ''}`}
                    data-hf-keep
                    // 손 단추를 눌러도 키캡(Enter · 1 · 0)은 그대로 남는다 (실제 앱 2026-12-07)
                    onClick={() => void hfr.toggle()}
                    aria-label={hf.hands ? '핸즈프리 끄기' : '핸즈프리 켜기'}
                    aria-pressed={hf.hands}
                  >
                    {vzKeys && !hf.hands && <span className="vz-key">H</span>}
                    {hf.hands ? (
                      <>
                        <svg className="hf-ic" width="23.667" height="23.667" viewBox="0 0 34.667 34.667" aria-hidden="true">
                          <circle cx="17.333" cy="17.333" r="14.500" fill="none" stroke="#4a475f" strokeWidth="2.300" />
                          <path d="M6.064 8.208L28.602 26.458" fill="none" stroke="#4a475f" strokeWidth="2.300" />
                          <path d={VOICE_HAND_D} transform="translate(1.333 1.933) scale(0.33333)" fill="#9e92e2" />
                        </svg>
                        <span className="hf-text">
                          {hf.pill === 'next' ? (
                            '자동으로 다음 화면으로 넘어가요.'
                          ) : (
                            // 실제 앱은 이 줄의 'yes' 도 한글 UI 글꼴로 그린다(lang="en" 을 붙이면 Roboto 가 되어 뒤의 글자가 2px 왼쪽으로 당겨진다)
                            '힌트를 보고 싶다면 yes라고 말해보세요.'
                          )}
                        </span>
                      </>
                    ) : (
                      <svg width="34.667" height="34.667" viewBox="0 0 34.667 34.667" aria-hidden="true">
                        <circle cx="17.333" cy="17.333" r="17.333" fill="#252627" />
                        <circle cx="17.333" cy="17.333" r="14.500" fill="none" stroke="#3c3e41" strokeWidth="2.300" />
                        <path d="M6.064 8.208L28.602 26.458" fill="none" stroke="#3c3e41" strokeWidth="2.300" />
                        <path d={VOICE_HAND_D} transform="translate(1.333 1.933) scale(0.33333)" fill="#70777c" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
           </div>
          </div>
        </div>
        <div className="scene-row" />
      </main>

      <div className={`quiz-bottom${noDelay ? ' nodelay' : ''}${firstIn ? ' first' : ''}${modeSwitched ? ' switched' : ''}`}>
        {skipAsk && (
          <div className="skip-bar">
            <p>
              이 문제는 건너뛰었다가
              <br />
              잠시 후, 다시 도전할까요?
            </p>
            <button className="skip-no" onClick={() => setSkipAsk(false)} aria-label="아니요">
              <Icon name="close" size={14} />
            </button>
            <button className="skip-yes" onClick={doSkip} aria-label="건너뛰기">
              <Icon name="check" size={16} />
            </button>
          </div>
        )}
        {panelItem && (
          <AfterPanel
            className={!showPanel && panelLeaving ? 'leave' : panelEnter ? 'enter' : ''}
            answer={sentenceOf(panelItem.q).answer}
            answerIsWord
            flatBubble={panelItem.outcome.showedAnswer}
            speaking={speaking && showPanel}
            onBubble={() => bubbleHit && setTypedPop((v) => !v)}
            bubbleExtra={
              typedPop && bubbleHit ? <DictPop word={bubbleHit} onClose={() => setTypedPop(false)} onSearch={() => nav(`/dict?q=${encodeURIComponent(bubbleHit.word)}`)} /> : undefined
            }
            wrongCount={(sentenceOf(panelItem.q).alts ?? []).length}
            listening={saying && showPanel}
            hideBubble={saidNothing || exSeen}
            onStopListening={() => {
              sayTok.current += 1;
              cancelListening('tap');
            }}
            examplesOpen={overlay === 'examples'}
            wrongsOpen={overlay === 'wrongs'}
            onExamples={() => {
              setMoreOpen(false);
              setExSeen(true);
              setOverlay((o) => (o === 'examples' ? null : 'examples'));
            }}
            onWrongs={() => {
              setMoreOpen(false);
              setOverlay((o) => (o === 'wrongs' ? null : 'wrongs'));
            }}
            onSay={() => void sayIt()}
            onInfo={() => nav(`/words/${encodeURIComponent(q.word.id)}`)}
            onWordbook={() => void toggleWordbook(q.word.id).then((on) => showToast(on ? '내 단어장에 담았어요.' : '내 단어장에서 뺐어요.'))}
            inWordbook={inWordbook}
            onSlow={() => void speakSentence(q, true)}
            onReplay={() => void speakSentence(q)}
            onNext={() => advanceRef.current?.('tap')}
            finish={finish}
            onMore={() => setMoreOpen((v) => !v)}
            moreOpen={moreOpen && showPanel}
            moreRows={moreRows}
          />
        )}
        {(!showPanel || kbLeaving) && inputMode === 'keyboard' && (
          <div className={`quiz-input ${kbLeaving ? 'leave' : panelLeaving ? 'enter' : ''}`}>
            <div className="toolbar">
              <button className="tool-btn" onClick={hint} disabled={live.showedAnswer}>
                {cardKey === 1 && <span className="kbd-hint tl">1</span>}
                {hintIcon}
                <span>{hintLabel}</span>
              </button>
              <div className="toolbar-center">
                {live.input &&
                  (() => {
                    // 말해보카 실측(2026-11-11, 60fps): 정답 보기를 누르면 입력이 비워지면서 말풍선도 바로 사라진다
                    const text = live.input;
                    const hit = dictWords?.get(text.trim().toLowerCase());
                    return (
                      <>
                        {hit && tipSeen === false && tipOpen && (
                          <span className="typed-tip">
                            눌러서 뜻을 확인해 보세요.
                            <button
                              onClick={() => {
                                setTipOpen(false);
                                void db.kv.put({ key: 'typedTipSeen', value: 1 });
                              }}
                              aria-label="닫기"
                            >
                              ×
                            </button>
                          </span>
                        )}
                        <button ref={typedBubble} className={`bubble${live.showedAnswer ? ' flat' : ''}`} lang="en" onClick={() => hit && setTypedPop((v) => !v)}>
                          {text.split(' ').map((tok, n) => (
                            <span key={n} className={knownTokens?.has(tok.toLowerCase()) ? 'u' : ''}>
                              {n > 0 ? ' ' : ''}
                              {tok}
                            </span>
                          ))}
                        </button>
                        {typedPop && hit && <DictPop word={hit} onClose={() => setTypedPop(false)} onSearch={() => nav(`/dict?q=${encodeURIComponent(hit.word)}`)} />}
                      </>
                    );
                  })()}
              </div>
              <button className="tool-btn" onClick={() => setInputMode('voice')} disabled={!canRecognize()}>
                {cardKey === 1 && <span className="kbd-hint tr">0</span>}
                <QMic />
                <span>음성 모드</span>
              </button>
            </div>
            <Keyboard onChar={typeChar} onBackspace={backspace} onSpace={space} onEnter={submit} shift={capNext} apostrophe={sentence.answer.includes("'")} />
          </div>
        )}
        {!showPanel && inputMode === 'voice' && (
          <div className="voice-zone">
            {/* 아래 막대: 가운데가 둥글게 파여 있고 그 안에 마이크 원이 들어앉는다 (플립 실측: 막대 높이 88.33, 파인 깊이 50.33) */}
            <svg className="vz-bar" viewBox="0 0 360 88.333" preserveAspectRatio="none" aria-hidden="true">
              <path d={VOICE_BAR_D} />
            </svg>
            <div className="voice-bubble-row">
              {hf.notice && hf.notice !== 'nospeech' ? (
                <span className="voice-error">{voiceErrorMessage(hf.notice.error)}</span>
              ) : heard || live.input ? (
                <span className="bubble link">{heard ?? live.input}</span>
              ) : (
                <span className="voice-hint" />
              )}
            </div>
            <VoiceMic
              listening={hf.listening}
              noSpeech={hf.notice === 'nospeech'}
              noSpeechKey={hf.noticeSeq}
              showKey={vzKeys}
              onStart={() => {
                setVzTouched(true);
                hfr.send({ t: 'MIC_TAP' });
              }}
              onStop={() => {
                setVzTouched(true);
                hfr.send({ t: 'MIC_TAP' });
              }}
            />
            <button className="vz-btn left" onClick={voiceHint} disabled={live.showedAnswer}>
              {vzKeys && <span className="vz-key">1</span>}
              {hintIcon}
              <span>{hintLabel}</span>
            </button>
            <button className="vz-btn right" onClick={() => setInputMode('keyboard')}>
              {vzKeys && <span className="vz-key">0</span>}
              <QKeyboard />
              <span>키보드 모드</span>
            </button>
          </div>
        )}
      </div>


      {favTip > 0 && (
        <FavTip
          page={favTip === 2 ? 2 : 1}
          onNext={() => setFavTip(2)}
          onNo={() => {
            void db.kv.put({ key: 'favTipShown', value: 1 });
            setFavTip(0);
          }}
          onYes={() => {
            void db.kv.put({ key: 'favTipShown', value: 1 }).then(addFavorite);
            setFavTip(0);
          }}
        />
      )}
      {showSettings && (
        <div className="vs-overlay">
          <VocabSettings s={settings} onBack={() => setShowSettings(false)} />
        </div>
      )}

      {levelHelp && <LevelHelp level={q.word.level} onClose={() => setLevelHelp(false)} />}
      {infoOpen && <StudyInfoSheet word={q.word} onClose={() => setInfoOpen(false)} />}
    </div>
  );
}

/** 보라 말풍선을 누르면 카드 아래에 뜨는 사전 검색 결과 패널 (말해보카 실측: 머리 알약 '사전 검색 결과' + 표제어·품사 칩·검색 아이콘 + 뜻, 아래 가운데 꼬리) */
function DictPop({ word, onClose, onSearch }: { word: StoredWord; onClose: () => void; onSearch: () => void }) {
  return (
    <div className="dict-pop" onClick={onClose}>
      <div className="dict-pop-head">사전 검색 결과예요</div>
      <div className="dict-pop-row">
        <b>{word.word}</b>
        <span className="dict-pop-pos">{POS_KO[word.pos]}</span>
        <button
          className="dict-pop-search"
          onClick={(e) => {
            e.stopPropagation();
            onSearch();
          }}
          aria-label="사전에서 찾기"
        >
          <Icon name="search" size={18} />
        </button>
      </div>
      <p>{word.meanings.join(', ')}</p>
    </div>
  );
}
