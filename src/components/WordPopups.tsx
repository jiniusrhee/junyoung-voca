import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState, type ReactNode } from 'react';
import { db } from '../db';
import { firstChip, partLabel, partSpan, relatedWords } from '../lib/etym';
import { speak } from '../lib/speech';
import { wordForms } from '../lib/wordForms';
import type { Alt, EtymPart, Tone, WordEntry } from '../types';
import WrongItem from './WrongItem';

/** 낱말 상세의 탭 팝업(변화형 · 어원 · 헷갈리는 답) — 실측은 styles/wordpop.css.
 *  어두운 막(.modal-dim)을 누르거나 × · 폰의 뒤로 가기(lib/nativeBack.ts 가 가장 위의 .modal-dim 을 누른다)로 닫힌다. */

export type WordPopupKind = 'forms' | 'etym' | 'alts';

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

/** 얇은 X (실측 잉크 35 x 35/1080, 끝이 둥근 획, #70777c) */
function WdpX() {
  return (
    <svg width="11.667" height="11.667" viewBox="0 0 11.667 11.667" aria-hidden="true">
      <path d="M0.5 0.5L11.167 11.167M11.167 0.5L0.5 11.167" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function WdpShell({
  kind,
  title,
  onClose,
  children,
  foot,
}: {
  kind: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <div className={`modal-dim wdp wdp-${kind}`} onClick={onClose}>
      <div className="wdp-box" role="dialog" aria-label={title} onClick={stop}>
        <header className="wdp-head">
          <h2 className="wdp-title">{title}</h2>
          <button className="wdp-x" onClick={onClose} aria-label="닫기">
            <WdpX />
          </button>
        </header>
        <div className="wdp-scroll">{children}</div>
        {foot}
      </div>
    </div>
  );
}

/** 스피커와 소리 물결 (실측 잉크 36 x 29/1080, #6263b2) — 우리 그림 */
function WdpSpeaker() {
  return (
    <svg width="13" height="10.4" viewBox="0 0 12 9.667" aria-hidden="true">
      <path d="M0 3.1H2.2L5.2 0.4V9.267L2.2 6.567H0Z" fill="currentColor" />
      <path d="M7.1 2.9Q8.3 4.833 7.1 6.767M9.1 1.3Q11.4 4.833 9.1 8.367" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
    </svg>
  );
}

export function FormsPopup({ word, onClose, quick, onQuick }: { word: WordEntry; onClose: () => void; quick: boolean; onQuick: (on: boolean) => void }) {
  const sections = useMemo(() => wordForms(word), [word]);
  return (
    <WdpShell
      kind="forms"
      title="변화형"
      onClose={onClose}
      foot={
        <label className="wdp-quick">
          <span className="wdp-quick-t">퀵버튼 사용하기</span>
          <input type="checkbox" checked={quick} onChange={(e) => onQuick(e.target.checked)} />
          <span className="wdp-switch" />
        </label>
      }
    >
      {sections.map((sec) => (
        <section key={sec.kind} className={`wdp-sec wdp-${sec.kind}`}>
          <h3 className="wdp-sec-t">{sec.title}</h3>
          {sec.rows.map((r) => (
            <div key={r.label} className="wdp-row">
              <span className="wdp-badge">{r.label}</span>
              <p className="wdp-line">
                <b className="wdp-form">{r.form}</b>
                {r.ipa && <span className="wdp-ipa">{r.ipa}</span>}
              </p>
              <button className="wdp-say" onClick={() => speak(r.form)} aria-label={`${r.form} 듣기`}>
                <WdpSpeaker />
              </button>
            </div>
          ))}
        </section>
      ))}
    </WdpShell>
  );
}

/** 조각 사이의 '+' (실측 잉크 23 x 24/1080, 굵은 획, #545858) */
function WdpPlus() {
  return (
    <svg className="wdp-plus" width="7.667" height="8" viewBox="0 0 7.667 8" aria-hidden="true">
      <path d="M3.833 0.75V7.25M0.75 4H6.917" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 아래 화살표 (실측 잉크 29 x 40/1080, #5f5f6d) */
function WdpDown() {
  return (
    <svg className="wdp-down" width="10" height="13.667" viewBox="0 0 10 13.667" aria-hidden="true">
      <path d="M5 0.9V7.6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M0.9 6.9H9.1L5 12.9Z" fill="currentColor" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

/** 회색 동그라미 안에 + 또는 → 를 뚫은 작은 그림 (실측 32/1080, #5e5e5e) */
function WdpDot({ arrow }: { arrow?: boolean }) {
  return (
    <svg className="wdp-dot" width="10.667" height="10.667" viewBox="0 0 10.667 10.667" aria-hidden="true">
      <circle cx="5.333" cy="5.333" r="5.333" fill="currentColor" />
      <path
        d={arrow ? 'M2.6 5.333H7.9M5.6 3L7.95 5.333L5.6 7.667' : 'M5.333 2.6V8.067M2.6 5.333H8.067'}
        fill="none"
        stroke="var(--wdp-bg, #242629)"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 돋보기 (#9e92e2, 잉크 38 x 38/1080 · 고리 획 4.3/1080) */
function WdpSearch() {
  return (
    <svg width="12.667" height="12.667" viewBox="0 0 12.667 12.667" aria-hidden="true">
      <circle cx="5.4" cy="5.4" r="4.65" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8.9 8.9L11.9 11.9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 엄지 (우리 그림, 실측 자리 32 x 28/1080, #50575d). down 이면 뒤집는다 */
function WdpThumb({ down }: { down?: boolean }) {
  return (
    <svg
      width="10.667"
      height="9.333"
      viewBox="0 0 10.667 9.333"
      aria-hidden="true"
      style={{ transform: down ? 'rotate(180deg) translateY(0.1px)' : 'translateY(-1.25px)' }}
    >
      <path d="M0 4H2.2V9.333H0Z" fill="currentColor" />
      <path d="M3.1 4.2L5.4 0.6Q6.5 0.1 6.8 1.2L6.4 3.4H9.5Q10.6 3.6 10.4 4.7L9.6 8.3Q9.3 9.333 8.3 9.333H3.1Z" fill="currentColor" />
    </svg>
  );
}

function Highlighted({ word, part }: { word: string; part: EtymPart }) {
  const sp = partSpan(word, part);
  if (!sp) return <>{word}</>;
  return (
    <>
      {word.slice(0, sp[0])}
      <em className="wdp-hit">{word.slice(sp[0], sp[1])}</em>
      {word.slice(sp[1])}
    </>
  );
}

function PartsLine({ parts }: { parts: EtymPart[] }) {
  return (
    <p className="wdp-rparts">
      {parts.map((p, i) => (
        <span key={i} className="wdp-rpart">
          {i > 0 && <WdpDot />}
          <span>{partLabel(p)}</span>
        </span>
      ))}
    </p>
  );
}

const FEEDBACK_KEY = (id: string) => `etymFeedback:${id}`;

export function EtymPopup({ word, onClose, onGo }: { word: WordEntry; onClose: () => void; onGo: (id: string) => void }) {
  const all = useLiveQuery(() => db.words.filter((w) => !!w.etym).toArray(), []);
  const parts = word.etym?.parts ?? [];
  const related = useMemo(() => parts.map((p) => (all ? relatedWords(word, p, all) : [])), [all, word, parts]);
  const [chip, setChip] = useState<number | null>(null);
  const [fb, setFb] = useState<string | null>(() => localStorage.getItem(FEEDBACK_KEY(word.id)));
  const cur = chip ?? firstChip(related.map((r) => r.length));
  const vote = (v: 'up' | 'down') => {
    const next = fb === v ? null : v;
    if (next) localStorage.setItem(FEEDBACK_KEY(word.id), next);
    else localStorage.removeItem(FEEDBACK_KEY(word.id));
    setFb(next);
  };
  const list = related[cur] ?? [];
  return (
    <WdpShell
      kind="etym"
      title="어원"
      onClose={onClose}
      foot={
        <div className="wdp-fb">
          <span className="wdp-fb-t">이 설명이 도움이 되었나요?</span>
          <button className={`wdp-fb-b ${fb === 'up' ? 'on' : ''}`} onClick={() => vote('up')} aria-label="도움이 됐어요">
            <WdpThumb />
          </button>
          <button className={`wdp-fb-b ${fb === 'down' ? 'on' : ''}`} onClick={() => vote('down')} aria-label="도움이 안 됐어요">
            <WdpThumb down />
          </button>
        </div>
      }
    >
      <div className={`wdp-band ${parts.length ? '' : 'bare'}`}>
        {parts.length > 0 && (
          <>
            <div className="wdp-parts">
              {parts.map((p, i) => (
                <span key={i} className="wdp-pc">
                  {i > 0 && <WdpPlus />}
                  <span className="wdp-col">
                    <b className={`wdp-piece ${p.root ? 'root' : ''}`}>{p.t}</b>
                    <span className="wdp-gloss">{p.m}</span>
                  </span>
                </span>
              ))}
            </div>
            <div className="wdp-arrow">
              <i />
              <WdpDown />
              <i />
            </div>
          </>
        )}
        <b className="wdp-res">{word.word}</b>
        <span className="wdp-resm">{word.meanings[0]}</span>
      </div>
      <p className="wdp-text">{word.etym?.text ?? word.etymology}</p>
      {parts.length > 0 && (
        <>
          <hr className="wdp-hr" />
          <h3 className="wdp-rel-t">같은 어원 단어 보기</h3>
          <div className="wdp-seg" style={{ ['--n' as string]: parts.length }}>
            {parts.map((p, i) => (
              <button key={i} className={`wdp-seg-b ${i === cur ? 'on' : ''} ${!all || related[i]?.length ? '' : 'none'}`} onClick={() => setChip(i)}>
                {p.t}
              </button>
            ))}
          </div>
          {/* 낱말을 다 읽기 전(열린 첫 프레임)에는 비워 둔다 — '준비 중' 이 한 번 비쳤다가 목록으로 바뀌지 않게 */}
          {!all ? null : list.length > 0 ? (
            <ul className="wdp-rel">
              {list.map((w) => (
                <li key={w.id} className="wdp-rrow">
                  <b className="wdp-rword">
                    <Highlighted word={w.word} part={parts[cur]} />
                  </b>
                  <PartsLine parts={w.etym!.parts} />
                  <p className="wdp-rmean">
                    <WdpDot arrow />
                    <span>{w.meanings[0]}</span>
                  </p>
                  <button className="wdp-go" onClick={() => onGo(w.id)} aria-label={`${w.word} 보기`}>
                    <WdpSearch />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="wdp-empty">
              <svg className="wdp-bang" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <circle cx="10" cy="10" r="10" fill="currentColor" />
                <path d="M10 5.9V10.6" fill="none" stroke="var(--wdp-bg, #242629)" strokeWidth="2" strokeLinecap="round" />
                <circle cx="10" cy="14.667" r="1.05" fill="var(--wdp-bg, #242629)" />
              </svg>
              <span className="wdp-empty-t">같은 어원을 공유하는 단어를 준비 중이에요.</span>
            </div>
          )}
        </>
      )}
    </WdpShell>
  );
}

const ALT_TONE: Record<string, Tone> = { ok: 'green', near: 'yellow', wrong: 'red' };

/** 헷갈리는 답: 실제 앱에는 없는 탭(그 자리는 발음진단) — 변화형과 같은 틀의 우리 설계 */
export function AltsPopup({ alts, onClose }: { alts: Alt[]; onClose: () => void }) {
  return (
    <WdpShell kind="alts" title="헷갈리는 답" onClose={onClose}>
      <div className="wdp-alts">
        {alts.map((a, i) => (
          <WrongItem key={i} w={a.w} tone={ALT_TONE[a.t]} m={a.m} />
        ))}
      </div>
    </WdpShell>
  );
}
