# 개발·비교 도구 (2026-11-08)

실제 말해보카(갤럭시 Z 플립, 무선 adb)와 우리 앱(에뮬레이터·플립·헤드리스 Chrome)을 캡처·측정하는 스크립트. 결과물은 `out/`(git 제외).
Git Bash 에서 `/sdcard/...` 나 `"/all"` 같은 인자는 경로로 바뀌므로 `MSYS_NO_PATHCONV=1` 을 붙인다. 파이썬은 `PYTHONUTF8=1`.

- `cap.py <이름>`: adb 스크린샷 → out/phone/<이름>.png(원본) + _s.png(540폭). `ANDROID_SERIAL` 로 기기 선택.
- `tw.py <글자>|--list`: Windows OCR(`ocr.ps1`)로 화면 글자를 찾아 탭. 말해보카(cocos2dx)처럼 접근성 트리가 없는 앱용.
- `kb.py "<글자>{bs}{ok}{hint}"`: 말해보카 자판 좌표(플립 1080x2636) 입력. `card.py <정답> <이름>`: 정답 입력 → 다음 문제 → 새 카드 OCR.
- `rec.sh <이름> <초> [fps]`: adb screenrecord → mp4 + 프레임 + 필름 스트립. `kf.py <프레임폴더> <출력접두> [fps] [임계] [최대]`: 변화 구간 키프레임 스트립. `clip.py <mp4> <out.png> <시작> <끝> <fps> [crop x,y,w,h]`: 구간 몽타주. `colors.py <png> "이름:x,y,w,h"...`: 영역 최빈색.
- `remote.mjs "<js>"`: 우리 앱 WebView(DevTools, 기본 9224, `DEVTOOLS_PORT`)에서 JS 실행. 디버그 APK만 가능. `adb forward tcp:9224 localabstract:webview_devtools_remote_<pid>` 먼저.
- `drive.mjs <시나리오>`: vocab/walk/shots/qstates/qrec/qtime 등 자동 조작 + 캡처(에뮬레이터·플립).
- `shot.mjs "<해시>" out.png [--w 360 --h 820 --dpr 3] [--click 글자] [--eval js]`: 개발 서버(5180) + 헤드리스 Chrome(`--remote-debugging-port=9333`, `CDP_PORT`)으로 APK 없이 화면 캡처. 설정을 레벨 30·다크·다이노로 심고 TTS 를 무음 처리한다. `qanswer.js` 는 현재 카드 정답을 IndexedDB 에서 찾아 자판으로 치는 `--eval` 용 스니펫.
- 실제 앱 캡처·영상·실측 메모는 `ref/flip/`(git 제외, 2026-11-08), 요약은 docs/SPEC.md.

## 2026-11-14 추가: 치수·타이밍 측정 도구

세션 임시 폴더에 두었던 것을 옮겨 둔 것. 스크립트 안의 `S = '…/scratchpad/…'` 경로는 그때의 임시 폴더이므로 쓰기 전에 캡처·프레임이 있는 폴더로 고친다.
캡처는 `<S>/phone/<이름>.png`(1080x2636), 녹화 프레임은 `<S>/video/<이름>/f####.png`(540 폭)를 본다. 좌표는 화면 폭 360 기준 CSS px(= 기기 px ÷ 3).

- `hscan.py <이름> <y> [x0 x1] [임계]` / `vscan.py <이름> <x기기px> [y0 y1]`: 가로줄·세로줄에서 색이 바뀌는 자리.
- `tb.py <이름> <임계> x,y,w,h…`: 영역 안 밝은(임계 앞에 `-` 면 어두운) 글자의 상자. `cb.py <이름> x,y,w,h rrggbb 허용오차 [이름] [rows]`: 그 색에 가까운 픽셀의 상자(줄마다 가로 범위).
- `ink.py <이름> x,y,w,h [임계] [틈]`: 배경과 다른 덩어리를 줄·칸별로. `tick.py <png> <bx> <by> x0 x1 y0 y1`: 흰 그림의 줄별 윤곽(아이콘 따라 그리기).
- `ab2.py <실제> <우리> <출력> x,y,w,h dy [확대]`: 실제·우리·겹침(다른 곳은 빨강). `shore.py <이름> y0 y1 [간격]`: 풍경의 언덕·풀·물가 경계.
- `recdo.sh <이름> <초> "<기기 셸 스크립트>" [fps]`: 녹화하면서 `input tap …` 실행 → 프레임 추출. 실제 앱과 우리 앱에 같은 스크립트를 쓴다.
- `chg.py <영상> [x,y,w,h] [최소픽셀] [접두] [틈]`: 프레임 사이에 변화가 있는 구간(영역별로 돌려 타이밍을 잰다). `gstrip.py <영상> <출력> <프레임들> <crop|-> [배율] [접두]`: 프레임 조각을 이어 붙임.
- `fly.py <영상> <기준프레임> x,y,w,h <a> <b>`: 기준 프레임의 조각이 각 프레임에서 어디 있는지(움직임 궤적). `fitbez.py "<프레임:진행률,…>"`: 가장 잘 맞는 cubic-bezier·길이.
- `gcard.sh <이름>`: 실제 앱 문법 화면에서 머리줄 + 카드 + 보기 칸만 작게 저장. `w.sh`: 기기 조작 함수 모음(c·tap·oev·ogo·ours_start·real_front…).
- 리스닝용: `mc.py [U|I|J|K|R|N …]`(실제 앱 객관식의 보기를 차례로 누르고 OCR 로 보기·카드 글자를 출력), `lset.js`(우리 앱 설정 저장 — `__ARGS__` 를 바꿔 `remote.mjs` 로 실행),
  `lmc.js`(우리 앱 객관식을 `__KEEP__` 개 남기고 자동으로 풀기), `lans.sh [남길 글자 수]`(우리 앱 키보드 모드에서 지금 문장을 자판 좌표로 입력).
  실제 앱은 소리를 들을 수 없으므로(볼륨 0), 아는 문장이 필요하면 '내가 학습한 문장 → 히스토리 학습'을 쓴다.
- 실전 회화용: `kb2.py "<문장>" [--gap 초]`(실제 앱의 문장 자판 좌표로 입력 — 쉼표 · 마침표 · {bs} · {ok} · {hint} · {voice}),
  `darkrun.py <이름> h|v <css 좌표> [임계]`(사진 위에 얹힌 어두운 면의 가장자리), `alpha.py <영상> <bg프레임> <ui프레임> x,y,w,h…`(반투명 면의 색 · 불투명도).


## 2026-11-27 추가: 블라인드 대조 · 글꼴 확인

- `seed_real.js`: 디버그 앱의 기록을 실제 계정과 같은 상태(연속 학습 일수 · 오늘 푼 수 · 복습 정답률 · 어휘력 측정)로 채운다. `__DAYS__` · `__TODAY__` 를 바꿔 `remote.mjs`(w.sh 의 `oev`)로 실행.
- `bt.py <실제> <우리> [접두] [임계] [x,y,w,h] [dy]`: 두 캡처에서 다른 곳을 덩어리로 묶어 큰 것부터 출력 + `<접두>_map.png`(전체 지도) · `<접두>_top.png`(큰 덩어리 확대).
- `trace.py <이름> x,y,w,h <fg색> [허용오차] [eps]`: 단색 아이콘의 윤곽을 SVG path(기기 px)로. `gen_tabs.py` 는 홈 모드 탭 아이콘을 한꺼번에 따서 `src/components/homeTabArt.ts` 를 만든다.
- `wmask.py <이름> x,y,w,h white|dark|col:rrggbb:tol`(줄마다 그 색의 가로 구간) · `outline.py`(바탕과 다른 픽셀의 줄별 구간) · `grid.py`(작은 그림을 글자 격자로) · `tabedge.py`(홈 모드 탭 기둥의 경계선).
- `fonts.mjs "<선택자>"…`: 그 요소의 글자가 실제로 어떤 글꼴 파일로 그려지는지(CSS.getPlatformFontsForNode). `fontinject.mjs 이름=파일|굵기[|size-adjust|ascent|descent]…`: 시험용 글꼴을 WebView 에 넣는다(새로고침하면 사라짐).
  `ttfinfo.py <ttf>…`(이름 표 · 라이선스 · 세로 치수) · `fontfit.py "<글자>" <ttf> <px>`(PIL 로 그려 낱자 상자).
- `trace_multi.py <이름> x,y,w,h <바탕색> <색1> <색2>…`: 여러 색으로 된 작은 그림을 색별 path 로(통계의 연필, 전체 학습의 오답노트 아이콘). `gen_all_icons.py` 는 전체 학습 목록 아이콘 · 리본 위 트로피를 1.2.441 캡처(u7_al_0 · u7_al_5)에서 `trace_layers` 로 따서 `src/components/allRowArt.ts` 를 만든다(그림의 자리 ox · oy 포함).
- `trace_layers.py`(다른 스크립트에서 `from trace_layers import trace_layers`): trace_multi 의 고친 판 — 면의 안쪽을 먼저 찾아 가장자리가 어두운 색으로 잘못 갈리지 않게 하고, 아래 층이 위 층 밑까지 덮어 그린다. 새로 딸 때는 이것을 쓴다.
  `gen_menu_icons.py` → `src/components/menuArt.ts`(설정 줄 그림 · P 배지 · 알림함 톱니), `gen_stats_icons.py` → `src/components/statsArt.ts`(통계의 연필 · 읽는 사람 · 달력).
- `gen_home_bell.py` — 홈 학습 알림 알약의 종을 캡처에서 따서 `src/components/homeBellArt.ts` 를 만든다(2026-12-12).
- `bgmap.py <캡처> y0 y1 sy x0 x1 sx` — 바탕(무채색 10 ~ 19)의 단계를 한 글자씩 찍는다(8 = #121212). 옅은 그림자의 윤곽을 찾을 때(2026-12-12 홈).
- `bgdiff.py <실제> <우리>` — 두 캡처(.png 를 뺀 경로)의 면 색만 맞댄다: 24px 칸마다 가장 많은 색이 2 단계 넘게 다른 곳을 줄 띠로 묶어 찍는다. 글자 대조가 놓치는 옅은 바탕 차이를 찾을 때(2026-12-26 오답노트 머리줄).
- `words_add.mjs <조각.json> [--check]` — 새 단어를 조각 파일(`{ "words": [...] }`)로 써서 검사한 뒤 `level-XX.json` 끝에 얹는다(`--roots`: 지금 쓰인 어원 조각 표, `--ids [레벨부터]`: 팩에 든 낱말 · 첫 뜻, `--alts <덧댐.json> [--check]`: 이미 팩에 든 문장에 다른 답을 덧붙임, `--uses <낱말>`: 그 낱말이 정답 · alts 로 쓰인 문장, `--lint <레벨>`: 이미 든 낱말을 새 낱말 규칙으로 검사). 규칙은 CONTENT.md.
- `grammar_add.mjs <조각.json> [--check]` — 문법 자료에 새 문장 · 새 주제를 조각 파일로 써서 검사한 뒤 얹는다(`--topics`: 주제 표, `--show <주제>`: 설명글 · 지금 있는 문장, `--lint <g-XX.json>`: 새 문장 규칙으로 다시 검사, `--format [파일]`: 손으로 고친 뒤 줄 모양 맞추기, `--patch <덧댐.json>`: 이미 있는 문장의 보기 · 다른 답 · 글 고치기).
- `shfit.py` — 그 단계를 번진 둥근 사각형 모형(자리 · 번짐 · 진하기)에 맞추는 함수 모음(`window` · `dark` · `descend`). 홈 카드의 그림자를 이것으로 쟀다.
- `shot.mjs … --date YYYY-MM-DD` — 앱이 그 날을 오늘로 알게 하고 찍는다(실제 캡처를 찍은 날과 같은 자료로 맞댈 때). 옵션 없이 다시 찍으면 원래 날짜로 돌아온다.
- `inkbox.py`(import 용) — 영역 안 글자 · 그림의 상자를 소수점 기기 px 로(`box`), 캡처 읽기(`load`). 아래 도구들이 쓴다.
- `carddiff.py <실제> <우리> [x0 y0 x1 y1]` — 같은 영역에서 다른 픽셀 수와, 많이 다른 칸(16px)을 큰 것부터. 차이 그림은 phone/diff_<우리>.png.
- `subedge.py <캡처>…` — 학습 통계 막대 조각의 가장자리를 덮임 비율로 소수점까지(막대 폭 · 간격 · 조각 높이 규칙을 이것으로 찾았다 — 2026-12-12).
- `fontmatch.py <캡처> x0 y0 x1 y1 <글자>` — 그 글자 조각이 어느 글꼴 · 크기 · 자간인지, 헤드리스 Chrome 의 canvas 로 그려 보며 찾는다(맞으면 rms 가 대비의 3 ~ 4%. 작은 한글은 실제 앱의 힌팅 때문에 맞는 글꼴이어도 8 ~ 11% 가 나온다 — 숫자 · 영문자로 잴 것).
- `cardcmp.py <실제 긴 캡처> <우리 긴 캡처> [--oy N] [--x 970] [--bg 1a]`: 카드의 위아래 끝 · 높이 · 간격과 카드 안 글자 줄을 나란히(모서리에서 떨어진 x 에서 잰다).
- `vmetrics.py`: public/fonts 글꼴의 세로 치수(hhea · typo · win)와 PC · 폰에서 글자 자리가 달라지는 양.
- 폰 없이 맞댈 때 Chrome 은 `--headless=new --remote-debugging-port=9333 --force-device-scale-factor=3 --disable-lcd-text --window-size=360,848` 로 띄운다(`shot.mjs` 가 배율이 다르면 알려 준다).
- `vshot.sh <기간별|학습별|어휘력> <이름> <스크롤 css|bottom> [측정 그래프에서 누를 x]` — 학습 통계의 한 탭을 실제 캡처와 같은 자리로 밀어 찍는다(`SP` = 스크래치 폴더, `DATE` · `H`). 화면 끝까지 민 것은 `H=833`.
- `valign.py <실제> <우리 긴 캡처> [y0 y1]` — 실제 캡처의 띠가 우리 긴 캡처의 어디인지(세로 어긋남 = 스크롤 자리). `rowink.py <실제> <우리> x0 y0 x1 y1 [문턱] [틈]` — 글자 줄마다 낱덩이의 상자를 양쪽 나란히 · 차이까지.
  `zpair.py <실제> <우리> x0 y0 x1 y1 [배율] [dy]` — 같은 자리를 키워 실제 · 우리 · 차이를 한 그림으로(phone/z_<우리>.png).
- `lvbars.py <캡처> <y0> <y1> [--json 파일]` — 어휘력 탭의 레벨별 막대 서른 개를 덮임 비율로 읽어 `[[학습한 몫, 알 가능성이 높은 몫] x 30]` 을 낸다(facts 의 `levelStats`).
- `ringfit.py <스크래치 폴더>` — 측정 결과 그래프의 고리 중심을 '그려 보고 맞추기'로 찾는다(겹친 고리까지). 결과는 out/ringfit.json.
- `gen_gold_art.py` → `src/components/goldArt.ts` · `src/styles/vocabgold.css`(금빛 '나의 어휘력' 카드의 트로피 · 월계수 · 빛살 · 바탕). `gen_stats_icons.py` 에 정답률 배지 · 꺾쇠 · 안내 문서 그림이 늘었다.
- `update_progress.py` 의 facts 에 쓸 수 있는 것이 늘었다: `measurePlot`(측정점이 실제로 그려지는 자리) · `levelStats` · `masteryPoints` · `masteryRanges`. 같은 메모는 다시 돌려도 한 번만 붙는다.
- `inkruns.py <실제> <우리> x0 y0 x1 y1 [문턱] [틈]` — 글자 · 그림 **한 줄**을 가로로 덩이지어 덩이마다의 상자 · 가장 많은 색 · 잉크 넓이를 양쪽 나란히(rowink 가 카드 모서리 · 그림자 때문에 줄을 잘못 묶을 때). 색 · 굵기(잉크 넓이)가 다른 것도 여기서 드러난다 — 2026-12-17 연속 학습 화면.
- `fontmatch.py` 에 `FAMS=Rob,RobM,…`(후보 글꼴 줄이기)과 Roboto Light(`RobL`)가 늘었다. `vshot.sh` 의 `AFTER`(스크롤한 뒤 기다릴 ms), `ROUTE=streak … vshot.sh - <이름> 0` 처럼 통계가 아닌 화면도 찍는다.
- `gen_flag.py` → `src/components/flagArt.ts`('내 목표' 깃발 — 홈의 연속 학습 카드와 연속 학습 화면이 같이 쓴다).
- 한 색 도형에 모형을 맞추는 도구(2026-12-18, 모두 `SP` = 스크래치 폴더 · 이름은 `$SP/phone` 기준 · 좌표는 기기 px): `arcfit.py <캡처> x0 y0 x1 y1 [바탕] [띠] [채움]`(끝이 둥근 호 — 시작 창의 고리: 가운데 · 반지름 · 굵기 · 시작각 · 벌린 각. 굵기는 0.3 쯤 얇게 나온다),
  `trifit.py`(모서리가 둥근 직각 이등변 세모 — 시작 창의 ▲, 영역은 파일 안에 적혀 있다), `starfit.py <캡처> x0 y0 x1 y1`(둥근 정오각 별 — 가운데 · 반지름 · 안쪽 비 · 둥글기 · 세로 늘임 · 기울기. `P0` 으로 처음 값, `FREE=1111110` 으로 묶을 변수, `SS` · `IT` 로 잘게 나누는 수 · 되풀이 수. 한 번에 1분쯤).
  맞춘 뒤 rms 가 0.03 을 넘으면 모형이 틀린 것이다(별이 2° 기울어 있던 것을 남은 차의 무늬 — 윤곽을 따라 번갈아 남고 모자란 — 로 알았다).
- `vshot.sh` 의 `PRE`(찍기 전에 돌릴 JS 문장 — 시험용 `<style>` 을 넣어 두 모습을 견주거나, 창을 열거나, 움직임을 멈출 때). `shot.mjs --date` 는 04:00 뒤의 시각으로 찍는다.
- 2026-12-19 에 스크래치 폴더에서 옮겨 온 것(모두 `SP` = 스크래치 폴더 · 이름은 `$SP/phone` 기준 · 좌표는 기기 px):
  `cells.py <실제> <우리> x0 y0 x1 y1 [뺄 상자…]`(다른 픽셀을 덩어리로 묶어 큰 것부터 — 화면 전체의 블라인드 대조, `TOP=n`), `cen.py <실제> <우리> x0 y0 x1 y1 [틈] [문턱]`(덩이마다 상자 · 소수 px 무게중심 · 잉크 양),
  `zz.py <실제> <우리> x0 y0 x1 y1 [배율] [이름]`(확대해 위 실제 · 가운데 우리 · 아래 겹침 → `$SP/out/<이름>.png`), `prof.py`(한 색 그림의 줄 · 칸 덮임), `face.py`(면의 위아래 끝),
  `ev.mjs "<js>"`(지금 화면에서 JS 를 돌려 값 — 캡처 사이에는 360 배치가 아니므로 치수는 `shot.mjs --eval` 로 잰다).
- 소수 px 경계 도구(2026-12-19 — 실제 앱은 상자를 기기 px 에 맞추지 않으므로 가장자리 픽셀의 섞인 값에서 경계를 0.1px 까지 읽을 수 있다):
  `edge.py <실제> <우리> h:y:x0:x1 | v:x:y0:y1 …`(곧은 경계 — 훑는 줄의 처음 · 끝 색 사이가 바뀌는 자리), `eprof.py <캡처> <h|v> <+|-> f0 f1 걸음 s0 s1 r,g,b`(굽은 경계를 줄 · 칸마다 — 완만한 곳은 칸마다(v), 가파른 곳은 줄마다(h) 훑어야 맞다),
  `cfit.py <캡처> <tl|tr|bl|br> x0 y0 크기 r,g,b`(둥근 모서리의 반지름을 덮인 비율로 맞춤, `R0` · `R1` = 찾는 범위). 어휘 카드의 탭 어깨는 `eprof.py` 로 딴 점을 그대로 이은 clip-path 다.
- `gearfit.py <캡처> x0 y0 x1 y1`(이가 N 개인 톱니바퀴 모형을 한 색 그림에 맞춤, `--svg ox,oy` 로 path), `fontaudit.js`(`shot.mjs --eval` 에 넣어 화면의 글자 크기를 기기 px 로 뽑는다 — 정수가 아니면 `!`).
  `fontmatch.py` 는 밝은 바탕 위의 더 밝은 글자도 맞춘다(그 전에는 엉뚱한 크기가 나왔다) · 여러 Chrome 에서 동시에 돌려도 된다(`CDP_PORT`, 임시 파일이 프로세스마다 다르다) · 넣어 본 글꼴을 끝나면 지운다.
- `conlog.mjs [url]`(화면을 새로 고치고 콘솔 오류 · 예외 · 실패한 요청을 찍는다) · `cachefix.mjs`(브라우저 캐시를 비우고 앱이 그려졌는지 본다). **화면이 통째로 비면 먼저 `conlog.mjs`**: 2026-12-19 에 헤드리스 Chrome 의
  디스크 캐시가 깨져 모듈마다 `ERR_CACHE_READ_FAILURE` 가 났다(개발 서버 · 코드는 멀쩡) — `cachefix.mjs` 로 풀린다. 둘 다 `CDP_PORT`.

## 기록 옮기기 (2026-11-28)

실제 앱에는 내보내기가 없어서 화면에서 읽는다. 결과는 스크래치패드의 `rec/` 에 쌓고 `build_progress.py` 로 묶는다.

| 도구 | 하는 일 |
| --- | --- |
| `scrape_chart.py` | 기간별 그래프를 한 점씩 눌러 말풍선(날짜 · 값)을 읽는다. `--bars` 면 막대의 색 구간 높이도 |
| `scrape_mode.py` | 학습별 '학습 정보' 그래프의 막대를 눌러 아래 표를 읽는다(91일까지) |
| `scrape_measure.py` | 어휘력 측정 결과 그래프를 가로로 훑어 측정 기록을 읽는다 |
| `scrape_days.py` → `daysclean.py` | 일별 학습 어휘를 하루씩 읽고, 공개 낱말 목록으로 OCR 오류를 고친다 |
| `digits.py` | 숫자 읽기(공개 Pretendard 글꼴로 만든 본과 맞대기) — Windows OCR 이 한두 자리 숫자를 놓쳐서 |
| `calparse.py` | 연속 학습 달력 캡처 → 날짜별 표시(T · S · R) |
| `heatparse.py` · `heatrecent.py` | 연간 학습 캡처 → 칸의 색 → 날짜별 단계 |
| `build_progress.py <rec> [--write]` | 위의 것을 모아 `public/data/progress.json` 을 만든다. 합계 · 단계를 맞대어 보고 어긋난 곳을 알린다 |
| `reimport.js` | 디버그 앱의 하루 기록을 비우고 progress.json 을 다시 들여온다 |
| `vshift.py` | 같은 화면을 찍은 두 캡처의 세로 어긋남 — 스크롤되는 화면을 겹쳐 비교할 때 |

## 끝내기 흐름 (2026-11-28 저녁)

| 도구 | 하는 일 |
| --- | --- |
| `gen_streakpop_css.py` | "N 연속 학습!" 창이 뜨는 움직임의 표(프레임마다 잰 배율 · 색 · 불투명도) → `src/styles/streakpop-anim.css` |
| `gen_streak_digits.py [미리보기.png]` | 창의 큰 숫자 0~9 를 직접 그려(뼈대 → 굵은 획 → 모서리 둥글림 → 윤곽) `src/components/streakDigits.ts` 로 |
| `gen_streak_flame.py <프레임 폴더>` | 녹화 프레임에서 불꽃 윤곽(꺼진 모양 + 일렁이는 여덟 모양)을 같은 점 수로 따서 `streakFlameArt.ts` 로 |
| `seed_today.js` | 디버그 앱의 오늘 기록을 N 문제로 바꾸고 창이 다시 뜰 수 있게 한다(`__N__` 을 바꿔 `oev` 로 실행) |
| `gen_panel_tools.py` | 정답 패널의 도구 아이콘 · 큰 단추 그림을 캡처에서 따서 `src/components/panelToolArt.ts` 로 |
| `build_addendum.py <rec>` | 낮에 기록을 옮긴 뒤 더 읽은 것(오늘 하루 · 어휘력 탭의 막대와 영역 그래프)을 `rec/addendum.json` 으로 — `build_progress.py` 가 마지막에 얹는다 |
| `vl1.py <프레임 폴더>` | 음성 모드 녹화(60fps 프레임, 화면 아래 900px)에서 상태 시간표를 뽑는다: 마이크 원의 색 · 글자 밝기 · 막대 색이 바뀌는 프레임 |
| `vl2.py <프레임 폴더> <쉬는 프레임> <f0> <f1> [간격]` | 듣는 동안 마이크 둘레의 어두워짐 α 를 반지름별로(퍼지는 원의 가장자리 · 고리의 굵기와 세기) |
| `kbcmp.py <실제> <우리>` | 자판 글자의 낱자 상자를 양쪽 캡처에서 뽑아 기기 px 차이를 보여 준다 |
- `gen_exprmap_icons.py`: 표현 코스 지도(/expr)의 기능 아이콘(트로피 · 별 · 공책 · 책)을 캡처 u7_eb1 에서 따서 TS 상수로 찍는다 → `src/components/ExprMapArt.tsx` 의 `XM_TRACED` 에 붙여 넣는다(동전 · FINISH · 길가 그림은 직접 그린 것이라 따지 않는다).
- `match-screens-relay.workflow.js`: 화면을 실제 캡처에 맞추는 일을 에이전트에게 나눠 맡기는 워크플로 스크립트(Workflow 도구의 `scriptPath`, `args {keys: [...], rounds: 3}`). 화면마다 지난 기록 정리 → 메모를 남기며 이어 달리는 맞춤 에이전트 → 검증 에이전트. 화면 목록(ITEMS) · 포트 · 맡는 파일은 스크립트 안에 있다 — 새 화면을 맡길 때는 거기에 더한다.
- `gen_dino_scene.py`: 학습 화면 풍경 전체(먼 배경 · 산 · 언덕 · 풀 · 공룡)를 만든다 → `src/components/dinoSceneArt.ts`. `--fit` 은 실제 캡처(`ref/flip/u1207/u7_q0.png` + 카드가 없는 프레임 `scene_full_c01_f1119.png`)에서 먼 배경의 경계와 땅(언덕 선 · 풀 띠 선 · 풀 포기)을 다시 재서 `dino_scene_back.json` 에 적고, `--check out.png` 는 미리 보기를 그려 색 띠가 어긋난 곳과 공룡이 겹치는 비율을 알려 준다. 산의 면 · 용암 · 공룡은 이 파일에 적힌 직접 그린 그림이다(2026-12-22 ~ 23).
- `gen_sea_scene.py`: 학습 화면 풍경의 물속 부분(음성 모드 · 자판이 올라오는 순간에 보이는 `SeaScene`)을 통째로 만든다 → `src/components/seaSceneArt.ts`. `--compose` 는 실제 캡처 넷(`u7_hf_off` · `u7_lq` · 옛 `l_mc_question` · `l_mc_hint`)과 녹화 `rec/hf1.mp4` 의 세 프레임에서 UI 에 가린 곳을 서로 메워 물속 그림 한 장(`ref/flip/u1207/sea_full.png` + 출처 지도 `sea_full_src.png`)을 모으고, `--fit` 은 그 한 장에서 색 띠의 경계(물속 언덕 · 먼 능선 · 바닥)와 바위 · 돌 · 바닥 무늬 · 물풀 · 잔물결을 다시 재서 `sea_scene_fit.json` 에 적는다. `--check out.png` 는 미리 보기를 그려 띠 경계의 오차 · 어긋난 px 수 · 동물이 겹치는 비율을 알려 주고, `--shot 우리캡처.png [--ref 실제캡처.png] [--out diff.png]` 는 우리 음성 모드 캡처를 실제 캡처(기본 `u7_hf_off`, 리스닝은 `u7_lq`)와 UI 밖의 물 영역에서 맞댄다. 동물 셋(암모나이트 · 바다 파충류 · 물고기)과 못 본 곳으로 들어가는 둔덕의 끝(`OWN_ENDS`)은 이 파일에 적힌 직접 그린 그림이다 — 윤곽을 따지 않는다(2026-12-23).
- 폰 기준선(2026-12-23, docs/SPEC.md 맨 끝 "기기 ↔ 헤드리스" 절): 안드로이드 Chrome 은 글꼴 · 크기에 따라 글줄을 1px 위에 놓는다. `androidMetrics.js`(`window.__androidMetrics()`)가 헤드리스 Chrome 에서 그것을 흉내 내고, `shot.mjs` 가 캡처 직전에 돌린다(끄려면 `--no-android-metrics`, 결과를 보려면 `SHOT_DEBUG=1`).
  - `shot.mjs … --adb` · `ADB_SHOT=1 vshot.sh …`: 같은 조작을 **폰의 디버그 앱**(WebView DevTools 를 `adb forward tcp:9225 …` 로 연 것, `PHONE_CDP_PORT`)에 하고 `adb exec-out screencap` 으로 찍는다(1080 x 2636 통째).
  - `lineaudit.sh <탭|-> <이름> <스크롤> <실제 캡처>`(vshot.sh 와 같은 인자 · 환경변수, `ALL=1`): 화면의 글 조각마다 실제 캡처와의 dx · dy(소수 px) · 잉크 상자의 위 · 아래 끝 차이 · 맞은 정도를 찍는다. `↑` 는 폰에서 올라가는 글꼴 크기. 속은 `textrects.js`(글 조각 모으기) + `lineaudit.py`.
  - `shiftmap.py <실제> <우리> [y0 y1] [칸] [범위] [out]`: 내용은 같은데 자리가 밀린 칸을 묶어 찍는다(글자의 그물눈만 다른 곳은 걸리지 않는다 — 폰에서 찍은 것과 헤드리스에서 찍은 것을 맞대어 볼 때도).
  - `vshot.sh` 의 `POST`(스크롤 · 기다림 뒤, 캡처 바로 앞에 돌릴 JS — 헤드리스는 찍는 동안에만 360 x H 화면이라 그때의 치수를 `window.…` 에 적어 두었다가 `ev.mjs` 로 읽는다).
- 음성 모드 · 정답 본 상태(2026-12-23, docs/SPEC.md 맨 끝 "어휘 음성 모드" 절):
  - `quiz-voice-shot.sh [이름]`(`AUDIT=1` 글줄 비교 · `ADB_SHOT=1` 폰): 어휘 퀴즈를 음성 모드 · 쉬는 마이크 · 정답까지 본 상태(실제 u7_hf_off)로 찍는다. 가짜 음성 엔진(`localStorage.fakeSpeech`)을 쓰므로 소리 · 녹음이 없다 — 폰에서 쓴 뒤에는 그 값을 지운다.
  - `barprof.py <out.npy> <캡처…>`: 음성 모드 아래 막대의 윗변을 칸마다 소수 px 로(섞인 픽셀의 몫까지, 여러 캡처의 가운데값) → `voiceBarArt.ts` 의 `VOICE_BAR_D`.
  - `bezfit.py <촘촘한 윤곽> "<모서리 x,y …>"`: `trace.py`(eps 0.05)로 딴 촘촘한 윤곽을 모서리에서 끊어 구간마다 3차 곡선 하나로 맞춘다(계단 없는 짧은 path — `QReveal` 의 굽은 체크).
  - `inkstat.py <x0,y0,x1,y1> <캡처…>`(SP): 그 영역의 잉크 상자 · 넓이 · 무게중심 · 색을 캡처마다 한 줄로. `pdiff.py <a> <b> [y0 y1] [문턱]`: 두 캡처의 다른 픽셀을 덩어리별 상자로(고치기 전후가 같은지 볼 때도).
- 정답 뒤 · 치는 중 상태(2026-12-23, docs/SPEC.md 맨 끝 "정답 뒤 패널" 절):
  - `quiz-answer-shot.sh [이름]`(`HINT=1` · `TYPE=heari` · `TEXTJS="파일…"` · `AUDIT=1 REAL=…` · `ADB_SHOT=1`): 어휘 퀴즈를 답한 뒤(정답 패널) 또는 글자를 치는 중 상태로 찍는다.
  - `expr-answer-shot.sh [이름]`(`SET` · `HOLD` · `ADB_SHOT=1`, 헤드리스는 `CDP_PORT=9336`): 표현 퀴즈를 답한 뒤 상태로 찍는다. 정답은 화면의 뜻으로 코스 자료에서 찾아 치고, 기록은 떠 두었다가 되돌린다('restore' 줄 확인).
    **답하면 학습 기록이 정말로 바뀐다** — `dbsnap.js`(cards · reviews · daily · mcards 를 `window.__snap` 에 떠 둠) → 찍기 → `dbrestore.js`(되돌림)를 스스로 돌리고 끝에 `restore -> …` 를 찍는다(폰에서도 같다).
  - `glyphx.py <x0,y0,x1,y1> <캡처…>`(SP): 글줄을 낱자 덩이로 나눠 덩이마다 왼쪽 · 오른쪽 끝(소수 px) · 잉크 양을 나란히. 글줄이 '밀린 것'인지 '굵기 · 낱말 사이가 다른 것'인지 가를 때.
  - `rfit.py <캡처> <tl|tr|bl|br> <x0> <y0> <조각 크기> <안쪽 r,g,b> [rmin rmax]`(SP): 작은 상자의 모서리 반지름을 덮임 비율로 맞춘다(`cfit.py` 는 54 ~ 76px 의 큰 모서리용).
- 답하는 순간의 움직임(2026-12-23, docs/SPEC.md 맨 끝 "답하는 순간 · 정답 뒤 전환" 절):
  - `quiz-answer-rec.sh <이름> [글자 사이 ms]`(SP · `ANDROID_SERIAL` · `LIMIT` · `HOLD`): 폰의 디버그 앱에서 어휘 한 문제를 쳐서 맞히는 동안을 녹화하고 프레임(`$SP/orec/<이름>/f_NNNN.png` + `pts.txt`)을 뽑는다.
    기록은 `dbsnap.js` · `dbrestore.js` 로 되돌린다(끝의 `restore(phone) -> …` 확인). 폰의 미디어 소리는 0 으로 둘 것(정답 뒤에 문장을 읽는다).
    실제 앱의 녹화도 같은 꼴로 뽑아 두면(`ffmpeg -fps_mode passthrough -start_number 0` + `ffprobe … frame=pts_time`) 아래 도구에 그대로 쓴다. N 번째 프레임 = pts.txt 의 N 번째 줄(0 부터).
  - `answertl.py <프레임 폴더> [t0|-] [앞 프레임] [뒤 프레임]`: 답한 프레임(t0)을 찾아 그 뒤를 프레임마다 — 카드의 네 끝(테) · 옛 배지 · 새 탭의 위 끝 · 도장의 넓이와 상자 · 카드 위/아래 칸의 색. 바뀐 줄만 찍는다.
  - `paneltl.py <프레임 폴더> <a> <b>`: 자판(도구줄) 위 끝 · 패널 위 끝 · 보라 말풍선의 위 끝(소수 px) · '^' 단추를 프레임마다(자판 ↔ 패널 전환, 글자를 칠 때 말풍선의 튐).
  - `stamptrace.py <그림> <x,y,w,h> <out.txt>`: 여러 바탕(하늘 · 탭 · 카드)에 걸친 한 색 그림의 윤곽을 딴다(`trace.py` 는 바탕이 하나일 때) → `bezfit.py` → `CheckStamp`.
- 영어 문장의 낱말 배치(2026-12-23, docs/SPEC.md 맨 끝 "영어 문장의 낱말 배치" 절):
  - `sentfit.py <spec.json> [--phone]`(SP): 캡처의 영어 학습 문장에서 낱말 조각(몸통 · 줄임말의 뒤 조각 · 끝 문장부호)마다 원점을 1/8 px 로 찾아 낱말 판 규칙(`src/lib/enLayout.ts`)의 예측과 나란히 찍는다.
    실제 캡처에 돌리면 규칙이, 우리 캡처에 돌리면 구현이 맞는지 본다. 낱말 본보기는 앱이 떠 있는 Chrome 의 canvas 로 만든다(`sentfit_tpl.js` — 기본 헤드리스, `--phone` 은 폰의 디버그 앱).
    spec = `[[캡처, 줄 원점 x, [[y0, y1, "The [hearing]'s tomorrow to"], …]], …]`(빈칸은 `[정답]`).
    초록 글 · 밑줄이 있는 문장(리스닝)은 `LMIN=40`(글자로 칠 밝기) · `BELOW=9`(기준선 아래로 볼 줄 수 — y1 은 밑줄의 첫 줄).
  - `gen_dino_shore.py [--fit <실제 캡처>… | --check <우리 캡처> <실제 캡처>]`: 풍경의 물가(풀 띠의 아랫변) + 그 아래 밝은 테를 실제 캡처(정답 패널이 뜬 화면)에서 기둥마다 소수 px 로 재서 `src/components/dinoShoreArt.ts` 를 쓴다(+ 잰 값 `dino_shore_fit.json`). 테는 굵기가 한결같지 않다(양 끝 10 ~ 14.5 px, 가운데 1.7 px).
  - `wordpitch.py <spec.json>`: 규칙을 모르는 문장에서 토막(통째)마다 원점 · 다음 토막까지의 거리 · 글자 폭 · 그 차이를 찍는다(폰의 canvas 로 본보기를 만든다. `BELOW` · `LMIN` · `OUT` · `LO` = 다음 토막을 찾기 시작할 자리, 붙은 조각을 볼 때 −4). 낱말 사이가 한결같이 18 ~ 19 면 낱말 판(새단장 뒤), 끝 글자에 따라 14 ~ 20 이면 글자 단위 라벨(11월 버전)이다.
    리스닝 문장의 규칙(칸 = 잉크의 오른쪽 끝 + 18.75)을 이것으로 찾았다 — 거리에서 글자 폭을 뺀 값이 낱말마다 다르면 끝 글자의 오른쪽 여백과 견줘 본다.
  - 글꼴 판 가리기: `ttfinfo.py`(이름 · 판) + 저장소의 글꼴 파일이 공개본과 같은지는 `git hash-object` / sha256 으로(`public/fonts/README.md` 에 적힌 값).
- 매일 쓰는 흐름을 헤드리스에서 돌려 보기(2027-01-02): `shot.mjs "/quiz" out.png [--date YYYY-MM-DD]` 로 학습 화면을 연 뒤 `node ev.mjs "$(cat session-run.js)"` 를 되풀이한다 — 한 번에 다섯 카드를 풀고(셋에 하나는 힌트 → 정답 보기) 낱말 · 레벨 · 배지와 머리줄의 진행 수를 돌려준다. `FIN` 이 나오면 '학습 완료' 차례.
  날짜를 하루 · 이틀씩 밀어 가며 돌리면 복습 일정(밀린 학습 단계 카드 → 새 낱말)과 연속 학습 수를 여러 날에 걸쳐 볼 수 있다. 기록은 그 프로필에 정말로 남는다(시험용 프로필에서만 쓸 것).
- 핸즈프리를 소리 없이 끝에서 끝까지: `ev.mjs "localStorage.fakeSpeech='1'; location.reload()"` → `/quiz` → `node ev.mjs "$(cat hf-fake-run.js)"`(음성 모드 · 손 단추를 켜고 조용함 · 오답 · yes · 잡음 · 정답을 차례로 일으켜 카드마다 상태를 찍는다 — `ov`(겹친 듣기)는 0, 정답 뒤에는 `next card` 여야 한다). 끝나면 손 단추 · 키보드 모드 · `localStorage.removeItem('fakeSpeech')` 로 되돌린다.
