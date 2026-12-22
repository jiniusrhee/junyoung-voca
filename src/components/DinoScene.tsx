import { DS_DINOS, DS_FAR, DS_GRASS, DS_GRASS_FILL, DS_HILL, DS_HILL_FILL, DS_SKY, DS_SKY_TOP } from './dinoSceneArt';

/**
 * 학습 화면 아래쪽 풍경 — 말해보카 '다이노를 찾아서' 테마와 같은 구성.
 * viewBox 의 y 0 = 어휘 카드의 아랫변, 128 = 도구줄 윗변, 165 = 정답 패널 윗변. 그림은 제 상자 위로도 그려진다(카드 뒤 · 카드 양옆 틈으로 비친다).
 *
 * 2026-12-22 다시 그림 (docs/SPEC.md 맨 끝 "풍경" 절):
 *   실제 그림은 카드에 가려진 곳까지 한 장이다 — 그림 하늘(화면 바탕보다 한 단계 어두운 #bbe4df, 화면 y 774/1080 부터) 위에 큰 안개 · 뭉게구름 · 구름 그늘,
 *   그 앞에 산 셋(왼쪽 작은 화산 · 가운데 산 · 용암이 흐르는 오른쪽 화산)과 왼쪽 끝 산자락, 올리브 언덕, 공룡 셋, 풀포기 일곱이 난 짙은 풀 띠.
 *   학습 화면에 들어온 직후(카드가 오기 전)의 프레임에서 전체를 읽었다.
 *   그림은 모두 `dinoSceneArt.ts`(scripts/devtools/gen_dino_scene.py 가 만든 파일)에 있다:
 *     하늘 · 안개 · 구름의 경계, 언덕과 풀 띠의 윗변, 풀포기의 치수는 실측. 산의 윤곽은 실측 점, 산의 밝고 어두운 면은 실측한 자리에 단순하게 다시 그린 것.
 *     용암 · 불똥과 공룡 셋은 직접 그린 그림이다(공룡은 자리 · 크기 · 자세 · 색만 실제 그림에 맞췄다).
 *   여기에 손으로 적힌 것은 물가뿐이다(2026-11-14 에 띠 경계를 x 20 마다 잰 선): x 100 에서 148 로 가장 낮고 x 290 에서 130.7 로 가장 높다
 *   — 자판이 떠 있을 때는 풀까지만 보인다. 물가 아래는 뚫려 있어 뒤에 깔린 물속 그림(SeaScene)이 비친다 — 그래서 물속 층은 이 그림보다 먼저(아래에) 그린다.
 * 컨테이너 아래에 붙고 가로 가운데 정렬(xMidYMax meet). 화면이 360 보다 넓으면 먼 배경과 산은 뒤집어 양옆에 이어 붙이고(거울처럼 이어진다) 땅의 띠는 옆으로 뻗는다.
 * 그림은 한 가지뿐이다(실제 앱도 카드마다 같은 풍경). variant 는 예전 호출부와의 호환용으로만 받는다.
 */
export default function DinoScene({ className = '' }: { className?: string; variant?: number }) {
  const far = 165 - DS_SKY_TOP;
  return (
    <svg className={`dino-scene ${className}`} viewBox="0 0 360 165" preserveAspectRatio="xMidYMax meet" overflow="visible" aria-hidden="true">
      <defs>
        <clipPath id="dsShore">
          <path d="M-1080 136Q-300 138 -170 138Q-40 138 -20 138.500Q0 139 10 140Q20 141 30 142.350Q40 143.700 50 144.850Q60 146 70 146.850Q80 147.700 90 147.850Q100 148 110 147.650Q120 147.300 130 146.500Q140 145.700 150 144.500Q160 143.300 170 142.300Q180 141.300 190 139.650Q200 138 210 136.850Q220 135.700 230 134.500Q240 133.300 250 132.500Q260 131.700 270 131.200Q280 130.700 290 130.700Q300 130.700 310 131Q320 131.300 330 131.950Q340 132.600 350 133.650Q360 134.700 390 136.350Q420 138 560 137Q700 136 930 137L1440 138V-400H-1080z" />
        </clipPath>
        {/* 먼 배경 + 산 한 장(폭 360). 넓은 화면에서는 이 한 장을 뒤집어 가며 옆에 붙인다 — 이음매가 비지 않게 0.2 씩 겹친다 */}
        <clipPath id="dsTile">
          <rect x="-0.2" y={DS_SKY_TOP} width="360.4" height={far} />
        </clipPath>
        <g id="dsFar" clipPath="url(#dsTile)">
          {DS_FAR.map(([fill, d], i) => (
            <path key={i} d={d} fill={fill} />
          ))}
        </g>
      </defs>
      <g clipPath="url(#dsShore)">
        <rect x="-1080" y={DS_SKY_TOP} width="2520" height={far} fill={DS_SKY} />
        <use href="#dsFar" transform="translate(-720 0) scale(-1 1)" />
        <use href="#dsFar" transform="translate(-720 0)" />
        <use href="#dsFar" transform="scale(-1 1)" />
        <use href="#dsFar" transform="translate(720 0) scale(-1 1)" />
        <use href="#dsFar" transform="translate(720 0)" />
        <use href="#dsFar" transform="translate(1440 0) scale(-1 1)" />
        <use href="#dsFar" />
        {/* 올리브 언덕 → 공룡 셋 → 짙은 풀 띠 + 풀포기 */}
        <path d={DS_HILL} fill={DS_HILL_FILL} />
        {DS_DINOS.map(([fill, d, transform], i) => (
          <path key={i} d={d} fill={fill} transform={transform} />
        ))}
        <path d={DS_GRASS} fill={DS_GRASS_FILL} />
      </g>
      {/* 물가의 밝은 선 (물은 뒤에 깔린 물속 그림 SeaScene 이 맡는다 — 이 그림은 물가 아래가 뚫려 있다) */}
      <path d="M-1080 136Q-300 138 -170 138Q-40 138 -20 138.500Q0 139 10 140Q20 141 30 142.350Q40 143.700 50 144.850Q60 146 70 146.850Q80 147.700 90 147.850Q100 148 110 147.650Q120 147.300 130 146.500Q140 145.700 150 144.500Q160 143.300 170 142.300Q180 141.300 190 139.650Q200 138 210 136.850Q220 135.700 230 134.500Q240 133.300 250 132.500Q260 131.700 270 131.200Q280 130.700 290 130.700Q300 130.700 310 131Q320 131.300 330 131.950Q340 132.600 350 133.650Q360 134.700 390 136.350Q420 138 560 137Q700 136 930 137L1440 138" fill="none" stroke="#8ecbca" strokeWidth="2" transform="translate(0 1)" />
    </svg>
  );
}
