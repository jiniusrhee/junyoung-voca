import { useRef, type ReactNode } from 'react';
import { answerWords, layoutSentence, splitBold, splitInput } from '../lib/text';
import type { StoredWord, Tone, WordSentence } from '../types';
import Icon from './Icon';
import { enRuns, enTextItems, useEnLayout, useExWords, useLabelCeil, useSegCeil, type EnItem } from './EnWords';
import KoText from './KoText';
import { CheckStamp, QHeart } from './QuizIcons';

/** 카드 오른쪽 위 배지: New / N일 전 / 재도전(틀렸던 단어) / N 뒤 복습(정답 뒤) — 말해보카 */
export type CardBadge = { kind: 'new' } | { kind: 'ago'; text: string } | { kind: 'retry' } | { kind: 'due'; text: string };

/** 카드 반응: wrong = '!' 도장 + 카드가 1초 붉어짐(오타 포함 모든 오답 — 말해보카 실측 2026-11-10), correct = 초록 체크 도장 */
export type CardFlash = { kind: 'wrong' | 'correct'; key: number } | null;

interface Props {
  word: StoredWord;
  sentence: WordSentence;
  /** 문제 풀이 중(question) / 정답 후(answered) */
  state: 'question' | 'answered';
  input: string;
  showedAnswer: boolean;
  showCaret: boolean;
  blankMatchesLength: boolean;
  flash: CardFlash;
  feedback: { tone: Tone; msg: string; mask?: { text: string; bad: boolean }[] } | null;
  /** 힌트로 보여 준 앞글자: 입력이 비어 있을 때 첫 칸에 주황 고스트로 남는다 (말해보카 실측) */
  hintText?: string;
  /** 오답 말풍선의 ♥: 이 설명을 좋아하는 오답노트에 담기 */
  onFavoriteNote?: () => void;
  noteFavorite?: boolean;
  badge: CardBadge;
  /** 정답 뒤 배지 왼쪽의 ♥ 버튼 (말해보카: 정답 0.55초 뒤에 나타남) */
  heart: boolean;
  favorite: boolean;
  onToggleFavorite: () => void;
  onLevelHelp: () => void;
  onBadgeHelp?: () => void;
  /** [어휘 출처] 줄 */
  source?: string;
  overlay?: ReactNode;
  levelHelp?: boolean;
}

export function KoSentence({ ko }: { ko: string }) {
  return (
    <>
      {splitBold(ko).map((s, i) =>
        s.bold ? (
          <em key={i} className="hl">
            <KoText text={s.text} />
          </em>
        ) : (
          <span key={i}>
            <KoText text={s.text} />
          </span>
        ),
      )}
    </>
  );
}

/** 빈칸에 정답이 채워진 영어 문장 (정답 단어는 초록 칸) */
export function FilledSentence({ sentence }: { sentence: WordSentence }) {
  const words = answerWords(sentence.answer);
  return (
    <>
      {layoutSentence(sentence.en, sentence.answer).map((seg, i) =>
        seg.kind === 'text' ? (
          <span key={i}>{seg.text}</span>
        ) : (
          <span key={i} className="blank filled">
            {words[seg.idx]}
          </span>
        ),
      )}
    </>
  );
}

/**
 * '다른 예문' 카드의 영어 문장 — 실제 앱처럼 낱말마다 따로 놓이는 판(글자 56/1080, 판 사이 14.37 — lib/enLayout.ts 의 EX_GAP).
 * 정답 낱말은 초록 판 하나이고, 바로 뒤의 문장부호는 그 판의 끝(올림한 폭)에 붙는다.
 */
export function ExSentence({ sentence }: { sentence: WordSentence }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useExWords(ref);
  const words = answerWords(sentence.answer);
  const items: EnItem[] = [];
  layoutSentence(sentence.en, sentence.answer).forEach((seg, i) => {
    if (seg.kind === 'text') items.push(...enTextItems(seg.text, `t${i}`));
    else
      items.push({
        node: (
          <span key={i} className="ew ex-ans">
            <span className="ew-a">{words[seg.idx]}</span>
          </span>
        ),
      });
  });
  return (
    <p className="ex-en enw" lang="en" ref={ref}>
      {enRuns(items)}
    </p>
  );
}

export default function QuizCard(p: Props) {
  const { word, sentence, state, input, showedAnswer, flash, feedback, badge, onFavoriteNote, noteFavorite, hintText = '' } = p;
  const words = answerWords(sentence.answer);
  const typed = splitInput(input, words.length);
  // 힌트로 보여 준 글자를 칸별로 나눈 것 (입력을 다 지웠을 때의 주황 고스트, 정답 보기의 초록 부분에 쓴다)
  const hintParts = splitInput(hintText, words.length);
  const spaces = (input.replace(/^\s+/, '').match(/ /g) || []).length;
  const active = Math.min(spaces, words.length - 1);
  const flashCls = flash ? `is-${flash.kind}` : '';
  // 말해보카: 정답 보기를 누르면 입력이 비워지고 정답 전체가 칸에 비친다 (힌트로 본 앞글자는 초록, 나머지는 주황). 한 글자라도 치면 사라진다
  const ghostFull = showedAnswer && input === '';
  const enRef = useRef<HTMLParagraphElement>(null);
  useEnLayout(enRef);
  // 실제 앱의 글은 라벨마다 폭이 정수(올림)다 — 강조 낱말 뒤의 한국어 · 출처 줄의 끝 자리가 그만큼 다르다(lib/enLayout.ts)
  const koRef = useRef<HTMLParagraphElement>(null);
  useSegCeil(koRef);
  const srcRef = useRef<HTMLParagraphElement>(null);
  useLabelCeil(srcRef);

  const blankNode = (idx: number, key: number): ReactNode => {
    const target = words[idx];
    if (state === 'answered') {
      return (
        <span key={key} className="blank filled">
          {target}
        </span>
      );
    }
    const t = typed[idx];
    // 칸 너비 = 정답 글자의 실제 너비(같은 글꼴로 숨겨서 잼). 더 길게 치면 글자에 맞춰 늘어난다 (말해보카)
    const sizer = p.blankMatchesLength ? target : 'abc';
    // 앞 칸이 맞으면 초록으로 잠긴다
    const ok = idx < active && t.toLowerCase() === target.toLowerCase();
    const isActive = idx === active;
    return (
      <span key={key} className={`blank ${isActive ? 'active' : ''} ${ok ? 'ok' : ''}`}>
        <span className="blank-text">
          {ghostFull ? (
            <>
              {p.showCaret && isActive && <span className="caret" />}
              {hintParts[idx] && <span className="ghost pre">{target.slice(0, hintParts[idx].length)}</span>}
              <span className="ghost">{target.slice(hintParts[idx]?.length ?? 0)}</span>
            </>
          ) : (
            <>
              <span className="typed">{ok ? target : t}</span>
              {p.showCaret && isActive && <span className="caret" />}
              {input === '' && hintParts[idx] && <span className="ghost">{hintParts[idx]}</span>}
            </>
          )}
        </span>
        <span className="blank-size" aria-hidden="true">
          {sizer}
        </span>
      </span>
    );
  };
  // 문장을 낱말 판 · 띄어쓰기 · 빈칸으로 푼다. 띄어쓰기 없이 붙은 것(빈칸 + 's · 하이픈으로 이은 빈칸들)은 enRuns 가 한 덩이로 묶는다
  const enItems: EnItem[] = [];
  layoutSentence(sentence.en, sentence.answer).forEach((seg, i) => {
    if (seg.kind === 'text') enItems.push(...enTextItems(seg.text, `t${i}`));
    else enItems.push({ node: blankNode(seg.idx, i) });
  });

  return (
    // qc2: 2026-12 새단장 뒤의 카드 머리 — 카드 뒤의 초록 받침(위로 6 비친다)에 레벨 탭이 달려 있고, 배지는 받침 위에 선 탭 모양이다 (styles/quiz.css 맨 끝)
    <div className="qcard-wrap qc2">
      <div className="qcard-head">
        <button className="qcard-tab" onClick={p.onLevelHelp}>
          레벨 {word.level} <span className="tab-q">?</span>
        </button>
        <div className="qcard-badges">
          {p.heart && (
            <button className={`heart-btn ${p.favorite ? 'on' : ''}`} onClick={p.onToggleFavorite} aria-label="좋아하는 문장">
              <QHeart />
            </button>
          )}
          {badge.kind === 'new' && (
            <button className="badge-new" onClick={p.onBadgeHelp}>
              New
            </button>
          )}
          {badge.kind === 'ago' && (
            <button className="badge-ago" onClick={p.onBadgeHelp}>
              {badge.text}
            </button>
          )}
          {badge.kind === 'retry' && (
            <button className="badge-retry" onClick={p.onBadgeHelp}>
              재도전 <span className="tab-q">?</span>
            </button>
          )}
          {badge.kind === 'due' && (
            <button className="badge-due" onClick={p.onBadgeHelp}>
              {badge.text}
            </button>
          )}
        </div>
      </div>
      {p.levelHelp && <div className="level-help">레벨은 단어의 난이도예요. 1이 가장 일상적인 단어, 30이 가장 어려운 단어예요.</div>}
      <div className={`qcard ${flashCls}`} key={flash?.key ?? 0}>
        {flash?.kind === 'correct' && (
          <span className="mark-check" aria-hidden="true">
            {/* 실제 1.2.441(녹화 ans1): 굽은 체크가 펜으로 쓰듯 그려지고(답한 순간부터 0.3초) 1.28초 뒤 한 프레임에 사라진다 — QuizIcons 의 CheckStamp */}
            <CheckStamp />
          </span>
        )}
        {flash?.kind === 'wrong' && (
          <span className="mark-bang" aria-hidden="true">
            {/* 느낌표 도장: 위가 넓은 사다리꼴(살짝 기울어짐) + 둥근 점, 17.7 × 46.7. 누른 뒤 67ms 에 바로 나타나 1.18초에 사라진다 */}
            <svg viewBox="0 0 17.667 46.667">
              <polygon points="1.800,0 17.300,2.600 11.800,32.300 1.300,30.100" fill="currentColor" />
              <circle cx="6.030" cy="40.500" r="6.100" fill="currentColor" />
            </svg>
          </span>
        )}
        <div className="qcard-top">
          {sentence.ctx && (
            <p className="ctx">
              <KoText text={sentence.ctx} />
            </p>
          )}
          <p className="ko" ref={koRef}>
            <KoSentence ko={sentence.ko} />
          </p>
          {sentence.note && (
            <p className="note">
              ※ <KoText text={sentence.note} />
            </p>
          )}
        </div>
        {feedback && (
          <div className={`pill ${feedback.tone}`}>
            <span>
              {feedback.mask && (
                <>
                  <span lang="en">
                    {feedback.mask.map((m, k) => (
                      <b key={k} className={m.bad ? 'mask-bad' : 'mask-ok'}>
                        {m.text}
                      </b>
                    ))}
                  </span>
                  {' - '}
                </>
              )}
              <KoText text={feedback.msg} />
            </span>
            {feedback.tone !== 'info' && onFavoriteNote && (
              <button className={`pill-heart ${noteFavorite ? 'on' : ''}`} onClick={onFavoriteNote} aria-label="오답노트에 담기">
                <Icon name={noteFavorite ? 'heartFill' : 'heart'} size={18} />
              </button>
            )}
          </div>
        )}
        <div className="qcard-bottom">
          {/* 낱말마다 따로 놓이는 판(.ew) — 실제 앱의 배치 규칙은 lib/enLayout.ts. 폭 · 자리는 useEnLayout 이 입힌다 */}
          <p className="en enw" lang="en" ref={enRef}>
            {enRuns(enItems)}
          </p>
          <p className="source" ref={srcRef}>
            [어휘 출처] {p.source ?? `준영보카 레벨 ${word.level} 단어장`}
          </p>
        </div>
        {p.overlay}
      </div>
    </div>
  );
}
