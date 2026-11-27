/**
 * 탭 화면(홈 · 학습 통계 · 전체 학습) 머리줄의 ☰ · 종 — 말해보카 플립 실측(2026-11-27): ☰ 15 x 13.3, 종 18.67 x 19.
 */
export function MenuGlyph() {
  // 실측(2026-11-27): 줄 굵기 1.667, 끝이 완전히 둥글다. 기기 픽셀 반 칸 아래에 걸쳐 있어 위아래 가장자리가 흐리다.
  return (
    <svg width="15" height="13.333" viewBox="0 0 15 13.333" overflow="visible" aria-hidden="true">
      <rect y="0.167" width="15" height="1.667" rx="0.833" fill="currentColor" />
      <rect y="5.833" width="15" height="1.667" rx="0.833" fill="currentColor" />
      <rect y="11.5" width="15" height="1.667" rx="0.833" fill="currentColor" />
    </svg>
  );
}
export function BellGlyph() {
  // 실측(2026-11-27, 기기 픽셀 단위로 따라 그림): 꼭지 없는 둥근 몸통(폭 14) + 끝이 둥근 챙(폭 18.67, 높이 3.33) + 짙은 추
  return (
    <svg width="18.667" height="19.333" viewBox="0 -1 56 58" aria-hidden="true">
      <path d="M7 40V18.5a21 18.5 0 0 1 42 0V40z" fill="#e4bf4e" />
      <rect x="0" y="35" width="56" height="10" rx="5" fill="#e4bf4e" />
      <path d="M19 47h19v5.200c0 3-2.400 4.800-5.400 4.800h-8.200c-3 0-5.400-1.800-5.400-4.800z" fill="#d2ad2d" />
    </svg>
  );
}
