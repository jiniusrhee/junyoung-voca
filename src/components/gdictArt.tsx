/* 문법 사전(문법 & 문장 검색) · 문법 설명 화면의 단순 기능 아이콘 — 실제 1.2.445 캡처(r26_gdict* · r26_gl*)의 잉크 상자 크기에 맞춘 직접 그린 선 그림 */

/** 목록 줄 끝 꺾쇠: 잉크 17 x 29/1080 */
export function GdChev() {
  return (
    <svg className="gd2-chev" width="6" height="10" viewBox="0 0 6 10" aria-hidden="true">
      <polyline points="0.55,0.45 5.15,5 0.55,9.55" fill="none" stroke="currentColor" strokeWidth="0.95" strokeLinejoin="miter" />
    </svg>
  );
}

/** 아래 줄의 구역 이름 뒤 작은 꺾쇠: 잉크 13 x 23/1080 */
export function GdChevS() {
  return (
    <svg className="gd2-chevs" width="4.667" height="8" viewBox="0 0 4.667 8" aria-hidden="true">
      <polyline points="0.45,0.3 4,4 0.45,7.7" fill="none" stroke="currentColor" strokeWidth="0.9" strokeLinejoin="miter" />
    </svg>
  );
}

/** 목록으로 앞의 ☰: 잉크 45 x 42/1080 (가로줄 셋) */
export function GdMenu() {
  return (
    <svg className="gd2-menu" width="15" height="14" viewBox="0 0 15 14" aria-hidden="true">
      <path d="M0 0.75H15M0 7H15M0 13.25H15" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** 시트의 ×: 잉크 40 x 40/1080. svg 상자는 기기 px 에 맞춰 놓이므로 1/1080 아래로는 path 를 옮긴다(잉크 위 끝 1954) */
export function GdClose() {
  return (
    <svg className="gd2-x" width="13.333" height="13.333" viewBox="0 0 13.333 13.333" overflow="visible" aria-hidden="true">
      <path d="M0.45 0.783L12.883 13.216M12.883 0.783L0.45 13.216" fill="none" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

/** 문장 검색 빈 상자의 돋보기: 잉크 x 233 ~ 311 · y 464 ~ 540, 무게중심 (272.1, 501.8). 고리는 줄마다 덮임으로 읽어 바깥 지름 68 · 굵기 8 · 가운데 (268, 499), 손잡이 끝(둥근 끝 포함) x 311 · y 540 */
export function GdMag() {
  return (
    <svg className="gd2-mag" width="26" height="25.333" viewBox="0 0 26 25.333" overflow="visible" aria-hidden="true">
      <circle cx="11.667" cy="11.667" r="10" fill="none" stroke="currentColor" strokeWidth="2.75" />
      <path d="M18.75 18.75L24.9 24.45" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** 문장 검색 줄의 돋보기 (단어 검색 줄과 같은 그림) */
export function GdBarMag() {
  return (
    <svg className="d2-bar-ic" width="15.667" height="15.667" viewBox="0 0 15.667 15.667" aria-hidden="true">
      <circle cx="6.500" cy="6.500" r="5.400" fill="none" stroke="currentColor" strokeWidth="1.900" />
      <path d="M10.500 10.500l4.200 4.200" fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" />
    </svg>
  );
}
