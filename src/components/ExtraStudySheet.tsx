import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { State } from 'ts-fsrs';
import { db } from '../db';
import { HBookOpen, HStar } from './HomeIcons';
import Mascot from './Mascot';

interface Props {
  todayTotal: number;
  /** 오늘 목표 */
  goal: number;
  /** 목표를 채웠으면 추가 학습(목표 변경 가능), 아니면 오늘의 학습 */
  met: boolean;
  onClose: () => void;
  onStart: (target: number) => void;
}

/* 고리: 6시 방향에서 시계 방향으로 320도 (오른쪽 아래 40도는 비어 있고 그 자리에 '21/30' 이 놓인다).
   2026-12-18 실제 캡처에 호를 맞춰 다시 쟀다(scripts/devtools/arcfit.py): 띠 가운데의 반지름 101.35 · 굵기 7.6(어휘 창 · 문법 창이 같다),
   가운데는 두 창 모두 화면 가운데(x 540/1080). svg 칸은 기기 px 에 맞춰 놓이므로 0.x 어긋남은 호의 가운데 좌표에 넣는다
   (띠가 칸 밖으로 0.15 나가므로 칸은 overflow: visible). */
const R = 101.35;
const SWEEP = 320;
export const RING_LEN = (2 * Math.PI * R * SWEEP) / 360;
/** 가운데가 (cx, cy) 인 고리의 호 — 좌표는 칸(viewBox 210.333) 기준 */
export function ringArc(cx: number, cy: number) {
  const a = (50 * Math.PI) / 180;
  return `M ${cx} ${(cy + R).toFixed(3)} A ${R} ${R} 0 1 1 ${(cx + R * Math.cos(a)).toFixed(3)} ${(cy + R * Math.sin(a)).toFixed(3)}`;
}
/* 어휘 창: 칸은 창 왼쪽에서 60 · 위에서 152.67 */
const ARC = ringArc(105, 105.177);

/** 돌아가는 화살표 두 개 ('변경' 알약): 13 x 11 */
function Swap() {
  // 실측(2026-11-27): 13 x 11, 캡처에서 윤곽을 딴 그림(scripts/devtools/trace.py)
  return (
    <svg width="13" height="11" viewBox="0 0 39 33" aria-hidden="true">
      <path fillRule="evenodd" d="M38.88 15.38L33.12 9.62L32.38 9.62L26.88 15.12L26.88 15.88L27.38 16.38L29.38 16.38L29.88 16.88L30.12 17.88L29.88 18.12L29.88 19.12L28.62 21.88L25.62 25.12L22.12 26.88L18.38 27.12L18.12 26.88L16.88 26.88L14.12 25.62L11.62 23.62L8.38 26.62L8.12 27.88L10.88 30.12L14.62 31.88L17.62 32.88L21.38 32.88L24.38 31.88L28.12 30.12L31.38 27.38L33.12 25.12L34.88 21.38L35.62 17.12L36.38 16.38L38.12 16.38L38.62 16.12ZM30.88 5.12L28.12 2.88L24.38 1.12L21.38 0.12L17.62 0.12L14.62 1.12L10.88 2.88L7.62 5.62L5.88 7.88L4.12 11.62L3.38 15.88L2.62 16.62L0.88 16.62L0.38 16.88L0.12 17.62L5.88 23.38L6.62 23.38L12.12 17.88L12.12 17.12L11.62 16.62L9.62 16.62L9.12 16.12L8.88 15.12L9.12 14.88L9.12 13.88L10.38 11.12L13.38 7.88L16.88 6.12L20.62 5.88L20.88 6.12L22.12 6.12L24.88 7.38L27.38 9.38L30.62 6.38Z" fill="currentColor" />
    </svg>
  );
}

/**
 * 추가 개수 조절 세모 (아래쪽은 위아래로 뒤집어 쓴다).
 * 2026-12-18 실제 캡처의 윤곽에 맞춘 모양(scripts/devtools/trifit.py): 옆변이 45도인 세모 18.69 x 10.97, 꼭짓점 둥글기 2.217 · 밑 모서리 1.8.
 * 가운데가 칸(19 x 11)의 가운데보다 0.19 왼쪽이다 — svg 칸은 기기 px 에 맞춰 놓이므로 어긋남은 좌표에 넣었다.
 */
function StepTri() {
  return (
    <svg width="19" height="11" viewBox="0 0 19 11" aria-hidden="true">
      <path d="M7.745 0.644A2.217 2.217 0 0 1 10.881 0.644L18.130 7.894A1.800 1.800 0 0 1 16.857 10.967H1.769A1.800 1.800 0 0 1 0.496 7.894z" fill="currentColor" />
    </svg>
  );
}

/**
 * 홈의 큰 보라 버튼을 누르면 뜨는 어휘 학습 시작 창.
 * 치수는 모두 말해보카 플립 캡처에서 잰 값 (330 x 473, 화면 가운데). 스타일은 styles/startpop.css.
 */
export default function ExtraStudySheet({ todayTotal, goal, met, onClose, onStart }: Props) {
  /**
   * 목표를 채운 뒤의 추가분 (말해보카 실측 2026-11-27): 기본 10개, ▲▼ 로 5개씩(100을 넘으면 10개씩) 바꾼다. 5보다 줄지 않는다.
   * 창이 뜨고 1.3초쯤은 세모가 자주색으로 보이다가 회색으로 가라앉는다.
   */
  const [extra, setExtra] = useState(10);
  const stepUp = () => setExtra((n) => Math.min(200, n + (n >= 100 ? 10 : 5)));
  const nav = useNavigate();
  const counts = useLiveQuery(async () => {
    const now = new Date();
    const due = await db.cards.where('due').belowOrEqual(now).toArray();
    const [words, cards] = await Promise.all([db.words.count(), db.cards.count()]);
    return {
      fresh: Math.max(0, words - cards),
      review: due.filter((c) => c.state === State.Review).length,
      retry: due.filter((c) => c.state !== State.Review && c.lapses === 0).length,
      wrong: due.filter((c) => c.state !== State.Review && c.lapses > 0).length,
    };
  }, []);
  // 목표를 채운 뒤에는 목표에 추가분을 얹은 수가 다음 목표 (말해보카: 하루 목표 20, 21개 학습 → 21/30). 이미 넘었으면 한 번 더 얹는다
  let target = goal;
  let minExtra = 5;
  if (met) {
    // 기본(10개)일 때의 목표: 하루 목표에 10을 얹고, 이미 넘었으면 한 번 더 (말해보카: 하루 목표 20, 21개 학습 → 21/30)
    let base = goal + 10;
    while (base <= todayTotal) base += 10;
    // 줄여도 오늘 푼 수보다는 커야 한다
    while (base + (minExtra - 10) <= todayTotal) minExtra += 5;
    target = base + (Math.max(extra, minExtra) - 10);
  }
  const shownExtra = Math.max(extra, minExtra);
  const stepDown = () => setExtra((n) => Math.max(minExtra, n - (n > 100 ? 10 : 5)));
  const fill = Math.min(1, todayTotal / target);
  // 새로운 + 복습할 + 재도전 + 오늘 틀린 = 남은 목표 (새로운 단어는 그 나머지, 실제 새 단어 수를 넘지 않음)
  const left = Math.max(0, target - todayTotal);
  const wrong = Math.min(counts?.wrong ?? 0, left);
  const retry = Math.min(counts?.retry ?? 0, left - wrong);
  const review = Math.min(counts?.review ?? 0, left - wrong - retry);
  const fresh = Math.min(counts?.fresh ?? 0, left - wrong - retry - review);
  // 실제 앱: 오늘 틀린 단어가 없으면 그 줄은 없다(세 줄이 고리 가운데에 온다)
  const rows: [string, number][] = [
    ['새로운 단어', fresh],
    ['복습할 단어', review],
    ['재도전 단어', retry],
    ...(wrong > 0 ? ([['오늘 틀린 단어', wrong]] as [string, number][]) : []),
  ];

  return (
    <div className="modal-dim" onClick={onClose}>
      <div className={`start-pop${met ? '' : ' pre'}`} onClick={(e) => e.stopPropagation()}>
        <div className="sp-head">
          <span>어휘 학습</span>
          <button className="sp-close" onClick={onClose} aria-label="닫기">
            <svg width="11.667" height="11.667" viewBox="0 0 11.667 11.667" aria-hidden="true">
              <path d="M0.800 0.800l10.067 10.067M10.867 0.800L0.800 10.867" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <span className="sp-chip">학습 코스</span>
        <p className="sp-course">통합 코스</p>
        <button className="sp-pill sp-pill-course" title="이 앱에는 통합 코스만 있어요">
          <Swap />
          변경
        </button>
        <i className="sp-dash" />
        <svg className="sp-ring" width="210.333" height="210.333" viewBox="0 0 210.333 210.333" aria-hidden="true">
          <path d={ARC} className="sp-ring-track" />
          {fill > 0 && <path d={ARC} className="sp-ring-fill" style={{ strokeDasharray: `${fill * RING_LEN} ${RING_LEN}` }} />}
        </svg>
        <ul className={`sp-rows${rows.length === 3 ? ' r3' : ''}`}>
          {rows.map(([label, n]) => (
            <li key={label}>
              <span>{label}</span>
              <b lang="en">{n}</b>
              <i>개</i>
            </li>
          ))}
        </ul>
        {/* 말해보카에서는 '복습 단어 비율' 화면이 열린다 → 우리 앱에서는 그 설정이 있는 어휘 학습 설정으로 */}
        <button className="sp-pill sp-pill-goal" onClick={() => nav('/settings/vocab')} aria-label="학습 구성 변경">
          <Swap />
          변경
        </button>
        <div className="sp-mascot">
          <Mascot size={62} mood="cheer" />
        </div>
        <p className="sp-count" lang="en">
          <b>{todayTotal}</b>
          <span>/{target}</span>
        </p>
        {met && (
          <>
            <button className="sp-step-btn up" onClick={stepUp} aria-label="5개 더">
              <StepTri />
            </button>
            <div className="sp-step" aria-live="polite">
              <b lang="en">{shownExtra}</b>
              <i>개</i>
            </div>
            <button className="sp-step-btn dn" onClick={stepDown} aria-label="5개 덜">
              <StepTri />
            </button>
          </>
        )}
        {/* 홈의 시작 단추와 같은 단추: 받침(턱) 위에서 면이 내려앉고, 그림이 커졌다 줄고, 빛줄기가 지나간다 (4초 주기) */}
        <div className={`sp-seat${met ? ' extra' : ''}`}>
          <button className={`sp-start${met ? ' extra' : ''}`} onClick={() => onStart(target)}>
            <span className={`btn-ic${met ? ' spin' : ''}`}>{met ? <HStar /> : <HBookOpen />}</span>
            {met ? '추가 학습' : '오늘의 학습'}
          </button>
        </div>
      </div>
    </div>
  );
}
