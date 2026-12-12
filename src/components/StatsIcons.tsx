/**
 * 학습 통계 '오늘의 학습 정보' 타일의 그림 — 말해보카 플립 실측(2026-11-27, 2026-12-07 에 1.2.441 로 다시).
 * 시계는 치수로 그렸고, 연필 · 읽는 사람 · 달력과 '학습별' 탭의 트로피 · 별 · 시계 둘은 캡처에서 색별 윤곽을 딴 것(components/statsArt.ts ← scripts/devtools/gen_stats_icons.py).
 */
import { STATS_ART } from './statsArt';

export function StClock() {
  // 22 x 22: 하늘색 테(#95c2e2) + 밝은 회색 판(지름 14.67) + 짙은 바늘(굵기 4.4 기기 px) — 1.2.441 에서 조금 작아지고 바늘이 가늘어졌다
  return (
    <svg width="22" height="22" viewBox="0 0 66 66" aria-hidden="true">
      <circle cx="33" cy="33" r="33" fill="#95c2e2" />
      <circle cx="33" cy="33" r="22" fill="#e2e2e2" />
      <path d="M32.75 24.25V36.75L45 32.25" fill="none" stroke="#575757" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** statsArt.ts 의 그림(캡처에서 딴 색별 윤곽)을 그대로 그린다 */
export function StArt({ name, className }: { name: 'pencil' | 'reader' | 'calendar' | 'accBadge' | 'accChev' | 'trophy' | 'star' | 'clockDay' | 'clockAll' | 'noteDoc'; className?: string }) {
  const art = STATS_ART[name];
  return (
    <svg className={className} width={art.w} height={art.h} viewBox={art.vb} aria-hidden="true">
      {art.layers.map(([fill, d]) => (
        <path key={fill} fillRule="evenodd" d={d} fill={fill} />
      ))}
    </svg>
  );
}

export function StPencil() {
  // 21.33 x 21.33: 노란 몸통 + 분홍 지우개 + 회색 띠 + 나무 끝 + 심
  return <StArt name="pencil" />;
}
