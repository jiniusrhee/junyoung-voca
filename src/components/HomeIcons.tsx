import { FLAG_ART } from './flagArt';
import { HOME_BELL } from './homeBellArt';
import { TAB_ART, type TabArt } from './homeTabArt';
import { WEEK_CHECK, WEEK_FILLS, WEEK_FLAMES, WEEK_FLAME_H, WEEK_FLAME_W } from './weekFlameArt';

/**
 * 홈 아래쪽 카드 전용 그림 (말해보카 플립 캡처에서 잰 크기 그대로의 SVG, 2026-11-11).
 * 모양은 직접 그렸고, 크기·색만 실측에 맞췄다. 어두운 부분은 카드 바탕색(#242629)으로 파낸다.
 */
const CUT = '#242629';
/** 맨 아래 바로가기 줄의 그림 색 — 2026-12 새단장: 네 그림이 모두 같은 보라(#aa80f8) 한 가지다 (그 전: 파랑 · 분홍 · 주황 · 남보라) */
const SHORT = '#aa80f8';

/** 카드 오른쪽 '>' : 6.67 x 11.33, 선 1.67 */
export function HChevron() {
  return (
    <svg className="h-chev" width="6.667" height="11.333" viewBox="0 0 6.667 11.333" aria-hidden="true">
      <polyline points="0.900,0.900 5.767,5.667 0.900,10.433" fill="none" stroke="currentColor" strokeWidth="1.667" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 어휘력 카드의 트로피: 19.3 x 16, 금색 + 연노랑 별 */
export function HTrophy() {
  return (
    <svg width="19.333" height="16" viewBox="0 0 58 48" aria-hidden="true">
      {/* 트로피(손잡이 안쪽은 뚫린 자리)와 별: 윤곽은 플립 캡처(2026-11-29)에서 땄다 — 기기 px */}
      <path fillRule="evenodd" d="M2.88 3.62L1.12 6.12L1.12 8.12L0.38 9.38L0.12 10.62L0.12 16.38L1.12 18.62L1.12 20.12L2.12 21.38L2.38 22.62L6.38 26.88L8.88 28.62L9.88 28.88L11.38 29.88L12.12 29.88L13.62 30.88L15.62 30.88L19.62 33.62L20.88 33.88L22.38 34.88L25.12 35.12L26.12 36.12L26.12 36.88L25.12 38.62L21.62 42.12L21.12 42.12L19.62 43.12L18.12 43.38L17.88 43.88L16.12 45.12L16.38 46.38L17.62 47.12L40.38 47.12L41.12 46.12L40.88 44.38L39.12 43.12L37.88 43.12L35.38 41.12L34.88 41.12L33.12 39.38L32.88 38.62L32.12 37.88L31.88 35.88L32.62 35.12L35.38 34.88L36.62 33.88L37.62 33.88L38.62 32.88L39.62 32.62L42.12 30.88L44.12 30.88L45.38 29.88L46.62 29.88L47.62 28.88L48.62 28.88L49.62 27.88L50.12 27.88L50.88 27.12L51.62 26.88L53.88 24.62L54.12 23.88L54.88 23.12L54.88 22.62L55.62 21.88L55.88 20.62L56.88 19.12L56.88 17.12L57.62 15.38L57.62 11.62L56.88 9.62L56.88 7.12L55.88 5.62L55.62 4.12L53.62 3.12L50.38 3.12L49.88 3.38L48.88 2.62L48.88 1.38L47.62 0.62L9.62 0.62L8.88 1.62L8.88 2.38L8.12 3.12L7.12 3.38L6.88 3.12L3.88 3.12ZM52.38 7.12L53.12 7.88L53.12 10.38L53.88 11.88L53.88 15.12L53.12 16.38L53.12 18.38L52.12 19.88L52.12 20.62L48.38 24.38L47.38 25.12L45.38 25.88L45.12 25.38L45.88 24.62L45.88 23.62L46.88 22.38L46.88 20.62L47.88 18.62L47.88 15.88L48.88 14.12L48.88 7.62L49.62 6.88ZM5.62 6.88L8.38 7.12L8.88 7.88L9.12 16.12L10.12 17.62L10.12 20.12L11.12 21.62L11.12 23.12L12.12 24.38L12.12 25.38L11.62 25.88L9.38 24.12L8.62 23.88L6.88 22.12L4.88 19.38L4.88 17.88L3.88 16.62L3.88 10.12L4.88 8.62L4.88 7.62Z" fill="#d8b12e" />
      <path d="M8.38 0.12L7.12 1.38L6.88 2.62L5.38 4.38L3.88 5.12L0.88 5.38L0.12 6.38L0.12 7.38L3.38 10.88L3.12 16.12L3.62 16.62L5.12 16.88L8.12 15.12L9.88 15.12L12.88 16.88L13.88 16.88L14.88 16.12L14.62 10.88L17.88 7.38L17.88 6.12L17.12 5.38L14.38 5.12L12.62 4.38L11.12 2.62L10.88 1.38L9.62 0.12Z" transform="translate(20 8)" fill="#eeed91" />
    </svg>
  );
}

/** 사전: 26.67 x 24.67, 파란 책 + 돋보기 */
export function HDict() {
  return (
    <svg className="h-dict" width="26.667" height="24.667" viewBox="0 0 26.667 24.667" aria-hidden="true">
      <path d="M5.500 0h15.400c0.550 0 1.000 0.450 1.000 1.000v22.500c0 0.550-0.450 1.000-1.000 1.000H5.000a5 5 0 0 1-5-5V5.500A5.500 5.500 0 0 1 5.500 0z" fill={SHORT} />
      <path d="M5.300 20.900h8.500" fill="none" stroke={CUT} strokeWidth="2.100" strokeLinecap="round" />
      <circle cx="18.250" cy="15.750" r="7.900" fill={CUT} />
      <path d="M22.300 19.800l3.250 3.250" fill="none" stroke={CUT} strokeWidth="4.300" strokeLinecap="round" />
      <circle cx="18.250" cy="15.750" r="5.480" fill="none" stroke={SHORT} strokeWidth="1.600" />
      <path d="M22.300 19.800l3.300 3.300" fill="none" stroke={SHORT} strokeWidth="1.700" strokeLinecap="round" />
    </svg>
  );
}

/** 내 단어장: 25.33 x 21.33 하트 */
export function HHeart() {
  return (
    <svg className="h-heart" width="25.333" height="21.333" viewBox="0 0 25.333 21.333" aria-hidden="true">
      <path
        d="M12.667 3.400C11.300 1.200 9.300 0 7.000 0 3.100 0 0 3.200 0 7.300c0 5.600 6.100 10.300 12.000 13.850a1.300 1.300 0 0 0 1.333 0C19.233 17.600 25.333 12.900 25.333 7.300 25.333 3.200 22.233 0 18.333 0c-2.300 0-4.300 1.200-5.666 3.400z"
        fill={SHORT}
      />
    </svg>
  );
}

/** 오답노트: 21 x 25 공책에 'W' (우리 앱에만 있는 바로가기 — 실제 앱의 같은 자리 그림과 크기·색 무게를 맞춤) */
export function HNote() {
  return (
    <svg width="21" height="25" viewBox="0 0 21 25" aria-hidden="true">
      <path d="M2.500 0h16A2.500 2.500 0 0 1 21 2.500v20a2.500 2.500 0 0 1-2.500 2.500h-16A2.500 2.500 0 0 1 0 22.500v-20A2.500 2.500 0 0 1 2.500 0z" fill={SHORT} />
      <path d="M4.900 8.300l2.300 8.400 3.300-6.900 3.300 6.900 2.300-8.400" fill="none" stroke={CUT} strokeWidth="2.100" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 학습한 어휘: 22 x 25 모래시계 */
export function HLearned() {
  return (
    <svg width="22" height="25" viewBox="0 0 22 25" aria-hidden="true">
      <rect x="0" y="0" width="22" height="3.600" rx="1.800" fill={SHORT} />
      <rect x="0" y="21.400" width="22" height="3.600" rx="1.800" fill={SHORT} />
      <path d="M3.200 2.800h15.600c0 5.000-5.000 7.200-5.000 9.700s5.000 4.700 5.000 9.700H3.200c0-5.000 5.000-7.200 5.000-9.700S3.200 7.800 3.200 2.800z" fill={SHORT} />
      <path d="M7.600 6.700h6.800c-0.900 1.500-2.300 2.500-3.400 3.800-1.100-1.300-2.500-2.300-3.400-3.800z" fill={CUT} />
    </svg>
  );
}

/**
 * 학습 알림 알약의 손잡이(원) + 기울어진 종 — 2026-12-12 새단장판 캡처에서 윤곽을 땄다(homeBellArt.ts ← gen_home_bell.py).
 * 상자는 20 x 20(60 기기 px), 원은 중심 (30, 30.5) · 반지름 29.75 — 실제 앱의 원이 기기 px 에 딱 맞지 않아서 원까지 svg 로 그린다.
 * 밝은 몸통(.hb-body) + 비스듬히 누운 입(.hb-dim) + 짙은 추(.hb-clap). 색은 home.css 가 준다(켜지면 바뀐다).
 */
export function HBell() {
  return (
    <svg className="h-bell" width="20" height="20" viewBox="0 0 60 60" aria-hidden="true">
      <circle cx="30" cy="30.5" r="29.75" className="hb-knob" />
      <g transform={`translate(${HOME_BELL.x} ${HOME_BELL.y})`}>
        {HOME_BELL.layers.map(([cls, d]) => (
          <path key={cls} className={cls} fillRule="evenodd" d={d} />
        ))}
      </g>
    </svg>
  );
}

/**
 * 목표를 채운 날 큰 카드 왼쪽 위 리본의 흰 트로피 — 실측(2026-11-27): 24.67 x 19.67.
 * 넓은 잔 + 굵은 손잡이(굵기 1.8) + 넓게 퍼지는 받침.
 */
export function HRibbonTrophy() {
  return (
    <svg width="24.667" height="19.667" viewBox="0 0 74 59" aria-hidden="true">
      <path d="M11 0h52.500v15c0 6-1.200 11.500-4.500 17H15.500C12.200 26.500 11 21 11 15z" fill="#fff" />
      <path d="M12 5.500H5.800Q2.750 5.500 2.750 8.500V20c0 5 2.750 9.500 8.250 12.500M62 5.500h6.200q3.050 0 3.050 3V20c0 5-2.750 9.500-8.250 12.500" fill="none" stroke="#fff" strokeWidth="5.500" />
      <path d="M7 32h60c-2.500 3.500-8 6-15 7.500-3 1-6 3-7.500 4.500h-15c-1.500-1.500-4.500-3.500-7.500-4.500-7-1.500-12.500-4-15-7.500z" fill="#fff" />
      <path d="M33 43h8v3c.500 4 3 7 12 9.500q1 .300 1 1.500v1q0 1-1 1H22q-1 0-1-1v-1q0-1.200 1-1.500c8-2.500 10.500-5.500 11-9.500z" fill="#fff" />
    </svg>
  );
}

/* ===== 홈 위쪽 (연속 학습 카드·큰 카드) — 플립 실측 2026-11-11 =====
   파낸 부분은 그림이 놓인 자리의 바탕색을 따라가도록 CSS 변수 --cut 으로 칠한다. */
const cutLine = { stroke: 'var(--cut, #2c2f33)' } as const;

/** 연속 학습 불꽃: 40.67 x 48.67. off 면 한 가지 회색 */
export function HFlame({ off = false }: { off?: boolean }) {
  return (
    <svg width="40.667" height="48.667" viewBox="0 0 40.667 48.667" aria-hidden="true">
      <path
        d="M17.500 0.300c3.800 2.600 7.400 7.500 8.800 11.900 1.200-1.300 2.900-2.600 4.500-2.600 2.200 0 9.867 8.900 9.867 18.700 0 11.200-9.100 20.367-20.333 20.367S0 39.500 0 28.300C0 16.000 10.500 5.500 15.500 1.000c0.700-0.600 1.400-0.900 2.000-0.700z"
        fill={off ? '#474d53' : '#e8914a'}
      />
      {/* 꺼진 불꽃에도 안쪽 방울이 있다: #474d53 / #5e666e (플립 실측 2026-11-28) */}
      <path d="M20.600 20.100c1.400 0 7.800 6.400 7.800 11.500a8 8 0 0 1-16 0c0-5.100 6.800-11.500 8.200-11.500z" fill={off ? '#5e666e' : '#fcc57c'} />
    </svg>
  );
}

/**
 * 꺼진 불꽃 왼쪽 위의 빨간 느낌표 (플립 실측 2026-11-28): 지름 18.67 의 #e56a77 동그라미, 둘레는 카드 색으로 2.33 파여 있다.
 * 흰 느낌표: 몸통 3.33 → 2 로 좁아지는 6.67 높이 + 지름 2.67 점. 불꽃 상자 왼쪽 위에서 (−11, −2).
 */
export function HFlameWarn() {
  return (
    <svg className="flame-warn" width="23.333" height="23.333" viewBox="0 0 23.333 23.333" aria-hidden="true">
      <circle cx="11.667" cy="11.667" r="11.667" fill="var(--cut, #242629)" />
      <circle cx="11.667" cy="11.667" r="9.333" fill="#e56a77" />
      <path d="M10 8.1a1.667 1.667 0 0 1 3.333 0l-0.6 4.9a1.07 1.07 0 0 1-2.133 0z" fill="#faf9fe" />
      <circle cx="11.667" cy="15.4" r="1.333" fill="#faf9fe" />
    </svg>
  );
}

/**
 * '내 목표' 앞의 기울어진 깃발: 굵은 깃대 + 깃대에 붙은 앞면 + 오른쪽 아래로 비껴 접힌 뒷면.
 * 2026-12 새단장: 빨강이던 깃발이 회색이 됐다. 홈에서는 13.33 x 12.84 (x 223.67 ~ 237 · y 100.67 ~ 113.33), 연속 학습 화면에서는 18 x 17.33.
 * 2026-12-17: 회색 세 톤의 작은 기능 아이콘이라 실제 캡처에서 윤곽을 땄다(flagArt.ts ← gen_flag.py). 그 전에는 직접 그린 마름모 둘이었는데
 * 앞면이 깃대에서 떨어져 보였고 색도 2 ~ 3 단계씩 달랐다(앞면 #abb2ba · 뒷면 #909ba7 · 깃대 #bdc2c7).
 */
export function HFlag() {
  return (
    <svg className="h-flag" width="13.333" height="12.840" viewBox={`0 0 ${FLAG_ART.w} ${FLAG_ART.h}`} aria-hidden="true">
      {FLAG_ART.layers.map(([c, d]) => (
        <path key={c} d={d} fill={c} />
      ))}
    </svg>
  );
}

/**
 * 연속 학습의 불꽃 도장 (29 x 33.67, 2026-12 새단장): 학습한 날은 흰 체크가 든 보라 불꽃, 아닌 날은 어두운 불꽃.
 * pos = 홈의 칸 번호(0 왼쪽 … 6 오늘) — 칸마다 모양이 조금씩 다르고 오늘로 올수록 색이 짙다. 그림은 weekFlameArt.ts(직접 그린 것).
 */
export function WeekFlame({ pos, lit = true, color }: { pos: number; lit?: boolean; color?: string }) {
  const i = Math.max(0, Math.min(WEEK_FLAMES.length - 1, pos));
  return (
    <svg className={`wk-flame${lit ? ' lit' : ''}`} width={WEEK_FLAME_W} height={WEEK_FLAME_H} viewBox={`0 0 ${WEEK_FLAME_W} ${WEEK_FLAME_H}`} aria-hidden="true">
      <path d={WEEK_FLAMES[i]} fill={lit ? (color ?? WEEK_FILLS[i]) : '#35383c'} />
      {lit && <path d={WEEK_CHECK} fill="#fff" />}
    </svg>
  );
}

/**
 * 요일 칸의 금화: 지름 24.33, 테두리(2)가 조금 밝다. 흰 트로피는 13 x 11.33 — 실측(2026-11-27)으로 따라 그림:
 * 넓은 잔 + 가는 손잡이(잔 위 테에서 나와 바닥으로 감긴다) + 가는 목 + 넓은 받침.
 */
export function HCoin() {
  return (
    <svg width="24.333" height="24.333" viewBox="0 0 73 73" aria-hidden="true">
      <circle cx="36.500" cy="36.500" r="36.500" fill="#ffdb1b" />
      <circle cx="36.500" cy="36.500" r="30.500" fill="#ffcc00" />
      <g transform="translate(17 19.500)" fill="#fffefa">
        <path d="M7 0h25l2 2v2.600l-1 .400v5.500l-1 .500v3.500l-1 1-1 1.500v2c0 2.500-1.500 3-4 3.500l-1.500 1.500H14l-1.500-1.500c-2.500-.500-4-1-4-3.500v-2l-1-1.500-1-1v-3.500l-1-.500V5l-1-.400V2z" />
        <path d="M6 4.100H2.200Q.600 4.100.600 6v3.500C.600 13 2.800 16.500 8 19.600M33 4.100h3.800q1.600 0 1.600 1.900v3.500c0 3.500-2.200 7-7.400 10.100" fill="none" stroke="#fffefa" strokeWidth="2.300" strokeLinecap="round" />
        <path d="M17 23h5v4h-5zM16.500 27h6l3.500 3.500h1.300q.500 0 .500.500v3H11v-3q0-.500.500-.500H13z" />
      </g>
    </svg>
  );
}

/** 오늘 칸 아래의 작은 세모: 4.67 x 4.67 */
export function HTodayMark() {
  return (
    <svg className="today-mark" width="4.667" height="4.667" viewBox="0 0 4.667 4.667" aria-hidden="true">
      <path d="M2.333 0.500L4.300 4.200H0.367z" fill="#7f83d5" stroke="#7f83d5" strokeWidth="0.800" strokeLinejoin="round" />
    </svg>
  );
}

/** 복습 정답률 앞의 물결 테두리 배지: 8.67 */
export function HBadge() {
  const bumps = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return <circle key={i} cx={4.333 + 3.050 * Math.cos(a)} cy={4.333 + 3.050 * Math.sin(a)} r="1.330" fill="currentColor" />;
  });
  return (
    <svg className="h-badge" width="8.667" height="8.667" viewBox="0 0 8.667 8.667" aria-hidden="true">
      <circle cx="4.333" cy="4.333" r="3.300" fill="currentColor" />
      {bumps}
      <path d="M2.700 4.400l1.200 1.150 2.100-2.250" fill="none" style={cutLine} strokeWidth="1.050" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 하루 목표 옆 연필: 12.67 x 12 (채워진 연필 + 밑줄) */
export function HPencil() {
  return (
    <svg className="h-pencil" width="12.667" height="12" viewBox="0 0 12.667 12" aria-hidden="true">
      <path d="M7.300 0.700c0.600-0.600 1.500-0.600 2.100 0l1.500 1.500c0.600 0.600 0.600 1.500 0 2.100L6.000 9.200H2.600c-0.500 0-0.900-0.400-0.900-0.900V6.300z" fill="currentColor" />
      <path d="M0.700 11.200h11.267" fill="none" stroke="currentColor" strokeWidth="1.300" strokeLinecap="round" />
    </svg>
  );
}

/**
 * 시작 단추의 둥근 별(칸 17 x 16.33). 정오각 별의 윤곽을 둥글게 부풀린 모양이고, 수치는 실제 캡처 두 장(홈 · 시작 창)에 맞춘 것이다
 * (scripts/devtools/starfit.py, 2026-12-18): 가운데 (8.47, 8.324) · 바깥 꼭짓점 반지름 7.283 · 안쪽 비 0.5184 · 둥글기 1.423(= 굵기 2.847) ·
 * **시계 방향으로 2.05° 기울어 있다**(두 캡처 모두 같은 값 — 가만히 있을 때의 모습이다). 폭 16.69 · 높이 16.17.
 * 그 전의 별은 기울지 않았고 폭이 0.4 넓었으며 위 끝 0.6 이 칸 밖으로 나가 잘려 있었다(overflow: visible 로 둔다).
 */
export const HSTAR_C = { x: 8.47, y: 8.324 };
export function HStar() {
  return (
    <svg width="17" height="16.333" viewBox="0 0 17 16.333" overflow="visible" aria-hidden="true">
      <path
        d="M8.731 1.046L10.797 5.351L15.473 6.323L12.017 9.618L12.537 14.365L8.335 12.097L3.981 14.059L4.840 9.362L1.628 5.827L6.361 5.192z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="2.847"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 시작 단추의 펼친 책(19.33 x 15.33): 윤곽은 플립 캡처(2026-11-29)에서 땄다 — 기기 px.
 * 단추 안(.btn-ic)에서는 4초마다 오른쪽 책장(.hbk-flip)이 두 번 넘어간다 — 움직임은 styles/home.css 의 bkFlip.
 */
const BOOK_L =
  'M3.62 1.12L1.38 3.38L1.12 3.88L1.12 6.12L0.88 6.38L0.88 37.88L1.38 39.38L3.62 40.62L5.38 40.62L7.38 40.12L10.38 40.12L12.88 40.88L15.38 40.88L17.12 41.88L18.12 41.88L20.88 42.88L22.62 43.88L23.38 43.88L24.62 44.88L26.38 45.38L26.88 44.88L26.88 6.88L26.62 6.38L24.12 4.12L23.62 4.12L22.12 3.12L21.38 3.12L20.38 2.38L17.88 2.12L16.12 1.12L11.12 0.88L10.88 0.62L6.12 0.62Z';
const BOOK_R =
  'M54.38 1.12L51.88 0.62L47.12 0.62L46.88 0.88L41.88 1.12L40.12 2.12L38.62 2.12L37.62 2.38L36.62 3.12L35.88 3.12L35.38 3.62L33.88 4.12L31.38 6.38L31.12 6.88L31.12 44.88L31.62 45.38L33.38 44.88L34.62 43.88L36.12 43.62L37.12 42.88L39.88 41.88L40.88 41.88L42.62 40.88L45.12 40.88L47.62 40.12L50.62 40.12L52.62 40.62L54.38 40.62L56.62 39.38L57.12 37.88L57.12 6.38L56.88 6.12L56.88 3.88L56.62 3.38Z';
export function HBookOpen() {
  return (
    <svg className="hbk" width="19.333" height="15.333" viewBox="0 0 58 46" aria-hidden="true">
      {/* 윤곽을 0.2(기기 px) 부풀린다: 캡처에서 딴 윤곽이 번진 가장자리의 안쪽으로 잡혀, 책장마다 폭이 0.4 좁고 가운데 틈이 0.4 넓었다(2026-12-18) */}
      <g stroke="currentColor" strokeWidth="0.4" strokeLinejoin="round">
        <path d={BOOK_L} fill="currentColor" />
        <path d={BOOK_R} fill="currentColor" />
        <path className="hbk-flip" d={BOOK_R} fill="currentColor" />
      </g>
    </svg>
  );
}

/**
 * 모드 탭 그림 오른쪽 아래의 완료 배지: 그 모드의 오늘 목표를 채웠을 때만 붙는다
 * (플립 실측 2026-11-14: 어휘는 못 채우고 문법만 채운 날 — 어휘 그림에는 없고 G 책에만 붙어 있었다).
 * 탭 바탕색으로 둥글게 파낸 자리(반지름 7.5)에 올록볼록한 동그라미 + 체크.
 */
/** 모드 탭 그림 한 장: 실측 윤곽(homeTabArt.ts)을 그대로 그린다. 파인 곳(배지 둘레·글자)은 구멍이라 뒤의 탭 바탕이 비친다. */
function TabArtSvg({ art }: { art: TabArt }) {
  return (
    <svg width={art.w} height={art.h} viewBox={art.vb} style={{ left: art.dx, top: art.dy }} aria-hidden="true">
      <path fillRule="evenodd" d={art.d} fill="currentColor" />
    </svg>
  );
}

/** 모드 탭: 어휘 — 책 읽는 사람 (22 x 24.67). 오늘 목표를 채웠으면 확인 배지가 붙는다(25 x 26.33) */
export function HTabVocab({ done = false }: { done?: boolean }) {
  return <TabArtSvg art={done ? TAB_ART.vocabDone : TAB_ART.vocab} />;
}

/** 모드 탭: 문법 (22 x 22.67) — G 가 파인 책. 오늘 목표를 채웠으면 오른쪽 아래에 확인 배지(25 x 25.33) */
export function HTabGrammar({ done = false }: { done?: boolean }) {
  return <TabArtSvg art={done ? TAB_ART.grammarDone : TAB_ART.grammar} />;
}

/** 모드 탭: 표현 (24 x 21.33) — 점 세 개가 파인 말풍선 */
export function HTabExpr() {
  return <TabArtSvg art={TAB_ART.expr} />;
}

/** 모드 탭: 실전 회화 (24.33 x 22.33) — 겹친 말풍선 둘 */
export function HTabTalk() {
  return <TabArtSvg art={TAB_ART.talk} />;
}

/** 모드 탭: 리스닝 (25.33 x 21.33) — 채워진 헤드폰 */
export function HTabListen() {
  return <TabArtSvg art={TAB_ART.listen} />;
}

/** 모드 탭 아래 톱니 (20 x 21) */
export function HGear() {
  return <TabArtSvg art={TAB_ART.gear} />;
}

/** 목록 줄의 그림 칸(33.33)에 들어가는 '책 읽는 사람': 머리 + 펼친 책 (플립 실측 자리, 직접 그림) */
export function HReader() {
  return (
    <svg width="33.333" height="33.333" viewBox="0 0 33.333 33.333" aria-hidden="true">
      <circle cx="16.600" cy="10.800" r="2.600" fill="currentColor" />
      <path
        d="M10.600 13.500c2.200 0 4.600 0.900 6.000 2.500 1.400-1.600 3.800-2.500 6.000-2.500 0.900 0 1.600 0.700 1.600 1.600v6.500c0 0.800-0.600 1.400-1.400 1.500-2.200 0.200-4.200 0.900-5.500 1.900-0.400 0.300-1.000 0.300-1.400 0-1.300-1.000-3.300-1.700-5.500-1.900-0.800-0.100-1.400-0.700-1.400-1.500v-6.500c0-0.900 0.700-1.600 1.600-1.600z"
        fill="currentColor"
      />
    </svg>
  );
}
