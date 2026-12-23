# 글꼴

실제 말해보카와 같은 글꼴 구성을 공개 배포본으로 만든다(구성은 src/styles/fonts.css). Roboto 2014년판만 Apache License 2.0 이고 나머지는 모두 SIL Open Font License 1.1.

| 파일 | 글꼴 | 받은 곳 | 쓰임 |
| --- | --- | --- | --- |
| NanumBarunGothic-Regular.woff2 · -Bold.woff2 | 나눔바른고딕 1.000 경량 웹폰트(한글 2,350자 + 특수문자) | https://github.com/moonspam/NanumBarunGothic (v1.2) — 원본은 네이버 나눔글꼴 | 한글 · 영문자 |
| PretendardStd-Regular.woff2 · -SemiBold.woff2 | Pretendard Std 1.3.9 | https://github.com/orioncactus/pretendard | 띄어쓰기 · 숫자 · 문장부호 |
| Lato-Regular.woff2 | Lato 2.015 | https://www.npmjs.com/package/lato-font (3.0.0) | 닉네임 등 일부 영문 라벨 |
| LeagueSpartan-VF.woff2 | League Spartan 가변 글꼴(굵기 100 ~ 900, 라틴 부분집합) | https://www.npmjs.com/package/@fontsource-variable/league-spartan — 원본은 https://github.com/theleagueof/league-spartan | 2026-12 새단장 뒤의 큰 숫자(연속 학습 N일 등). 그 앱의 숫자 글꼴은 알아내지 못해 가장 가까운 공개 글꼴을 골랐다 |
| Roboto-Regular.woff2 · -Medium.woff2 · -Bold.woff2 | Roboto(Google Fonts v51, 라틴 부분집합) | https://www.npmjs.com/package/@fontsource/roboto (5.3.1) — 원본은 https://github.com/googlefonts/roboto-classic | 연속 학습 화면의 해 · 달 숫자(Regular · Medium, `--font-rob`), 그리고 Roboto 가 깔려 있지 않은 곳(PC · 헤드리스 Chrome)에서 영어 학습 문장을 그릴 때의 대체 글꼴. 폰에서는 영어 문장에 폰의 Roboto 를 먼저 쓴다 |
| Roboto-Regular-2014.ttf | Roboto Regular, Version 2.000980; 2014 (Apache License 2.0) | https://github.com/google/fonts 의 git blob `0e58508a64bf413a58c24bf60a0e8a90d663f304` (같은 파일이 flutter/engine · google/material-design-lite · AOSP frameworks/base 에도 있다). sha256 `bde8a188…b99d96ca` | 영어 학습 문장(보통 굵기). 실제 앱이 쓰는 판과 같은 판이라 글자 폭 · 커닝이 같다 — 요즘 판 Roboto 는 글자마다 폭이 1/2048em 씩 달라 낱말 폭을 올림하는 자리(`src/lib/enLayout.ts`)가 어긋난다 |

라이선스 전문: OFL-NanumBarunGothic.txt · OFL-Pretendard.txt · OFL-Lato.txt · OFL-LeagueSpartan.txt · OFL-Roboto.txt · Apache-2.0-Roboto.txt(2014년판 Roboto)
