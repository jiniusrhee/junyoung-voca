import { TAB_ART, type TabArt } from './homeTabArt';

/**
 * 홈 아래쪽 카드 전용 그림 (말해보카 플립 캡처에서 잰 크기 그대로의 SVG, 2026-11-11).
 * 모양은 직접 그렸고, 크기·색만 실측에 맞췄다. 어두운 부분은 카드 바탕색(#242629)으로 파낸다.
 */
const CUT = '#242629';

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
    <svg width="19.333" height="16" viewBox="0 0 19.333 16" aria-hidden="true">
      <path d="M3.300 0.200h12.733c0.300 0 0.500 0.230 0.480 0.530-0.300 4.900-2.300 8.300-5.250 9.330v1.800c0 1.000 0.900 1.740 2.200 2.500 0.500 0.300 0.330 1.440-0.300 1.440H6.170c-0.630 0-0.800-1.140-0.300-1.440 1.300-0.760 2.200-1.500 2.200-2.500v-1.800C5.120 9.030 3.120 5.630 2.820 0.730 2.800 0.430 3.000 0.200 3.300 0.200z" fill="#d8b12e" />
      <path d="M3.400 1.650H1.900c-0.700 0-1.100 0.500-1.050 1.200 0.250 2.900 1.950 4.850 4.550 5.650M15.933 1.650h1.500c0.700 0 1.100 0.500 1.050 1.200-0.250 2.900-1.950 4.850-4.550 5.650" fill="none" stroke="#d8b12e" strokeWidth="1.300" strokeLinecap="round" />
      <path d="M9.667 2.550l0.930 1.880 2.070 0.300-1.500 1.460 0.360 2.060-1.860-0.980-1.860 0.980 0.360-2.060-1.500-1.460 2.070-0.300z" fill="#eeed91" stroke="#eeed91" strokeWidth="0.500" strokeLinejoin="round" />
    </svg>
  );
}

/** 사전: 26.67 x 24.67, 파란 책 + 돋보기 */
export function HDict() {
  return (
    <svg className="h-dict" width="26.667" height="24.667" viewBox="0 0 26.667 24.667" aria-hidden="true">
      <path d="M5.500 0h15.400c0.550 0 1.000 0.450 1.000 1.000v22.500c0 0.550-0.450 1.000-1.000 1.000H5.000a5 5 0 0 1-5-5V5.500A5.500 5.500 0 0 1 5.500 0z" fill="#769dcf" />
      <path d="M5.300 20.900h8.500" fill="none" stroke={CUT} strokeWidth="2.100" strokeLinecap="round" />
      <circle cx="18.250" cy="15.750" r="7.900" fill={CUT} />
      <path d="M22.300 19.800l3.250 3.250" fill="none" stroke={CUT} strokeWidth="4.300" strokeLinecap="round" />
      <circle cx="18.250" cy="15.750" r="5.480" fill="none" stroke="#769dcf" strokeWidth="1.600" />
      <path d="M22.300 19.800l3.300 3.300" fill="none" stroke="#769dcf" strokeWidth="1.700" strokeLinecap="round" />
    </svg>
  );
}

/** 내 단어장: 25.33 x 21.33 분홍 하트 */
export function HHeart() {
  return (
    <svg className="h-heart" width="25.333" height="21.333" viewBox="0 0 25.333 21.333" aria-hidden="true">
      <path
        d="M12.667 3.400C11.300 1.200 9.300 0 7.000 0 3.100 0 0 3.200 0 7.300c0 5.600 6.100 10.300 12.000 13.850a1.300 1.300 0 0 0 1.333 0C19.233 17.600 25.333 12.900 25.333 7.300 25.333 3.200 22.233 0 18.333 0c-2.300 0-4.300 1.200-5.666 3.400z"
        fill="#d987a7"
      />
    </svg>
  );
}

/** 오답노트: 21 x 25 주황 공책에 'W' (우리 앱에만 있는 바로가기 — 실제 앱의 같은 자리 그림과 크기·색 무게를 맞춤) */
export function HNote() {
  return (
    <svg width="21" height="25" viewBox="0 0 21 25" aria-hidden="true">
      <path d="M2.500 0h16A2.500 2.500 0 0 1 21 2.500v20a2.500 2.500 0 0 1-2.500 2.500h-16A2.500 2.500 0 0 1 0 22.500v-20A2.500 2.500 0 0 1 2.500 0z" fill="#e6b05f" />
      <path d="M4.900 8.300l2.300 8.400 3.300-6.900 3.300 6.900 2.300-8.400" fill="none" stroke={CUT} strokeWidth="2.100" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 학습한 어휘: 22 x 25 보라 모래시계 */
export function HLearned() {
  return (
    <svg width="22" height="25" viewBox="0 0 22 25" aria-hidden="true">
      <rect x="0" y="0" width="22" height="3.600" rx="1.800" fill="#867de0" />
      <rect x="0" y="21.400" width="22" height="3.600" rx="1.800" fill="#867de0" />
      <path d="M3.200 2.800h15.600c0 5.000-5.000 7.200-5.000 9.700s5.000 4.700 5.000 9.700H3.200c0-5.000 5.000-7.200 5.000-9.700S3.200 7.800 3.200 2.800z" fill="#867de0" />
      <path d="M7.600 6.700h6.800c-0.900 1.500-2.300 2.500-3.400 3.800-1.100-1.300-2.500-2.300-3.400-3.800z" fill={CUT} />
    </svg>
  );
}

/**
 * 학습 알림 알약의 기울어진 종 — 실측(2026-11-27, 기기 픽셀 단위로 따라 그림): 16 x 16 칸 안에 10.3 x 12.
 * 밝은 몸통(#b7b7b7) + 비스듬히 누운 타원 입(#9a9a9a) + 짙은 추(#6f7276). 몸통과 입 사이에는 손잡이 색의 틈(1)이 있다.
 */
export function HBell() {
  return (
    <svg className="h-bell" width="16" height="16" viewBox="-0.700 -1.800 48 48" aria-hidden="true">
      <circle cx="16" cy="14.200" r="3.100" className="hb-dim" />
      <path d="M14.500 39.500C12 36 10 32 10 28v-4.500C10.200 20 13 16.200 17 14.800c2-.800 7-1.200 10.500-.800 3.500.800 6 3.500 7.500 6.500.700 1.500 1.500 2.700 3.500 4.500l.300 1.300L28 37z" className="hb-body" />
      <ellipse cx="28" cy="36.400" rx="14.900" ry="6" transform="rotate(-33 28 36.400)" className="hb-dim hb-gap" strokeWidth="6" paintOrder="stroke" />
      <circle cx="26.800" cy="34.200" r="3.900" className="hb-clap" />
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
const cutLine = { stroke: 'var(--cut, #2c3033)' } as const;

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
 * '내 목표' 앞의 기울어진 깃발 — 실측(2026-11-27, 기기 픽셀 단위로 따라 그림).
 * 굵은 회색 깃대(굵기 1.67, 끝이 둥글다) + 마름모꼴 깃발(앞면 #df626b) + 오른쪽으로 비껴 겹친 뒷면(#ce4852).
 * 그림은 14 x 13 이지만 자리는 예전 그대로 12 x 11.33 을 차지한다(넘치는 부분은 밖으로 그린다).
 */
export function HFlag() {
  return (
    <svg width="12" height="11.333" viewBox="3.540 2.100 36 34" overflow="visible" aria-hidden="true">
      <path d="M27.750 7.190L34.560 14 26.250 22.310 19.440 15.500z" fill="#ce4852" stroke="#ce4852" strokeWidth="8.400" strokeLinejoin="round" />
      <path d="M21 6.440L27.810 13.250 19.750 21.310 12.940 14.500z" fill="#df626b" stroke="#df626b" strokeWidth="8.400" strokeLinejoin="round" />
      <path d="M5.300 16.300L22.900 34" fill="none" stroke="#bebebe" strokeWidth="5.400" strokeLinecap="round" />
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

/** 시작 버튼의 둥근 별: 17 x 16.33 */
export function HStar() {
  return (
    <svg width="17" height="16.333" viewBox="0 0 17 16.333" aria-hidden="true">
      <g transform="translate(8.500 8.550) scale(1.135) translate(-8.500 -8.550)">
        <path d="M8.500 1.600l1.950 4.100 4.450 0.600-3.250 3.100 0.800 4.450-3.950-2.150-3.950 2.150 0.800-4.450-3.250-3.100 4.450-0.600z" fill="currentColor" stroke="currentColor" strokeWidth="2.300" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** 시작 버튼의 펼친 책(목표를 채우기 전): 21 x 16.33 */
export function HBookOpen() {
  return (
    <svg width="21" height="16.333" viewBox="0 0 21 16.333" aria-hidden="true">
      <path d="M0.900 1.000c3.300-0.800 6.300-0.300 8.700 1.300v13.500c-2.500-1.500-5.400-1.900-8.500-1.300-0.600 0.100-1.100-0.300-1.100-0.900V2.100c0-0.500 0.400-1.000 0.900-1.100zM20.100 1.000c-3.300-0.800-6.300-0.300-8.700 1.300v13.500c2.500-1.500 5.400-1.900 8.500-1.300 0.600 0.100 1.100-0.300 1.100-0.900V2.100c0-0.500-0.400-1.000-0.900-1.100z" fill="currentColor" />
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
