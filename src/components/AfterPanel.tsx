import type { CSSProperties, ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import { PANEL_ART } from './panelToolArt';

export interface MoreAction {
  key: string;
  icon: IconName;
  label: string;
  onClick: () => void;
  active?: boolean;
}

export interface AfterPanelProps {
  /** 보라 말풍선 글자(정답) */
  answer: string;
  /** 사전에 있는 단어면 밑줄 (누르면 뜻) */
  answerIsWord: boolean;
  /** 정답 보기를 쓰고 푼 카드: 말풍선 꼬리가 거의 없다 (말해보카) */
  flatBubble?: boolean;
  /** 문장을 읽는 중: '다시 듣기' 스피커의 호가 차례로 켜졌다 꺼진다 */
  speaking?: boolean;
  onBubble: () => void;
  /** 말풍선 위에 띄울 뜻 팝업 등 */
  bubbleExtra?: ReactNode;
  wrongCount: number;
  /** 말해보기 중: 아이콘 줄이 듣기 UI(보라 테두리 원의 정지 버튼)로 바뀌고 말풍선에 점 3개 */
  listening: boolean;
  /** 말해보기에서 아무 말도 못 들은 뒤: 정답 말풍선을 감춘다 ('^' 버튼은 남는다) */
  hideBubble?: boolean;
  onStopListening: () => void;
  examplesOpen: boolean;
  wrongsOpen: boolean;
  onExamples: () => void;
  onWrongs: () => void;
  onSay: () => void;
  onInfo: () => void;
  /** 다섯 번째 도구: 내 단어장에 담기/빼기 (말해보카는 이 자리가 편집 가능한 다섯 번째 버튼) */
  onWordbook: () => void;
  inWordbook: boolean;
  /** 듣기평가 속도: 느리게 한 번 재생 (토글 아님, 라벨 고정 — 말해보카) */
  onSlow: () => void;
  onReplay: () => void;
  onNext: () => void;
  /** 마지막 문제: 다음 문제 대신 초록 '학습 완료' */
  finish?: boolean;
  /** 말풍선 오른쪽 '^' → '편집' 시트 여닫기 */
  onMore: () => void;
  /**
   * '편집' 시트 (말해보카 실측 2026-11-11): 패널은 그대로 있고 그 위로 시트가 패널 뒤에서 0.27초 동안 올라온다.
   * '^' 버튼은 시트 위 끝을 따라 올라가 '×' 가 되고, 위쪽 화면은 어두워진다. 닫힐 때는 전환 없이 바로 사라진다.
   */
  moreOpen?: boolean;
  /** 줄마다 다섯 칸. null(또는 빈 자리)은 빈 칸 — 실제 앱의 자리를 지키려고 우리에게 없는 기능의 칸은 비워 둔다 */
  moreRows?: (MoreAction | null)[][];
  /** enter / leave 슬라이드 애니메이션용 */
  className?: string;
  /** 다른 학습 모드(문법 등): 도구 줄을 통째로 바꾼다 (최대 5칸) */
  tools?: PanelTool[];
  /** 다른 학습 모드: 첫 번째 큰 단추('듣기평가 속도' 자리)를 바꾼다 */
  bigFirst?: { icon: ReactNode; label: string; onClick: () => void };
  /** 정답 말풍선이 없는 모드(문법): '^' 단추만 남는다 */
  noBubble?: boolean;
  /** 패널 위(카드 아랫부분)에 겹쳐 띄울 것 — 문법의 오답 노트 */
  above?: ReactNode;
}

export interface PanelTool {
  key: string;
  icon: IconName;
  label: string;
  onClick: () => void;
  badge?: number;
  active?: boolean;
}

/**
 * 도구 아이콘 가운데 실제 앱에서 윤곽을 딴 것(panelToolArt.ts, 플립 2026-11-28): 아이콘 칸(28 x 27.67)의 왼쪽 위에서 dx · dy 만큼 떨어진 자리에 제 크기로 그린다.
 * (다른 예문 x 27.33~55.33 · 오답 노트 97.67~123.67 · 말해보기 169.67~190 · 단어 정보 235.33~263.33, y 664~692 — 단어 정보만 666.33~690)
 * 2026-12-23: 도구 칸이 x 20 + 208k/1080 에 놓이면서(아이콘 칸 82 · 290 · 498 · 706) dx 를 다시 맞췄다 — 실제 잉크 82~165 · 293~370 · 509~569 · 706~789.
 */
const TOOL_ART: Partial<Record<IconName, { key: string; dx: number; dy: number }>> = {
  quote: { key: 'quote', dx: 0, dy: 0 },
  notew: { key: 'note', dx: 1.037, dy: 0 },
  micFill: { key: 'mic', dx: 3.513, dy: 0 },
  book: { key: 'book', dx: -0.037, dy: 2.333 },
  // 표현의 '사전 검색'(2026-12-24, r24_eq_q1_ex_closed): 잉크 x 707 ~ 787 · y 1994 ~ 2073 — 아이콘 칸의 왼쪽 위에서 (1, 1)/3
  search: { key: 'search', dx: 0.333, dy: 0.333 },
  // '^' 시트(2026-12-24, r24_eq_q1_more): 줄의 위 끝(가는 선 아래)에서 아이콘 칸까지 37/1080 — 공유하기 잉크 (85, 1578) · 칸 (82, 1576), 다른 성별 음성 (280, 1788) · 칸 (290, 1784)
  share: { key: 'share', dx: 1, dy: 0.667 },
  voices: { key: 'voices', dx: -3.333, dy: 1.333 },
  // x0.5 · x0.8 듣기: 잉크 (496, 1782) · 칸 (498, 1784)
  slowplay: { key: 'slowplay', dx: -0.667, dy: -0.667 },
};
function ToolIcon({ icon }: { icon: IconName }) {
  const t = TOOL_ART[icon];
  const a = t && PANEL_ART[t.key];
  if (!t || !a) return <Icon name={icon} size={24} />;
  return (
    <svg className="pt-art" style={{ left: t.dx, top: t.dy }} width={a.w} height={a.h} viewBox={`0 0 ${a.vw} ${a.vh}`} aria-hidden="true">
      <path d={a.d} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

function Tool({ icon, label, onClick, badge, active }: { icon: IconName; label: string; onClick: () => void; badge?: number; active?: boolean }) {
  return (
    <button className={`after-tool ${active ? 'active' : ''}`} onClick={onClick}>
      <span className="after-tool-icon">
        <ToolIcon icon={icon} />
        {badge ? (
          <span className="tool-badge" lang="en">
            {badge}
          </span>
        ) : null}
      </span>
      <span>{label}</span>
    </button>
  );
}

/* 큰 버튼 아이콘 — 46×46 상자 안에 실제 앱에서 딴 윤곽(panelToolArt.ts, 플립 2026-11-28)을 제자리에 그린다.
   상자의 왼쪽 위는 화면 (40.78 · 156.99 · 273.22, 753.32). 거북 x 40.67~87 · y 762~790.67, 스피커 x 161~198.67 · y 760~791.67, ▶ x 284.67~310 · y 761.67~791.
   2026-12-23: 단추가 x 32.5 · 380.5 · 728.5/1080(폭 319)에 놓이면서 상자가 41 · 157 · 273 이 됐다 → 거북 −0.22 · ▶ +0.21 */
const third = 1 / 3;
export function BigTurtle() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true">
      <path d={PANEL_ART.turtle.d} transform={`translate(-0.33 8.68) scale(${third})`} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}
/** 스피커: 몸통 + 호 둘(읽는 동안 안쪽 → 바깥쪽 순서로 켜진다 — .arc1 · .arc2) */
const SPEAKER_PARTS = PANEL_ART.speaker.d
  .split(/(?=M)/)
  .map((d) => ({ d, x: Math.min(...d.slice(1).split('L').map((q) => parseFloat(q))) }))
  .sort((p, q) => p.x - q.x);
export function BigSpeaker() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true">
      <g transform={`translate(4.01 6.68) scale(${third})`} fill="currentColor">
        {SPEAKER_PARTS.map((part, i) => (
          <path key={i} className={i === 0 ? undefined : i === 1 ? 'arc1' : 'arc2'} d={part.d} />
        ))}
      </g>
    </svg>
  );
}
export function BigPlay() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true">
      <path d={PANEL_ART.play.d} transform={`translate(11.66 8.35) scale(${third})`} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
}

/** 펼친 책 ('문법 사전'): 플립 실측 2026-11-14 — 46 상자 안에서 x 4~42, y 6.33~37.67. 두 쪽이 가운데 3.33 틈을 두고, 책등 쪽이 아래로 처진 모양 */
export function BigBook() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true">
      <path d="M4 9.200Q4 6.400 6.800 6.400Q16 6.600 21.330 12.300V37.600Q15 33.600 5.600 33.300Q4 33.300 4 31.600z" fill="currentColor" />
      <path d="M42 9.200Q42 6.400 39.200 6.400Q30 6.600 24.670 12.300V37.600Q31 33.600 40.400 33.300Q42 33.300 42 31.600z" fill="currentColor" />
    </svg>
  );
}

/** '학습 완료' 표시: 붓으로 그은 듯 끝이 뾰족한 흰 체크 (플립 실측 2026-11-13: 단추 왼쪽 위에서 x 31.33~73.67, y 27.33~60) */
export function BigDone() {
  return (
    <svg viewBox="0 0 46 46" aria-hidden="true">
      <path d="M32.900 7.600 43.400 15 36.670 20.800 30.670 27.800 24.670 35.800 21.700 40.300 14.370 32.800 8.370 27.800 3.670 24.800 0.900 23.400 3.670 21.700 8.670 18.700 13.970 15.500 16.970 20.800 20.670 27.500 24.370 20.800 27.670 14.800z" fill="currentColor" />
    </svg>
  );
}

/** 정답 후 하단 패널: 말풍선 + '^' / 도구 아이콘 줄 / 듣기평가 속도 · 다시 듣기 · 다음 문제 (말해보카). 말풍선은 패널 위(bubble-row)에 붙어 자판 자리에서 37px 내려오며, 본문(after-body)만 아래에서 올라온다 */
export default function AfterPanel(p: AfterPanelProps) {
  return (
    <div className={`after ${p.className ?? ''}${p.moreOpen ? ' more-open' : ''}${p.listening ? ' hearing' : ''}`} style={{ '--more-rows': p.moreRows?.length ?? 0 } as CSSProperties}>
      {p.moreOpen && <div className="more-dim" onClick={p.onMore} />}
      {p.moreOpen && p.moreRows && (
        <div className="more-sheet">
          <div className="more-head">편집</div>
          {p.moreRows.map((row, r) => (
            <div className="more-row" key={r}>
              {[0, 1, 2, 3, 4].map((k) => {
                const a = row[k];
                return a ? (
                  <button key={a.key} className={`after-tool ${a.active ? 'active' : ''}`} onClick={a.onClick}>
                    <span className="after-tool-icon">
                      <ToolIcon icon={a.icon} />
                    </span>
                    <span>{a.label}</span>
                  </button>
                ) : (
                  <span key={k} className="after-tool empty" aria-hidden="true" />
                );
              })}
            </div>
          ))}
        </div>
      )}
      {p.above}
      <div className="bubble-row">
        {p.bubbleExtra}
        {!p.noBubble && (p.listening || !p.hideBubble) && (
          <button className={`bubble ${p.answerIsWord && !p.listening ? 'link' : ''}${p.flatBubble ? ' flat' : ''}${p.listening ? ' hearing' : ''}`} lang="en" onClick={p.onBubble}>
            {p.listening ? (
              <span className="dots">
                <i />
              </span>
            ) : (
              p.answer
            )}
          </button>
        )}
        <button className="more-btn" onClick={p.onMore} aria-label={p.moreOpen ? '닫기' : '더 보기'}>
          <svg viewBox="0 0 18 18" aria-hidden="true">
            {p.moreOpen ? (
              /* 실제 1.2.445(r24_lq_more): 잉크 22 x 23/1080 · 굵기 3/1080 (예전 것은 28 · 4) */
              <path d="M5.280 5.280l7.440 7.440M12.720 5.280l-7.440 7.440" fill="none" stroke="currentColor" strokeWidth="1.174" strokeLinecap="round" />
            ) : (
              /* 실제 1.2.441(u7_a_panel): 꼭지 (1017.0, 1884.7) · 끝 (±13.8, 1898.5) · 굵기 3.32/1080, 끝은 잘려 있고 꼭지는 뾰족하다 (상자 46 x 46 기기 px) */
              <polyline points="3.6,11.152 9,5.752 14.4,11.152" fill="none" stroke="currentColor" strokeWidth="1.299" strokeLinecap="butt" strokeLinejoin="miter" />
            )}
          </svg>
        </button>
      </div>
      <div className="after-body">
      {p.listening ? (
        <div className="after-listen">
          <button className="listen-stop" onClick={p.onStopListening} aria-label="듣기 멈춤">
            <span className="stop-square" />
          </button>
        </div>
      ) : (
        <div className="after-tools">
          {p.tools ? (
            p.tools.map((t) => <Tool key={t.key} icon={t.icon} label={t.label} onClick={t.onClick} badge={t.badge} active={t.active} />)
          ) : (
            <>
          {/* 실제 앱은 예문 카드가 열려 있어도 이 도구를 켜진 색으로 바꾸지 않는다(2026-12-24 r24_vq_q1_ex · 11월 p_other) */}
          <Tool icon="quote" label="다른 예문" onClick={p.onExamples} />
          <Tool icon="notew" label="오답 노트" onClick={p.onWrongs} badge={p.wrongCount} active={p.wrongsOpen} />
          <Tool icon="micFill" label="말해보기" onClick={p.onSay} />
          <Tool icon="book" label="단어 정보" onClick={p.onInfo} />
          <Tool icon="bookmark" label="내 단어장" onClick={p.onWordbook} active={p.inWordbook} />
            </>
          )}
        </div>
      )}
      <div className="after-big">
        {p.bigFirst ? (
          <button className="big-btn" onClick={p.bigFirst.onClick}>
            {p.bigFirst.icon}
            <span>{p.bigFirst.label}</span>
          </button>
        ) : (
          <button className="big-btn" onClick={p.onSlow}>
            <BigTurtle />
            <span>듣기평가 속도</span>
          </button>
        )}
        <button className={`big-btn${p.speaking ? ' speaking' : ''}`} onClick={p.onReplay}>
          <BigSpeaker />
          <span>다시 듣기</span>
        </button>
        <button className={`big-btn next ${p.finish ? 'fin' : ''}`} onClick={p.onNext}>
          {p.finish ? <BigDone /> : <BigPlay />}
          <span>{p.finish ? '학습 완료' : '다음 문제'}</span>
        </button>
      </div>
      </div>
    </div>
  );
}
