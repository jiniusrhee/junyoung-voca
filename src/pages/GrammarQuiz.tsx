import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AfterPanel, { BigBook, type MoreAction, type PanelTool } from '../components/AfterPanel';
import KoText from '../components/KoText';
import Mascot from '../components/Mascot';
import Pterodactyls from '../components/Pterodactyls';
import { QuizScene, QuizTop } from '../components/QuizShell';
import { db } from '../db';
import { GrammarPicker, buildCards, checkGrammar, diffWords, displayAnswer, tokenize, type GrammarCheck, type GrammarQuestion, type WordCard } from '../lib/grammar';
import { cardId, dueBadge, modeSolved, modeToday, recordModeAnswer, toggleBookmark } from '../lib/modeStudy';
import { saveSettings, useSettings } from '../lib/settings';
import { sfx } from '../lib/sfx';
import { canRecognize, recognizeOnce, speak, stopSpeaking, voiceErrorMessage } from '../lib/speech';
import { finishWithStreakPop } from '../lib/streakPop';
import { useNavBarColor, useStatusBarColor } from '../lib/statusBar';
import { speechMatchRate } from '../lib/text';
import { formatAgo } from '../lib/time';
import type { GrammarTopic } from '../types';

type Phase = 'loading' | 'question' | 'answered' | 'empty';
type Flash = { kind: 'wrong' | 'correct'; key: number } | null;

/** 화면에 그릴 카드 한 장 (지금 문제, 또는 '다음 문제'로 빠져나가는 중인 지난 문제) */
interface CardView {
  q: GrammarQuestion;
  topic: GrammarTopic | null;
  /** 답 줄의 칩 (카드 id 와 화면 글자) */
  chips: { id: number; text: string; mark?: 'wrong' | 'swap' | null }[];
  /** 문장 끝 부호. 정답 뒤에는 마지막 칩에 붙으므로 빈 문자열 */
  end: string;
  answered: boolean;
  /** 정답 뒤 배지('N 뒤 복습')가 나왔는가 */
  dueText: string | null;
  flash: Flash;
  hint: string | null;
  /** 크기 단계: l(낱말이 적다: 칩 21px, 위 칸이 높다) · m(보통 20px) · s(낱말이 많다: 19px, 한국어도 작게) */
  tier: Tier;
  /** 한국어 문장이 두 줄로 넘어갔는가 (위 칸 높이가 달라진다) */
  ko2: boolean;
}

type Tier = 'l' | 'm' | 's';

/**
 * 크기 단계 (말해보카 실측 2026-11-14, 12문제): 보기 칩을 20px 로 늘어놓았을 때의 폭을 다 더한 값으로 갈린다.
 * 297 → 21px / 400~624 → 20px / 691~692 → 19px. 경계는 그 사이 값으로 잡았다.
 */
let measureCtx: CanvasRenderingContext2D | null | undefined;
function tierOf(cards: WordCard[]): Tier {
  if (measureCtx === undefined) {
    try {
      measureCtx = document.createElement('canvas').getContext('2d');
    } catch {
      measureCtx = null;
    }
  }
  const ctx = measureCtx;
  let total = 0;
  for (const c of cards) {
    // 캔버스를 못 쓰면 글자 수로 어림한다 (20px Roboto 의 평균 글자 폭 ≈ 10.4)
    let w = c.text.length * 10.4;
    if (ctx) {
      ctx.font = `20px ${getComputedStyle(document.body).fontFamily || 'system-ui'}`;
      w = ctx.measureText(c.text).width || w;
    }
    total += Math.max(34.667, w + 14.4);
  }
  return total <= 340 ? 'l' : total > 650 ? 's' : 'm';
}

/**
 * 문법 학습 — 말해보카 플립 실측(2026-11-14)으로 다시 만듦. 어휘 퀴즈와 같은 틀(머리줄·풍경·카드·정답 패널)을 쓴다.
 *
 * 문제: 한국어 문장 + 빈 답 줄(밑줄, 오른쪽 끝에 마침표). 아래 낱말 칩(알파벳순)을 누르면 칩이 0.15초 동안 답 줄로 날아가 놓이고
 *   (첫 낱말은 대문자로), 원래 자리는 빈 칸으로 남는다. 답 줄의 칩을 누르면 제자리로 날아 돌아가고 남은 칩들이 0.15초 동안 당겨진다.
 *   하나라도 놓이면 '확인'이 보라색. 다 놓아도 저절로 채점되지 않는다.
 * 오답: 카드가 붉어지고 '!' 도장, 노란 안내 알약(더 써야 할 낱말 수 / 표시된 낱말을 옮기기 / 순서 바꾸기). 틀린 낱말은 붉은 칩 + − 배지,
 *   옮겨야 할 낱말은 ⇄ 배지, 더 써야 할 낱말은 보기 칩에 + 배지. 그 뒤로는 칩을 넣고 뺄 때마다 표시가 바로 바뀐다.
 * 정답: 초록 체크 도장 → 레벨 꼬리표가 내려가고 보라 머리띠(레벨 + 주제)가 올라옴 → 0.4초 뒤 보기 칸이 내려가고 패널이 올라옴 → 0.77초 뒤 배지가 'N 뒤 복습'.
 *   한 번에 맞힌 문제만 진행 수가 오른다(틀렸다 맞히거나 정답 보기를 쓰면 '잠시 후 복습'이고 수는 그대로).
 * 정답 보기: 남은 칩이 한꺼번에 날아가 놓이고 카드가 붉어진 뒤 정답 화면으로.
 */
export default function GrammarQuiz() {
  const settings = useSettings();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [phase, setPhase] = useState<Phase>('loading');
  const [q, setQ] = useState<GrammarQuestion | null>(null);
  const [topic, setTopic] = useState<GrammarTopic | null>(null);
  const [picked, setPicked] = useState<WordCard[]>([]);
  const [check, setCheck] = useState<GrammarCheck | null>(null);
  const [wrong, setWrong] = useState(0);
  /** 정답으로 처리된 문장 (모범답안 또는 복수정답) */
  const [matched, setMatched] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const [startCount, setStartCount] = useState<number | null>(null);
  const [due, setDue] = useState<Date | null>(null);
  const [note, setNote] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [cardKey, setCardKey] = useState(0);
  const [flash, setFlash] = useState<Flash>(null);
  /** 정답 0.4초 뒤: 보기 칸 → 패널 */
  const [panelReady, setPanelReady] = useState(false);
  const [panelEnter, setPanelEnter] = useState(false);
  const [panelLeaving, setPanelLeaving] = useState(false);
  const [bankLeaving, setBankLeaving] = useState(false);
  /** 정답 0.77초 뒤: 배지가 'N 뒤 복습'으로 */
  const [revealDue, setRevealDue] = useState(false);
  const [exiting, setExiting] = useState<{ key: number; view: CardView } | null>(null);
  const [flights, setFlights] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [firstIn, setFirstIn] = useState(false);
  /** 정답 보기를 눌렀다: '확인'은 회색으로 남는다 */
  const [revealed, setRevealed] = useState(false);
  const [ko2, setKo2] = useState(false);
  const pickerRef = useRef<GrammarPicker | null>(null);
  const startedAt = useRef(Date.now());
  const started = useRef(false);
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const lineRef = useRef<HTMLDivElement | null>(null);
  const bankRef = useRef<HTMLDivElement | null>(null);
  /** 칩 움직임: 방금 놓은 칩이 떠난 자리(보기 칸), 방금 뺀 칩이 떠난 자리(답 줄), 남은 칩들의 이전 자리 */
  const flyIn = useRef<Map<number, DOMRect>>(new Map());
  const flyOut = useRef<{ id: number; from: DOMRect; text: string }[]>([]);
  const prevRects = useRef<Map<number, DOMRect>>(new Map());

  const cards = useMemo(() => (q ? buildCards(q.s) : []), [q]);
  const tier = useMemo(() => tierOf(cards), [cards]);
  const tk = useMemo(() => (q ? tokenize(q.s.en) : null), [q]);
  /**
   * 보기 칩의 폭 (2026-12-19, u7_gq): 실제 앱은 글자 폭을 기기 px(화면 폭의 1/1080 = 1/3 CSS px)로 올림한 뒤 43.9 를 더한다
   * (couldn't 207.33 → 208 + 43.9 = 251.9, 가장 좁은 칩 103.9). CSS 는 올림을 못 해서 그려진 글자 폭을 재어 넣는다.
   * 세 크기 단계 모두 같은 식을 쓴다: 새단장 캡처는 m 단계뿐이고, 옛 캡처(11월)의 칩은 식이 달라(끝 글자에 따라 올림 + 38.9 ~ 42.9) 견줄 수 없다.
   * 한 번 맞춘 칩은 data-fit 로 건너뛴다(글자 · 크기 단계가 같을 때). 글꼴이 늦게 오면 다시 잰다.
   */
  const fitBank = (again = false) => {
    const bank = bankRef.current;
    if (!bank) return;
    for (const b of bank.querySelectorAll<HTMLElement>('.gq-word')) {
      const sp = b.querySelector<HTMLElement>(':scope > span');
      if (!sp) continue;
      const key = `${tier}|${sp.textContent ?? ''}`;
      if (!again && b.dataset.fit === key) continue;
      const adv = sp.getBoundingClientRect().width;
      if (!adv) continue;
      b.style.width = `${Math.max(34.633, Math.ceil(adv * 3 - 0.05) / 3 + 14.633).toFixed(3)}px`;
      b.dataset.fit = key;
    }
  };
  const fitBankRef = useRef(fitBank);
  fitBankRef.current = fitBank;
  useLayoutEffect(() => {
    fitBankRef.current();
  });
  useEffect(() => {
    // 칩의 글꼴(Roboto)은 칩이 처음 그려질 때에야 불러온다 → 다 오면 다시 잰다
    const fonts = document.fonts;
    if (!fonts?.addEventListener) return;
    const again = () => fitBankRef.current(true);
    fonts.addEventListener('loadingdone', again);
    return () => fonts.removeEventListener('loadingdone', again);
  }, []);
  /** 히스토리 학습: 목록의 문장만 순서대로 */
  const listIds = params.get('ids')?.split(',').filter(Boolean) ?? null;
  const extraTarget = Number(params.get('target')) || 0;
  const goal = listIds ? listIds.length : Math.max(settings?.grammarGoal ?? 10, extraTarget);
  const bookmarked = useLiveQuery(async () => (q ? !!(await db.bookmarks.get(cardId('grammar', q.s.id))) : false), [q?.s.id]);

  useStatusBarColor(settings?.studyTheme === 'sky' ? '#96cbf5' : '#bce4e0', false);
  useNavBarColor(phase === 'question' || phase === 'answered' ? (phase === 'answered' && panelReady ? '#252627' : '#202122') : null);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      stopSpeaking();
      document.querySelectorAll('.gq-ghost').forEach((g) => g.remove());
    },
    [],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    later(() => setToast((t) => (t === msg ? null : t)), 2650);
  };

  const say = useCallback(
    (text: string, slow = false, rate?: number) => {
      setSpeaking(true);
      speak(text, slow, rate);
      later(() => setSpeaking(false), Math.min(6000, 900 + text.length * 75));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const load = useCallback(async () => {
    const next = await pickerRef.current?.next();
    if (!next) {
      setPhase('empty');
      return false;
    }
    setQ(next);
    setTopic((await db.gtopics.get(next.s.topic)) ?? null);
    setPicked([]);
    setCheck(null);
    setWrong(0);
    setMatched(null);
    setDue(null);
    setNote(false);
    setVoiceMsg(null);
    setFlash(null);
    setPanelReady(false);
    setRevealDue(false);
    setMoreOpen(false);
    setRevealed(false);
    setKo2(false);
    setCardKey((k) => k + 1);
    startedAt.current = Date.now();
    busy.current = false;
    setPhase('question');
    return true;
  }, []);

  useEffect(() => {
    if (!settings || started.current) return;
    started.current = true;
    (async () => {
      const solved = listIds ? 0 : modeSolved(await modeToday('grammar'));
      setCount(solved);
      setStartCount(solved);
      const p = new GrammarPicker(settings.grammarLevel ?? Math.min(30, settings.level ?? 10), listIds ? [...listIds] : null);
      await p.init();
      pickerRef.current = p;
      await load();
      // 처음 들어올 때: 보기 칸이 아래에서 올라온다 (어휘 퀴즈의 자판과 같음)
      setFirstIn(true);
      later(() => setFirstIn(false), 520);
    })().catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings, load]);

  /* ---------- 칩 움직임 ---------- */
  const rectsOfLine = () => {
    const m = new Map<number, DOMRect>();
    lineRef.current?.querySelectorAll<HTMLElement>('[data-ans]').forEach((el) => m.set(Number(el.dataset.ans), el.getBoundingClientRect()));
    return m;
  };
  const bankRect = (id: number) => bankRef.current?.querySelector<HTMLElement>(`[data-bank="${id}"]`)?.getBoundingClientRect() ?? null;

  /** 답 줄·보기 칸을 바꾸기 직전에 부른다: 지금 자리들을 적어 둔다 */
  const beforeChange = (next: WordCard[]) => {
    const now = rectsOfLine();
    prevRects.current = now;
    const nextIds = new Set(next.map((c) => c.id));
    for (const c of next) {
      if (!now.has(c.id)) {
        const r = bankRect(c.id);
        if (r) flyIn.current.set(c.id, r);
      }
    }
    for (const c of picked) {
      if (!nextIds.has(c.id)) {
        const r = now.get(c.id);
        const el = lineRef.current?.querySelector<HTMLElement>(`[data-ans="${c.id}"]`);
        if (r) flyOut.current.push({ id: c.id, from: r, text: el?.textContent ?? c.text });
      }
    }
  };

  /** 떠 있는 칩 하나를 from → to 로 0.15초 동안 옮긴다 (말해보카 실측: 150ms, 감속) */
  const fly = (text: string, from: DOMRect, to: DOMRect, done: () => void) => {
    const g = document.createElement('span');
    g.className = 'gq-ghost';
    g.lang = 'en';
    g.textContent = text;
    g.style.left = `${to.left}px`;
    g.style.top = `${to.top}px`;
    g.style.width = `${to.width}px`;
    g.style.height = `${to.height}px`;
    g.style.lineHeight = `${to.height}px`;
    g.style.fontSize = `${tier === 'l' ? 21 : tier === 's' ? 18.5 : 20}px`;
    document.body.appendChild(g);
    const end = () => {
      g.remove();
      done();
    };
    if (typeof g.animate !== 'function') {
      end();
      return;
    }
    const a = g.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'translate(0, 0)' }], { duration: 150, easing: 'ease-out' });
    a.onfinish = end;
    a.oncancel = end;
  };

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (line) {
      line.querySelectorAll<HTMLElement>('[data-ans]').forEach((el) => {
        const id = Number(el.dataset.ans);
        const to = el.getBoundingClientRect();
        const from = flyIn.current.get(id);
        if (from) {
          el.style.visibility = 'hidden';
          fly(el.textContent ?? '', from, to, () => {
            el.style.visibility = '';
          });
          return;
        }
        const p = prevRects.current.get(id);
        if (p && (Math.abs(p.left - to.left) > 0.5 || Math.abs(p.top - to.top) > 0.5) && typeof el.animate === 'function') {
          el.animate([{ transform: `translate(${p.left - to.left}px, ${p.top - to.top}px)` }, { transform: 'translate(0, 0)' }], { duration: 150, easing: 'ease-out' });
        }
      });
    }
    for (const b of flyOut.current) {
      const slot = bankRef.current?.querySelector<HTMLElement>(`[data-bank="${b.id}"]`);
      if (!slot) continue;
      slot.classList.add('landing');
      fly(b.text, b.from, slot.getBoundingClientRect(), () => slot.classList.remove('landing'));
    }
    flyIn.current.clear();
    flyOut.current = [];
    prevRects.current = new Map();
  }, [picked]);

  // 한국어 문장이 두 줄로 넘어갔는지 잰다 (카드가 바뀔 때마다)
  useLayoutEffect(() => {
    const ko = lineRef.current?.closest('.gq-card')?.querySelector<HTMLElement>('.qcard-top .ko');
    if (!ko) return;
    const lh = parseFloat(getComputedStyle(ko).lineHeight) || 24;
    setKo2(ko.scrollHeight > lh * 1.5);
  }, [cardKey, tier]);

  /* ---------- 풀기 ---------- */
  const answerCards = (en: string): WordCard[] => {
    const used = new Set<number>();
    return tokenize(en).tokens.map((w) => {
      const c = cards.find((k) => k.text.toLowerCase() === w.toLowerCase() && !used.has(k.id))!;
      used.add(c.id);
      return c;
    });
  };

  const tapCard = (c: WordCard) => {
    if (phase !== 'question' || busy.current || picked.some((p) => p.id === c.id)) return;
    const next = [...picked, c];
    beforeChange(next);
    setPicked(next);
    if (check && q) setCheck(checkGrammar(q.s, next, cards));
  };

  const untap = (c: WordCard) => {
    if (phase !== 'question' || busy.current) return;
    const next = picked.filter((p) => p.id !== c.id);
    beforeChange(next);
    setPicked(next);
    if (check && q) setCheck(next.length ? checkGrammar(q.s, next, cards) : null);
  };

  /** 정답 처리. clean = 한 번에 맞힘 (이때만 진행 수가 오른다) */
  const finish = async (asFailed: boolean, en: string, byVoice = false) => {
    if (!q || busy.current) return;
    busy.current = true;
    const clean = !asFailed && wrong === 0;
    setMatched(en);
    setCheck(null);
    setVoiceMsg(null);
    setFlash({ kind: asFailed ? 'wrong' : 'correct', key: Date.now() });
    if (!asFailed) sfx('correct');
    setPhase('answered');
    // 보기 칸 → 패널 (정답 0.4초 뒤, 0.12초 동안), 배지 0.77초 뒤, 익룡은 진행 수가 오를 때만
    later(() => {
      setPanelReady(true);
      setBankLeaving(true);
      setPanelEnter(true);
      later(() => setBankLeaving(false), 120);
      later(() => setPanelEnter(false), 450);
    }, 400);
    later(() => setRevealDue(true), 770);
    if (clean && !listIds) {
      // 진행 수는 맞힌 순간 바로 오른다 (기록이 끝나면 저장된 값으로 다시 맞춘다)
      setCount((c) => c + 1);
      setFlights((f) => f + 1);
    }
    if (settings?.autoSpeak !== false && !byVoice) later(() => say(en, settings?.speechRate === 'slow'), 250);
    try {
      const res = await recordModeAnswer(
        'grammar',
        q.s.id,
        { clean, wrong, failed: asFailed, elapsedMs: Date.now() - startedAt.current, counts: clean, firstCleanDays: 120 },
        goal,
      );
      pickerRef.current?.note(q.s.id);
      setCount(listIds ? (c) => c + 1 : res.solved);
      setDue(res.row.due);
    } catch (err) {
      console.error('grammar finish failed', err);
      showToast('기록 중 문제가 생겼어요.');
    }
  };

  const submit = () => {
    if (!q || !picked.length || phase !== 'question' || busy.current) return;
    const r = checkGrammar(q.s, picked, cards);
    if (r.status === 'correct') {
      void finish(false, r.matched ?? q.s.en);
      return;
    }
    setCheck(r);
    setVoiceMsg(null);
    setWrong((n) => n + 1);
    setFlash({ kind: 'wrong', key: Date.now() });
    sfx('wrong');
  };

  const showAnswer = () => {
    if (phase !== 'question' || !q || busy.current) return;
    const ans = answerCards(q.s.en);
    beforeChange(ans);
    setPicked(ans);
    setRevealed(true);
    void finish(true, q.s.en);
  };

  const sayAnswer = async () => {
    if (!q || listening || phase !== 'question') return;
    setVoiceMsg(null);
    setListening(true);
    try {
      const alts = await recognizeOnce();
      const best = Math.max(...alts.map((a) => speechMatchRate(a, q.s.en)));
      if (best >= 0.85) {
        const ans = answerCards(q.s.en);
        beforeChange(ans);
        setPicked(ans);
        void finish(false, q.s.en, true);
      } else {
        setVoiceMsg(`'${alts[0] ?? ''}'(이)라고 들렸어요. 다시 말해 보세요.`);
        setWrong((n) => n + 1);
      }
    } catch (e) {
      if (!(e instanceof Error && (e.message === 'aborted' || e.message === 'no-speech'))) setVoiceMsg(voiceErrorMessage(e));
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
      const best = Math.max(...alts.map((a) => speechMatchRate(a, matched ?? q.s.en)));
      const pct = Math.round(best * 100);
      showToast(`${best >= 0.95 ? 'Perfect!' : best >= 0.8 ? 'Great!' : best >= 0.6 ? 'Good!' : 'Nice try!'} ${pct}% 일치`);
    } catch (e) {
      if (!(e instanceof Error && (e.message === 'aborted' || e.message === 'no-speech'))) showToast(voiceErrorMessage(e));
    } finally {
      setListening(false);
    }
  };

  /** 이번 학습의 목표를 채웠는가 (하루 목표는 이번 학습 중에 채웠을 때만) — 채우면 '다음 문제'가 초록 '학습 완료' */
  const reachedTarget = !listIds && count >= goal && (extraTarget > 0 || (startCount != null && startCount < goal));

  /** '학습 완료'를 눌러 나가는 중 (두 번 눌리지 않게) */
  const leaving = useRef(false);
  const next = async () => {
    if (phase !== 'answered' || !view) return;
    if (reachedTarget) {
      if (leaving.current) return;
      leaving.current = true;
      stopSpeaking();
      await finishWithStreakPop();
      nav('/');
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    const snap = { key: cardKey, view: { ...view, flash: null } };
    const ok = await load();
    if (!ok) return;
    // 지난 카드는 왼쪽으로 빠지고(0.3초) 새 카드가 오른쪽에서 들어온다. 0.17초 뒤 보기 칸이 올라와 패널을 덮는다
    setExiting(snap);
    later(() => setExiting((e) => (e?.key === snap.key ? null : e)), 300);
    setPanelLeaving(true);
    later(() => setPanelLeaving(false), 300);
  };

  if (!settings || phase === 'loading') return <div className="quiz-screen vocab-quiz grammar-quiz quiz-loading" />;
  if (phase === 'empty') {
    return (
      <div className="quiz-screen center col gap">
        <Mascot size={110} />
        <p className="quiz-msg">{listIds ? '히스토리 학습을 마쳤어요' : '지금 풀 문법 문제가 없어요'}</p>
        {!listIds && <p className="muted-light small">복습할 문장은 아직 때가 안 됐고, 새 문장도 모두 학습했어요.</p>}
        <button className="btn primary" onClick={() => (listIds ? nav(-1) : nav('/all?mode=grammar'))}>
          돌아가기
        </button>
      </div>
    );
  }
  if (!q || !tk) return null;

  const answered = phase === 'answered';
  // 정답 뒤: 칩의 글자를 정답 문장의 낱말로 바꾸고(대소문자), 마지막 칩에 문장 부호를 붙인다
  const doneTk = answered ? tokenize(matched ?? q.s.en) : null;
  const words = doneTk ? doneTk.tokens.map((w, i) => (i === doneTk.tokens.length - 1 ? w + doneTk.end : w)) : displayAnswer(picked.map((c) => c.text));
  const view: CardView = {
    q,
    topic,
    chips: picked.map((c, i) => ({ id: c.id, text: words[i] ?? c.text, mark: answered ? null : check?.marks[i] })),
    end: answered ? '' : tk.end,
    answered,
    dueText: answered && revealDue ? (due ? dueBadge(due) : '잠시 후 복습') : null,
    flash,
    hint: answered ? null : (check?.message ?? voiceMsg),
    tier,
    ko2,
  };
  const plus = new Set(check?.plus ?? []);
  const showPanel = answered && panelReady;
  const alts = q.s.alts ?? [];

  const tools: PanelTool[] = [
    { key: 'slow', icon: 'turtle', label: '듣기평가 속도', onClick: () => say(matched ?? q.s.en, true) },
    { key: 'note', icon: 'notew', label: '오답 노트', onClick: () => setNote((v) => !v), badge: alts.length || undefined, active: note },
    { key: 'say', icon: 'micFill', label: '말해보기', onClick: () => void sayIt() },
    { key: 'dict', icon: 'search', label: '사전 검색', onClick: () => nav('/dict') },
    {
      key: 'mark',
      icon: 'bookmark',
      label: '북마크',
      active: !!bookmarked,
      onClick: () => void toggleBookmark('grammar', q.s.id).then((on) => showToast(on ? '북마크에 담았어요.' : '북마크에서 뺐어요.')),
    },
  ];
  const female = settings.voiceGender === 'female';
  const moreRows: MoreAction[][] = [
    [
      { key: 'x05', icon: 'play', label: 'x0.5 듣기', onClick: () => say(matched ?? q.s.en, false, 0.5) },
      { key: 'x08', icon: 'play', label: 'x0.8 듣기', onClick: () => say(matched ?? q.s.en, false, 0.8) },
      { key: 'voice', icon: 'voices', label: '다른 성별 음성', onClick: () => void saveSettings({ voiceGender: female ? 'male' : 'female' }).then(() => say(matched ?? q.s.en)) },
    ],
  ];
  const noop = () => undefined;

  return (
    <div className={`quiz-screen vocab-quiz grammar-quiz theme-${settings.studyTheme}${answered ? ' answered' : ''}${note && showPanel ? ' gnote-open' : ''}`}>
      <QuizScene theme={settings.studyTheme} />
      {settings.studyTheme !== 'sky' && <GqFar />}
      <QuizTop count={count} total={goal} onLeave={() => nav('/')} onSettings={() => nav('/settings/mode/grammar')} />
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
                    <GCard view={exiting.view} />
                  </div>
                </div>
              )}
              <div className="card-slide" key={cardKey}>
                <div className="card-rel">
                  <GCard view={view} lineRef={lineRef} onUntap={(id) => { const c = picked.find((p) => p.id === id); if (c) untap(c); }} />
                  {!showPanel && (
                    <button className={`gq-mic ${listening ? 'listening' : ''}`} onClick={() => void sayAnswer()} disabled={!canRecognize()} aria-label="말로 답하기">
                      <svg viewBox="0 0 59.333 59.333" aria-hidden="true">
                        {/* 2026-12-19 새단장 캡처(u7_gq)에서 딴 윤곽(trace.py, 기기 px): 그림 상자 x 903~957 · y 1719~1802 = 원(841 · 1671 에서 시작)의 왼쪽 위에서 62 · 48 */}
                        <path transform="translate(20.667 16) scale(0.33333)" d="M52.88 46.62L51.62 45.38L50.88 45.12L48.38 45.38L47.12 46.62L46.88 47.62L44.62 51.38L39.88 56.12L35.12 58.88L30.38 60.12L24.12 60.12L19.12 58.88L18.12 58.12L17.12 57.88L16.38 57.12L15.38 56.88L10.88 52.88L8.12 49.12L7.12 46.62L5.12 45.38L3.62 45.38L2.62 45.88L1.12 47.62L0.88 48.88L3.38 53.88L5.62 56.88L9.62 60.88L13.88 63.62L15.12 63.88L16.62 64.88L17.38 64.88L19.38 65.88L23.38 66.38L24.12 67.12L24.12 75.88L23.62 76.38L16.12 76.38L14.12 77.88L13.62 78.88L13.62 80.12L14.88 81.88L16.62 82.62L37.62 82.62L39.38 81.88L40.62 80.12L40.38 78.38L39.38 77.12L38.12 76.38L30.62 76.38L29.88 75.62L29.88 67.38L31.12 66.38L35.12 65.88L36.88 64.88L37.62 64.88L38.62 64.12L40.38 63.62L45.12 60.38L49.12 56.38L51.62 52.62L53.38 48.88L53.38 47.88ZM24.88 0.12L21.12 1.12L17.62 3.12L15.12 5.38L12.38 9.62L11.12 14.38L11.12 39.38L12.12 42.38L12.12 43.38L13.12 45.38L14.62 47.62L17.12 50.12L19.62 51.88L24.88 53.62L27.88 53.88L32.62 52.62L36.38 50.62L39.12 48.12L41.88 43.88L42.88 40.38L42.88 13.38L41.88 9.62L39.88 6.38L36.88 3.38L33.12 1.12L30.62 0.38Z" fill="currentColor" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="scene-row" />
      </main>

      <div className={`quiz-bottom${firstIn ? ' first' : ''}`}>
        {(showPanel || panelLeaving) && (
          <AfterPanel
            className={!showPanel && panelLeaving ? 'leave' : panelEnter ? 'enter' : ''}
            noBubble
            answer=""
            answerIsWord={false}
            onBubble={noop}
            wrongCount={0}
            listening={listening && showPanel}
            onStopListening={noop}
            examplesOpen={false}
            wrongsOpen={note}
            onExamples={noop}
            onWrongs={noop}
            onSay={noop}
            onInfo={noop}
            onWordbook={noop}
            inWordbook={false}
            onSlow={noop}
            speaking={speaking}
            tools={tools}
            bigFirst={{ icon: <BigBook />, label: '문법 사전', onClick: () => nav(`/grammar-dict/${q.s.topic}`) }}
            onReplay={() => say(matched ?? q.s.en, settings.speechRate === 'slow')}
            onNext={() => void next()}
            finish={reachedTarget && showPanel}
            onMore={() => setMoreOpen((v) => !v)}
            moreOpen={moreOpen && showPanel}
            moreRows={moreRows}
            above={
              note && showPanel ? (
                <div className="gq-note">
                  <div className="gq-note-sec">
                    <span className="gq-tag is-model">모범답안</span>
                    <p className="gq-note-en">
                      {q.s.en}
                    </p>
                    <p className="gq-note-ko">
                      <KoText text={q.s.ko} />
                    </p>
                  </div>
                  {alts.map((a, i) => (
                    <div key={i} className="gq-note-sec is-alt">
                      <span className="gq-tag is-alt">복수정답</span>
                      <p className="gq-note-en">
                        {diffWords(q.s.en, a.en).map((x, k) => (
                          <span key={k} className={x.diff ? 'diff' : ''}>
                            {k > 0 ? ' ' : ''}
                            {x.w}
                          </span>
                        ))}
                      </p>
                      <p className="gq-note-ko">
                        <KoText text={a.note} />
                      </p>
                    </div>
                  ))}
                </div>
              ) : null
            }
          />
        )}
        {(!showPanel || bankLeaving) && (
          <div className={`quiz-input gq-input gq-t${tier} ${bankLeaving ? 'leave' : panelLeaving ? 'enter' : ''}`}>
            <div className="gq-bank" ref={bankRef}>
              {cards.map((c) => {
                const used = picked.some((p) => p.id === c.id);
                return (
                  <button key={c.id} data-bank={c.id} className={`gq-word${used ? ' used' : ''}`} lang="en" onClick={() => tapCard(c)} disabled={used || answered}>
                    {plus.has(c.id) && !used && <GBadge kind="plus" />}
                    <span>{c.text}</span>
                  </button>
                );
              })}
            </div>
            <div className="gq-actions">
              <button className="gq-show" onClick={showAnswer} disabled={answered}>
                <GqReveal />
                <span>정답 보기</span>
              </button>
              <button className={`gq-submit${picked.length && !revealed ? ' on' : ''}`} onClick={submit} disabled={!picked.length || answered}>
                확인
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** 문법 카드: 레벨 꼬리표(정답 뒤에는 보라 머리띠) + 배지 + 한국어 문장 + 안내 알약 + 답 줄 */
function GCard({ view, lineRef, onUntap }: { view: CardView; lineRef?: React.RefObject<HTMLDivElement | null>; onUntap?: (id: number) => void }) {
  const { q, topic, flash, answered } = view;
  const level = topic?.level ?? String(q.s.levelNum);
  const flashCls = flash ? `is-${flash.kind}` : '';
  return (
    <div className={`qcard-wrap gq-wrap gq-t${view.tier}${view.ko2 ? ' ko2' : ''}${answered ? ' done' : ''}`}>
      <div className="qcard-head">
        <span className="qcard-tab">
          레벨 {level} <span className="tab-q">?</span>
        </span>
        {answered && (
          <div className="gq-band">
            <span className="gq-band-lv">레벨 {level}</span>
            <span className="gq-band-title">
              <KoText text={topic?.title ?? ''} />
            </span>
          </div>
        )}
        <div className="qcard-badges">
          {view.dueText ? (
            <span className="gq-due">{view.dueText}</span>
          ) : q.isNew ? (
            <span className="badge-new">New</span>
          ) : q.card?.last_review ? (
            <span className="badge-ago">{formatAgo(q.card.last_review)}</span>
          ) : null}
        </div>
      </div>
      <div className={`qcard gq-card ${flashCls}`} key={flash?.key ?? 0}>
        {flash?.kind === 'correct' && (
          <span className="mark-check" aria-hidden="true">
            <svg viewBox="0 0 65.500 51.700">
              <polygon points="0,25.200 20.500,12.800 30.500,31.100 50,0 65.500,11.400 31.900,51.700" fill="currentColor" />
            </svg>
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
        <div className="qcard-top">
          <p className="ko">
            <KoText text={q.s.ko} />
          </p>
        </div>
        {view.hint && (
          <div className="gq-pill">
            <svg className="gq-bulb" viewBox="0 0 24.200 26" aria-hidden="true">
              {/* 플립 실측: 빛살까지 24.2 × 26, 알 지름 15.8, 속의 번개는 밝은 색 */}
              <circle cx="12.100" cy="12.400" r="7.900" fill="currentColor" />
              <rect x="8.400" y="17" width="7.400" height="4.700" rx="1.200" fill="currentColor" />
              <rect x="9" y="23" width="6.200" height="2.400" rx="1.200" fill="currentColor" />
              <path d="M13.700 6.900 8.500 13.500h3.100l-1.300 4.700 5.200-6.700h-3.100z" fill="#f3e2b4" />
              <path d="M12.100.700v1.900M4.400 3.600l1.400 1.500M19.800 3.600l-1.400 1.500M.700 12.400h1.900M21.600 12.400h1.900" fill="none" stroke="#d8ae4c" strokeWidth="1.300" strokeLinecap="round" />
            </svg>
            <span>
              <KoText text={view.hint} />
            </span>
          </div>
        )}
        <div className="qcard-bottom">
          <div className="gq-line" ref={lineRef} lang="en">
            {view.chips.map((c) => (
              <button key={c.id} data-ans={c.id} className={`gq-chip ${c.mark ?? ''}`} onClick={() => onUntap?.(c.id)} disabled={answered || !onUntap}>
                {c.mark === 'wrong' && <GBadge kind="minus" />}
                {c.mark === 'swap' && <GBadge kind="swap" />}
                {c.text}
              </button>
            ))}
            {/* 의문문: 아직 아무것도 놓지 않았을 때 답 줄에 안내가 비친다 (말해보카) */}
            {view.end === '?' && view.chips.length === 0 && (
              <span className="gq-ph" lang="ko">
                의문문으로 만들어 주세요
              </span>
            )}
            {view.end && <span className="gq-end">{view.end}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 카드 뒤의 먼 산 (2026-12-19, u7_gq): 실제 앱의 풍경은 카드 양옆 틈(x 0~40 · 1040~1080 /1080)으로 y 906 부터 옅은 산이 비친다.
 * 직접 그린 그림이다 — 그 두 틈에서 잰 색과 경계의 높이 · 기울기만 맞췄고, 카드에 가리는 가운데는 지어 그렸다(카드가 넘어갈 때만 보인다).
 * 좌표는 기기 px(화면 y 890~1484 — 그 아래는 풍경 그림의 옅은 바탕이 덮는다). 풍경(scene-layer)은 제 상자 위로 하늘색을 칠하므로 그 뒤에 두면 가려진다 →
 * 풍경 다음에 놓고 풍경의 위 끝(1484)에서 끊는다. 뿌리의 자식 규칙(position · z-index 1)에서 빠지도록 quiz-bg-deco 를 같이 단다.
 *   색은 넷뿐이다(고른 면의 평균): 하늘 #bce4e0 · 안개 띠 #d7f1ed · 밝은 산 #effbec · 산의 몸과 아래 띠 #def2e7.
 *   오른쪽: 안개 띠 위 끝 912.5(x 1045) ~ 906.5(x 1076), 밝은 산 982 ~ 977 부터, 아래 띠 1403.6(x 1045) · 1408.3(x 1060) · 1415.5(x 1076) 부터
 *   왼쪽: 번지는 테(966 ~ 972, x 20) 아래 밝은 머리 973 ~ 1009, 그 아래 몸, 비스듬한 밝은 면(x 5 · 20 · 36 에서 1498 · 1447 · 1390), 아래 띠 1511 부터
 */
function GqFar() {
  const hill = 'M-20 995.6L36 965C150 902 250 870 330 870C520 870 700 1050 900 1330L1080 1500V1610H-20Z';
  const ridge = 'M-20 995.6L36 965C150 902 250 870 330 870C520 870 700 1050 900 1330L1080 1500';
  return (
    <div className="quiz-bg-deco gq-far" aria-hidden="true">
      <svg viewBox="0 890 1080 594" preserveAspectRatio="none">
        <clipPath id="gq-far-hill">
          <path d={hill} />
        </clipPath>
        <path d="M1080 905.7L1045 912.5C900 941 720 985 520 1010V1610H1080Z" fill="#d7f1ed" />
        <path d="M1080 977.2L1076 977.4L1060 978.2L1045 982C900 1005 760 1030 600 1050V1610H1080Z" fill="#effbec" />
        <path d={ridge} fill="none" stroke="#cdeee8" strokeWidth="14" />
        <path d={ridge} fill="none" stroke="#def3ee" strokeWidth="7" />
        <path d={hill} fill="#effbec" />
        <path d="M-20 1009.5H44C180 1009.5 300 985 420 1000C600 1022 760 1150 900 1330L1080 1500V1610H-20Z" fill="#def2e7" clipPath="url(#gq-far-hill)" />
        <path d="M-4 1528.6L5 1498L20 1447L36 1390L133 1047Q140 1030 150 1046L420 1511H-4Z" fill="#effbec" />
        <path d="M1080 1417.3L1076 1415.5L1060 1408.3L1045 1403.6C900 1350 780 1300 680 1300C520 1300 420 1420 300 1511H-20V1610H1080Z" fill="#def2e7" />
      </svg>
    </div>
  );
}

/** '정답 보기' 단추의 체크 (2026-12 새단장): 직접 그린 굽은 체크. 좌표는 기기 px — 상자 58 x 64 (실제 58.00 x 63.87, 넓이 1419 | 1439) */
function GqReveal() {
  return (
    <svg className="gq-reveal" viewBox="0 0 58 64" width="19.333" height="21.333" aria-hidden="true">
      <path d="M0 37 L12 23.5 C14.5 31 17.5 39 22.5 47.5 C24.5 28 32.5 10.5 47.5 0 C53 5 56.5 12 58 19 C45 29 34 44.5 27.5 64 C14 59.5 3.5 50 0 37Z" fill="currentColor" />
    </svg>
  );
}

/** 칩 왼쪽 위의 작은 동그라미 배지 (지름 13): −(빼야 할 낱말) · ↔(옮길 낱말) · +(더 써야 할 낱말) */
function GBadge({ kind }: { kind: 'minus' | 'swap' | 'plus' }) {
  return (
    <i className={`gq-badge ${kind}`} aria-hidden="true">
      <svg viewBox="0 0 13 13">
        {kind === 'minus' && <rect x="3" y="5.600" width="7" height="1.800" rx="0.900" fill="#fff" />}
        {kind === 'plus' && <path d="M5.600 3h1.800v2.600H10v1.800H7.400V10H5.600V7.400H3V5.600h2.600z" fill="#fff" />}
        {kind === 'swap' && <path d="M1.900 6.500 4.800 4v1.700h3.400V4l2.900 2.500L8.200 9V7.300H4.800V9z" fill="#fff" />}
      </svg>
    </i>
  );
}
