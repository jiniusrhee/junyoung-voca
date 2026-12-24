import { useLiveQuery } from 'dexie-react-hooks';
import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AfterPanel, { BigBook, type MoreAction, type PanelTool } from '../components/AfterPanel';
import { enPlainItems, EnPlate, enRuns, enTextItems, type EnItem, useEnWords, useEqWords, useExWords, useSegCeil } from '../components/EnWords';
import InfoCard from '../components/InfoCard';
import Keyboard from '../components/Keyboard';
import KoText from '../components/KoText';
import Mascot from '../components/Mascot';
import Pterodactyls from '../components/Pterodactyls';
import { KoSentence } from '../components/QuizCard';
import { CheckStamp, QBookOutline, QHeartEx, QHint, QKeyboard, QMic, QReveal, QSpeak, QTurtleSm } from '../components/QuizIcons';
import { VOICE_BAR_D } from '../components/voiceBarArt';
import VoiceMic from '../components/VoiceMic';
import { QuizScene, QuizTop } from '../components/QuizShell';
import { db } from '../db';
import { ExprPicker, bare, evalExpr, exprPrefix, shownWord, type ExprQuestion } from '../lib/expr';
import { cardId, dueBadge, modeSolved, modeToday, recordModeAnswer, toggleBookmark } from '../lib/modeStudy';
import { useScreenActive } from '../lib/screenActive';
import { saveSettings, useSettings } from '../lib/settings';
import { sfx } from '../lib/sfx';
import { canRecognize, heardNothing, recognizeOnce, speak, stopListeningByTap, stopSpeaking, voiceErrorMessage } from '../lib/speech';
import { finishWithStreakPop } from '../lib/streakPop';
import { shareText, useNavBarColor, useStatusBarColor } from '../lib/statusBar';
import { speechMatchRate } from '../lib/text';
import { formatAgo } from '../lib/time';
import type { ExprItem, ExprPattern, Tone, WrongNote } from '../types';

type Phase = 'loading' | 'question' | 'answered' | 'empty';
type Overlay = 'examples' | 'wrongs' | null;
type Flash = { kind: 'wrong' | 'correct'; key: number } | null;

const fillBlank = (en: string, answer: string) => en.replace('___', answer);

/** 화면에 그릴 카드 한 장 (지금 문제, 또는 '다음 문제'로 빠져나가는 중인 지난 문제) */
interface CardView {
  item: ExprItem;
  pattern: ExprPattern | undefined;
  input: string;
  /** 0: 길이 보기 전(빈칸이 한 덩어리) · 1: 낱말 수만큼의 칸 · 2: 힌트(첫 낱말 앞부분) · 3: 정답 보기(주황으로 비침) */
  step: number;
  answered: boolean;
  badge: { cls: string; text: string } | null;
  flash: Flash;
  pill: { tone: Tone; msg: string } | null;
  showKo: boolean;
  caret: boolean;
}

/**
 * 표현 학습 — 말해보카 플립 실측(2026-11-14)으로 어휘 퀴즈의 틀에 옮김 (머리줄 · 풍경 · 카드 · 자판 · 정답 패널).
 *
 * 카드: 꼬리표 자리에 카드 폭 전체의 띠(말풍선 그림 + 패턴의 뜻), 위 칸에 상대의 말(캐릭터 + 말풍선, 작은 단추로 영어 ↔ 한국어),
 *   아래 칸에 빈칸이 든 내 문장 + 그 뜻(패턴에 해당하는 곳은 초록).
 * 단계: 처음에는 빈칸이 한 덩어리(낱말 수를 모른다, 자판은 대문자, 정답에 ' 가 있으면 ' 키) → '길이 보기'(낱말 수만큼의 칸) →
 *   '힌트 보기'(첫 낱말 앞부분이 채워진다) → '정답 보기'(입력이 비워지고 정답이 주황으로 비친다).
 * 치는 대로 보라 말풍선에 보이고, 맞게 친 낱말의 칸은 초록. 아포스트로피는 치지 않아도 된다(thats → That's). 다 치면 저절로 채점.
 * 진행 수는 힌트 · 정답 보기를 쓰지 않은 문제만 오른다(길이 보기는 괜찮다).
 */
export default function ExprQuiz() {
  const settings = useSettings();
  const nav = useNavigate();
  /** 하위 화면(설정 · 사전)에 가 있는 동안은 숨은 채 남아 있다 (lib/screenActive.ts) */
  const active = useScreenActive();
  const [params] = useSearchParams();
  const [phase, setPhase] = useState<Phase>('loading');
  const [q, setQ] = useState<ExprQuestion | null>(null);
  const [input, setInput] = useState('');
  const [step, setStep] = useState(0);
  /** 힌트로 채워 준 첫 낱말 앞부분 (지워지지 않는다) */
  const [locked, setLocked] = useState('');
  const [wrong, setWrong] = useState(0);
  const [wrongs, setWrongs] = useState<WrongNote[]>([]);
  const [pill, setPill] = useState<{ tone: Tone; msg: string } | null>(null);
  const [showKo, setShowKo] = useState(false);
  const [count, setCount] = useState(0);
  const [startCount, setStartCount] = useState<number | null>(null);
  const [due, setDue] = useState<Date | null>(null);
  const [overlay, setOverlay] = useState<Overlay>(null);
  // 예문 카드를 한 번 열면 정답 말풍선은 그 카드에서 다시 나오지 않는다 (실제 앱 2026-12-24 r24_eq_q1_ex_closed)
  const [exSeen, setExSeen] = useState(false);
  const [voice, setVoiceRaw] = useState(false);
  const [modeSwitched, setModeSwitched] = useState(false);
  const [listening, setListening] = useState(false);
  const [noSpeech, setNoSpeech] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);
  const [cardKey, setCardKey] = useState(0);
  /** 실제 앱의 표현 퀴즈에는 단축키 키캡(1 · 0 · Enter)이 없다 — 자판 모드 · 음성 모드 모두 (2026-11-14 · 11-29 캡처) */
  const vzKeys = false;
  const [panelReady, setPanelReady] = useState(false);
  const [panelEnter, setPanelEnter] = useState(false);
  const [panelLeaving, setPanelLeaving] = useState(false);
  const [kbLeaving, setKbLeaving] = useState(false);
  const [revealDue, setRevealDue] = useState(false);
  const [exiting, setExiting] = useState<{ key: number; view: CardView } | null>(null);
  const [flights, setFlights] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [firstIn, setFirstIn] = useState(false);
  const pickerRef = useRef<ExprPicker | null>(null);
  const startedAt = useRef(Date.now());
  const started = useRef(false);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  /** 히스토리 학습: 목록의 문장만 순서대로 */
  const listIds = params.get('ids')?.split(',').filter(Boolean) ?? null;
  const extraTarget = Number(params.get('target')) || 0;
  const goal = listIds ? listIds.length : Math.max(settings?.exprGoal ?? 15, extraTarget);
  const pattern = useLiveQuery(async () => (q ? db.epatterns.get(q.item.pkey) : undefined), [q?.item.pkey]);
  const siblings = useLiveQuery(async () => (q ? (await db.eitems.where('pkey').equals(q.item.pkey).toArray()).filter((x) => x.id !== q.item.id) : []), [q?.item.id]);
  /** 좋아하는 문장(예문 카드의 ♥): 표현의 문장은 `expr:<문장 id>` 로 담는다 — '내가 좋아하는 문장' 목록에 같이 나온다 */
  const exFavs = useLiveQuery(async () => new Set((await db.favorites.where('key').startsWith('expr:').primaryKeys()) as string[]), []);
  const bookmarked = useLiveQuery(async () => (q ? !!(await db.bookmarks.get(cardId('expr', q.item.id))) : false), [q?.item.id]);

  useStatusBarColor(settings?.studyTheme === 'sky' ? '#96cbf5' : '#bce4e0', false);
  useNavBarColor(phase === 'question' || phase === 'answered' ? ((phase === 'answered' && panelReady) || (phase === 'question' && voice) ? '#252627' : '#2b2c2b') : null);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      stopSpeaking();
    },
    [],
  );
  const showToast = (msg: string) => {
    setToast(msg);
    later(() => setToast((t) => (t === msg ? null : t)), 2650);
  };
  const say = (text: string, slow = settings?.speechRate === 'slow', rate?: number) => {
    setSpeaking(true);
    speak(text, slow, rate);
    later(() => setSpeaking(false), Math.min(6000, 900 + text.length * 75));
  };
  const setVoice = (v: boolean) => {
    setVoiceRaw(v);
    setModeSwitched(true);
    later(() => setModeSwitched(false), 260);
  };

  const load = useCallback(async () => {
    const next = await pickerRef.current?.next();
    if (!next) {
      setPhase('empty');
      return false;
    }
    busy.current = false;
    setQ(next);
    setInput('');
    setLocked('');
    setStep(0);
    setWrong(0);
    setWrongs([]);
    setPill(null);
    setShowKo(false);
    setDue(null);
    setOverlay(null);
    setExSeen(false);
    setFlash(null);
    setPanelReady(false);
    setRevealDue(false);
    setMoreOpen(false);
    setNoSpeech(false);
    setCardKey((k) => k + 1);
    startedAt.current = Date.now();
    setPhase('question');
    // 카드가 들어온 뒤 상대의 말을 들려준다
    later(() => speak(next.item.partner.en, settings?.speechRate === 'slow'), 450);
    return true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.speechRate]);

  useEffect(() => {
    if (!settings || started.current) return;
    started.current = true;
    (async () => {
      const solved = listIds ? 0 : modeSolved(await modeToday('expr'));
      setCount(solved);
      setStartCount(solved);
      const first = (await db.ecourses.orderBy('order').first())?.id ?? '';
      const p = new ExprPicker(settings.exprCourse ?? first, listIds ? [...listIds] : null);
      await p.init();
      pickerRef.current = p;
      await load();
      setFirstIn(true);
      later(() => setFirstIn(false), 520);
    })().catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, load]);

  const finish = async (byVoice = false) => {
    if (!q || busy.current) return;
    busy.current = true;
    // 힌트 · 정답 보기를 쓰지 않은 문제만 진행 수가 오른다 (길이 보기와 등록되지 않은 오답은 괜찮다 — 플립 실측)
    const counts = step < 2;
    const clean = counts && wrong === 0;
    setPill(null);
    setFlash({ kind: 'correct', key: Date.now() });
    sfx('correct');
    setPhase('answered');
    later(() => {
      setPanelReady(true);
      setKbLeaving(true);
      setPanelEnter(true);
      later(() => setKbLeaving(false), 400);
      later(() => setPanelEnter(false), 480);
    }, 400);
    later(() => setRevealDue(true), 770);
    if (counts && !listIds) {
      setCount((c) => c + 1);
      setFlights((f) => f + 1);
    }
    if (settings?.autoSpeak !== false && !byVoice) later(() => say(fillBlank(q.item.en, q.item.answer)), 250);
    try {
      const res = await recordModeAnswer('expr', q.item.id, { clean, wrong, failed: step >= 3, elapsedMs: Date.now() - startedAt.current, wrongs, counts }, goal);
      pickerRef.current?.note(q.item.id);
      setCount(listIds ? (c) => c + 1 : res.solved);
      setDue(res.row.due);
    } catch (err) {
      console.error('expr finish failed', err);
      showToast('기록 중 문제가 생겼어요.');
    }
  };

  const submit = () => {
    if (!q || phase !== 'question' || busy.current || !input.trim()) return;
    const e = evalExpr(input, q.item);
    if (e.kind === 'correct') {
      void finish();
      return;
    }
    // 등록된 답(비슷 · 오답 · 다른 정답)만 반응한다: 카드가 붉어지고 설명 알약이 뜬다.
    // 그 밖의 오답은 확인을 눌러도 눈에 보이는 반응이 없다 (플립 실측 2026-11-14: 'Zz' · 다 채운 'Do you eat this food' 모두 그대로)
    if (e.kind !== 'alt') return;
    const fb = { tone: e.tone, msg: e.msg };
    setPill(fb);
    if (!e.bonus) setWrong((n) => n + 1);
    setWrongs((w) => [...w, { w: input.trim(), tone: fb.tone, m: fb.msg }]);
    setFlash({ kind: 'wrong', key: Date.now() });
    sfx('wrong');
  };

  // 정답을 다 입력하면 바로 채점 (아포스트로피는 없어도 된다)
  useEffect(() => {
    if (phase === 'question' && q && settings?.autoCheck !== false && !busy.current && bare(input) === bare(q.item.answer)) void finish();
  });

  const edit = (fn: (s: string) => string) =>
    setInput((cur) => {
      if (phase !== 'question' || busy.current) return cur;
      let n = fn(cur).slice(0, (q?.item.answer.length ?? 20) + 14);
      if (locked && !n.toLowerCase().startsWith(locked.toLowerCase())) n = locked;
      if (n !== cur) setPill(null);
      return n;
    });

  /** 길이 보기 → 힌트 보기(첫 낱말의 앞 2글자를 채워 줌) → 정답 보기(채워 준 글자는 그대로 두고 나머지 정답이 주황으로 비침) */
  const hintStep = () => {
    if (!q || phase !== 'question' || busy.current) return;
    if (step === 0) setStep(1);
    else if (step === 1) {
      setStep(2);
      const prefix = exprPrefix(q.item.answer);
      setLocked(prefix);
      setInput(prefix);
      setPill(null);
    } else if (step === 2) {
      // 플립 실측: 힌트로 채워진 'Is' 는 초록으로 남고 나머지 낱말이 주황으로 비친다 (커서는 그대로)
      setStep(3);
      setInput(locked);
      setPill(null);
    }
  };

  const answerByVoice = async () => {
    if (!q || listening || phase !== 'question') return;
    setNoSpeech(false);
    stopSpeaking();
    setListening(true);
    try {
      const alts = await recognizeOnce();
      const full = fillBlank(q.item.en, q.item.answer);
      if (alts.some((a) => bare(a).includes(bare(q.item.answer)) || speechMatchRate(a, full) > 0.9)) void finish(true);
      else {
        setPill({ tone: 'red', msg: `'${alts[0] ?? ''}'(이)라고 들렸어요. 다시 말해 보세요.` });
        setFlash({ kind: 'wrong', key: Date.now() });
      }
    } catch (e) {
      if (heardNothing(e)) setNoSpeech(true);
      else if (!(e instanceof Error && e.message === 'aborted')) showToast(voiceErrorMessage(e));
    } finally {
      setListening(false);
    }
  };

  const sayIt = async () => {
    if (!q || listening) return;
    stopSpeaking();
    setListening(true);
    try {
      const alts = await recognizeOnce();
      const best = Math.max(...alts.map((a) => speechMatchRate(a, fillBlank(q.item.en, q.item.answer))));
      showToast(`${best >= 0.95 ? 'Perfect!' : best >= 0.8 ? 'Great!' : best >= 0.6 ? 'Good!' : 'Nice try!'} ${Math.round(best * 100)}% 일치`);
    } catch (e) {
      if (!(e instanceof Error && (e.message === 'aborted' || e.message === 'no-speech'))) showToast(voiceErrorMessage(e));
    } finally {
      setListening(false);
    }
  };

  /** 나가기 · 학습 완료: 들어온 곳(코스 지도 · 목록)으로 돌아간다. 바로 열린 경우에는 코스 지도로 */
  const leave = () => {
    if (window.history.length > 1) nav(-1);
    else nav('/expr', { replace: true });
  };

  /** 이번 학습의 목표를 채웠는가 — 채우면 '다음 문제'가 초록 '학습 완료' */
  const reachedTarget = listIds ? count >= listIds.length : count >= goal && (extraTarget > 0 || (startCount != null && startCount < goal));

  /** '학습 완료'를 눌러 나가는 중 (두 번 눌리지 않게) */
  const leaving = useRef(false);
  const next = async () => {
    if (phase !== 'answered' || !view) return;
    if (reachedTarget) {
      if (leaving.current) return;
      leaving.current = true;
      stopSpeaking();
      await finishWithStreakPop();
      leave();
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    const snap = { key: cardKey, view: { ...view, flash: null } };
    const ok = await load();
    if (!ok) return;
    setExiting(snap);
    later(() => setExiting((e) => (e?.key === snap.key ? null : e)), 300);
    setPanelLeaving(true);
    later(() => setPanelLeaving(false), 300);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !active) return;
      if (phase === 'answered') {
        if (e.key === 'Enter' && panelReady) {
          e.preventDefault();
          void next();
        }
        return;
      }
      if (phase !== 'question') return;
      if (e.key === '1') hintStep();
      else if (e.key === '0') setVoice(!voice);
      else if (voice) {
        if (e.key === 'Enter') void answerByVoice();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        edit((s) => s.slice(0, -1));
      } else if (e.key === ' ') {
        e.preventDefault();
        edit((s) => (s && !s.endsWith(' ') ? s + ' ' : s));
      } else if (/^[a-zA-Z'-]$/.test(e.key)) {
        e.preventDefault();
        edit((s) => s + e.key);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  if (!settings || phase === 'loading') return <div className="quiz-screen vocab-quiz expr-quiz quiz-loading" />;
  if (phase === 'empty') {
    return (
      <div className="quiz-screen center col gap">
        <Mascot size={110} />
        <p className="quiz-msg">{listIds ? '히스토리 학습을 마쳤어요' : '지금 풀 표현 문제가 없어요'}</p>
        <button className="btn primary" onClick={() => (listIds ? nav(-1) : nav('/expr'))}>
          돌아가기
        </button>
      </div>
    );
  }
  if (!q) return null;

  const answered = phase === 'answered';
  const showPanel = answered && panelReady;
  const full = fillBlank(q.item.en, q.item.answer);
  const badge = answered && revealDue ? { cls: 'badge-due', text: due ? dueBadge(due) : '잠시 후 복습' } : q.isNew ? { cls: 'badge-new', text: 'New' } : q.card?.last_review ? { cls: 'badge-ago', text: formatAgo(q.card.last_review) } : null;
  const view: CardView = { item: q.item, pattern, input, step, answered, badge, flash, pill: answered ? null : pill, showKo, caret: !voice && !answered };
  const alts = q.item.alts ?? [];
  const hintLabel = step === 0 ? '길이 보기' : step === 1 ? '힌트 보기' : '정답 보기';
  const hintIcon = step === 0 ? <QLength /> : step === 1 ? <QHint /> : <QReveal />;
  // 정답 말풍선: 내가 친 대로(소문자) 보이되 아포스트로피는 붙는다
  const bubbleText = q.item.answer.charAt(0).toLowerCase() + q.item.answer.slice(1);

  const tools: PanelTool[] = [
    // 실제 앱은 예문 카드가 열려 있어도 도구를 켜진 색으로 바꾸지 않는다(2026-12-24 r24_eq_q1_ex · 11월 e_q_examples)
    {
      key: 'ex',
      icon: 'quote',
      label: '다른 예문',
      onClick: () => {
        setExSeen(true);
        setOverlay((o) => (o === 'examples' ? null : 'examples'));
      },
    },
    {
      key: 'note',
      icon: 'notew',
      label: '오답 노트',
      // 등록된 오답이 없는 문장은 판이 뜨지 않고 안내만 잠깐 보인다 (말해보카)
      onClick: () => (alts.length ? setOverlay((o) => (o === 'wrongs' ? null : 'wrongs')) : showToast('이 문장은 오답 노트가 아직 없어요.')),
      badge: alts.length || undefined,
      active: overlay === 'wrongs',
    },
    { key: 'say', icon: 'micFill', label: '말해보기', onClick: () => void sayIt() },
    { key: 'dict', icon: 'search', label: '사전 검색', onClick: () => nav('/dict') },
    {
      key: 'mark',
      icon: 'bookmarkStar',
      label: '북마크',
      active: !!bookmarked,
      onClick: () => void toggleBookmark('expr', q.item.id).then((on) => showToast(on ? '북마크에 담았어요.' : '북마크에서 뺐어요.')),
    },
  ];
  const female = settings.voiceGender === 'female';
  // '^' 시트(실제 1.2.445 r24_eq_q1_more): 공유하기 · 복습 주기 · 오류 제보 · 듣기평가 속도 · 빈칸 / 북마크 · 다른 성별 음성 · x0.5 · x0.8 · AI 질문 답변.
  // 칸의 자리를 그대로 지키고, 우리에게 없는 것(복습 주기 · 오류 제보 · AI)은 비워 둔다. 북마크는 도구줄 다섯째(실제는 문장 발음 진단) 자리에 있다
  const moreRows: (MoreAction | null)[][] = [
    [
      { key: 'share', icon: 'share', label: '공유하기', onClick: () => void shareText(`${full}\n${q.item.ko.split('**').join('')}`).then((r) => r === 'copied' && showToast('문장을 복사했어요.')) },
      null,
      null,
      { key: 'slow', icon: 'turtleBig', label: '듣기평가 속도', onClick: () => say(full, true) },
    ],
    [
      null,
      { key: 'voice', icon: 'voices', label: '다른 성별 음성', onClick: () => void saveSettings({ voiceGender: female ? 'male' : 'female' }).then(() => say(full)) },
      { key: 'x05', icon: 'slowplay', label: 'x0.5 듣기', onClick: () => say(full, false, 0.5) },
      { key: 'x08', icon: 'slowplay', label: 'x0.8 듣기', onClick: () => say(full, false, 0.8) },
    ],
  ];
  const noop = () => undefined;

  const infoCard =
    showPanel && overlay === 'examples' ? (
      <InfoCard icon={<QBookOutline />} title="다른 예문">
        {(siblings ?? []).length === 0 && <p className="overlay-empty">예문을 준비중입니다.</p>}
        {(siblings ?? []).slice(0, 2).map((s) => (
          <div key={s.id} className="ex-item big eq-ex">
            <ExprExSentence item={s} />
            <p className="eq-ex-ko">
              <KoText text={s.ko.split('**').join('')} />
            </p>
            <div className="eq-ex-btns">
              <button onClick={() => say(fillBlank(s.en, s.answer), true)} aria-label="천천히 듣기">
                <QTurtleSm />
              </button>
              <button onClick={() => say(fillBlank(s.en, s.answer))} aria-label="듣기">
                <QSpeak />
              </button>
              <button
                className={`eq-ex-heart ${exFavs?.has(`expr:${s.id}`) ? 'on' : ''}`}
                onClick={() => {
                  const key = `expr:${s.id}`;
                  void (exFavs?.has(key) ? db.favorites.delete(key) : db.favorites.put({ key, wordId: key, sentenceIdx: 0, ts: Date.now() }));
                }}
                aria-label="좋아하는 문장"
                aria-pressed={exFavs?.has(`expr:${s.id}`) ?? false}
              >
                <QHeartEx />
              </button>
            </div>
          </div>
        ))}
      </InfoCard>
    ) : null;
  const notePanel =
    showPanel && overlay === 'wrongs' ? (
      <div className="note-panel eq-note">
        {alts.map((a, i) => (
          <div key={i} className="note-item">
            <div className="note-head">
              <span className={`note-chip ${a.t}`}>{a.t === 'ok' ? '정답' : a.t === 'near' ? '비슷' : '오답'}</span>
              <b lang="en">{a.w}</b>
            </div>
            <p>
              <KoText text={a.m} />
            </p>
          </div>
        ))}
      </div>
    ) : null;

  return (
    <div className={`quiz-screen vocab-quiz expr-quiz theme-${settings.studyTheme}${answered ? ' answered' : ''}${notePanel ? ' notes-open' : ''}${infoCard ? ' examples-open' : ''}`}>
      <QuizScene theme={settings.studyTheme} />
      {/* '다른 예문' 이 열린 동안 카드 둘레가 어두워진다 (styles/quiz.css 의 .ex-dim — 어휘와 같은 값) */}
      {infoCard && <div className="ex-dim" aria-hidden="true" />}
      <QuizTop count={count} total={goal} title={listIds ? '히스토리 학습' : undefined} onLeave={leave} onSettings={() => nav('/settings/mode/expr')} />
      {toast && <div className="toast">{toast}</div>}

      <main className="quiz-stage">
        <div className="sky-row">
          <Pterodactyls flights={flights} />
        </div>
        <div className="card-row">
          <div className="card-stage">
            <div className="card-track">
              {exiting && (
                <div className="card-slide exit" key={`x${exiting.key}`} aria-hidden="true">
                  <div className="card-rel">
                    <ECard view={exiting.view} />
                  </div>
                </div>
              )}
              <div className="card-slide" key={cardKey}>
                <div className="card-rel">
                  <ECard view={view} body={infoCard} onToggleKo={() => setShowKo((v) => !v)} onSpeak={() => say(q.item.partner.en)} />
                  {notePanel}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="scene-row" />
      </main>

      <div className={`quiz-bottom${firstIn ? ' first' : ''}${modeSwitched ? ' switched' : ''}`}>
        {(showPanel || panelLeaving) && (
          <AfterPanel
            className={!showPanel && panelLeaving ? 'leave' : panelEnter ? 'enter' : ''}
            answer={bubbleText}
            answerIsWord={false}
            flatBubble={step >= 3}
            onBubble={noop}
            wrongCount={alts.length}
            listening={listening && showPanel}
            hideBubble={exSeen}
            onStopListening={() => window.dispatchEvent(new Event('voca:stop-listening'))}
            examplesOpen={overlay === 'examples'}
            wrongsOpen={overlay === 'wrongs'}
            onExamples={noop}
            onWrongs={noop}
            onSay={noop}
            onInfo={noop}
            onWordbook={noop}
            inWordbook={false}
            onSlow={noop}
            speaking={speaking && showPanel}
            tools={tools}
            bigFirst={{ icon: <BigBook />, label: '표현 사전', onClick: () => nav(`/expr-dict/${encodeURIComponent(q.item.pkey)}`) }}
            onReplay={() => say(full)}
            onNext={() => void next()}
            finish={reachedTarget && showPanel}
            onMore={() => setMoreOpen((v) => !v)}
            moreOpen={moreOpen && showPanel}
            moreRows={moreRows}
          />
        )}
        {(!showPanel || kbLeaving) && !voice && (
          <div className={`quiz-input ${kbLeaving ? 'leave' : panelLeaving ? 'enter' : ''}`} onAnimationEnd={(e) => e.animationName === 'kbSink' && setKbLeaving(false)}>
            <div className="toolbar">
              <button className="tool-btn eq-hint" onClick={hintStep} disabled={step >= 3 || answered}>
                {hintIcon}
                <span>{hintLabel}</span>
              </button>
              <div className="toolbar-center">
                {input && !answered && (
                  <span className={`bubble${step >= 3 ? ' flat' : ''}`} lang="en">
                    {shownInput(input, q.item.answer)}
                  </span>
                )}
              </div>
              <button className="tool-btn" onClick={() => setVoice(true)} disabled={!canRecognize() || answered}>
                <QMic />
                <span>음성 모드</span>
              </button>
            </div>
            <Keyboard
              onChar={(c) => edit((s) => s + c.toLowerCase())}
              onBackspace={() => edit((s) => s.slice(0, -1))}
              onSpace={() => edit((s) => (s && !s.endsWith(' ') ? s + ' ' : s))}
              onEnter={submit}
              shift={input === '' && /^[A-Z]/.test(q.item.answer)}
              apostrophe={step === 0}
            />
          </div>
        )}
        {!showPanel && voice && (
          <div className="voice-zone">
            <svg className="vz-bar" viewBox="0 0 360 88.333" preserveAspectRatio="none" aria-hidden="true">
              <path d={VOICE_BAR_D} />
            </svg>
            <VoiceMic
              listening={listening}
              noSpeech={noSpeech}
              showKey={vzKeys}
              onStart={() => void answerByVoice()}
              onStop={stopListeningByTap}
            />
            <button className="vz-btn left" onClick={hintStep} disabled={step >= 3 || answered}>
              {vzKeys && <span className="vz-key">1</span>}
              {hintIcon}
              <span>{hintLabel}</span>
            </button>
            <button className="vz-btn right" onClick={() => setVoice(false)} disabled={answered}>
              {vzKeys && <span className="vz-key">0</span>}
              <QKeyboard />
              <span>키보드 모드</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** 말풍선에 보이는 글자: 정답의 낱말과 같게 친 낱말은 정답의 꼴(대문자 · 아포스트로피)로 */
function shownInput(input: string, answer: string): string {
  const targets = answer.trim().split(/\s+/);
  return input
    .replace(/^\s+/, '')
    .split(' ')
    .map((t, i) => shownWord(t, targets[i] ?? ''))
    .join(' ');
}

/** 도구줄의 '길이 보기' 그림: 둥근 네모 안의 ↔ (플립 실측: 23.33 x 18.67) */
function QLength() {
  return (
    <svg className="qi eq-len" viewBox="0 0 70 56" width="23.333" height="18.667" aria-hidden="true">
      {/* 윤곽은 플립 캡처(2026-11-29)에서 땄다 — 기기 px, 화살표는 뚫린 자리 */}
      <path fillRule="evenodd" d="M2.88 5.12L1.12 8.12L0.38 11.38L0.38 44.62L0.88 47.12L1.62 48.88L3.62 51.88L5.12 53.12L8.12 54.88L11.38 55.62L58.62 55.62L61.12 55.12L62.88 54.38L65.88 52.38L67.12 50.88L68.88 47.88L69.62 44.62L69.62 11.38L69.12 8.88L68.38 7.12L66.38 4.12L64.88 2.88L61.88 1.12L58.62 0.38L11.38 0.38L8.88 0.88L7.12 1.62L4.12 3.62ZM13.88 28.12L15.88 24.62L17.38 23.12L20.38 19.12L22.38 17.38L24.38 17.62L25.12 18.38L25.62 19.62L25.12 20.88L21.38 25.38L21.38 25.88L21.88 26.12L48.38 26.12L48.62 25.38L46.62 23.12L44.62 20.12L44.88 18.38L45.62 17.62L47.62 17.38L51.12 20.88L52.62 23.12L55.12 25.88L56.12 27.88L55.62 29.38L54.12 31.38L52.38 33.12L48.38 38.12L47.62 38.38L45.62 38.12L44.88 37.38L44.62 35.88L45.12 34.62L48.62 30.38L48.12 29.88L21.88 29.88L21.38 30.38L21.62 30.88L23.38 32.62L25.12 34.88L25.38 35.62L25.38 36.88L24.38 38.12L22.38 38.38L20.88 37.38L20.38 36.38L15.88 31.38L14.38 29.38Z" fill="currentColor" />
    </svg>
  );
}

type EqCell = { /** 칸의 폭을 정하는 글자(정답의 그 토막) */ size: string; text: string; ghost: string; /** 이 칸 앞 · 뒤(낱말 끝)에 글자로 보일 아포스트로피 */ sep: string; end: string };

/**
 * 낱말 하나를 칸으로 나눈다. 아포스트로피가 든 낱말(I'm · don't)은 그 자리에서 칸이 갈리고 아포스트로피는 칸 사이에 글자로 보인다
 * (2026-11 실제 캡처 e_q_dialog11: 앞 칸 90.2 ~ 252.8 · 아포스트로피의 잉크 256 ~ 260 · 뒤 칸 261.2 ~ 326.8 /1080, 칸 사이 8.3 — 길이 보기 뒤에는 자판에 아포스트로피 키가 없다).
 * text 는 지금 보일 글자(친 글자를 앞 칸부터 채운다), ghost 는 정답 보기로 비칠 나머지가 있는지.
 */
function eqCells(w: string, text: string, ghost: string): EqCell[] {
  const bits = w.split(/(['’])/);
  if (bits.length === 1) return [{ size: w, text, ghost, sep: '', end: '' }];
  const letters = text.replace(/['’]/g, '');
  const cells: EqCell[] = [];
  let off = 0;
  let sep = '';
  bits.forEach((b, k) => {
    if (k % 2 === 1) sep += b;
    else if (b !== '') {
      cells.push({ size: b, text: letters.slice(off, off + b.length), ghost: '', sep, end: '' });
      off += b.length;
      sep = '';
    }
  });
  if (!cells.length) return [{ size: w, text, ghost, sep: '', end: '' }];
  cells[cells.length - 1].end = sep;
  // 낱말보다 길게 친 글자는 마지막 칸에 둔다
  cells[cells.length - 1].text += letters.slice(off);
  if (ghost) for (const c of cells) c.ghost = c.size.slice(c.text.length);
  return cells;
}
const eqIsSplit = (cells: EqCell[]) => cells.length > 1 || cells[0].sep !== '' || cells[0].end !== '';

/** 말풍선 구석의 번역 단추 그림 (2026-12-22 u7_eq 에서 trace.py 로 딴 윤곽, 기기 px — 상자 57 x 57 의 왼쪽 위는 화면 (920, 814)/1080).
 *  네모(글자 모양이 뚫려 있다) · 화살표 둘 · 동그라미(A 가 뚫려 있다). 영어가 보일 때는 동그라미가, 뜻이 보일 때는 네모가 자주색이다(expr.css). */
const EQ_TR_SQ =
  'M14.62 13.38L14.62 14.12L15.12 14.88L15.12 15.38L15.88 16.12L16.62 16.12L17.62 13.62L17.38 13.38ZM6.12 5.12L5.12 6.12L4.12 7.88L4.12 9.88L3.88 10.12L3.88 21.88L4.12 22.12L4.12 23.62L5.12 25.62L6.12 26.62L9.12 27.88L22.38 27.88L22.62 27.62L23.88 27.62L25.88 26.62L27.12 25.12L27.88 23.38L27.88 8.12L26.88 6.12L24.38 4.12L21.38 3.88L21.12 3.62L10.88 3.62L10.62 3.88L7.62 4.12ZM9.62 11.12L10.12 10.88L13.62 10.88L15.62 8.62L16.38 8.62L17.38 9.62L17.62 10.62L18.12 10.88L21.88 10.88L22.62 11.62L22.62 12.38L21.88 13.12L20.62 13.62L20.62 14.12L20.12 14.88L20.12 15.62L19.12 17.38L18.38 18.12L18.38 18.88L19.62 19.88L20.38 20.12L21.38 21.38L21.38 22.62L20.88 23.12L19.38 23.12L18.12 22.12L17.62 22.12L16.38 20.88L15.12 21.12L14.12 22.12L12.38 23.12L11.12 23.12L10.62 22.62L10.62 21.38L10.88 20.88L11.88 19.88L12.38 19.88L13.62 18.38L12.12 16.12L11.38 13.88L10.38 13.12L9.88 13.12L9.12 12.38L9.12 11.88Z';
const EQ_TR_AR =
  'M35.12 2.38L34.12 3.38L34.12 3.88L35.12 5.62L35.12 6.12L36.12 7.62L36.12 8.12L37.38 9.38L38.38 9.38L38.62 8.88L38.62 7.88L37.38 5.38L38.12 4.88L38.88 4.88L39.62 5.38L41.38 5.88L42.88 6.88L43.38 6.88L44.88 7.88L47.38 10.38L48.38 12.12L49.12 12.88L49.12 13.38L50.12 15.12L50.38 16.88L50.88 17.62L50.88 18.62L51.12 18.88L51.12 21.38L51.62 21.88L52.62 22.12L53.12 21.38L52.88 16.88L51.88 14.62L51.88 13.62L50.88 12.38L50.88 11.62L48.88 8.88L46.38 6.38L45.62 6.12L44.62 5.12L43.38 4.38L42.12 4.12L40.12 3.12L38.88 3.12L37.62 2.62ZM3.38 34.12L2.88 34.88L3.12 39.12L4.12 41.38L4.12 42.38L5.12 43.62L5.12 44.38L7.12 47.12L9.62 49.62L12.62 51.62L13.88 51.88L15.88 52.88L17.12 52.88L18.12 53.38L21.12 53.62L21.88 52.88L21.88 51.88L21.38 51.38L20.88 49.88L19.88 48.38L19.88 47.88L18.88 46.88L18.38 46.62L17.38 46.88L17.38 48.12L18.62 50.62L17.88 51.12L17.12 51.12L16.38 50.62L14.62 50.12L13.12 49.12L12.62 49.12L11.12 48.12L8.62 45.62L7.62 43.88L6.88 43.12L6.88 42.62L5.88 40.88L5.62 39.12L5.12 38.38L5.12 37.38L4.88 37.12L4.88 34.62L4.38 34.12Z';
const EQ_TR_A =
  'M39.38 38.38L39.12 38.88L39.12 40.12L39.38 40.38L40.62 40.38L40.88 40.12L40.62 38.62ZM35.88 28.12L34.62 28.62L34.12 29.12L33.62 29.12L31.38 30.88L29.12 33.62L29.12 34.38L28.12 35.88L28.12 37.12L27.62 38.88L27.62 40.88L27.88 41.12L28.12 43.62L28.88 44.88L29.12 45.88L30.12 47.38L33.38 50.38L36.62 51.88L38.12 51.88L38.38 52.12L43.38 51.88L47.38 49.88L49.88 47.38L50.88 45.88L51.12 44.88L51.88 43.62L51.88 42.12L52.38 40.62L51.88 36.12L51.12 34.88L50.88 33.62L48.62 30.88L46.38 29.12L45.88 29.12L44.88 28.38L43.12 27.88L42.12 27.88L41.88 27.62L38.12 27.62L37.88 27.88ZM39.62 32.12L40.38 32.12L42.12 33.62L42.12 34.38L43.12 35.62L43.12 36.38L44.12 37.62L44.12 38.38L45.12 39.62L45.12 40.38L46.12 41.62L46.62 43.88L45.62 45.38L44.12 45.12L42.88 44.12L37.12 44.12L35.12 45.62L34.38 45.62L33.88 45.12L33.88 44.62L33.38 43.88L33.88 41.62L34.88 40.38L34.88 39.62L35.88 38.38L35.88 37.62L36.88 36.38L36.88 35.62L37.88 34.38L37.88 33.62Z';

/** 길이 보기 전의 빈칸(한 덩어리)의 오른쪽 끝: 여섯 겹이 차례로 옅어진다 — 2026-12-22 u7_eq 실측, 기기 px(53 x 92).
 *  겹마다 오른쪽 끝의 자리가 다르고(x 19 · 22.5 · 28.43 · 35.5 · 43 · 53) 모서리의 윤곽은 같다: EQ_FADE_EDGE = 줄 경계마다 오른쪽 끝에서 들어간 양.
 *  진하기는 바탕 위의 빈칸 색 1 · 0.85 · 0.70 · 0.49 · 0.287 · 0.106 (실제 #3c4045 → #383b40 → #34373a → #2e3033 → #282a2c → #232426).
 *  반투명한 면을 겹쳐 칠하면 겹칠 때마다 한 단계씩 어두워지므로(8비트 내림) 밝기 마스크로 그린다 — 겹의 회색 = 진하기 x 255 + 4
 *  (마스크로 칠할 때도 한 단계 내림된다 — 27 · 73 · 125 · 178 · 217 로는 채널마다 1 씩 어두웠다).
 *  맨 윗줄은 상자보다 한 줄(1/1080) 위에 있고 아래는 상자와 같이 끝난다(실제 그대로 — 위아래가 같지 않다). */
const EQ_FADE_EDGE = [17.5, 14.5, 11.75, 9.6, 8, 6.73, 5.7, 4.73, 3.88, 3.18, 2.56, 2.03, 1.58, 1.14, 0.8, 0.55, 0.33, 0.17, 0.05, 0];
const EQ_FADE_LAYERS: [right: number, grey: number][] = [
  [53, 31],
  [43, 77],
  [35.5, 129],
  [28.43, 183],
  [22.5, 221],
  [19, 255],
];
const eqFadePath = (right: number) => {
  const x = (v: number) => (right - v).toFixed(2);
  const down = EQ_FADE_EDGE.slice(1).map((v, i) => `L${x(v)} ${i + 1}`);
  const up = EQ_FADE_EDGE.slice(1)
    .reverse()
    .map((v, i) => `L${x(v)} ${74 + i}`);
  return `M0 0H${x(EQ_FADE_EDGE[0])}${down.join('')}${up.join('')}H0Z`;
};
const EQ_FADE_D = EQ_FADE_LAYERS.map(([right]) => eqFadePath(right));
function EqFade() {
  return (
    <svg className="eq-fade" viewBox="0 0 53 92" aria-hidden="true">
      <mask id="eq-fade-m" maskUnits="userSpaceOnUse" x="0" y="0" width="53" height="92">
        {EQ_FADE_LAYERS.map(([right, grey], i) => (
          <path key={right} d={EQ_FADE_D[i]} fill={`rgb(${grey},${grey},${grey})`} />
        ))}
      </mask>
      <rect width="53" height="92" mask="url(#eq-fade-m)" />
    </svg>
  );
}

/**
 * 빈칸이 채워진 문장 (패턴 부분은 초록) — '다른 예문'.
 * 실제 앱처럼 낱말마다 따로 놓이는 판이다(글자 56/1080 · 판 사이 14.363 — lib/enLayout.ts 의 EX_GAP, 어휘의 예문 카드와 같은 규칙)
 */
function ExprExSentence({ item }: { item: ExprItem }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useExWords(ref);
  const [before, after] = item.en.split('___');
  const items: EnItem[] = [...enPlainItems(before ?? '', 'b')];
  item.answer
    .trim()
    .split(/\s+/)
    .forEach((w, i) => {
      if (i) items.push({ space: true });
      items.push({ node: <EnPlate key={`w${i}`} word={w} cls="ex-ans" /> });
    });
  items.push(...enPlainItems(after ?? '', 'a'));
  return (
    <p className="ex-en enw" lang="en" ref={ref}>
      {enRuns(items)}
    </p>
  );
}

/** 표현 카드: 띠(패턴의 뜻) + 배지 + 상대의 말(캐릭터 · 말풍선) + 안내 알약 + 빈칸이 든 문장 + 뜻 */
function ECard({ view, body, onToggleKo, onSpeak }: { view: CardView; /** 카드 몸통 자리에 대신 그릴 것 ('다른 예문') */ body?: ReactNode; onToggleKo?: () => void; onSpeak?: () => void }) {
  const { item, pattern, input, step, answered, flash } = view;
  const targets = item.answer.trim().split(/\s+/);
  const typed = input.replace(/^\s+/, '').split(' ');
  const active = Math.min(typed.length - 1, targets.length - 1);
  const [before, after] = item.en.split('___');
  const prefix = exprPrefix(item.answer);
  const flashCls = flash ? `is-${flash.kind}` : '';
  const enRef = useRef<HTMLParagraphElement>(null);
  // 낱말 판 + 낱말 칩의 폭(낱말 폭의 올림 + 36 — 2026-12-24 실제 화면에서 잰 규칙. lib/enLayout.ts 의 applyEqChips)
  useEqWords(enRef);
  // 상대의 말(말풍선)도 낱말 판이다(52/1080 · 판 사이 14), 뜻은 색이 다른 조각마다 폭이 올림된다
  const bubRef = useRef<HTMLParagraphElement>(null);
  useEnWords(bubRef);
  const koRef = useRef<HTMLParagraphElement>(null);
  useSegCeil(koRef);
  // 빈칸: 맞힌 뒤 · 한 덩어리(step 0) · 낱말마다
  const blankNodes: ReactNode[] = answered
    ? (
        // 맞힌 뒤에도 칸은 그대로 남고 글자만 초록이 된다(2026-11 실제 캡처) — 문제 때와 같은 틀로 그려야 글자의 밑선 · 칸의 폭이 그대로다
        // (.blank.filled 는 낱말마다 하나이고 그 글자가 곧 낱말이다 — 폭을 재는 숨은 글자는 넣지 않는다)
        targets.map((w, i) => {
          const cells = eqCells(w, w, '');
          const split = eqIsSplit(cells);
          const word = (c: EqCell) => (
            <span className="blank-text">
              <span className="typed">{c.size}</span>
            </span>
          );
          return (
              <span key={i} className={`blank filled${split ? ' eq-split' : ''}`} data-eqw={split ? undefined : cells[0].size}>
                {split
                  ? cells.map((c, k) => (
                      <Fragment key={k}>
                        {c.sep && <span className="eq-apos">{c.sep}</span>}
                        <span className="eq-cell" data-eqw={c.size}>{word(c)}</span>
                        {c.end && <span className="eq-apos">{c.end}</span>}
                      </Fragment>
                    ))
                  : word(cells[0])}
              </span>
          );
        })
      )
    : step === 0
      ? [
        // 뒤가 띄어쓰기로 시작하면(낱말이 이어짐) 그 띄어쓰기(18)만큼 오른쪽 여백을 줄인다 — 실제는 덩어리의 왼쪽 끝 + 464 에 다음 것이 온다(마침표든 낱말이든)
        <span key="long" className={`blank active eq-long${/^\s/.test(after ?? '') ? ' eq-sp' : ''}`}>
          <span className="blank-text">
            <span className="typed">{shownInput(input, item.answer)}</span>
            {view.caret && input !== '' && <span className="caret" />}
          </span>
          <span className="blank-size" aria-hidden="true">
            {item.answer}
          </span>
          <EqFade />
        </span>,
        ]
      : (
        targets.map((w, i) => {
          const t = typed[i] ?? '';
          const ok = i < active && bare(t) === bare(w);
          const shown = shownWord(t, w);
          // 정답 보기 뒤: 지금까지 친 글자가 정답의 앞부분이면 그 뒤를 주황으로 비춘다 (다르게 쳤으면 비추지 않는다)
          const ghost = step >= 3 && !ok && shown === w.slice(0, shown.length) ? w.slice(shown.length) : '';
          // 힌트로 채워 준 글자는 초록
          const hinted = i === 0 && step >= 2 && !ok && prefix.trim() !== '' && bare(shown) === bare(prefix);
          // 아포스트로피가 든 낱말은 그 자리에서 칸이 갈린다([I]'[m]) — 캐럿은 아직 덜 찬 첫 칸에.
          // 낱말마다 .blank 는 하나다: 갈린 낱말은 바깥 .blank.eq-split 이 묶음이고 칸은 그 안의 .eq-cell 이 그린다
          const cells = eqCells(w, ok ? w : shown, ghost);
          const split = eqIsSplit(cells);
          const open = cells.findIndex((c) => c.text.length < c.size.length);
          const at = open < 0 ? cells.length - 1 : open;
          const inner = (c: EqCell, k: number) => (
            <>
              <span className="blank-text">
                <span className={`typed${hinted ? ' eq-pre' : ''}`}>{c.text}</span>
                {view.caret && i === active && k === at && <span className="caret" />}
                {c.ghost && <span className="ghost">{c.ghost}</span>}
              </span>
              <span className="blank-size" aria-hidden="true">
                {c.size}
              </span>
            </>
          );
          return (
              <span key={i} className={`blank${split ? ' eq-split' : ''}${i === active ? ' active' : ''}${ok ? ' ok' : ''}`} data-eqw={split ? undefined : cells[0].size}>
                {split
                  ? cells.map((c, k) => (
                      <Fragment key={k}>
                        {c.sep && <span className="eq-apos">{c.sep}</span>}
                        <span className="eq-cell" data-eqw={c.size}>{inner(c, k)}</span>
                        {c.end && <span className="eq-apos">{c.end}</span>}
                      </Fragment>
                    ))
                  : inner(cells[0], 0)}
              </span>
          );
        })
        );
  // 문장을 낱말 판 · 띄어쓰기 · 빈칸으로 푼다 (띄어쓰기 없이 붙은 것끼리는 enRuns 가 한 덩이로 묶는다)
  const enItems: EnItem[] = [...enTextItems(before ?? '', 'b')];
  blankNodes.forEach((node, i) => {
    if (i) enItems.push({ space: true });
    enItems.push({ node });
  });
  enItems.push(...enTextItems(after ?? '', 'a'));
  return (
    <div className={`qcard-wrap eq-wrap${answered ? ' done' : ''}`}>
      <div className="qcard-head eq-head">
        <div className="eq-band">
          <svg viewBox="0 0 39 33" aria-hidden="true">
            {/* 말풍선(점 셋은 뚫린 자리): 윤곽은 플립 캡처(2026-11-29)에서 땄다 — 기기 px */}
            <path fillRule="evenodd" d="M0.62 10.62L0.12 12.38L0.12 32.12L0.62 32.62L2.38 31.88L5.62 29.62L7.62 28.62L26.38 28.62L26.62 28.38L28.38 28.38L31.12 27.38L35.12 24.38L36.62 22.38L38.38 18.38L38.38 16.62L38.62 16.38L38.38 10.88L36.88 7.38L35.88 5.88L33.38 3.38L31.38 2.12L29.38 1.38L28.12 0.38L11.12 0.38L9.88 1.38L7.88 2.12L5.62 3.62L2.88 6.62L1.38 9.88ZM27.88 11.88L29.12 11.88L30.12 12.38L31.38 14.12L31.38 15.38L30.88 16.38L29.38 17.62L27.12 17.38L25.88 16.12L25.38 15.12L25.88 13.38ZM18.88 11.88L20.38 11.88L21.38 12.38L22.62 14.12L22.62 15.38L22.12 16.38L20.38 17.62L18.38 17.38L16.62 15.38L16.62 14.38L17.12 13.38ZM9.88 11.88L11.38 11.88L12.38 12.38L13.62 14.12L13.38 15.88L12.38 17.12L11.38 17.62L9.62 17.62L8.62 16.88L7.62 15.38L7.88 13.62L8.88 12.38Z" fill="currentColor" />
          </svg>
          <span>
            <KoText text={pattern?.ko ?? ''} />
          </span>
        </div>
        <div className="qcard-badges">{view.badge && <span className={view.badge.cls}>{view.badge.text}</span>}</div>
      </div>
      {/* '다른 예문'(실제 앱): 보통 카드는 그대로 있고 예문 카드가 8 아래에 겹쳐 놓인다. 띠 · 배지 · 카드의 윗부분은 어둠(.eq-exdim)에 덮인다 */}
      {body && <div className="eq-exdim" aria-hidden="true" />}
      {body}
      <div className={`qcard eq-card ${flashCls}`} key={flash?.key ?? 0} aria-hidden={body ? true : undefined}>
        {flash?.kind === 'correct' && (
          <span className="mark-check" aria-hidden="true">
            <CheckStamp />
          </span>
        )}
        {flash?.kind === 'wrong' && (
          <span className="mark-bang" aria-hidden="true">
            <svg viewBox="0 0 17.667 46.667">
              <polygon points="1.800,0 17.300,2.600 11.800,32.300 1.300,30.100" fill="currentColor" />
              <circle cx="6.030" cy="40.500" r="6.100" fill="currentColor" />
            </svg>
          </span>
        )}
        <div className="qcard-top eq-top">
          <span className="eq-avatar">
            <Mascot size={58.667} />
          </span>
          <div className="eq-bubble" onClick={onSpeak}>
            {view.showKo ? (
              <p key="ko" lang="ko">
                <KoText text={item.partner.ko} />
              </p>
            ) : (
              <p key="en" lang="en" className="enw" ref={bubRef}>
                {enRuns(enTextItems(item.partner.en, 'p'))}
              </p>
            )}
            <button
              className={`eq-trans${view.showKo ? ' on' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                onToggleKo?.();
              }}
              aria-label="번역 보기"
            >
              <svg viewBox="0 0 57 57" aria-hidden="true">
                <path className="eq-tr-ar" d={EQ_TR_AR} />
                <path className="eq-tr-sq" d={EQ_TR_SQ} fillRule="evenodd" />
                <path className="eq-tr-a" d={EQ_TR_A} fillRule="evenodd" />
              </svg>
            </button>
          </div>
        </div>
        {view.pill && (
          <div className={`pill ${view.pill.tone}`}>
            <span>
              <KoText text={view.pill.msg} />
            </span>
          </div>
        )}
        <div className="qcard-bottom eq-bottom">
          {/* 낱말마다 따로 놓이는 판(.ew) — 실제 앱의 배치 규칙은 lib/enLayout.ts (u7_eq: Neither 90 · can 315 · I. 437). 빈칸의 폭은 이 화면의 규칙 그대로 */}
          <p className="en enw" lang="en" ref={enRef}>
            {enRuns(enItems)}
          </p>
          <p className="eq-ko" ref={koRef}>
            <KoSentence ko={item.ko} />
          </p>
        </div>
      </div>
    </div>
  );
}
