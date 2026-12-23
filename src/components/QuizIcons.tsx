import { useId } from 'react';
import { WEEK_CHECK, WEEK_FLAMES } from './weekFlameArt';

/**
 * 어휘 퀴즈 전용 아이콘 — 플립에서 말해보카 화면을 재어(2026-11-11) 같은 크기·굵기로 직접 그린 SVG.
 * 크기는 CSS px 그대로 viewBox 에 넣었다(1 단위 = 1 CSS px). 색은 currentColor.
 */

/** 뒤로 '<' : 잉크 10 × 17.33, 획 2.5 */
export function QBack() {
  return (
    <svg className="qi qi-back" viewBox="0 0 10 17.333" width="10" height="17.333" aria-hidden="true">
      <polyline points="8.75,1.25 1.3,8.667 8.75,16.08" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 톱니: 19 × 20, 이 6개(위·아래에 하나씩), 가운데 구멍 지름 6.3 */
export function QGear() {
  return (
    <svg className="qi qi-gear" viewBox="0 0 19 20" width="19" height="20" aria-hidden="true">
      <path
        d="M11.86 4.16 L11.12 1.25 L7.88 1.25 L7.14 4.16 L5.62 5.04 L2.73 4.22 L1.11 7.03 L3.26 9.12 L3.26 10.88 L1.11 12.97 L2.73 15.78 L5.62 14.96 L7.14 15.84 L7.88 18.75 L11.12 18.75 L11.86 15.84 L13.38 14.96 L16.27 15.78 L17.89 12.97 L15.74 10.88 L15.74 9.12 L17.89 7.03 L16.27 4.22 L13.38 5.04Z M5.30 10.00 a4.20 4.20 0 1 0 8.40 0 a4.20 4.20 0 1 0 -8.40 0Z"
        fill="currentColor"
        fillRule="evenodd"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 진행 막대 왼쪽 동그라미(지름 33.33): 연한 불꽃(#cedac8) + 흰 체크 — 2026-12 새단장 뒤 물방울이 체크로 바뀌었다(연속 학습의 도장과 같은 그림).
 * 불꽃은 직접 그린 weekFlameArt 의 오늘 칸 모양을 0.6배(17.4 x 20.2)로 동그라미 가운데에 놓는다.
 */
export function QStreak() {
  return (
    <svg className="qi qi-streak" viewBox="0 0 100 100" width="33.333" height="33.333" aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill="currentColor" />
      <g transform="translate(23.9 19.2) scale(1.8)">
        <path d={WEEK_FLAMES[6]} fill="#cedac8" />
        <path d={WEEK_CHECK} fill="#fff" />
      </g>
    </svg>
  );
}

/**
 * 진행 막대 왼쪽 동그라미의 트로피: 그날의 연속 학습을 아직 달성하지 못한 동안 불꽃 대신 보인다
 * (플립 실측 2026-11-14: 4/10 까지 트로피, 5/10 부터 불꽃). 흰 컵 — 동그라미 안에서 x 8~25.67, y 10.33~23.67.
 */
export function QTrophy() {
  return (
    <svg className="qi qi-streak" viewBox="0 0 100 100" width="33.333" height="33.333" aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill="currentColor" />
      <path d="M31 31h38v15.500c0 9.500-8 16.500-19 16.500s-19-7-19-16.500z" fill="#faf9fe" />
      <path d="M31.500 34.500h-6v6.500c0 5.500 3.500 9.500 8.500 10.800M68.500 34.500h6v6.500c0 5.500-3.500 9.500-8.500 10.800" fill="none" stroke="#faf9fe" strokeWidth="3" />
      <path d="M47 61.500h6l1.500 5.500 6.500 1.800V71H39v-2.200l6.500-1.800z" fill="#faf9fe" />
    </svg>
  );
}

/**
 * 채움 끝의 작은 공룡(칸 17.33 × 24): 왼쪽을 보고 앉은 목 긴 공룡, 밝은 테두리 — 직접 그린 그림.
 * 2026-12-18 실제 캡처(u7_q0)와 맞대어: 그 앱의 것은 꼬리 쪽이 내려가게 **기울어 앉아 있다** → 윤곽은 그대로 두고(우리 그림) 놓는 자세만 맞췄다:
 * 덩이가 가장 많이 겹치는 회전 20.25° · 기울임 0.231 · 크기 1.116 x 0.872(scratch 의 headfit.py — 겹침 0.78 → 0.93), 상자는 화면 x 666 ~ 717 · y 136 ~ 207/1080.
 * 색은 테 #e3e3e3 · 몸 #a9c097 · 배 #e8d3af · 점 #7fa16b, 테 굵기 5(기기 px), 눈은 지름 1.5 의 옅은 점.
 */
export function QHead() {
  return (
    <svg className="qi qi-head" viewBox="0 0 52 72" width="17.333" height="24" overflow="visible" aria-hidden="true">
      <g transform="translate(25.4 34.38) rotate(20.25) skewX(13.007) scale(1.116 0.872) translate(-25.5 -35.5)">
        {/* 테: 놓는 변환에 굵기가 일그러지지 않게 non-scaling-stroke (굵기는 css px — 10/3) */}
        <g stroke="#e3e3e3" strokeWidth="3.333" strokeLinejoin="round" strokeLinecap="round" fill="#e3e3e3">
          <path vectorEffect="non-scaling-stroke" d="M17 6c7-3 15 1 16 9 1 6-2 10-4 15 8 3 14 11 15 21 5 2 6 8 3 11-3 4-9 4-14 4H17c-6 0-10-4-9-10 1-7 4-12 5-19 1-6-1-9-3-13C7 17 9 9 17 6z" />
        </g>
        <path d="M17 6c7-3 15 1 16 9 1 6-2 10-4 15 8 3 14 11 15 21 5 2 6 8 3 11-3 4-9 4-14 4H17c-6 0-10-4-9-10 1-7 4-12 5-19 1-6-1-9-3-13C7 17 9 9 17 6z" fill="#a9c097" />
        <path d="M10 24c4 1 8 0 11-3-1 6-4 10-8 12 0-3-1-6-3-9z" fill="#e8d3af" />
        <path d="M20 66h13c5 0 11 0 14-4-4-1-9-1-13 0-5 1-10 2-14 4z" fill="#e8d3af" />
        <ellipse cx="30" cy="42" rx="5" ry="4" fill="#7fa16b" />
        <ellipse cx="38" cy="52" rx="2.600" ry="2.200" fill="#7fa16b" />
        <circle cx="19" cy="13" r="1" fill="#5c7052" />
      </g>
    </svg>
  );
}

/** 힌트 보기: 지름 21.33 동그라미 안 '?' (글자는 도구줄 색으로 뚫린 것처럼) */
export function QHint() {
  return (
    <svg className="qi qi-hint" viewBox="0 0 21.333 21.333" width="21.333" height="21.333" aria-hidden="true">
      <circle cx="10.667" cy="10.667" r="10.667" fill="currentColor" />
      <path d="M7.6 8.300a3.070 3.070 0 1 1 5 2.380c-1.250.950-1.930 1.500-1.930 2.750" fill="none" stroke="var(--q-toolbar)" strokeWidth="2.300" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="10.667" cy="16.400" r="1.300" fill="var(--q-toolbar)" />
    </svg>
  );
}


/** 카드 머리의 하트 탭 그림 (2026-12-23 실제 u7_a_panel: 39.5 x 33.875/1080, 탭 왼쪽에서 40.0 · 위에서 17.77).
 *  상자는 기기 px 에 맞춰 놓이므로(40 x 34) 반 px 자리는 path 좌표에 넣는다. 윤곽은 캡처의 덮임 지도를 좌우 대칭으로 골라 곡선 여섯으로 맞춘 것(`bezfit.py`). */
export function QHeart() {
  return (
    <svg className="qi qi-heart" viewBox="0 0 40 34" width="13.333" height="11.333" aria-hidden="true">
      <path
        transform="translate(0.53 0.06)"
        d="M0 12.55C-0.16 5.19 4.75 -0.25 12.12 0C16.21 1.05 16.93 2.6 19.75 5C22.57 2.6 23.29 1.05 27.38 0C34.75 -0.25 39.66 5.2 39.5 12.55C38.82 21.74 27.59 30.7 19.75 33.88C11.91 30.7 0.68 21.74 0 12.55Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** 표현의 예문 카드에 있는 하트(2026-12-23, 예전 실제 캡처 e_q_examples: 57 x 49/1080 의 채운 하트) — 카드 머리의 하트와 같은 윤곽을 그 크기로 늘린 것 */
export function QHeartEx() {
  return (
    <svg className="qi qi-heart-ex" viewBox="0 0 57 49" width="19" height="16.333" aria-hidden="true">
      <path
        transform="translate(0.55 0) scale(1.443 1.4463)"
        d="M0 12.55C-0.16 5.19 4.75 -0.25 12.12 0C16.21 1.05 16.93 2.6 19.75 5C22.57 2.6 23.29 1.05 27.38 0C34.75 -0.25 39.66 5.2 39.5 12.55C38.82 21.74 27.59 30.7 19.75 33.88C11.91 30.7 0.68 21.74 0 12.55Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * 정답 보기: 굽은 체크 (2026-12 새단장). 어휘의 자판 도구줄(u7_kb1) · 음성 모드(u7_hf_off)가 같은 그림 · 같은 크기다 — 상자 63 x 69(기기 px), 잉크 x 0.1 ~ 62.9 · y 0.9 ~ 68.9.
 * 캡처에서 딴 윤곽을 모서리 여덟에서 끊어 구간마다 3차 곡선 하나로 맞췄다(최대 오차 0.8 · 평균 0.15 기기 px). 문법의 것(GqReveal)은 같은 꼴의 작은 판(58 x 64).
 */
export function QReveal() {
  return (
    <svg className="qi qi-reveal" viewBox="0 0 63 69" width="21" height="23" aria-hidden="true">
      <path
        d="M53.88 0.88C36.81 10.66 26.82 34.17 25.62 52.88C18.68 45.82 17.98 33.49 13.38 26.38C6.67 31.59 3.72 36.1 0.12 42.38C6.12 54.34 15.87 62.82 27.38 68.88L30.62 68.88C36.6 51.98 45.71 34.21 62.38 23.88L62.88 19.12C60.26 13.08 58.1 6.09 53.88 0.88Z"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * 정답 도장: 굽은 체크 (2026-12 새단장 — 실제 1.2.441 의 녹화 ans1 에서 멈춰 있는 17프레임을 평균해 딴 윤곽을 모서리 일곱에서 끊어 3차 곡선으로 맞춤).
 * 상자 163.7 x 180.03(기기 px): 카드 왼쪽에서 43.65 · 카드 위로 116.15. '정답 보기' 의 체크(QReveal)와 같은 계열이지만 꼴이 조금 다르다(겹침 0.96).
 * 펜으로 쓰듯 그려진다: 짧은 획(왼쪽 위 → 아래 꼭지)을 0.1초, 이어서 긴 획(꼭지 → 오른쪽 위)을 0.2초 — 끝이 둥근 굵은 선 둘을 mask 로 써서 드러낸다(quiz.css 의 penDraw).
 */
export function CheckStamp() {
  const id = useId();
  return (
    <svg viewBox="0 0 163.7 180.03" aria-hidden="true">
      <mask id={id} maskUnits="userSpaceOnUse" x="-50" y="-50" width="264" height="280">
        {/* 짧은 획은 두 획이 갈리는 선(안쪽 꼭짓점 ~ 아래 꼭짓점)의 왼쪽에서만 드러난다 — 붓끝이 긴 획 자리까지 번지지 않게 */}
        <clipPath id={`${id}a`}>
          <path d="M-50 -50H18.4L90.4 240H-50Z" />
        </clipPath>
        <g clipPath={`url(#${id}a)`}>
          {/* 둥근 붓끝(폭 42)이 앞서고, 획의 제 폭(58)은 그 뒤 20 쯤에서 따라온다 */}
          <path className="pen pen-a" d="M17.4 89.2L69.4 157.2" pathLength="1" fill="none" stroke="#fff" strokeWidth="42" strokeLinecap="round" />
          <path className="pen pen-a2" d="M5.3 73.3L69.4 157.2" pathLength="1" fill="none" stroke="#fff" strokeWidth="58" />
        </g>
        <path className="pen pen-b" d="M69.4 157.2C80 125 112 62 151 28.2" pathLength="1" fill="none" stroke="#fff" strokeWidth="78" strokeLinecap="round" />
        <rect className="pen-all" x="-50" y="-50" width="264" height="280" fill="#fff" />
      </mask>
      <path
        mask={`url(#${id})`}
        d="M138.72 0C97.4 25.48 71.48 78.52 64.14 134.36C47.68 117.51 43.67 85.55 34.95 67.75C24.03 71.52 1.19 98.03 0 110.77C12.35 139.22 44.62 168.61 75.47 180.03C97.85 128.38 117.59 91.09 161.97 59.5C164.1 57.3 164 53.6 162.67 51.08C157.82 35.17 150.08 12.75 138.72 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** 보너스 힌트: 상자 */
export function QBonus() {
  return (
    <svg className="qi qi-bonus" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 2.200 21.200 6.800v10.400L12 21.800 2.800 17.200V6.800z" fill="currentColor" />
      <path d="M2.800 6.800 12 11.400l9.200-4.600M12 11.400v10.400" fill="none" stroke="var(--q-toolbar)" strokeWidth="1.500" strokeLinejoin="round" />
    </svg>
  );
}

/** 음성 모드 마이크: 16 × 21.33, 속이 찬 캡슐 + U 받침 + 기둥 */
export function QMic() {
  return (
    <svg className="qi qi-mic" viewBox="0 0 48 64" width="16" height="21.333" aria-hidden="true">
      {/* 윤곽은 플립 캡처(2026-11-29, 어휘 퀴즈 도구줄)에서 땄다 — 기기 px */}
      <path d="M47.62 36.62L46.88 34.88L45.38 33.88L42.88 34.12L41.38 35.62L39.62 39.12L35.38 43.62L30.38 46.38L26.38 47.38L21.38 47.38L19.12 46.62L18.12 46.62L13.88 44.62L12.12 43.38L8.88 40.12L6.88 37.12L6.12 35.38L4.88 34.38L2.88 34.12L1.62 34.62L0.62 35.62L0.38 38.38L1.62 41.12L3.12 43.38L5.62 46.38L7.88 48.38L12.62 51.38L17.38 53.12L19.62 53.38L20.62 54.38L20.62 61.88L21.38 63.38L22.38 63.88L25.38 63.88L26.38 63.38L27.12 61.88L27.12 54.62L27.38 54.12L28.38 53.38L29.62 53.38L35.12 51.38L39.88 48.38L43.88 44.38L46.12 41.12L46.62 39.62L47.38 38.62ZM21.88 0.38L18.38 1.38L14.62 3.62L12.88 5.38L10.62 9.12L9.62 13.38L9.62 27.62L10.62 31.88L11.38 33.38L14.62 37.38L16.88 38.88L20.62 40.38L25.38 40.62L25.62 40.38L27.38 40.38L29.38 39.62L33.12 37.38L35.88 34.38L37.38 31.38L38.12 28.38L38.12 12.62L37.12 8.88L35.88 6.62L31.88 2.62L30.12 1.62L27.38 0.62Z" fill="currentColor" />
    </svg>
  );
}

/** 자판 지우기 키: 21 × 16, 얇은 획(1.25)의 왼쪽이 뾰족한 상자 + × */
export function QBackspace() {
  return (
    <svg className="qi qi-bksp" viewBox="0 0 63 48" width="21" height="16" aria-hidden="true">
      {/* 윤곽은 플립 캡처(2026-11-29)에서 땄다 — 기기 px */}
      <path fillRule="evenodd" d="M28.88 15.62L28.62 15.88L28.88 17.88L35.12 24.12L35.12 24.88L28.88 31.38L28.62 33.12L29.88 34.12L30.88 33.88L37.38 27.38L38.38 27.38L44.62 33.62L45.62 34.12L46.62 33.88L47.12 33.12L46.88 31.12L40.88 25.12L40.88 23.88L46.88 17.88L47.12 17.12L46.88 15.62L46.62 15.38L44.38 15.62L38.38 21.88L37.62 21.88L31.38 15.62L30.88 15.38ZM0.12 22.88L0.12 26.38L1.62 28.62L18.38 45.38L21.62 47.38L25.12 47.62L25.38 47.88L51.62 47.88L51.88 47.62L54.38 47.62L57.12 46.62L60.12 44.12L61.88 41.12L61.88 40.38L62.62 38.62L62.62 10.38L61.88 8.62L61.88 7.88L60.62 5.62L58.12 3.12L55.88 1.88L53.38 1.38L52.62 0.62L24.62 0.62L23.62 1.38L20.88 2.12L18.88 3.38L1.12 21.12ZM3.88 23.62L20.62 6.62L21.38 6.38L22.38 5.38L24.88 4.62L52.38 4.62L55.12 5.62L56.88 6.88L58.12 8.62L59.12 10.88L59.12 14.62L59.38 14.88L59.38 33.88L59.12 34.12L59.12 38.12L57.12 41.88L55.38 43.38L52.88 44.38L51.38 44.38L51.12 44.62L25.88 44.62L25.62 44.38L24.38 44.38L22.88 43.88L20.88 42.62L4.12 25.88L3.62 24.88Z" fill="currentColor" />
    </svg>
  );
}

/** 자판 확인 키의 체크: 11.7 × 8, 획 1.4 */
export function QOk() {
  return (
    <svg className="qi qi-ok" viewBox="0 0 38 26" width="12.667" height="8.667" aria-hidden="true">
      {/* 윤곽은 플립 캡처(2026-11-29)에서 땄다 — 기기 px (12.67 x 8.67) */}
      <path d="M37.38 1.38L36.62 0.38L34.62 0.62L14.12 21.12L13.12 21.12L3.88 11.88L2.88 11.38L1.62 11.62L0.88 12.62L1.12 14.38L12.62 25.88L14.38 25.88L36.88 3.38L37.38 2.38Z" fill="currentColor" />
    </svg>
  );
}

/** 예문 카드 머리줄의 펼친 책 (2026-12-23, 예전 실제 캡처 e_q_examples 에서 잰 치수 — 42 x 34/1080, 선 굵기 3):
 *  두 쪽의 바깥 x 0.2 ~ 41.8 · y 0.1 ~ 30.1, 책등 x 21(위 2.9 · 아래 끝 33.9), 모서리 반지름 3.35(선의 가운데) */
export function QBookOutline() {
  return (
    <svg className="qi qi-bookline" viewBox="0 0 42 34" width="14" height="11.333" aria-hidden="true">
      <path
        d="M21 5.2C19.4 3 17 1.6 14.2 1.6H5A3.35 3.35 0 0 0 1.65 4.95V25.3A3.35 3.35 0 0 0 5 28.65H13.6C16.6 28.65 19.2 29.9 21 32.2C22.8 29.9 25.4 28.65 28.4 28.65H37A3.35 3.35 0 0 0 40.35 25.3V4.95A3.35 3.35 0 0 0 37 1.6H27.8C25 1.6 22.6 3 21 5.2ZM21 5.2V32.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 음성 바꾸기 화살표 두 줄: 11.33 × 10.33 */
export function QSwap() {
  return (
    <svg className="qi qi-swap" viewBox="0 0 11.333 10.333" width="11.333" height="10.333" aria-hidden="true">
      <path d="M.700 3.400h9.900L7.900.800M10.600 6.900H.700l2.700 2.600" fill="none" stroke="currentColor" strokeWidth="1.300" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** 예문 카드의 스피커 (2026-12-23, 예전 실제 캡처 e_q_examples 에서 잰 치수 — 58 x 45/1080):
 *  몸통 + 나팔(오른쪽 끝 x 33), 소리 줄 둘은 가운데 (34.15, 22.5) · 반지름 11.4 / 21.4 · 굵기 4.65 · 위아래 60° / 62° 까지, 끝은 둥글다 */
export function QSpeak() {
  return (
    <svg className="qi qi-speak" viewBox="0 0 58 45" width="19.333" height="15" aria-hidden="true">
      <path d="M1.9 12.4H11.1L29.2 .6Q33 -1.97 33 2.6V42.4Q33 46.97 29.2 44.4L11.1 32.6H1.9Q.1 32.6 .1 30.8V14.2Q.1 12.4 1.9 12.4Z" fill="currentColor" />
      <path d="M39.85 12.63A11.4 11.4 0 0 1 39.85 32.37M44.2 3.6A21.4 21.4 0 0 1 44.2 41.4" fill="none" stroke="currentColor" strokeWidth="4.65" strokeLinecap="round" />
    </svg>
  );
}
/** 예문 카드의 '천천히 듣기' 거북 (2026-12-23, 예전 실제 캡처 e_q_examples 의 윤곽 — 72 x 45/1080. 단색 기능 아이콘) */
export function QTurtleSm() {
  return (
    <svg className="qi qi-turtle-sm" viewBox="0 0 72 45" width="24" height="15" aria-hidden="true">
      {/* 윤곽을 곡선으로 다듬으면서 줄어든 몫(면적 2%)을 0.5 굵기의 테로 되돌린다 */}
      <path stroke="currentColor" strokeWidth="0.5" strokeLinejoin="round" d="M2.38 18.88Q0.88 20.88 0.5 22.25Q0.12 23.62 0.12 25.12Q0.12 26.62 0.62 27.87Q1.12 29.12 2 29.87Q2.88 30.62 4.25 31.25Q5.62 31.88 9.25 31.88Q12.88 31.88 14.63 32.75Q16.38 33.62 17 34.12Q17.62 34.62 18.37 35.87Q19.12 37.12 19.37 39.62Q19.62 42.12 20.87 43.25Q22.12 44.38 24.5 44.38Q26.88 44.38 27.38 44.13Q27.88 43.88 28.63 42.88Q29.38 41.88 29.5 40.38Q29.62 38.88 30 38.38Q30.38 37.88 33.38 38.25Q36.38 38.62 41.38 38.62Q46.38 38.62 47.88 38.25Q49.38 37.88 49.88 38.25Q50.38 38.62 50.5 40Q50.62 41.38 51.5 42.63Q52.38 43.88 53 44.13Q53.62 44.38 55.87 44.38Q58.12 44.38 59.5 43.25Q60.88 42.12 61.13 41.25Q61.38 40.38 61.38 38.25Q61.38 36.12 61.63 35.75Q61.88 35.38 64.75 35.13Q67.62 34.88 68.75 34.25Q69.88 33.62 70.88 32.5Q71.88 31.38 71.88 31.13Q71.88 30.88 71.5 30.75Q71.12 30.62 70 31.12Q68.88 31.62 67.63 31.62Q66.38 31.62 65.25 31.12Q64.12 30.62 64 25.5Q63.88 20.38 63.38 18.63Q62.88 16.88 61.75 14.5Q60.62 12.12 59.12 10.12Q57.62 8.12 56 6.62Q54.38 5.12 52.25 3.87Q50.12 2.62 47.62 1.75Q45.12 0.88 40.5 0.88Q35.88 0.88 32.88 2Q29.88 3.12 28 4.37Q26.12 5.62 24.37 7.37Q22.62 9.12 21.37 10.87Q20.12 12.62 18.87 15.25Q17.62 17.88 16 16.5Q14.38 15.12 13.25 14.75Q12.12 14.38 10.37 14.38Q8.62 14.38 6.25 15.63Q3.88 16.88 2.38 18.88Z" fill="currentColor" />
    </svg>
  );
}

/** '다른 예문' 카드의 듣기 그림: 스피커 + 위쪽 소리 줄 둘 + 'AI' (예전 실제 캡처 p_other 에서 잰 자리 — 62 x 47/1080.
 *  몸통 · 호 · 글자를 잰 치수로 다시 그린 것: 호의 가운데 (28, 23.5), 반지름 13.1 ~ 17.3 · 22.7 ~ 27, 아래 끝은 y 23.9 에서 잘린다) */
export function QSpeakAi() {
  return (
    <svg className="qi qi-speak-ai" viewBox="0 0 62 47" width="20.667" height="15.667" aria-hidden="true">
      <path fillRule="evenodd" d="M2.1 12.1H11.4L28.3 1.2Q31.9 -1.16 31.9 2.4V40.6Q31.9 44.16 28.3 41.8L11.4 30.9H2.1Q0.1 30.9 0.1 28.9V14.1Q0.1 12.1 2.1 12.1ZM37.42 14.40 A2.10 2.10 0 0 1 40.44 11.48 A17.30 17.30 0 0 1 45.30 23.90 L41.09 23.90 A13.10 13.10 0 0 0 37.42 14.40ZM41.34 5.14 A2.15 2.15 0 0 1 43.87 1.66 A27.00 27.00 0 0 1 55.00 23.90 L50.70 23.90 A22.70 22.70 0 0 0 41.34 5.14ZM38.3 46.9L45.5 28.8H48.5L55.2 46.9H52.1L50.5 42.5H43.5L41.7 46.9ZM47 32.9L44.4 40.3H49.6ZM58.2 28.7H61.1V46.9H58.2Z" fill="currentColor" />
    </svg>
  );
}

/** 음성 모드의 '키보드 모드' 그림 (플립 실측 2026-11-14: 23.67 x 18.33 둥근 네모 안에 점 다섯 · 점 넷 · 점-막대-점) */
export function QKeyboard() {
  return (
    <svg className="vz-kbd" width="23.667" height="18.333" viewBox="0 0 23.667 18.333" aria-hidden="true">
      <rect x="0" y="0" width="23.667" height="18.333" rx="3.300" fill="currentColor" />
      {/* 점의 자리 · 크기는 2026-11-28 캡처의 윤곽에서 (지름 1.92, 가로 간격 3.5) */}
      <g fill="#252627">
        {[5, 8.46, 11.96, 15.46, 18.96].map((x) => (
          <circle key={x} cx={x} cy="5.333" r="0.960" />
        ))}
        {[6.75, 10.21, 13.71, 17.21].map((x) => (
          <circle key={x} cx={x} cy="8.583" r="0.960" />
        ))}
        <circle cx="5" cy="13.292" r="0.960" />
        <rect x="7.460" y="12.292" width="9" height="2" rx="1" />
        <circle cx="18.920" cy="13.292" r="0.960" />
      </g>
    </svg>
  );
}
