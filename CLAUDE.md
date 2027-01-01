# 준영보카 (junyoung-voca)

말해보카 학습 방식과 화면을 1인용으로 재구현한 PWA. 사용자(Junyoung) 본인만 안드로이드 Chrome에서 사용. 리그·캐릭터 꾸미기·다중 사용자·유료 원어민 음성·발음 정밀 진단은 만들지 않음.
외부 유료 API를 쓰지 않는다. 단어 데이터는 Claude 세션 안에서 직접 작성해 JSON 팩으로 저장한다. 말해보카의 캐릭터·로고·문구 데이터는 복사하지 않는다(마스코트는 직접 그린 SVG).

## 스택

Vite + React + TypeScript, Dexie(IndexedDB), ts-fsrs(복습 스케줄), vite-plugin-pwa, HashRouter. 글꼴은 실제 앱과 같은 구성(나눔바른고딕 + Pretendard 숫자, 일부 Lato)을 `public/fonts` 에 넣어 쓴다 — 아래 "2026-11-27 글꼴" 절. 배포는 GitHub Pages (`base: /junyoung-voca/`).

## 명령

- `npm run dev` / `npm test` / `npm run build` (prebuild에서 콘텐츠 검증 + manifest 생성)
- `npm run content:validate`, `npm run content:coverage [레벨]`
- 안드로이드 APK: `npm run build:native`(base `/` 로 빌드 + cap sync) → `cd android && ./gradlew assembleRelease` (JDK 21, 서명 키는 `~/.junyoung-voca/`). 일반 `npm run build` 결과를 APK 에 넣으면 경로가 `/junyoung-voca/` 라 빈 화면이 뜬다. 폰 뒤로 가기는 `src/lib/nativeBack.ts`(App 플러그인) 가 처리한다.
- APK 배포·자동 업데이트: **package.json 의 version 을 올린 뒤** `npm run release:apk -- "릴리스 메모"` (테스트 → 빌드 → 서명 → GitHub 릴리스 `latest` 에 업로드 → 설명에 `version=`/`versionCode=` 기록). versionCode = major×10000 + minor×100 + patch 로 gradle·vite·스크립트가 같은 공식을 쓴다. 설치된 앱은 켜질 때 그 릴리스를 읽어 새 버전이면 안내 시트를 띄우고 APK 를 내려받아 설치 화면을 연다(`src/lib/appUpdate.ts`, `components/UpdateSheet.tsx`, `android/.../AppUpdaterPlugin.java`). 같은 버전으로 다시 올리면 앱이 새 버전으로 보지 않으므로 반드시 버전을 올린다.

## 화면별 스타일 파일

`src/styles.css` 가 공통이고, 말해보카 실측값으로 맞춘 화면은 `src/styles/<화면>.css`(quiz·home·all·stats·settings)가 뒤에 로드되어 덮어쓴다. 그 화면을 고칠 때는 해당 파일을 먼저 본다. 어휘 퀴즈의 치수·색·타이밍 실측치는 docs/SPEC.md 맨 끝 "어휘 퀴즈 실측" 절에 있다.

화면 맞춤의 전제 (2026-11-11 플립 대조로 확인, 자세한 치수는 docs/SPEC.md 맨 끝 절):

- 폰에서는 viewport 를 `width=360` 으로 고정한다(index.html 의 스크립트 + MainActivity 의 `setUseWideViewPort`). 말해보카가 화면 폭에 맞춰 통째로 커지는 앱이라서, 치수는 모두 "폭 360 기준 CSS px" 로 적는다.
- (2026-11-27 바뀜) 전역 자간은 이제 0 이다. 예전에는 삼성 기본 글꼴의 한글 폭을 맞추려고 `--ls`(-0.0864em)를 걸었지만, 실제 앱과 같은 글꼴을 쓰면서 없앴다. `lang="en"` · `--ls: 0` 인 칸은 "영어 · 숫자 칸"(영문자 Roboto, 숫자 Pretendard)이고, `components/KoText.tsx` 는 이제 글자를 그대로 낸다.
- `quiz.css` 의 선택자는 `#root .vocab-quiz …` 로 시작한다(styles.css 의 옛 규칙·다크 규칙보다 항상 우선). 새 규칙도 같은 꼴로 쓰고, 고친 뒤에는 기기에서 계산된 스타일을 확인한다(styles.css 의 padding·border·position 이 남아 있는 경우가 많다).
- 어휘 퀴즈 전용 아이콘은 `components/QuizIcons.tsx`(실측 크기 그대로의 SVG). 실제 앱 색은 디더링돼 있으므로 면 평균으로 잰다.
- 실제 기기에서 바로 고치기: `bash scripts/devtools/live-apk.sh` (디버그 앱 `com.junyoung.voca.debug` 가 개발 서버를 불러옴, Vite 는 `--host 127.0.0.1`).
- 눌림·전환 타이밍은 60fps 화면 녹화를 프레임 단위로 재서 맞췄다(docs/SPEC.md 맨 끝 "눌림·입력 반응 실측" 절). 고칠 때는 실제 앱과 같은 `adb shell input …` 스크립트로 양쪽을 녹화해 비교한다. 어휘 퀴즈의 카드 넘김(끌기)·다음 문제 미리 고르기는 `pages/Quiz.tsx` 의 "카드 끌기" 블록, 자판 눌림·길게 누르기는 `components/Keyboard.tsx`, 키 햅틱은 `SystemUiPlugin.haptic`(= `lib/statusBar.ts` 의 `keyHaptic`).

## 화면 전환·움직임 (2026-11-11 60fps 녹화 실측, 수치는 docs/SPEC.md 맨 끝 "3차" 절)

- 화면 전환은 `components/PageHost.tsx` 가 맡는다(Routes 를 감쌈). 규칙은 `lib/pageTransition.ts` 의 `transitionFor`: 탭·☰ 설정 메뉴 사이는 없음, 하위 화면은 오른쪽에서 밀려 들어옴/빠져나감, `/streak` 는 아래에서 올라옴. React 는 화면을 바로 바꾸고, 바뀌기 직전 화면은 DOM 복사본(`.pt-snap`)으로 깔거나 덮어 움직인다(`styles/transition.css`). 새 화면이 다 그려질 때까지(최대 0.2초) 이전 화면을 그대로 보여 준다. 새 하위 화면을 만들 때 머리줄은 화면 뿌리의 바로 아래 `<header>` 로 둘 것(머리줄만 먼저 바뀌게 하는 데 쓴다). 스크롤 위치 저장·복원도 여기서 한다.
- 화면을 다시 열 때 빈 프레임이 없도록 `lib/liveCache.ts` 를 쓴다: `useKeptQuery`(설정·하루 기록처럼 작고 자주 쓰는 것, 계속 구독), `useCachedQuery`(지난번 결과를 먼저 돌려줌). 탭 화면에서 `useLiveQuery` 를 그대로 쓰면 돌아올 때 서너 프레임 깜박인다.
- 홈(`pages/Home.tsx`, `styles/home.css`, 그림은 `components/HomeIcons.tsx`): 시작 버튼의 4초 주기 움직임(내려앉기·별 돌기·빛줄기), 리본 빛줄기, 켠 직후 순서(`.home.intro`), 학습에서 돌아왔을 때 다시 채우기(`.home.replay`, sessionStorage `homeReplay`), '오늘' 막대 자라기. 버튼의 턱은 움직이지 않는 받침(`.today-seat`)이라 면은 transform 만 움직인다 — box-shadow 를 같이 움직이면 다른 움직임과 박자가 어긋난다.
- 팝업: 어휘 학습 시작 창 `components/ExtraStudySheet.tsx` + `styles/startpop.css`, 하루 목표 `components/GoalModal.tsx` + `styles/goalpop.css`. 둘 다 실측 치수를 창 왼쪽 위 기준 절대 자리로 적었다.
- 켠 직후 시스템 막대 색: 스플래시가 걷힐 때 테마의 막대 색이 다시 입혀지므로 `android/.../values/styles.xml` 에 기본색을 두고, 웹에서 `reassertBars()`(lib/statusBar.ts)로 다시 칠한다.

## 2026-11-13 에 다시 만든 화면 (수치는 docs/SPEC.md 맨 끝 "2026-11-13" 절)

- 설정 하위 화면 `pages/ModeSettings.tsx` + `styles/modeset.css`(선택자 `.ms2 …`): 값은 아래에서 올라오는 시트(`.sheet-dim`)로 고른다. 즐겨찾기(홈 모드 탭 순서, '확인'을 눌러야 적용)와 왼손 사용자 모드(`settings.leftHanded` → `.home.lefty`)도 여기.
- 사전 `pages/Dictionary.tsx` + `styles/dict.css`(`.dict2 …`), 낱말 상세 `styles/worddetail.css`(`#root .word-page …`). 치는 대로 찾고, 뒤로 돌아오면 지난 검색이 남는다(모듈 변수 `lastQuery`).
- 목록 화면(좋아하는 문장·오답노트·학습한 어휘·내 단어장) `styles/lists.css`, `components/ListChrome.tsx`.
- 어휘 퀴즈의 음성 모드: `pages/Quiz.tsx` 의 `.voice-zone`(`.vz-*`) + 물속 풍경 `components/SeaScene.tsx`(직접 그린 SVG).
- 목표를 채우면 창이 뜨지 않고 '다음 문제'가 초록 '학습 완료'(`.big-btn.next.fin`)로 바뀐다. `Quiz.tsx` 의 `reachedTarget`. 누르면 홈으로(홈이 다시 채워짐).
- styles.css 에는 옛 일반 이름 규칙(`.finish`, `.toggle::after` 등)이 남아 있다. 새 클래스 이름을 지을 때 styles.css 를 먼저 grep 한다.
- `.github/workflows/apk.yml` 은 수동 실행 전용이지만 YAML 이 틀리면 push 마다 실패 메일이 온다. 고치면 `npx js-yaml .github/workflows/apk.yml` 로 확인.

## 2026-11-14 문법 학습 (수치는 docs/SPEC.md 맨 끝 "2026-11-14" 절)

- 문법 화면 `pages/GrammarQuiz.tsx` 는 어휘 퀴즈와 같은 틀을 쓴다: 뿌리 클래스 `quiz-screen vocab-quiz grammar-quiz`, 공통 조각 `components/QuizShell.tsx`(QuizScene·QuizTop·useStreakDone), 정답 패널 `AfterPanel`(tools·bigFirst·noBubble·above). 문법만의 규칙은 `styles/grammar.css`(`#root .grammar-quiz …`, 새 클래스는 `gq-` 로 시작 — styles.css 에 옛 `.g-*` 규칙이 남아 있다).
- 리스닝 · 표현도 같은 방식으로 옮겼다(아래 절들). 실전 회화는 틀이 다르다(장면 그림 위에 말풍선이 쌓이는 화면 — 맨 아래 절).
- 칩 움직임: 놓이는 칩·돌아가는 칩은 `document.body` 에 붙인 `.gq-ghost` 가 0.15초 동안 날고, 남은 칩은 Web Animations 로 당겨진다(`beforeChange` → `useLayoutEffect`).
- 크기 단계 `tierOf`(보기 칩 폭의 합 ≤ 340 → 21px, > 650 → 19px), 순서 표시 `lib/grammar.ts` 의 `orderMarks`, 한 번에 맞힌 문제만 세는 `ModeDay.solved`/`modeSolved()`.
- 머리줄 동그라미는 `useStreakDone()` 이 거짓이면 트로피(`QTrophy`), 참이면 불꽃. "N 연속 학습!" 은 `components/StreakPopup.tsx` + `styles/streakpop.css`(학습 화면에서는 뜨지 않고, 닫히면 `streakpop-closed` 이벤트로 홈이 다시 채워진다).
- 풍경 `DinoScene` 은 물가 아래가 뚫려 있고 그 밑에 `SeaScene` 층이 깔린다(물속 층을 먼저 그린다). 문법 화면에서는 같은 그림이 14 아래.
- 스크래치패드(임시 폴더)의 오래된 도구 파일이 지워진 적이 있다(2026-11-14 cap.py). 다시 쓸 도구는 `scripts/devtools/` 에 둔다.

## 2026-11-14 리스닝 학습 (수치는 docs/SPEC.md 맨 끝 "리스닝 학습" 절)

- 리스닝 화면 `pages/ListeningQuiz.tsx` 도 어휘 퀴즈의 틀을 쓴다: 뿌리 클래스 `quiz-screen vocab-quiz listen-quiz lq-{mc|kb|voice}`, `QuizShell` + `AfterPanel`, 전용 규칙은 `styles/listening.css`(`#root .listen-quiz …`, 새 클래스는 `lq-`).
  **`blank` · `ok` · `hl` 같은 짧은 이름은 쓰지 말 것** — quiz.css 의 `.vocab-quiz .blank` 규칙에 걸려 글자 자리가 틀어진 적이 있다(2026-11-14).
- 로직은 `lib/listening.ts`: 낱말 나누기 `listenWords`(show · key · type · btn), 자판 입력 `typedMatch`(낱말을 다 치는 순간 채워짐), 객관식 보기 순서 `mcOrder`(넷씩 묶어 섞기), 막대 `listenProgress`, 결과 `resultFor`(들은 횟수). 숫자가 든 문장은 `listenPool` 에서 뺀다.
- 낱말이 카드로 날아가는 움직임: `accept()` 가 출발 자리를 `flyFrom` 에 적고 `useLayoutEffect([done])` 가 `document.body` 의 `.lq-ghost` 를 0.23초 날린다.
- 끝내기 `finish()` 의 박자: 결과 글자 0.38초 → 패널 전환 1.09초(정답 보기는 0.85초~) → 밑줄 +0.96초부터 낱말마다 67ms. 입력 칸은 내려가는 움직임(`kbSink`)이 끝날 때(`onAnimationEnd`) 치운다 — 타이머로 치우면 기기에서 패널보다 먼저 사라진다.
- TIP 설명은 `lib/listenTips.ts`(규칙 기반, 직접 쓴 글). 실제 앱의 설명글·낱말 뜻 데이터는 가져오지 않는다.
- 히스토리 학습: 목록 화면(`ModeNotebook` · `Learned`)의 '히스토리 학습' → `components/OrderDialog.tsx`(순차 / 랜덤) → `/listening?ids=…&title=목록 이름`. `QuizTop` 의 `title` 이 있으면 막대가 갈색 띠 + 목록 이름이 된다.
- 리스닝 시작 창은 `components/ModeStart.tsx` 의 `.start-pop.listen`(`styles/startpop.css` 맨 끝).

## 2026-11-14 표현 학습 (수치는 docs/SPEC.md 맨 끝 "표현 학습" 절)

- 표현 퀴즈 `pages/ExprQuiz.tsx` 도 어휘 퀴즈의 틀: 뿌리 클래스 `quiz-screen vocab-quiz expr-quiz`, `QuizShell` + `AfterPanel`, 전용 규칙은 `styles/expr.css`(`#root .expr-quiz …`, 새 클래스는 `eq-`).
  빈칸 상자 · 말풍선 · 고스트 · 알약 · 예문 카드 · 오답 노트는 어휘 카드의 클래스(`.blank` · `.bubble` · `.ghost` · `.pill` · `.info-card` · `.note-panel`)를 일부러 그대로 쓴다.
- 단계는 `step` 0~3: 한 덩어리 빈칸 → 길이 보기 → 힌트 보기(`exprPrefix`: 첫 낱말의 앞 2글자) → 정답 보기(채워진 글자는 남고 나머지가 주황으로 비침).
- 비교는 `bare`(아포스트로피 · 대소문자 무시), 칸 · 말풍선의 글자는 `shownWord`(정답의 꼴로). 등록되지 않은 오답은 확인을 눌러도 반응이 없다(실제 앱 그대로).
- 진행 수는 힌트 · 정답 보기를 쓰지 않은 문제만 오른다(`counts: step < 2` → `ModeDay.solved`).
- 아직 실제와 다른 곳: 표현 사전 판, 상황 사진 카드(데이터 없음). 코스 지도는 2026-12-19 에 다시 짰다(맨 아래 절).
- 2026-11-29 재대조: 머리줄이 다른 학습 화면보다 10 위(`#root .expr-quiz > .quiz-top { top: -10px }`), 단축키 키캡 없음(`vzKeys = false`), 길이 보기 전에는 아포스트로피 키가 늘 보임, 카드 윗모서리가 둥글고 그 뒤로 띠가 비침(`.eq-wrap::before`).
  **expr.css 에서 quiz.css 의 규칙을 덮을 때는 다크 규칙(`:root[data-theme='dark'] #root .vocab-quiz …`)까지 같은 꼴로 넣을 것** — 폰은 다크 테마라 그쪽이 이긴다(풍경 그림이 줄어 있던 원인).

## 2026-11-15 실전 회화 (수치는 docs/SPEC.md 맨 끝 "실전 회화" 절)

- 대화 화면 `pages/TalkPlay.tsx`(시작 화면 · 대화 · 결과 · 전체 에피소드 판) + `styles/talk.css`: 뿌리 클래스 `talk2`, 새 클래스는 `tk-`. 홈 · 난이도는 `pages/TalkHome.tsx`, 뿌리 `th2`, 클래스 `th2-`(같은 css 파일 뒤쪽).
  styles.css 의 옛 `.talk-*` · `.t-*` · `.ep-*` · `.td-*` · `.story-*` · `.cat-*` 규칙은 이제 쓰이지 않는다(새 이름을 지을 때 겹치지 않게만 주의).
- 그림은 `components/TalkBits.tsx`(등급 배지 `GradeBadge` · 별 `TalkStar` · 동작 막대 아이콘), 문장 자판은 `components/SentenceKeyboard.tsx`(`.skb`, 실측 키 크기).
- 머리줄 막대: `--f`(얻은 별 / 만점)만큼 차고 `--t`(1 − 잃은 별 / 만점)만큼 길이가 남는다. 잃은 별은 '다음 문제'를 누를 때 `lost` 에 더한다.
- 채점 뒤의 상태는 `graded = !!grade && !retrying`. 재도전은 `retrying` 만 켠다(입력 · 결과를 지우지 않는다).
- 사진 대신 `SceneArt`(직접 그린 SVG) + 마스코트를 쓴다. 시스템 막대 색은 장면의 하늘 · 바닥 색으로 칠한다(`sceneOf`).
- **학습 화면은 내비게이션 바 색을 스스로 칠한다**: `App.tsx` 의 `ownsBar` 에 든 경로(/quiz · /grammar · /listening · /expr/quiz · /talk/스토리/에피소드)는 앱 껍데기가 건드리지 않는다. 새 학습 화면을 만들면 여기에 넣을 것(안 넣으면 설정이 저장될 때마다 기본색으로 덮인다).
- 화면 전환 'wipe'(`lib/pageTransition.ts` · `PageHost`): 실전 회화 홈 → 스토리. 닫힘 0.33초 · 검은 화면 0.13초 · 열림 0.27초.
- `<button>` 은 내용을 세로 가운데에 둔다. 최소 높이를 준 칸형 단추에서 글자 자리가 안 맞으면 이것부터 의심할 것(난이도 칸에서 한 번 헤맸다).

## 2026-11-27 글꼴 · 블라인드 대조 (수치는 docs/SPEC.md 맨 끝 "2026-11-27" 절)

- **실제 앱은 폰 기본 글꼴이 아니라 자체 글꼴을 쓴다**(설치 파일의 글꼴 목록 · 글자 폭으로 확인): 한글 UI = 나눔바른고딕 Regular/Bold, 그 안의 띄어쓰기 · 숫자 · 문장부호 = Pretendard Regular/SemiBold, 닉네임 = Lato, 영어 학습 문장 = Roboto. 모두 OFL 이라 공개 배포본을 `public/fonts` 에 두고(출처 · 라이선스는 그 폴더 README) `src/styles/fonts.css` 의 unicode-range 로 같은 구성을 만든다. 앱에서 꺼낸 파일은 쓰지 않는다.
- 글꼴 이름: `--font-ui`('MB UI', 한글 UI 기본) · `--font-en`('MB Num' + 폰 기본 영문, `lang="en"` 과 `--ls: 0` 인 칸) · `--font-lato`.
  'MB UI' 는 `size-adjust: 90.625%` — 지금까지의 글자 크기(삼성 글꼴에 맞춰 잰 값)를 그대로 쓰기 위해서다. **선언 크기 × 0.90625 = 실제 앱의 크기(N/1080 × 360)**. 예: 선언 21.333px = 실제 58/3 px.
  'MB Num'(따로 크기를 준 숫자)은 보정이 없다: 선언 px = 실제 px (예: 목표 숫자 16.667 = 50/3).
- 새 글자를 맞출 때: 같은 라벨 안의 숫자는 `lang="en"` 을 붙이지 않는다(붙이면 다른 글꼴 · 크기가 된다). 숫자만 따로 큰 라벨이면 `lang="en"` + 실제 px.
  실제 앱은 글자 폭을 기기 픽셀로 내림해서 놓는다 → 숫자 · 영문 라벨은 글자마다 0.1~0.25px 좁다(필요하면 `letter-spacing` 음수).
- 블라인드 대조 방법: `scripts/devtools/seed_real.js` 로 디버그 앱 기록을 실제 계정과 같은 상태로 채우고, 양쪽을 같은 자리에서 캡처한 뒤 `bt.py`(다른 곳을 덩어리로 찾아 큰 것부터) → `ab2.py`(확대 겹침) → `ink.py` · `wmask.py` · `grid.py`(낱자 · 윤곽 수치). 단색 아이콘은 `trace.py` 로 윤곽을 따서 path 로 쓴다(`gen_tabs.py` → `components/homeTabArt.ts`). 글꼴 확인은 `fonts.mjs`(실제로 쓰인 글꼴 파일) · `fontinject.mjs`(시험용 글꼴 넣기) · `ttfinfo.py`.
- 실제 앱이 2026-11-18 에 업데이트됐다: 하단 탭이 5개(홈 · 학습 통계 · 전체 학습 · 리그 · 프리미엄), 홈 맨 아래 바로가기 줄이 상점 · 도전과제 · 사전 · 내 단어장. 리그 · 프리미엄 · 상점 · 도전과제는 만들지 않으므로 우리 쪽은 탭 3개, 바로가기는 학습한 어휘 · 오답노트 · 사전 · 내 단어장 그대로다.
- 어휘 학습 시작 창(`ExtraStudySheet`): 목표를 채운 뒤에는 ▲ N개 ▼ 조절 칸이 있다(기본 10, 5개씩 · 100을 넘으면 10개씩, 최소 5; 목표 = 기본 목표 + (N − 10)). 창이 뜨고 1.3초쯤 세모가 자주색이다가 회색이 된다. 오늘 틀린 단어가 없으면 줄은 셋이고 줄 + '변경' 알약이 고리 가운데로 모인다. 단추는 홈의 시작 단추처럼 턱이 있는 보라(208.67 x 55.33).
- 탭 화면 머리줄의 ☰ · 종은 `components/HeadGlyphs.tsx`(홈 · 학습 통계 · 전체 학습 공용), 통계 타일 그림은 `components/StatsIcons.tsx`, 전체 학습 목록 그림은 `components/allRowArt.ts`(캡처에서 딴 윤곽 · 색).
- 홈: 머리줄은 스크롤해도 위에 붙어 있다(`.home-head` sticky, 높이 43.67). 모드 탭 기둥의 모양은 `styles/home.css` 의 clip-path(윗변이 비스듬한 직선, 고른 탭은 카드와 한 덩어리), '지금 측정가능' 단추는 잰 지 30일이 지나야 보인다.

## 2026-11-28 기록 옮기기 (수치는 docs/SPEC.md 맨 끝 "2026-11-28" 절)

- 말해보카 계정의 학습 기록은 `public/data/progress.json` 으로 옮긴다. 실제 앱에는 내보내기가 없어서 **화면에서 읽는다**: 그래프를 한 점씩 눌러 말풍선을 OCR(`scrape_chart.py` · `scrape_mode.py` · `scrape_measure.py`), 달력 · 연간 학습 칸은 캡처의 색(`calparse.py` · `heatparse.py` · `heatrecent.py`), 일별 단어는 `scrape_days.py` → `daysclean.py`. 모은 것을 `build_progress.py <rec 폴더> --write` 가 한 파일로 만든다(합계 · 단계가 맞는지 스스로 맞대어 보고 어긋나면 알린다). 그 뒤 `npm run content:manifest`.
- 정확한 것: 최근 91일의 하루 문제 수 · 모드별 내용, 최근 30일의 하루 학습 시간, 모드별 누적(트로피 · 문제 · 시간), 연속 학습 달력의 표시, 측정 기록 27건. 그 앞의 하루 값은 주(1년) · 2주(전체) 합계와 연간 학습 단계에 맞춘 **추정값**이다(합계와 단계는 그대로 맞는다).
- 앱 쪽: `lib/imported.ts` 의 `applyImportedDays` 가 날짜별 기록을 `db.daily` 에 넣는다. 한 줄 = 이 앱에서 푼 몫 + 옮겨온 몫이고, 옮겨온 몫은 `row.imp` 에 따로 적어 둔다 → 다시 들여오면 그 몫만 바뀐다. 이 앱의 몫만 필요하면 `localTotal(row)`.
  연속 학습 수는 옮겨온 구간(`imp.streak`)으로 센다(달력 표시는 476칸인데 그 앱의 수는 475라서 하루 기록으로 세면 안 된다). 모드별 누적은 `imp.stats − 하루 기록으로 옮긴 몫` 을 더해 그 앱의 수와 맞춘다(`Stats.tsx` 의 `StudyModes`).
- 실제 앱에서 새로 알아낸 규칙(모두 `lib/stats.ts`): 연간 학습 칸의 단계 = 그 페이지에서 학습한 날을 문제 수 순으로 세워 넷으로 나눈 것(`heatLevels`, 수가 같으면 늦은 날이 아래), 학습량 그래프는 문법 · 표현에서 한 번에 맞힌 문제만 센다(`dayAmount`), 정답률 = 복습 정답 / 복습(`accParts`, `rvCorrect`), 달력의 별 금화 = 두 모드 이상 목표 달성(`stampOf`), 하루 평균은 학습한 날로 나눈다, '년' = 53주 · '전체' = 2주씩(`periodKeys`).
- 디버그 앱에 다시 넣어 보기: `oev "$(cat scripts/devtools/reimport.js)"`. 스크롤되는 화면을 실제 캡처에 맞춰 찍을 때는 `vshift.py`(세로 어긋남) → `scrollBy`.
- 연속 학습 화면은 `pages/Streak.tsx` + `styles/streak.css`(`#root .streak-page …`, 새 클래스는 `sk-`)로 실측에 맞춰 다시 짰다: 달력 금화 · 별 금화(`CalCoin`) · 메달(`Medal`)은 직접 그린 SVG. styles.css 의 옛 `.cal-*` · `.streak-*` 규칙이 남아 있으니 새 속성을 줄 때는 계산된 스타일을 확인할 것(`justify-content` · `box-shadow` · `gap` 에서 한 번씩 걸렸다).
- 어휘력 탭은 2026-11-28 저녁에 개편판으로 다시 짰다(아래 "끝내기 흐름" 다음 절). 측정은 마지막 측정 뒤 새 단어 20개를 배워야 열린다(`newSinceMeasure`).

## 2026-11-28 끝내기 흐름 (수치는 docs/SPEC.md 맨 끝 "끝내기 흐름" 절)

- 실제 앱에서 오늘의 어휘 20문제를 끝까지 풀며 60fps · 원래 해상도로 녹화했다(`ref/flip/fin1128/`). 학습을 통째로 찍을 때는 기기 안에서 170초짜리 screenrecord 를 이어 돌리고(scratchpad 의 w.sh `recwait` 로 조각 경계를 피한다), 프레임은 `ffmpeg -vf fps=60,select=…` 로 필요한 구간만 뽑는다.
- "N 연속 학습!" 은 **'학습 완료'를 누르면 학습 화면 위에** 뜬다: 학습 화면은 `lib/streakPop.ts` 의 `finishWithStreakPop()` 을 기다렸다가 나간다(창이 받는 쪽을 등록한다). 뒤로 가기로 나온 경우에는 예전처럼 나온 화면 위에 뜬다. 옮겨온 기록만 있는 날에는 뜨지 않는다(`localTotal`).
- 창의 움직임은 표로 관리한다: `scripts/devtools/gen_streakpop_css.py`(→ `styles/streakpop-anim.css`), 숫자는 `gen_streak_digits.py`(→ `components/streakDigits.ts`, 직접 그린 둥근 숫자 — 실제 글꼴 TTTogether 는 재배포 조건이 불분명해 쓰지 않는다), 불꽃 윤곽은 `gen_streak_flame.py`(→ `streakFlameArt.ts`, CSS `d: path()` 로 여덟 모양을 잇는다). 만든 파일은 직접 고치지 않는다.
- 창이 떠 있는 동안 시스템 막대 색은 `overlayBars()`(lib/statusBar.ts)가 맡는다 — 그동안 아래 화면이 칠하려는 색은 기억만 해 둔다.
- 창이 닫히면 sessionStorage `homeStreakGain` 이 남고, 홈의 `StreakCard` 가 한 번 '달성 연출'(어제 모습 0.55초 → 불꽃 점화 · 금빛 고리 · 금화)을 보여 준다. 스타일은 `styles/home.css` 맨 끝(`sg-`).
- 우리 쪽 흐름을 다시 찍어 맞대어 볼 때: `scripts/devtools/seed_today.js`(오늘 푼 수를 바꾸고 창을 다시 뜰 수 있게), 흐름 전체는 scratchpad 의 `ofin.sh` 방식(오늘 19문제로 심고 → /quiz → 한 문제 → 학습 완료 → 확인).
- **훅은 조기 반환(`if (…) return`) 위에 둘 것** — Quiz.tsx 는 834 · 900줄 근처에 조기 반환이 있어 그 아래에 `useRef` 를 넣었다가 화면이 통째로 비었다(tsc 는 잡지 못한다).

## 2026-11-28 어휘 퀴즈 재대조 · 어휘력 탭 (수치는 docs/SPEC.md 맨 끝 절)

- 어휘력 탭은 `pages/StatsVocab.tsx` + `styles/vocabtab.css`(새 클래스 `vt-`, `.screen.stats .vt …`). stats.css 의 옛 `.gold-card` · `.vh-*` · `.level-bars` · `.mastery-*` 규칙은 이제 쓰이지 않는다.
  그래프 자료는 progress.json 의 `levelStats`(레벨별 [학습한 몫, 알 가능성이 높은 몫]) · `masteryHistory`(1097일의 숙련도별 수) · `mastery` · `measureNeed` — 낮에 옮긴 뒤 더 읽은 것은 `scripts/devtools/build_addendum.py <rec>` → `rec/addendum.json` → `build_progress.py` 가 얹는다.
- 긴 화면을 실제와 맞댈 때: 조금씩 스크롤하며 찍어 `stitch.py`(scratchpad tools)로 잇고, 글자 · 그림 줄은 `textrows.py`, 색이 바뀌는 자리는 `probe.py` 로 뽑아 양쪽 수치를 나란히 본다.
  **카드의 위아래 끝은 모서리에서 떨어진 x 에서 잰다**(둥근 모서리에 걸리면 7px 씩 짧게 나온다).
- 정답 패널의 도구 아이콘 · 큰 단추 그림은 `components/panelToolArt.ts`(만든 파일, `gen_panel_tools.py`). 자판 키의 폭은 `styles/quiz.css` 맨 끝에 기기 px 단위로 적혀 있다 — flex 로 되돌리지 말 것.
- 예전 삼성 글꼴 때의 자간 보정(`letter-spacing: calc(var(--ls, -0.0864) * 1em)`)이 아직 남은 곳이 있다(이번에 quiz.css 의 큰 단추 · 도구에서 발견). 글자 폭이 안 맞으면 계산된 letter-spacing 부터 볼 것.

## 2026-11-29 음성 모드 · 자판 도구줄 (수치는 docs/SPEC.md 맨 끝 절)

- 음성 모드의 마이크 원은 `components/VoiceMic.tsx` 하나를 어휘 · 표현 · 리스닝이 같이 쓴다(퍼지는 원 `.vz-halo h1~h3` · 굵어지는 고리 · 늦게 뜨는 '듣고 있어요' · '듣지 못했어요 → 다시 해 보세요').
  막대의 물결 · 마이크 · 핸즈프리 손의 윤곽은 `components/voiceBarArt.ts`. 움직임 규칙은 `styles/quiz.css` 의 "음성 모드" 절(60fps 녹화에서 잰 값 — 고칠 때는 `scripts/devtools/vl1.py` · `vl2.py` 로 다시 잰다).
- 원(□)을 눌러 듣기를 멈출 때는 `stopListeningByTap()`(lib/speech.ts), 듣기가 못 들음으로 끝났는지는 `heardNothing(e)` 로 본다(시간 초과 + 눌러 멈춤). 앱에서는 `lib/nativeSpeech.ts` 가 `voca:stop-listening` 을 받아 인식기를 멈춘다.
- 키캡(`.vz-key` · `.kbd-hint`)은 첫 카드에서 화면을 누르기 전까지만 보인다: 어휘 · 표현은 `vzKeys`(= `cardKey === 1 && !vzTouched`), 리스닝은 `firstCard && !touched`.
- **자간(letter-spacing)은 글자가 든 요소에 직접 줄 것** — 전역 `* { letter-spacing: calc(var(--ls, 0) * 1em) }` 때문에 부모에 준 값은 물려받지 않는다(어제 도구줄 글자에서 헛돌았다). `--ls` 를 주거나 span 에 직접 쓴다.
- quiz.css 의 `.vz-btn > span:last-child` 처럼 "마지막 span" 을 잡는 규칙이 있다. 그 자리에 다른 것(리스닝의 점 셋)을 넣으면 그 규칙이 먼저 먹는다 — 계산된 margin 을 확인할 것.
- 실제 앱의 음성 모드를 볼 때: 입력 방식을 바꾸면 바로 듣기 시작한다(조용할 때만 할 것 — 잘못 알아들으면 오답이 된다). 본 뒤에는 '키보드 모드'로 되돌리고 나온다.

## 2026-11-29 홈의 학습 전 상태 (수치는 docs/SPEC.md 맨 끝 절)

- 시작 단추의 그림은 상태에 따라 움직임이 다르다: 목표를 채운 뒤의 별(`.btn-ic.spin`)은 커지며 돌고(`btnIcScale` · `btnIcSpin`), 학습 전의 책(`HBookOpen`)은 책장이 두 번 넘어간다(`.hbk-flip` · `bkFlip`, home.css). 홈과 시작 창이 같은 규칙을 쓴다.
  단추를 누르는 동안에는 면의 움직임이 꺼졌다가 떼면 처음부터 다시 돌므로, 그림의 움직임도 같이 꺼야 박자가 맞는다(`:active` 규칙).
- 화면의 상태마다 드러나는 것이 다르다: 고리의 바탕색 · `-%` · 시간/문제의 `-` 는 0% 인 날에만 보였다. 화면을 맞출 때는 목표 전 · 목표 뒤 · 새 날 세 상태를 다 볼 것.
- **실제 앱이 "진행 중인 학습이 있어요" 창을 띄우면 [나가기]를 누르고 그 세션에서는 실제 앱을 더 쓰지 않는다** — 사용자가 다른 폰에서 학습 중일 수 있고 [접속하기]는 그 학습을 지울 수 있다.

## 비교·캡처 도구

`scripts/devtools/`(README 참고): 플립·에뮬레이터 캡처(cap.py), OCR 탭(tw.py), 말해보카 자판 입력(kb.py), 녹화·키프레임(rec.sh·kf.py·clip.py), WebView 조작(remote.mjs·drive.mjs), APK 없이 개발 서버 + 헤드리스 Chrome 캡처(shot.mjs). 실제 앱 캡처·영상은 `ref/flip/`(git 제외).

## 화면 구조 (말해보카 기준)

- 퀴즈(`src/pages/Quiz.tsx`): 하늘색 배경 + 풍경(`components/DinoScene.tsx`, 정답마다 익룡 `Pterodactyls.tsx`), 레벨 탭이 붙은 카드(`components/QuizCard.tsx`), New / N일 전 / 재도전 / N 뒤 복습 배지, 앱 자체 자판(`components/Keyboard.tsx`, 폰 기본 키보드를 띄우지 않음, 아포스트로피 키는 정답에 있을 때만), 보라색 입력 말풍선, 힌트 2단계(앞 2글자 → 정답 보기: 입력이 비워지고 정답이 비침), 정답 입력 시 자동 채점(하이픈 단어는 칸을 나눔), 오타는 '!' 도장 + 연보라 말풍선(실시간 갱신), 오답은 카드가 1초 붉게, 정답 후 0.55초 뒤 배지·♥, 0.9초 뒤 자판↔패널 슬라이드(`components/AfterPanel.tsx`: 다른 예문·오답 노트는 카드 자리의 `InfoCard.tsx`, 말해보기, 단어 정보, 듣기평가 속도/다시 듣기/다음 문제, '^' → `ExtraSheet.tsx`), 레벨 '?' 팝업 `LevelHelp.tsx`, 하루 목표 달성 트로피 팝업. 학습 화면 상태바 색은 `lib/statusBar.ts`.
- 홈: 연속 학습 카드(주간 출석), 진행률 링 + 오늘의 어휘/추가 학습 버튼, 하루 목표 팝업, 학습 정보, 나의 어휘력, 좋아하는 문장/오답노트/학습한 어휘/사전 목록. 하단 탭: 어휘·기록·사전·설정.

## 학습 모드 (docs/SPEC.md 에 실제 앱 관찰 기록)

- 어휘 `/quiz`, 문법 `/grammar` (단어 카드 배열, `src/lib/grammar.ts`), 리스닝 `/listening` (객관식 단어 버튼 / 주관식 음성·키보드, `src/lib/listening.ts`), 발음 구분 연습 `/pairs`
- 표현 `/expr` (코스 지도 → `/expr/quiz` 패턴 빈칸, 길이 보기 → 힌트 → 정답, `src/lib/expr.ts`), 코스 선택 `/expr/courses`, 일별 학습 문장 `/expr/notebook`, 표현 사전 `/expr-dict/:key`
- 실전 회화 `/talk` (스토리 캐러셀·문장 복습·카테고리) → `/talk/:story/:ep` (인트로 → 대화 → 결과), 난이도 `/talk/level`(CEFR), 채점은 AI 없이 핵심 표현 포함 + 단어 겹침 F1 (`src/lib/talk.ts`), 진행은 kv `talkProgress`, 좋아요한 표현은 kv `myExpressions`
- 장면 그림은 `components/SceneArt.tsx`(직접 그린 SVG), 문장 자판은 `components/SentenceKeyboard.tsx`
- 어휘 외 모드의 복습 카드는 `mcards` 테이블(`${mode}:${itemId}`), 하루 기록은 `daily.byMode`, 기록 함수는 `src/lib/modeStudy.ts`
- 문법 데이터 `public/data/grammar/g-XX.json` (주제 + 설명글 + 문장), 발음 데이터 `public/data/pairs/pairs.json`, 표현 코스 `public/data/expr/<course>.json`, 회화 스토리 `public/data/talk/<story>.json`, 검증 `npm run content:validate` (규칙은 `scripts/lib/validate-extra.mjs`)
- 리스닝 문장은 어휘 예문과 문법 문장을 재사용
- 제외: 리그, 캐릭터 꾸미기, 유료 원어민 음성, 발음 정밀 진단, AI 질문 답변

## 로직

- `src/lib/scheduler.ts` FSRS 래퍼와 등급 규칙. 처음 본 단어를 깨끗하게 맞히면 KNOWN_WORD_DAYS(180일) 뒤로.
- `src/lib/text.ts` 채점(`evaluate`: 정답/alts/기본형/오타/오답), 빈칸 배치, 힌트.
- `src/lib/session.ts` 출제 순서(StudyPicker)와 레벨 테스트(LevelTest). 순수 로직은 `levelLogic.ts`.
- `src/lib/content.ts` `data/manifest.json` 해시 비교로 바뀐 팩만 동기화.
- `public/data/words/level-XX.json` 단어 팩. 작성 규칙은 CONTENT.md.
- 하루 경계는 04:00 (`src/lib/time.ts`).
- 문장 읽기(`src/lib/speech.ts`): 웹에서는 speechSynthesis, 안드로이드 앱에서는 네이티브 플러그인 `TtsPlugin.java`(폰 내장 TextToSpeech). 안드로이드 WebView 에는 speechSynthesis 가 아예 없어서(2026-11-11 확인) 플러그인이 없으면 APK 에서 소리가 나지 않는다. 읽기를 멈출 때는 `stopSpeaking()`.

## 작업 규칙

- 콘텐츠를 추가할 때는 CONTENT.md의 순서를 따르고 `content:validate` 오류 0개를 확인한 뒤 커밋한다.
- 코드 변경 후 `npm test`와 `npm run build`가 통과해야 push한다. 커밋 조건은 반드시 명령 자체의 종료 코드(`T=$?`, `[ "$T" = 0 ]`)로 건다. "Tests N passed" 줄을 grep 하는 방식은 "1 failed | 58 passed" 에도 걸리므로 쓰지 않는다 (2026-10-25 실제로 실패 테스트가 push 된 적 있음).
- push 한 뒤에는 `gh run list --limit 3` 으로 배포 워크플로가 성공했는지 본다(실패하면 사용자에게 메일이 간다). 2026-11-14 에 0.3.9 커밋이 CI 에서만 첫 스모크 테스트 시간 초과로 실패했다 — 로컬에서는 통과했고 원인은 특정하지 못했다. 스모크 테스트의 `answerCurrent()` 가 다시 쳐 보고, 끝내 실패하면 입력 상태를 남긴다. 또 실패하면 그 메시지부터 볼 것(`gh run view <id> --log-failed`).


## 2026-12-07 ~ 12 실제 앱 1.2.441(새단장) 대조 · 핸즈프리 (수치는 docs/SPEC.md 맨 끝 절)

- 실제 앱이 2026-12-03 에 1.2.441 로 새단장됐다. 그 캡처는 `ref/flip/u1207/`(이름 `u7_*` · `u8_*`). 맞춘 화면: 홈(연속 학습 카드 · 색), 어휘 카드의 머리, 연속 학습 화면, 시작 창,
  학습 통계 세 탭, 전체 학습, 설정 메뉴, 하위 화면 공통 머리줄(`styles/subhead.css`), 어휘 학습 설정, 알림함 머리줄.
  **12-11 ~ 12 의 것은 폰 없이 헤드리스 Chrome 으로만 확인했다 — 폰이 연결되면 기기에서 다시 볼 것.** 아직 못 본 것: 통계 그래프의 월 · 년 · 전체 모양, 목표 창 · "N 연속 학습!" 창의 새 모습, 알림 알약의 켜진 색.
- 헤드리스로 맞댈 때 Chrome 은 반드시 `--force-device-scale-factor=3 --disable-lcd-text` 로 띄운다(없으면 상자가 CSS px 로 맞춰지고 글자에 색 번짐이 생겨 1 ~ 2px 씩 틀리게 재진다).
  `shot.mjs` 는 화면 상태(열린 창 · 고른 탭)를 다음 캡처까지 들고 간다 — 탭은 매번 `--click` 으로 다시 고른다.
- **테두리의 `N.333px` 은 기기에서 1px 얇게 그려진다**(Chrome 이 기기 px 로 내림: 1.333 → 3px). 테두리는 `N.334px` 로 적는다. 같은 까닭으로 띠 두께도 9.34.
- `Icon` 의 글리프 가운데 획 굵기를 속성으로 가진 것(back 의 polyline 2.6)은 svg 에 준 `stroke-width` 가 먹지 않는다 — 그 도형을 직접 잡아 준다(subhead.css).
- 캡처에서 여러 색 그림을 딸 때는 `scripts/devtools/trace_layers.py`(trace_multi 는 가장자리에 어두운 테가 생긴다). 만든 파일: `components/menuArt.ts`(← `gen_menu_icons.py`: 설정 줄 그림 · P 배지 · 알림함 톱니),
  `components/statsArt.ts`(← `gen_stats_icons.py`: 연필 · 읽는 사람 · 달력), `components/weekFlameArt.ts`(← `gen_week_flames.py`: 홈의 불꽃 도장 — 그 앱의 상징과 같은 계열이라 윤곽을 따지 않고 직접 그린 것).
- 설정 메뉴(`pages/Settings.tsx` 의 `MenuRow`): 그림은 `MENU_ART_OF` 로 고르고, 실제 앱에 없는 줄(어휘력 측정 · 업데이트 히스토리)은 `OWN_ART`(직접 그림). 다섯째 줄부터는 `far`(꺾쇠가 3.33 오른쪽).
- 어휘 학습 설정(`components/VocabSettings.tsx`): '학습 설정' 구역만 `.vs-sec.study`(줄 46.33). 설명 상자의 글은 직접 쓴 글만 쓴다(실제 앱의 글과 같던 것 하나를 12-12 에 바꿨다).
- 핸즈프리: 문제 단계의 듣기는 `lib/handsFree.ts`(순수 상태 기계 + 실행기) 한 군데서 맡고, 판정 순서는 `lib/handsFreeRules.ts`(정답 → yes → 오답), 듣기 · 읽기의 손잡이와 오류 분류는 `lib/speechEngine.ts`.
  앱에서는 `VoiceRecPlugin`(진짜 취소 · 말 끝난 뒤 기다림 · 'speech' 사건), 화면 켜 두기는 `SystemUi.keepScreenOn`. 소리 없이 흐름을 돌려 볼 때는 `localStorage.fakeSpeech`(`lib/fakeSpeech.ts`).
  한 번 듣기(문법 · 표현 · 리스닝 · 회화 · 말해보기)는 9초지만 말하는 중이면 끊지 않는다.
- 연속 학습 숫자의 글꼴은 League Spartan(OFL, `public/fonts/LeagueSpartan-VF.woff2`, `--font-disp`) — 실제 글꼴을 알아내지 못해 캡처의 숫자와 가장 가까운 공개 글꼴을 골랐다(`numfit.py`).
- 학습 기록을 며칠치 덧붙일 때: `scripts/devtools/update_progress.py`(실제 화면에서 읽은 facts.json 을 progress.json 에 얹는다).
- 무선 디버깅: 페어링이 되어도 폰이 연결용 포트를 알리지 않을 때가 있다(12-11). `adb mdns services` 에 플립이 없으면 무선 디버깅 화면의 "IP 주소 및 포트"(페어링 창의 포트와 다르다)를 사용자에게 받아 `adb connect` 한다.
- 홈(12-12 헤드리스로 다시 잼, 수치는 SPEC 맨 끝 두 절): 시작 단추는 **글자**가 가운데 기준이고 그림은 그 왼쪽에 매달린다, 어휘가 아닌 탭에서는 본체 오른쪽 위가 둥글다(`.main-body::after`),
  꺼진 알림 알약의 손잡이는 4.017초마다 두 번 밀렸다 돌아온다(`npNudge`), 종은 `components/homeBellArt.ts`(← `gen_home_bell.py`).
  **실제 앱의 홈 카드에는 옅은 그림자가 있다**(바탕 #121212 가 1 ~ 4 단계 어두워짐 — 큰 카드는 `.main-body::before`, 나머지는 카드의 `box-shadow`). 다른 화면에는 없다. 잴 때는 `scripts/devtools/bgmap.py` · `shfit.py`.
- 헤드리스의 한계(기기에서 다시 볼 것): `lang="en"` 칸의 영문자는 Roboto 가 없어 UI 글꼴로 그려진다, 글자의 세로 크기는 힌팅 때문에 1px 씩 다르다(글자 크기는 **폭**으로 잰다),
  반투명 그림자는 섞은 값을 내림해서 1 단계 어둡게 나온다(모양은 바탕 흰색 · 그림자 검정으로 바꿔 찍어 확인). `shot.mjs` 의 `--eval` 은 캡처 직전에 돌므로 화면을 바꾸는 조작은 스스로 기다리게(`await new Promise(r=>setTimeout(r,800))`) 쓴다.
- 학습 통계 > 학습별(12-12 헤드리스, 수치는 SPEC 맨 끝 절): '학습 정보' 의 ◀ ▶ 는 주가 아니라 **기간**(7 · 15 · 31 · 61 · 91일)을 바꾸고, 막대를 누르면 아래 표가 그날 값이 된다(`Stats.tsx` 의 `StudyTab`).
  막대 조각의 높이는 `최소 높이(모서리 반지름 x 2) + 남은 높이의 비례 몫` 이다 — 단순 비례로 되돌리지 말 것. 31 · 61 · 91일의 막대 폭은 7 · 15일에서 미룬 값(기기에서 확인할 것).
  표의 줄 수(3 ~ 5)에 따라 카드 높이가 달라지고, 요약 카드의 그림 넷은 `statsArt.ts`(← `gen_stats_icons.py`)에 있다.
- **실제 앱은 영어 라벨(Total · Perfect · Nice Try …)도 한글 UI 글꼴로 그린다** — 그런 칸에 `lang="en"` 을 붙이면 폰에서는 Roboto 가 된다(PC 헤드리스에서는 티가 나지 않는다). `lang="en"` 은 숫자 칸 · 영어 학습 문장에만.
  글꼴이 헷갈리면 `scripts/devtools/fontmatch.py`(캡처의 글자 조각 ↔ 글꼴 · 크기), 화면을 통째로 맞댈 때는 `carddiff.py`, 실제 캡처를 찍은 날의 자료로 찍으려면 `shot.mjs --date`.
- SVG 를 0.x px 단위로 옮길 때: inline svg 의 **상자**는 기기 px 에 맞춰 놓이므로 `top` · `margin` 으로는 움직이지 않는다 — path 좌표에 넣고 `overflow: visible`(학습별의 ◀ ▶).
- 학습 통계의 머리띠 · 어휘력 · 기간별(12-12 헤드리스, 수치는 SPEC 맨 끝 절): **머리띠(☰ + 탭)는 세 탭 모두 스크롤해도 위에 붙어 있다**(`.stats-top` sticky, 학습별의 칩 줄 `.sm-band` 도 같이). 띠 밑의 1px 바탕 줄 · 옅은 그림자는 `::before` · `::after` 의 단색 띠다.
  스크롤한 캡처를 맞댈 때는 `scripts/devtools/vshot.sh <탭> <이름> <스크롤 css|bottom>`(SP = 스크래치 폴더) → `valign.py`(스크롤 자리) → `rowink.py`(글자 덩이의 상자를 줄마다 나란히) → `zpair.py`(확대 겹침).
  실제 플립의 웹 영역은 헤드리스 848 보다 15.33 낮다 → 화면 끝까지 민 것은 `H=833` 으로 찍는다.
- 전체 학습(12-12 헤드리스, 수치는 SPEC 맨 끝 절): 목록의 그림 · 리본 위 트로피는 `gen_all_icons.py` → `components/allRowArt.ts`(새 캡처 `u7_al_0` · `u7_al_5` 에서 다시 딴다 — 그림은 칸 크기 svg 안에 `ox · oy` 로 놓는다).
  줄 끝 꺾쇠는 `AllLearning.tsx` 의 `RowChev`(공용 `Icon` 의 chevron 이 아니다), 칩은 고른 것도 글자 크기가 같다, 부제의 '개' 는 흰색(`.mc-unit`).
  **styles.css 의 `.mode-card-text span` 은 부제 안의 모든 span 에 걸린다**(글자 크기 · 투명도 0.85 · inline-flex) — 새 span 을 넣으면 그 셋을 스스로 정할 것.
- 금빛 '나의 어휘력' 카드는 `gen_gold_art.py` → `components/goldArt.ts` · `styles/vocabgold.css`(만든 파일). 통계의 작은 그림은 `gen_stats_icons.py` → `statsArt.ts`(정답률 배지 `accBadge` · 꺾쇠 `accChev` · 안내 문서 `noteDoc` 가 늘었다).
- 측정 그래프의 점 가운데 일곱은 실제 앱이 제 날짜 자리가 아닌 곳에 그린다(까닭 모름). 그 자리는 자료다: progress.json `vocabHistory[].plot`(= facts 의 `measurePlot`). `update_progress.py` 의 facts 에 `levelStats`(← `lvbars.py`) · `masteryPoints` · `masteryRanges` 도 쓸 수 있다.
- **실제 앱의 글자 크기는 기기 px 의 정수(N/1080)다** — 글자 폭이 1% 쯤 어긋나면 선언값 × 0.90625 × 3 이 정수가 되게 고쳐 본다(구역 제목 48px = 17.655).
- CSS 함정(12-12): 전역 `* { box-sizing }` 는 `::before` 에 닿지 않는다 · `box-shadow` 는 기기 px 에 맞춰지지 않아 옆 줄이 한 단계 어두워진다(1px 선은 테두리 · 상자로) · 그라디언트는 디더링된다(단색 띠로) ·
  자간을 준 Pretendard 칸은 `calt` 가 꺼져 숫자 옆의 + 가 내려앉는다(`font-feature-settings: 'calt' 1`) · 바탕을 어둡게 하면 안 되는 옅은 그림자는 검정 대신 바탕색을 옅게 덮는다.
- `fontmatch.py` 를 여러 번 돌리면 헤드리스 Chrome 의 렌더러가 메모리 부족으로 죽는다("Out of memory") — Chrome 을 같은 옵션으로 다시 띄운다.

## 2026-12-17 ~ 18 글꼴 기준 · 연속 학습 화면 · 시작 창 · 홈 단추 (수치는 docs/SPEC.md 맨 끝 두 절, 모두 헤드리스)

- **헤드리스 Chrome 과 폰의 기준 글꼴이 같아졌다**(글줄의 높이까지 같아진 것은 12-23 의 보정부터 — 맨 아래 절): 공개 Roboto(Regular · Medium · Bold)를 `public/fonts` 에 넣고 'MB Roboto' 의 세로 치수를 hhea 값으로 못박았다. 그 전에는 Roboto 가 없는 PC 에서
  `--font-en` 칸의 **기준 글꼴**(목록에서 띄어쓰기가 든 첫 글꼴 — 줄 안에서 글자의 높이를 정한다)이 'MB UI' 로 넘어가 숫자 · 영문자가 0.045em 위에 그려졌다.
  12-11 ~ 17 에 옛 헤드리스로 맞춘 숫자 칸에는 `--font-en: var(--font-num)` 이 걸려 있다('MB NumP' + 기준 'MB UI' — 그때의 자리 그대로). 폰 기준 자리에서 부호만 Pretendard 로 바꿀 때는 `--font-numr`.
  styles.css 의 `:lang(en)` 규칙이 자손마다 `var(--font-en)` 을 다시 입히므로 **글꼴이 아니라 변수를 바꿔야** 자손까지 따라온다.
- 실제 앱의 숫자 라벨은 쉼표 · 마침표 · 빗금까지 한 글꼴(Pretendard)이다 → 'MB NumP'. 연속 학습 화면의 해 · 달만 Roboto(`--font-rob`).
- 실제 앱의 작은 한글은 힌팅 때문에 Chrome 보다 1 ~ 3px 높고 짙다 — 한글의 자리는 상자의 아래 끝 · 글자 원점(`fontmatch.py` 의 x · 기준선)으로 맞추고, 무게중심은 숫자 · 영문 · 그림에만 믿는다.
- 시작 창(`ExtraStudySheet` · `ModeStart` · `styles/startpop.css` 맨 끝): 진행 숫자는 **왼쪽 끝 맞춤**, 고리는 `ringArc(cx, cy)` 로 창마다 그린다(가운데가 화면 x 540),
  ▲▼ 는 `StepTri`(아래 것은 scaleY(−1)), 단추 면 300 x 55.667(리스닝 창만 56) · 모서리 13.333 · 글자 54/1080, '학습 코스' 칩은 굵은 글자.
- 홈 시작 단추: 글자 54/1080(선언 19.862), 별은 `HStar`(실제에 맞춘 수치 — **2.05° 기울어 있다**, 가운데 `HSTAR_C` 가 도는 축), 책은 테 0.4 로 부풀린 윤곽.
  다섯 모드에서 단추의 자리가 같아야 한다 — 표현 · 회화의 `.main-text` 아래 여백이 15 인 까닭(둘째 줄이 block 이라 여백이 겹친다).
- svg 의 상자는 기기 px 에 맞춰 놓인다: 0.5px(기기) 를 옮길 때는 `translate` 속성(transform 움직임과 따로 먹는다)이나 path 좌표로. `top: 0.167px` 은 반올림된다.
- `shot.mjs --date` 는 04:00 뒤의 시각으로 찍는다(자정 ~ 04:00 에 찍으면 앱의 '오늘'이 전날이 되던 것을 고침). 세로 가운데에 놓이는 창도 `H=833` 으로 찍는다.
- 한 색 도형을 수치로 맞추는 도구: `arcfit.py`(끝이 둥근 호 — 시작 창의 고리) · `trifit.py`(둥근 세모) · `starfit.py`(둥근 별 — 기울기까지). `fontmatch.py` 의 글자 인자가 '/' 로 시작하면 `MSYS2_ARG_CONV_EXCL="*"` 를 앞에 붙인다.
- 아직 못 본 것: 어휘 시작 창의 네 줄 상태 · 새단장 뒤의 학습 전 어휘 창(실제 캡처 없음), 이번에 고친 것 전부의 기기 확인.

## 2026-12-19 어휘 퀴즈 문제 상태를 소수 px 로 다시 잼 (수치는 docs/SPEC.md 맨 끝 절, 헤드리스)

- **실제 앱은 상자를 기기 px 에 맞추지 않는다** → 가장자리 픽셀의 섞인 값에서 경계를 0.1px 까지 읽을 수 있다: `scripts/devtools/edge.py`(곧은 변) · `eprof.py`(굽은 변을 줄 · 칸마다) · `cfit.py`(모서리 반지름).
  문턱으로 잰 '시작 픽셀' 은 1 ~ 2px 씩 틀린다(탭 윗변을 1.7px 낮게 두고 있었다). Chrome 은 상자를 px 에 맞추므로 곧은 변은 ±0.3 까지, 굽은 변 · 동그라미는 clip-path · radial-gradient 로 소수 자리까지 맞춘다
  (어휘 카드의 탭 어깨 = 실제 경계를 딴 점을 이은 clip-path, '?' 동그라미 = radial-gradient).
- 색은 면 가운데의 값을 그대로 쓴다(`--q-*` 변수 여럿이 1 ~ 3 단계씩 달랐다 — 하늘 `#bce4e0`, 머리줄 그림 `#829d91` …). 그림의 '잉크 양'이 다르면 모양보다 색을 먼저 의심한다.
- 실제 영어 학습 문장은 **낱말 사이가 3/1080 넓다**(`word-spacing: 1px`). `word-spacing` 도 자간처럼 전역 `*` 규칙이 자식마다 되돌리므로 글자가 든 span 에 직접 준다.
- 글자 크기는 기기 px 의 정수(탭 30 · 배지 28 · 한국어 문장 50 · 설명 32 · 출처 28 · 영어 64). 화면의 글자 크기를 한꺼번에 뽑을 때는 `fontaudit.js`. 설명 줄의 '※' 는 Pretendard(fonts.css 의 범위에 U+203B).
- 카드는 아래(풍경 줄 `--scene-h`)에서부터 자리가 정해진다 — 칸의 높이를 고치면 카드의 위 끝이 움직인다.
- 실제 캡처와 같은 글로 찍어야 낱말 자리까지 맞댈 수 있다: 재는 동안만 DOM 에 실제 카드의 글을 넣는다(스크래치의 `q7pre.js` 방식 — 자료 파일에는 넣지 않는다).
- **화면이 통째로 비면 `conlog.mjs`**: 헤드리스 Chrome 의 디스크 캐시가 깨지면 모듈마다 `ERR_CACHE_READ_FAILURE` 가 난다(코드 탓이 아니다) → `cachefix.mjs`.
- 여러 화면을 에이전트에게 나눠 맡길 때(워크플로): 화면마다 Chrome 을 따로 띄운다(포트 9334 ~ 9337, 프로필은 `chrome-sk` 의 앱 자료를 복사, `CDP_PORT`). 네 에이전트를 한꺼번에 돌리면 사용량 한도에 34분 만에 닿았고,
  그때까지 재기만 해서 남은 것이 없었다 → '재고 → 바로 고치고 → `$SP/notes/` 에 적기'를 작은 고리로 돌리게 하고 둘씩만 돌린다.
- 아직 다시 재지 않은 것: 어휘 퀴즈의 정답 뒤 · 힌트 · 음성 모드 · 핸즈프리 상태, 풍경(하늘의 옅은 구름 · 카드 둘레의 옅은 그림자), 나눔바른고딕의 커닝('T' 짝).

## 2026-12-19 문법 퀴즈 · 표현 코스 지도 (수치는 docs/SPEC.md 맨 끝 두 절, 헤드리스)

- 문법 퀴즈는 새단장 뒤에도 **옛 머리**다(꼬리표가 카드에 바로 붙고 배지는 꼬리 달린 말풍선) — 어휘의 `qc2` 를 쓰지 않는다. 값도 어휘와 다르다: 한국어 문장 49/1080 · #d6d6d6(어휘 50 · #dfdfdf), 카드 모서리 40.3 / 46.2, New 배지 #e56a77.
  화면마다 실제 캡처로 확인하고, 다르면 그 화면의 css 에서만 덮는다(공용 변수는 건드리지 않는다).
- 보기 칩의 폭은 `GrammarQuiz.tsx` 의 `fitBank()` 가 잰다(글자 폭을 기기 px 로 올림 + 43.9, 가장 좁은 칩 103.9) — CSS 여백으로 되돌리지 말 것. s 단계의 칩 글자는 18.5px.
  '정답 보기' 는 #ac63e9 + 새 체크(`GqReveal`, 문법만 — 다른 화면의 `QReveal` 은 그 화면의 새 캡처를 보고 정한다), 마이크 그림은 캡처에서 딴 윤곽.
- 카드 뒤의 먼 산은 2026-12-22 부터 공용 풍경이 그린다(문법에만 얹었던 `GqFar` 는 없앴다 — 아래 "풍경" 절).
- 표현 코스 지도: `pages/ExprHome.tsx` 의 `ExprHome` + `styles/exprmap.css`(`#root .xmap …`, 새 클래스 `xm-`) + `components/ExprMapArt.tsx`. 상수 `XM_*` 는 기기 px 이고 **지도는 아래 끝(FINISH)에서부터 놓는다**.
  실제 캡처가 끝낸 코스뿐이라 지금 · 잠긴 동전, 이름표, 지도의 처음, 길가 그림은 우리 설계다. 머리줄의 두 수는 `lib/stats.ts` 의 `modeTotals`(학습 통계 > 학습별과 같은 셈), 떠날 때의 스크롤 자리는 모듈 변수 `xmLeft`.
  딴 아이콘은 `gen_exprmap_icons.py` → `XM_TRACED`. 내비게이션 바 색은 `App.tsx` 가 /expr 에서 #191a1d 로 칠한다.
- 이번에 걸린 것: 테두리가 2px 인지 3px 인지는 가장자리 픽셀의 덮임까지 세어야 안다(알약 · 둥근 단추가 3px 였다) · 단추 면의 옅은 그라디언트는 실제로는 끊긴 띠다(hard stop 으로) ·
  둥근 상자의 작은 `box-shadow` 는 수식으로 맞춘 값이 그대로 맞지 않는다(후보 값을 찍어 픽셀로 고른다) · 그라디언트로 그린 동그라미는 가운데를 소수 px 로 옮길 수 있다 ·
  CSS · TSX 를 연달아 두 번 고치면 Vite 가 앞의 것만 내보낼 때가 있다(파일을 한 번 더 건드린다) · **답한 상태를 찍으면 헤드리스 Chrome 의 프로필에 학습 기록이 정말로 남는다**(찍은 뒤 지운다 — 스크래치의 `wg_restore.sh` 방식).
- 워크플로: `scripts/devtools/match-screens-relay.workflow.js`(Workflow 도구의 `scriptPath` 로 쓴다, `args {keys, rounds}`). 화면마다 메모 정리 → 이어 달리는 맞춤 에이전트(최대 3) → 검증 에이전트.
  두 화면에 98분 · 에이전트 9 · 206만 토큰이 들었고 한도 안에 끝났다. 검증 단계가 실제로 틀린 값(색 · 그림자 모양 · 테 두께 · 띠)을 열 곳 넘게 잡았다 — 빼지 말 것.
- 아직 못 본 것: 문법의 한 줄 문장 · l/s 단계 칩 폭 · 칩을 놓은 뒤/오답/정답 뒤/힌트 상태의 새단장 모습, 코스 지도의 끝내지 않은 코스(실제 캡처 없음), 이 모든 것의 기기 확인.

## 2026-12-22 ~ 23 풍경 · 어휘 카드 그림자 (수치는 docs/SPEC.md 맨 끝 절, 헤드리스)

- 학습 화면의 풍경은 통째로 만든 파일이다: `scripts/devtools/gen_dino_scene.py` → `src/components/dinoSceneArt.ts`(+ 잰 값 `dino_scene_back.json`). `DinoScene.tsx` 에 손으로 적힌 것은 물가 선뿐 — 그림을 고치려면 생성기를 고친다.
  `--fit`(실제 캡처에서 먼 배경 · 언덕 선 · 풀 띠 선 · 풀 포기를 다시 잼, 13초) · `--check out.png`(색 띠가 어긋난 곳 + 공룡이 겹치는 비율).
- 실제 풍경은 한 장의 그림이고 어휘 · 리스닝 · 표현에서 같은 자리, 문법에서 42(기기 px) 아래다. **카드에 가린 곳을 보려면 학습 화면에 들어온 직후의 녹화 프레임을 쓴다**(카드가 오기 전 한두 장 — `ref/flip/u1207/scene_full_c01_f1119.png`). ffmpeg 에 `-vsync` 가 없으면 `-fps_mode passthrough`.
- 무엇이 실측이고 무엇이 우리 그림인가: 먼 배경 · 언덕 · 풀 띠 · 풀 포기 = 재서 맞춘 것, 산의 윤곽 = 실측 점, 산의 면 = 단순하게 다시 그린 것, **용암 · 공룡 셋 = 직접 그린 그림**(자리 · 크기 · 자세 · 색만 맞춘다. 윤곽을 따지 않는다).
- 경계를 '두 색의 50% 자리'로 읽으면 두 면 사이에 낀 얇은 띠(3 ~ 4px 의 안개)가 사라진다 — 띠가 있는 곳은 띠의 색까지 넣어 읽는다(생성기의 `refine(band=…)`).
- 어휘 카드 둘레에는 옅은 그림자가 있다(`.qcard-wrap.qc2::before` 의 그림자 둘, quiz.css). 문법 카드에는 없고, 리스닝 · 표현은 아직 재지 않았다. 잴 때는 그림자를 뺀 우리 화면과 실제를 나눠 어두워진 정도(‰)를 본다 — 풍경이 먼저 맞아야 쓸 수 있는 방법이다.
- 겹치는 도형을 한 path 에 넣을 때는 감기는 방향을 맞춘다(nonzero 채움에서 반대로 감긴 조각이 겹치면 구멍이 난다 — 생성기의 `oriented`).
- 무선 디버깅: 페어링은 됐는데 폰이 연결 포트를 알리지 않으면 **천천히** 포트를 훑는다(동시에 16개 · 1.5초 대기 · 32768 ~ 61000, 44분 걸림). 150개 넘게 한꺼번에 두드리면 폰이 버려서 아무것도 못 찾는다.
- 실제 앱이 1.2.445 로 또 올랐다(12-23 확인). 기기에서 맞댈 때는 새로 캡처해서 12-07 캡처(1.2.441)와 달라진 곳부터 본다.

## 2026-12-23 기기 ↔ 헤드리스: 글줄의 기준선 (수치는 docs/SPEC.md 맨 끝 "기기 ↔ 헤드리스" 절)

- **안드로이드 Chrome 은 글꼴 · 크기에 따라 글줄을 1px(기기) 위에 놓는다**(반올림한 내림이 실제 내림보다 작으면 내림 +1 · 오름 −1 — Windows 판에는 없는 줄). 상자는 같고 글자만 올라간다.
  'MB UI' 는 10.667 · 11.77 · 13.241 · 16.18 · 17.655 · 19.862 · 21.333 · 22.069px 등에서, Roboto 계열은 11.034 · 12.6 · 22.069px 에서 올라간다(표는 SPEC). 12-11 ~ 22 에 헤드리스로만 맞춘 줄이 폰에서 1px 높았던 까닭이다.
- 글꼴(fonts.css)은 건드리지 않는다 — 대신 **`shot.mjs` 가 캡처 직전에 `androidMetrics.js` 로 폰의 기준선을 흉내 낸다**(확인: 폰에서 찍은 것과 글줄 · 칸 단위로 같은 자리). 이제 헤드리스 캡처는 폰의 모습이다.
  흉내 내지 못하는 것: 제 크기를 가진 `::before` · `::after` 의 글, 글자의 그물눈(큰 Roboto 숫자는 폰이 0.5px 쯤 위).
- 글줄을 맞출 때: `lineaudit.sh <탭|-> <이름> <스크롤> <실제 캡처>` 가 글 조각마다 dx · dy · 잉크 상자의 위아래 끝 차이를 찍는다. 한글은 `아래`(아래 끝) + dy 를, 숫자 · 영문은 dy 를 믿는다(실제 앱의 작은 한글은 힌팅으로 위가 1 ~ 2px 높다).
  올라가는 크기(↑)의 줄이 dy −1 이면 그 줄만 1px 내린다: 잎 요소에 `position: relative; top: 0.334px`(또는 그 규칙의 top · margin 짝). 상자가 이미 맞은 요소의 padding · 높이는 건드리지 않는다.
- 폰에서 바로 확인: `source $SP/d.sh` 방식(`ANDROID_SERIAL`, `adb reverse tcp:5180`, WebView DevTools 를 tcp:9225 로) 뒤 `ADB_SHOT=1 vshot.sh …` · `shot.mjs --adb`. **설치된 디버그 앱은 개발 서버를 불러오는 앱**이라 CSS 를 고치면 폰에도 바로 보인다.
  폰에서 찍은 것과 헤드리스에서 찍은 것을 통째로 맞대는 것은 `shiftmap.py`.
- `ev.mjs` 는 `process.exit` 를 부르지 않는다(Windows 의 node 가 큰 출력 뒤에 죽었다). 헤드리스는 찍는 동안에만 360 x H 화면이므로 그때의 치수는 `vshot.sh` 의 `POST` 로 `window.…` 에 적어 두었다가 읽는다.
- 12-23 에 이 방법으로 다시 맞춘 화면: 통계 세 탭 · 전체 학습 · 홈 · 연속 학습 · 시작 창 · 설정 메뉴 · 어휘 학습 설정 · 어휘 · 문법 · 표현 · 리스닝 퀴즈 · 코스 지도(결과 · 남은 것은 SPEC 맨 끝 세 절).
  **폰에서 찍어 봐야 드러난 것이 따로 있었다**(굵어야 할 이름표, 요일 글자, span 밖의 글자에 걸리지 않은 규칙) — 헤드리스에서 맞춘 뒤 `ADB_SHOT=1 lineaudit.sh` 로 한 번 더 본다. '맞음' 이 0.3 을 넘는 줄은 자리가 아니라 굵기 · 글꼴이 다른 것일 수 있다.
- `top` 을 0.334 바꿨는데 2px 움직일 때가 있다(원래 자리가 반 px 근처) → 중간 값(0.5)을 써 보고 다시 잰다. 가운데 맞춤 칸이 반 px 자리에 걸리면 글자와 상자가 서로 다른 쪽으로 반올림된다(어휘 카드의 영어 문장 — 1/4 px 만 옮겨 풀었다).
- 숫자(Pretendard)는 폰에서 그물눈이 반 px 쯤 위로 그려지는 크기가 있다(기준선은 같다) — ±0.7 안의 숫자는 쫓지 않는다. 실제 앱의 스크롤한 캡처는 글줄마다 ±1px 흔들리므로 스크롤 0 캡처를 믿는다.
- 음성 모드의 값(고리 · 키캡 · 마이크 판 · 물 색 · 막대 윤곽)은 어휘 · 리스닝 · 표현이 같이 쓰는 공용 규칙에 있다(quiz.css "음성 모드" 절 · `SeaScene.tsx` · `voiceBarArt.ts` — 12-23 에 listening.css 의 덮개를 옮겼다). 키캡은 `.vz-key` 와 자판 모드의 `.kbd-hint` 가 같은 값이어야 한다.
  숫자 키캡은 글자만 1px 내리고(`padding-top: 0.334px`) 영문자 키캡(H · Enter)은 내리지 않는다. 막대 윤곽은 `barprof.py` 로 읽은 것 — 손으로 고치지 않는다.
- '정답 보기' 의 그림 `QReveal` 은 새단장의 굽은 체크(63 x 69/1080, 캡처의 윤곽을 `bezfit.py` 로 곡선에 맞춘 것)다. 칸보다 커서 margin 으로 넘치게 놓는다(도구줄 · `.vz-btn` 규칙이 따로 있다). 정답을 본 뒤에도 단추는 흐려지지 않는다.
- **캐럿은 글자를 밀지 않는다**(실제는 글자 위에 덧그리는 커서): 맨 앞 캐럿 뒤에 힌트 · 정답이 비칠 때 `margin-right: -2px` 로 폭을 지운다. 캐럿이 있는 상태와 없는 상태(음성 모드)의 글자 자리가 같아야 한다.
- 음성 모드를 소리 · 녹음 없이 찍기: `scripts/devtools/quiz-voice-shot.sh`(가짜 음성 엔진 `localStorage.fakeSpeech`, 듣기가 시간 초과로 끝난 뒤의 쉬는 마이크). 폰에서 쓴 뒤에는 그 값을 지운다.
  저장소의 도구 이름과 겹치지 않게 할 것 — `inkbox.py` 는 다른 도구가 import 하는 모듈이다(12-23 에 같은 이름으로 덮어썼다가 되돌렸다. 새 도구는 `ls scripts/devtools` 로 이름부터 확인).
- 물속 풍경(`SeaScene`)도 만든 파일이다(12-23, SPEC 맨 끝 "물속 풍경" 절): `gen_sea_scene.py` → `seaSceneArt.ts`(+ `sea_scene_fit.json`). 실제 그림은 움직이지 않는 한 장이라 UI 에 가린 곳을 다른 화면 · 녹화 프레임에서 메워 한 장으로 모은 뒤(`--compose` → `ref/flip/u1207/sea_full.png`) 잰다. 동물 셋(암모나이트 · 바다 파충류 · 물고기)과 못 본 곳의 둔덕 끝은 직접 그린 그림 — 윤곽 · 줄을 따라 그리지 않는다.
- 정답 뒤 패널 · 입력 중 말풍선(12-23, SPEC 맨 끝 "정답 뒤 패널" 절): 값은 quiz.css 맨 끝의 한 묶음(`#root .quiz-screen.vocab-quiz …`)에 있다 — 말풍선(`.bubble`: 꼬리는 clip-path, 한 낱말의 밑줄은 `::before` 상자) · '^' · 도구줄 · 큰 단추.
  문법 · 리스닝 · 표현도 같은 규칙을 쓴다(그쪽의 정답 뒤 화면은 아직 실제와 맞대지 않았다). 카드 머리의 하트는 `QHeart`(QuizIcons).
  **답한 상태를 찍을 때는 `quiz-answer-shot.sh`**(기록을 떠 두었다가 되돌린다 — 헤드리스 · 폰 모두). 실제 앱의 답하는 순간은 `ref/flip/u1207/rec/ans1.mp4`(프레임은 `r7_*`)에 있다.
- 글줄의 dx 가 0.5 를 넘으면 `glyphx.py` 로 낱자 덩이의 끝을 본다: 덩이마다 같은 만큼 밀렸으면 자리, 뒤로 갈수록 벌어지면 자간 · 낱말 사이, 양 끝이 같이 넓으면 굵기(헤드리스는 흰 글자를 굵게 그린다 — 폰에서 확인).
  예전 자간 보정 `--ls` 가 남은 칸은 전역 규칙(`* { word-spacing: calc(var(--ls) * -1em) }`) 때문에 **낱말 사이가 좁아진다**(큰 단추의 글자에서 걸렸다).
- 실제 앱은 어휘 카드의 출처 줄을 4.5초마다 다른 출처로 바꾼다. 실제 캡처의 출처 줄이 1 ~ 2px 어긋나 보이면 바뀌는 도중에 찍힌 것일 수 있다(녹화의 멈춘 구간으로 확인).
- 답하는 순간(12-23, SPEC 맨 끝 "답하는 순간 · 정답 뒤 전환" 절): 실제 녹화 `ans1` 과 폰의 디버그 앱 녹화를 프레임마다 맞댔다 — `quiz-answer-rec.sh`(녹화 + 프레임, 기록은 되돌림) → `answertl.py` · `paneltl.py`.
  도장은 `QuizIcons.tsx` 의 `CheckStamp`(굽은 체크가 붓으로 쓰듯 드러남 — 어휘 · 표현. 문법은 예전 도장), 카드의 테 · 색 번쩍임은 `okCardRing` · `okCardB` · `okCardT`, 옛 배지 · 새 탭은 `badgeSink` · `tabRise` · `tabsWide`,
  자판 ↔ 패널은 `panelRise` · `kbSink` · `moreRide` · `bubbleRise`(quiz.css), 글자를 칠 때 말풍선의 튐은 `Quiz.tsx` 의 `typedBubble`.
  **멈춘 캡처 한 장으로 자리를 정하지 말 것** — 입력 중 말풍선을 '튀는 도중'의 프레임에 맞춰 4.5px 올려 두었었다. 움직이는 것은 앞뒤 프레임으로 멈춘 자리를 확인한다.
  **폰의 Chrome 은 합성기가 돌리지 않는 CSS 애니메이션(box-shadow · background · stroke-dashoffset)을 한 프레임 늦게 시작한다**(첫 두 프레임이 같은 값) → 그런 것은 `animation-delay: -0.0167s`. transform · opacity 는 제때 시작한다.
  실제 녹화는 화면이 바뀔 때만 프레임이 생기고 답한 직후에는 프레임이 밀린다(찍힌 시각 ≠ 내용의 시각 — 속도를 아는 다른 움직임으로 내용의 시각을 가늠한다).

## 2026-12-23 영어 문장의 낱말 배치 (수치는 docs/SPEC.md 맨 끝 절)

- **실제 앱은 Cocos Creator 로 만든 앱이다**(웹 화면이 아니다): 글은 라벨마다 따로 그려지고 라벨의 폭 · 자리는 정수 px 다. 글줄이 낱말마다 0.x ~ 2px 씩 다르게 어긋나면 자간이 아니라 이것부터 의심한다.
- 어휘 카드의 영어 문장은 낱말마다 따로 놓는다: `lib/enLayout.ts`(규칙 — 폭 올림 + 18, 끝 문장부호는 오른쪽 끝 · 몸통은 가운데, 줄임말은 두 조각, 빈칸 = 정답 폭 올림 + 32) + `components/EnWords.tsx`(`.ew` 판, `useEnLayout`).
  어휘 카드(`QuizCard` 의 `<p className="en enw">`, `useEnLayout`)와 표현 카드(`ExprQuiz` 의 문장 · 말풍선, `useEnWords` — 빈칸의 폭은 건드리지 않는다. 말풍선은 글자 52 · 판 사이 14)에 쓴다.
  문법 · 다른 예문 카드(`InfoCard` · `FilledSentence`)는 실제와 맞대 본 뒤에 옮길 것(지금은 예전 `word-spacing`).
- **11월(새단장 전) 캡처로 문장의 배치 규칙을 읽지 말 것**(12-23 오후에 바로잡음, SPEC 맨 끝 "11월 버전 ↔ 새단장" 절): 그때는 어휘 · 표현 · 리스닝의 문장이 모두 '글자 단위 라벨'이었다(낱말 칸 = 마지막 글자의 잉크 끝 + 0.75, 칸 사이 18 → 낱말 사이가 끝 글자에 따라 13.9 ~ 20.1). 새단장(1.2.441)에서 어휘 · 표현 문장이 낱말 판(폭 올림 + 18)으로 바뀌었다.
  리스닝은 새 캡처에 낱말이 보이는 것이 없어 **같이 바뀐 것으로 보고** 낱말 판으로 둔다: `applyWordSlots`(`useLqSlots`)가 `.lq-w` 에 폭을 입힌다. 11월의 규칙은 `applyInkPlates` 로 남겨 두었다 — 실제 앱의 리스닝 결과 화면을 볼 수 있게 되면 `wordpitch.py` 로 읽어 정한다(낱말 사이가 한결같이 18 ~ 19 면 낱말 판, 끝 글자에 따라 14 ~ 20 이면 잉크 끝).
  표현의 낱말 칩도 같다: 지금은 '낱말 폭의 올림 + 32'(`applyEqChips`, 새 어휘 카드의 빈칸과 같은 규칙), 11월의 칩(글자마다 반올림한 폭 + 끝 글자의 잉크 끝 + 36)은 `eqChipWidthNov`.
  칸 사이의 밑줄 · 회색 줄은 앞 낱말의 `::after`(`.lq-gb` · `.lq-gs`), 한 글자 낱말 + 뒤 낱말은 `.lq-run`. 규칙을 모르는 문장은 `wordpitch.py`(토막마다 원점 · 거리 · 폭)로 먼저 읽는다.
  11월 캡처(`ref/flip/*.png`)는 화면의 구조 · 색 · 그림 · 낱말 라벨이 따로인 화면(예문 카드)을 볼 때는 쓸 수 있다 — 쓴 것은 SPEC 에 '새단장 뒤는 확인 못 함' 이라고 적는다.
- 글자 폭은 canvas `measureText`(64px)로 잰다(DOM 폭은 1/64 px 로 끊긴다). 글꼴은 실제 앱과 같은 **Roboto 2014년판**(`public/fonts/Roboto-Regular-2014.ttf`, 공개 저장소의 파일 — 'MB Roboto' 의 보통 굵기, 문장에는 `--font-sent`).
  요즘 Roboto 는 글자 폭이 1/2048em 씩 달라 올림한 자리가 1px 갈린다. 테스트(`enLayout.test.ts`)의 기대값은 실제 화면에서 읽은 자리다 — 규칙을 바꿀 때는 `sentfit.py` 로 실제 캡처에 먼저 돌려 본다.
- `<p>` 바로 아래에 글(띄어쓰기 포함)을 두면 styles.css 의 옛 `.en { letter-spacing: -0.005em }` 가 걸린다(span 안의 글에는 전역 `*` 규칙이 0 으로 되돌려서 드러나지 않았다).
- 실제 캡처와 같은 문장으로 찍을 때는 낱말 판 마크업으로 넣고 `applyEnLayout` 을 부른다(스크래치의 `qw1.js` 방식: `await import('/junyoung-voca/src/lib/enLayout.ts')`).
- 같은 원리(라벨의 폭 = 올림)의 다른 도우미: `applySegCeil`(색이 다른 조각이 이어진 문장 — 어휘 카드의 한국어 문장, `useSegCeil`) · `applyLabelCeil`(오른쪽 맞춤 라벨 — 출처 줄, `useLabelCeil`). 자간이 0 인 라벨에만 쓴다.
- **실제 앱의 글에는 자간이 없다.** 글줄의 폭이 안 맞을 때 `letter-spacing` · `--ls` 로 맞추면 글이 달라질 때 틀린다(출처 줄 · 레벨 탭 · New 배지가 그랬다) — `glyphx.py` 로 낱자 덩이마다 보고 원인(라벨 폭의 올림 · 커닝 · 띄어쓰기 · 글꼴)을 찾는다.
  예전에 `--ls` 를 준 라벨이 아직 여럿 남아 있다(머리줄 '20/30' · 자판 등) — 다른 글로 다시 맞댈 때 의심할 것.

## 2026-12-23 다른 예문 카드 (수치는 docs/SPEC.md 맨 끝 절 — 새단장 전 캡처로 맞춘 것)

- 어휘 · 표현의 '다른 예문' 카드는 같은 모양이다(y 563 ~ 1569). 영어 문장은 낱말 판이지만 **규칙이 카드의 문장과 다르다**: 글자 56/1080, 토막(문장부호 · 줄임말이 붙은 채)마다 판 하나, 판 사이 14.363
  (`lib/enLayout.ts` 의 `EX_GAP`, `useExWords` · `EnPlate` · `enPlainItems`, 어휘 `ExSentence` · 표현 `ExprExSentence`).
- 표현에서는 **보통 카드를 숨기지 않는다** — 예문 카드가 `.eq-wrap` 안에서 그 위에 겹쳐 놓인다(absolute, 위 끝에서 31.333). 띠 · 배지는 `.eq-exdim` 에 덮이고 배지의 아래는 예문 카드에 가린다(실제 그대로).
- 카드가 열려 있는 동안 화면 뿌리의 `.ex-dim`(rgb(16,42,26) 의 세로 그라디언트)이 풍경 · 카드를 어둡게 덮는다. 화면 뿌리에 새 층을 넣을 때는 quiz.css 97줄 근처의 `:not(…)` 목록(뿌리 자식의 z-index 규칙)에 이름을 넣을 것.
- 표현 예문의 ♥ 는 `db.favorites` 에 `expr:<문장 id>` 로 담긴다(어휘는 `단어 id#문장 번호`). 좋아하는 문장을 읽는 코드는 두 꼴을 다 다뤄야 한다(`Favorites.tsx`).
- 머리줄 제목(16.184px)은 폰에서 글줄이 1px 올라가는 크기다 — 제목 · 책 그림의 `top` 이 그 몫이다. 표현의 답한 상태는 `scripts/devtools/expr-answer-shot.sh`(기록을 되돌린다)로 찍는다.

## 2026-12-24 실제 1.2.445 와 다시 맞댐 · 학습 화면 남기기 (수치는 docs/SPEC.md 맨 끝 절, 폰)

- 새 캡처는 `ref/flip/u1224/`(실제 `r24_*` · `r24b_*` · `r24c_*`, 녹화 `rec/lqb_*.mp4`). 실제 앱은 1.2.445.
- **학습 화면은 하위 화면(설정 · 사전 · 낱말 정보 …)에 다녀와도 다시 만들지 않는다**: `App.tsx` 의 `useKeptStudy` · `StudyKeep` 이 학습 화면을 `display: none` 으로 남겨 두고,
  뒤로 오면 그대로 보인다(실제 앱은 같은 문제 · 같은 진행). 탭 화면(루트)으로 가거나 히스토리에서 그 학습보다 앞으로 돌아가면 버린다.
  숨어 있는 동안 학습 화면은 `useScreenActive()`(lib/screenActive.ts)가 거짓이다 — **새 학습 화면에서 자판 · 핸즈프리 · 타이머처럼 화면 밖에서 돌면 안 되는 것은 이 값으로 막을 것**.
  막대 색 훅(`useStatusBarColor` · `useNavBarColor`)은 이미 따른다. 설정 화면은 `useStudyBelow()` 로 아래에 깔린 학습의 경로를 안다(학습 중에 못 바꾸는 줄을 흐리게).
- 테스트에서 화면을 옮길 때 `location.hash` 를 직접 바꾸면 history.state 의 idx 가 비어 0 이 된다 — `history.pushState({usr:null,key:'k1',idx:1},'',hash)` 뒤 `popstate` 를 보낸다.
- 리스닝 객관식의 보기는 `mcStart` · `mcPick`(lib/listening.ts): 같은 낱말은 단추 하나, 다음에 필요한 낱말은 늘 네 칸 안에 있다.
- 학습별 설정의 '학습 관리' 는 `resetModeProgress`(lib/modeStudy.ts) — 실제 앱에서 그 줄은 절대 누르지 않는다.
- (12-24 밤) '^' 시트의 칸은 실제 기본 배치를 따른다 — `moreRows` 의 `null` 은 만들지 않은 기능(오류 제보 · 복습 주기 · AI)이나 도구줄로 올린 것의 빈 칸이다. 공유하기는 `shareText`(lib/statusBar.ts, 앱은 `SystemUi.share`).
- 1.2.445 의 '주 단추' 보라는 #8661eb 인 곳이 많다(문법 확인 · 회화 카드 · 에피소드 판) — 다른 화면의 단추 색이 #735cf4 로 남아 있으면 실제 캡처로 확인할 것.
  11월 캡처로 맞춘 라벨의 `--ls`(자간)가 새단장 뒤에는 틀린 경우가 또 있었다(문법 정답 뒤의 레벨 상자).
- 실전 회화 홈의 '복습하기' 꼬리표 · 시작 화면의 '시작하기' 흐르는 띠는 SPEC 맨 끝 절. 회화 화면을 찍을 때 진행 · 복습 표시는 kv `talkProgress` · `talkReviewMarks` 를 잠깐 넣고 찍은 뒤 지운다(헤드리스 프로필에는 원래 없다).
- 사전(12-25 실제 1.2.445): 결과 카드는 품사 줄 없이 뜻만(나눔바른고딕 38/1080 · 줄 43.14), 낱말은 Roboto Medium 47/1080. 자판이 떠 있을 때의 입력 줄은 안드로이드 글 입력칸 모양(사방 테 · 청록 2px 커서 `.d2-caret` · 친 글자 53/1080). 결과를 찍을 때는 `db.words` 에 잠깐 낱말을 넣고(`pack: 'zz'`) 찍은 뒤 지운다 — 우리 자료에는 apple 이 없다.
- 낱말 상세(12-25 실제 1.2.445, `WordDetail.tsx` · `worddetail.css`): **뜻마다 카드가 따로**이고 사전에서 누른 뜻(`?m=`)의 카드만 보라 테두리로 펼쳐진다(나머지는 `.wd-mini`, 접기 단추를 누르면 그 뜻이 펼쳐짐).
  흐린 테두리(카드 · '발음 듣기' 알약)는 `border: 0.334px` + inset 그림자 여럿으로 한 칸씩 칠한다 — 실제 캡처의 칸 값과 그대로 같다. 예문에는 스피커 단추가 없고(문장을 누르면 읽음) 번역에 강조가 없다.
  사전의 최근 검색은 자판이 내려갈 때(onBlur) 남는다.

## 2026-12-25 낱말 상세의 탭 팝업 · 영영사전 · 어원 자료 (수치는 docs/SPEC.md 맨 끝 절)

- 낱말 상세의 탭은 구역으로 스크롤하지 않고 **팝업 · 화면을 연다**: 변화형 · 어원 · 헷갈리는 답(실제의 발음진단 자리)은 `components/WordPopups.tsx` + `styles/wordpop.css`(`.modal-dim.wdp …`, 새 클래스 `wdp-`), 영영사전은 `/eng-dict/:word`(`pages/EngDict.tsx` · `styles/engdict.css`, `ed2-`).
  팝업은 `.modal-dim` 이라 폰의 뒤로 가기(nativeBack)가 먼저 닫는다. 뜻 카드 아래의 구역(변화형 · 어원 · 학습 기록)은 없앴다.
- `WordDetail` 은 /words/a → /words/b · ?m 만 바뀔 때 다시 만들어지지 않는다 — 낱말마다 처음으로 돌아가야 하는 상태(펼친 뜻 · 팝업 …)는 그리는 도중에 `${wordId}?${m}` 열쇠로 되돌린다(효과로 하면 한 프레임 남는다).
- 변화형 줄은 `lib/wordForms.ts`(굴절형만 · 파생어는 뺀다 · 3인칭 단수는 만든다 · 발음 기호는 규칙 + 불규칙 표). 퀵버튼은 localStorage `formsQuick`.
- 어원 자료는 낱말 팩의 `etym`(`{ parts: [{ t, m, root? }], text }`, 검사는 validate.mjs). '같은 어원 단어' 는 `lib/etym.ts`: **붙이(t 에 '-')는 철자만, 어근은 철자 + 뜻이 같을 때만** 묶는다(동형 어근 main · par · port).
  풀이(text)는 직접 쓴 해요체 글이다 — 기원이 불확실한 낱말은 단정하지 않게 쓴다. 예전 `etymology` 문자열은 etym 이 없을 때만 쓰인다.
- 영영사전: 옥스퍼드 · 콜린스는 iframe 에 넣을 수 없어서(X-Frame-Options) 앱에서는 `WebPanePlugin.java`(앱 화면 위에 따로 띄운 WebView — `lib/webPane.ts`)를 쓴다. 판은 화면이 다 밀려 들어온 뒤(PUSH_MS + 30) 뜨고 화면이 숨거나 사라지면 없앤다. 웹에서는 Free Dictionary 만 iframe, 나머지는 '새 창에서 열기'.
  **판이 떠 있는 동안 폰의 WebView DevTools(9225)에 페이지가 둘 잡힌다** — `ev.mjs` 는 첫 것(사전 사이트)을 잡으므로 판이 뜬 상태에서는 쓰지 말고 폰의 뒤로 가기 키(`input keyevent 4`)로 나온다. 판 플러그인을 바꾸면 디버그 앱을 다시 설치한다(`live-apk.sh`).
- 사전: 결과가 없으면 '!' 상자 + '영영 사전 보기' 알약, **결과가 없는 검색어는 최근 검색에 남기지 않는다**(`lib/dictSearch.ts` 의 `termHasHits`). 자판을 내린 줄의 안내 글은 친 글자보다 작고(42/1080) 2/1080 위 — `::placeholder` 에는 자리 속성이 먹지 않아 `:placeholder-shown` 으로 칸을 올린다.

## 2026-12-26 목록 화면 · 문법 사전 · 문법 설명 화면 (수치는 docs/SPEC.md 맨 끝 절)

- 새 캡처는 `ref/flip/u1226/`(실제 1.2.445 의 `r26_*`). 목록 화면(좋아하는 문장 · 오답노트 · 학습한 어휘 · 단어장 · 학습한 문법 · 문법 북마크)의 그림은 `components/listArt.tsx`(톱니 · 주머니 · '!' · 책 + G …), 규칙은 `styles/lists.css`(새 클래스 `ls2-`).
  오답노트만 칩 줄 · 빈 상자의 자리와 머리줄 색(#1a1a1b)이 다르다(`.ls2-wrong`). `#root .chip-btn .chip-tri` 는 전역 규칙이다(/expr/notebook 의 칩에도 걸린다).
- 문법 사전 · 설명 화면은 `pages/GrammarDict.tsx` + `styles/gdict.css`(`#root .gd2 …`, 새 클래스 `gd2-`) + `components/gdictArt.tsx` + `lib/grammarLesson.ts`(소단원 나누기 · 진행 줄).
  목록은 분류마다 카드(분류 이름이 sticky), 설명 화면은 머리줄 탭 · 칩 + 제목 · '한 줄 요약' 카드 · 번호 소단원 · 아래 줄(진행 줄 · 소단원 시트 · 목록으로 → `?sel=<id>`).
  문장 검색 탭은 단어 사전의 검색 줄 클래스(`.d2-bar` · `.d2-float-x`)를 그대로 쓴다 — 뿌리에 `dict2` 가 같이 붙어 있다(dict.css 를 고치면 여기도 바뀐다).
  styles.css 의 옛 `.gd-*` · `.dict-tabs2` · `.dict-searchbar` 규칙은 이제 쓰이지 않는다(`.lesson-*` 일부는 설명 화면의 블록이 아직 쓴다).
- 문법 자료의 `lesson.key`(요약 카드의 회색 머리말 = 그 주제의 문법 용어, 20자 이하)는 직접 쓴 글이다. 새 주제를 쓸 때 같이 넣는다(검사는 validate-extra.mjs).
- **뒤로 돌아올 화면은 `useCachedQuery` 로 읽는다**: `useLiveQuery` 는 첫 그림에 자료가 없어 PageHost 가 스크롤 자리를 되돌리지 못한다(목록 → 설명 → 뒤로 가면 맨 위로 튀었다).
- **옅은 색 차이는 글자 대조로는 안 잡힌다**: 에이전트의 블라인드 대조(차이 40 이상)가 오답노트의 머리줄 색(8 단계)을 놓쳤다 → 면의 색만 맞대는 `scripts/devtools/bgdiff.py <실제> <우리>`(칸마다 가장 많은 색)를 같이 돌린다.
- 폰에서만 드러난 것: 실제 화면의 맨 아래 한 줄(y 2590)은 바탕색이라 아래에 붙는 줄이 우리보다 1 위에서 끝난다(`bottom: 0.334px`), 한글로 시작하는 줄과 굵은 영문자로 시작하는 줄은 왼쪽 끝이 2 다르다(영문자 줄에 맞추면 한글 줄이 밀린다).
- 진행 줄의 뜻(실제는 스크롤을 따라가지 않았다) · 다른 하위 목록 · 채워진 목록은 실제 캡처가 없어 아직 모른다.

## 2026-12-26 ~ 27 콘텐츠 늘리기: 낱말 팩 · 문법 (절차는 CONTENT.md)

- 화면은 거의 맞았고 남은 큰 차이는 **자료의 양**이다. 낱말은 레벨 29 · 30 이 170개씩, 25 ~ 28 이 50개씩, 나머지 레벨은 아직 10개씩(모두 780, 01-02). 문법은 주제 70 · 문장 1,050(주제마다 15개, 12-27). 표현 코스 4 · 회화 스토리 6.
- 새 낱말은 조각 파일(20개쯤)로 써서 `node scripts/devtools/words_add.mjs <조각.json> --check` → 같은 명령에서 `--check` 를 빼면 팩에 얹는다. `--roots`(이미 쓰인 어원 조각 표 — 같은 조각은 같은 뜻풀이로) · `--lint <레벨>`(팩에 든 낱말을 엄한 규칙으로 다시 봄).
  팩 파일의 꼴은 `JSON.stringify(data, null, 2) + '\n'` 그대로다 — 손으로 고친 뒤에도 그 꼴이어야 한다.
- 워크플로로 늘릴 때(12-26, 160 낱말 · 에이전트 8 · 77분 · 213만 토큰): 낱말 목록을 **미리 겹치지 않게 나눠 준다**(기존 id 와 맞대어), 레벨마다 '쓰는 에이전트 → 따로 검증하는 에이전트', 두 레벨씩.
  검증 단계가 고친 것(레벨마다 23 ~ 44곳): 다른 낱말을 답으로 쳤을 때 오답이 되던 동의어(alts 에 ok 로), 서로 닮은 문장, 사전 풀이와 닮은 def, 뜻이 먼데 near 로 둔 보기. 빼지 말 것.
  같이 도는 두 레벨은 서로의 팩을 못 본다 → 끝난 뒤 레벨 사이의 동의어를 한 번 더 본다(perfunctory ↔ cursory, esoteric ↔ abstruse 를 손으로 넣었다).
- **팩의 낱말끼리는 한쪽 문장에만 ok 로 적혀 있어도 반대쪽에서 받아 준다**(`src/lib/synonyms.ts` — castigate 의 문장이 rebuke 를 받으면 rebuke 의 문장에서 castigate · castigated 도 감점 없는 초록 말풍선, 설명은 한 가지 글).
  낱말이 늘수록 '옛 문장이 새 낱말을 모르는' 빈틈이 제곱으로 늘어서 넣은 규칙이다(2차 워크플로의 검증이 80건을 보고했고 대부분이 이 규칙으로 풀렸다). 그 문장이 near · wrong 으로 따로 적어 둔 낱말은 건드리지 않는다. 음성 판정에는 쓰지 않는다.
  팩에 없는 흔한 동의어(proficient · harmful …)나 어느 쪽에도 적히지 않은 짝은 `words_add.mjs --alts <덧댐.json>` 으로 옛 문장에 덧붙인다(팩의 문장은 alts 5개까지, 새 낱말을 쓸 때는 2 ~ 3개). 검증 에이전트의 `crossPackGaps` · `doubts` 가 그 목록이다.
- 2차(12-26 저녁, 레벨 30 · 29 · 26 · 25 에 40개씩): 에이전트 8 · 85분 · 236만 토큰. 쓰는 쪽 지침에 '이미 팩에 있는 동의어는 ok 로 받을 것 · 닮은 문장 틀 금지'를 넣었는데도 검증이 레벨마다 19 ~ 36곳을 고쳤다(다른 레벨의 문장을 거의 그대로 쓴 것 넷 포함).
- 3차(12-27 새벽, 레벨 30 · 29 에 40개씩 — 28 · 27 은 못 씀): **문법 묶음(195만 토큰) 바로 뒤에 이어 돌렸다가 5시간 사용량 한도에 걸려** 절반에서 끊겼다(에이전트 4 · 44분 · 139만 토큰). 200만 토큰짜리 워크플로는 한 한도 창에 하나만 돌린다.
  끊긴 뒤의 마무리는 손으로: 저널(`…/subagents/workflows/<run>/journal.jsonl`)에서 검증 에이전트의 `doubts` · `crossPackGaps` 를 읽어 `--alts` 로 덧댄다(01-02 에 22곳 — 팩에 없던 동의어 11, **서로 받아 주기 규칙 때문에 옛 문장이 엉뚱한 새 낱말을 받게 된 곳 8**(lucid moments ← limpid 처럼 뜻 갈래가 다른 문장에는 wrong · near 로 막는다)).
- 4차(01-02, 레벨 30 · 29 에 40개씩, `word-packs-round4.js`): 에이전트 4 · 50분 · 127만 토큰. 검증이 19 · 30곳을 고쳤고(닮은 틀 · 사전 풀이 같은 def · 가장 자연스러운 답이 오답이던 것), 보고의 (c) 항목 — **서로 받아 주기 규칙으로 옛 문장이 엉뚱한 새 낱말을 받게 된 곳** — 을 받아 `--alts` 42곳을 덧댔다.
  그 규칙은 **표제어 단위**다(X 를 어느 한 문장에 ok 로 적으면 그 낱말의 모든 문장이 X 를 받고, X 의 모든 문장도 그 낱말을 받는다). 뜻이 둘인 낱말(dyspeptic: 괴팍한 / 속이 더부룩한)에 동의어를 ok 로 적을 때는 다른 뜻의 문장에 wrong · near 를 같이 넣는다. 막을 것은 학습자가 실제로 칠 만한 것만 — 아무도 치지 않을 조합까지 쫓지 않는다.
  남은 후보(아직 안 쓴 것): 28 · 27 의 준비된 80개, 30 · 29 용으로 misanthrope · moribund · neophyte · odium · ossify · palimpsest · parvenu · peccadillo · penumbra · picayune · plaudit · portentous · puissant · quotidian · raconteur · redoubtable · riposte · sacrosanct · sartorial · sobriquet · solipsism · somnolent · supine · toady · torpid · turgid · uxorious · vituperate · wheedle · wizened …
- **팩 파일을 바꾼 채로 `git stash` 하지 말 것** — 되돌릴 때 git 이 줄 끝을 CRLF 로 바꿔 놓아 팩의 꼴(`JSON.stringify` 그대로)이 깨진다(12-26 에 열 파일을 다시 썼다).
- 높은 레벨의 문장은 길다(영어 94자 = 카드에서 4줄). 카드는 아래에서 위로 자라서 들어간다(헤드리스 확인). 특정 낱말의 카드를 볼 때는 `/quiz?ids=<id>` — 학습 화면이 남아 있으므로 낱말을 바꿀 때는 홈에 다녀온다.
- 스모크 테스트는 낱말 수를 팩에서 센다(`TOTAL_WORDS`) — 팩이 늘어도 테스트를 고칠 필요가 없다.
- 문법(12-27, 실제 계정에서 어휘 다음으로 많이 쓴 모드): `scripts/devtools/grammar_add.mjs`(조각 검사 · 얹기 · `--topics` · `--show` · `--lint` · `--format` · `--patch`). 옛 주제 60개에 문장 8개씩 + 새 주제 10개(`g-04.json`, 레벨 25 ~ 30: 혼합 가정법 · 강조의 do · whether/if …).
  **문장은 그 주제가 든 파일에 넣는다**(`content.ts` 가 파일마다 주제 레벨을 읽는다). 파일은 도구가 맞추는 손 모양(문장 한 줄 · 주제 사이 빈 줄)이고 낱말 팩과 달리 `JSON.stringify` 꼴이 아니다.
  워크플로: 파일마다 쓰는 에이전트 → 검증 에이전트, 둘씩 — 에이전트 8 · 72분 · 195만 토큰. 검증이 파일마다 15 ~ 32곳을 고쳤다(닮은 틀 · 설명글 예문의 복사 · 빠진 다른 답 · 설명글의 지나친 단정 여섯 곳).
  문법에서 가장 나쁜 흠은 **맞는 영어를 오답으로 치는 것**이다: 보기 낱말로 다른 정답이 만들어지면 보기를 바꾸고, 카드를 다 쓰는 다른 어순(앞으로 보낸 절 · 구 · 분사구문)은 alts 로 받는다. 검증 에이전트의 `doubts` 가 옛 문장(01 ~ 07)의 같은 빈틈을 알려 줘서 `--patch` 로 87문장을 고쳤다(다른 답을 덧붙인 문장 43 · 보기 교체 8 · 다른 주제와 똑같던 문장 1 · 대문자 보기 36). 한국어와 뜻이 다른 문장 · 카드를 남기는 답은 받지 않는다.
- **10월에 쓴 자료에 실제 앱의 글과 같은 것이 남아 있을 수 있다**: 회화 스토리 la-neighbors 의 제목 · 부제, 문법 주제 이름 아홉 개('… VS. …' 꼴 · '~를 이용해 ~ 바꾸기' 같은 풀어 쓴 이름)가 그랬다(12-26 에 직접 쓴 글로 바꿈).
  자료를 손볼 때 SPEC 에 적힌 글 · 실제 캡처(`ref/flip/u1226/r26_gdict*`)와 맞대어 본다. '명령문' · '부가의문문' 같은 문법 용어, '여행 영어 - 레벨 업' 같은 코스 갈래 이름은 그대로 둔다.
  문법 사전의 실제 목록은 '문장의 기초' · '대명사' 의 앞부분만 캡처돼 있다 — 나머지 주제 이름은 맞대어 보지 못했다.

## 2027-01-02 업데이트 안내(웹앱 · 설치형) · 낱말 4차 · 폰

- **플립에는 '준영보카'가 셋 깔려 있다**: 크롬으로 설치한 웹앱(WebAPK `org.chromium.webapk.a8a81cc3cfd670002_v2`, 아래 내비게이션 막대가 보라색), 설치형 APK(`com.junyoung.voca`), 디버그용(`com.junyoung.voca.debug`, 이름 '준영보카 테스트'). 앞의 둘은 이름 · 아이콘이 같다.
  사용자가 "업데이트하라는 말이 안 뜬다"고 한 것은 웹앱을 보고 있었기 때문이다 — 그때까지 안내 창은 APK 에서만 떴다. 어느 쪽인지는 `dumpsys activity activities | grep topResumedActivity`(웹앱은 `com.android.chrome/…WebApkActivity`)와 설정 > 업데이트 히스토리의 '현재 버전 … · 웹앱 / 설치형 앱'으로 안다.
- 새 버전 안내(`components/UpdateSheet.tsx` · `lib/appUpdate.ts`)는 이제 둘 다에서 뜬다. 설치형은 GitHub 릴리스의 versionCode, **웹앱은 배포된 `version.json`**(빌드 때 vite.config.ts 의 작은 플러그인이 낸다 — 버전 + 업데이트 히스토리의 맨 위 글)과 돌고 있는 버전을 견준다(`checkWebUpdate` · `newerWebVersion`).
  웹앱의 '지금 업데이트' 는 `applyWebUpdate`(서비스 워커 갱신 → 새 워커가 켜지면 다시 열기). 확인하는 때: 켠 지 2.5초 뒤 · 화면이 다시 보일 때(30분에 한 번) · '새 버전 확인' 단추. 개발 서버 · 테스트에서는 웹앱 확인을 건너뛴다(version.json 이 없다).
  예전 코드는 단계가 바뀔 때마다 다시 확인해서 '받는 중'이 처음 단계로 되돌아갔다(설치 화면 뒤에 '지금 업데이트'가 다시 보이던 것) — 확인은 단계를 건드리지 않는다.
- 웹앱의 업데이트 흐름을 PC 에서 시험하는 법: `npx vite build`(prebuild 를 건너뛰어 manifest 를 건드리지 않는다) → `npx vite preview --port 4173 --strictPort --host 127.0.0.1` → 새 프로필의 헤드리스 Chrome 으로 `http://127.0.0.1:4173/junyoung-voca/` 를 열고,
  온보딩은 IndexedDB `junyoung-voca` 의 `kv` 에 `{ key: 'settings', value: { level: 30 } }` 를 넣어 넘긴다 → package.json 의 버전을 올려 다시 `npx vite build` → '새 버전 확인' → 창 → '지금 업데이트' → '현재 버전' 이 바뀌는지.
- 설치형의 자동 업데이트는 플립에서 창 → 내려받기 → 설치 화면까지 확인했다(0.3.25 → 0.3.31). 그 뒤 삼성의 **"출처를 알 수 없는 앱 설치 [무시하고 설치] [설치 안 함]"** 경고가 뜬다 — 이 경고는 사용자가 누른다(대신 넘기지 않는다).
- 새 낱말은 **사용자 레벨 ±1**(`newWordRange`, 보통 난이도 → 29 ~ 30)에서 먼저 뽑히고, 옮겨온 기록으로는 하루에 처음 보는 낱말이 7개쯤이다 → 낱말을 늘릴 때는 30 · 29 를 먼저 채운다(28 · 27 의 준비된 목록은 아직 쓰지 않았다).
- 실제 앱은 1.2.447. 01-02 에 열자 한 번뿐인 **"2026 GOODBYE — 2026년 한 해 돌아보기"** 가 떠 있어서 누르지 않고 HOME 으로 나왔다(`ref/flip/u0102/`). 사용자가 그 화면을 본 뒤에야 실제 앱을 쓸 수 있다.
  그래서 기록(progress.json)은 아직 12-07 에서 멈춰 있다(그 뒤의 하루 문제 수 · 그래프는 비어 있다) — 실제 앱을 쓸 수 있게 되면 `update_progress.py` 로 12-08 부터를 얹는다.
- 옮겨온 연속 학습(0.3.33): 기록은 어느 하루의 사진이라, 예전 방식(처음 받은 날 한 번만 어제까지 늘려 적음)으로는 이튿날부터 홈이 '연속 학습 0일' 이었다(플립의 설치형 앱에서 확인).
  이제 **읽을 때마다** 늘린다 — `lib/imported.ts` 의 `getImported(now)` → `withAssumedStreak`: `settings.realAppUntil` 이 비어 있으면(말해보카와 함께 쓰는 중 — 기본) 이 앱에 기록이 없는 날도 그 앱에서 공부한 것으로 보고 어제까지,
  날짜가 있으면 그날까지만. 오늘은 늘리지 않는다. 저장된 그대로의 기록은 `getImportedRaw()`. 스위치는 설정 > 계정 관리 > '말해보카 기록'(끄면 `realAppUntil` = 어제).
  사용자가 이 앱으로 완전히 옮겼다고 하면 그 스위치를 끄라고 알릴 것(켜 둔 채로는 연속 학습이 끊기지 않는다).
- 날이 바뀔 때(0.3.34): 폰에서는 앱을 끄지 않고 이튿날 다시 여는 일이 보통인데, 기록이 바뀌지 않으면 조회가 다시 돌지 않아 홈이 어제 모습으로 남았다.
  `lib/studyDay.ts` 의 `useStudyDay()`(화면이 다시 보일 때 · 초점 · 다음 04:00 · 앱 resume 의 `checkStudyDay`)가 학습일을 알리고, `useCachedQuery` 가 날을 deps 에 넣어 다시 조회한다.
  **오늘 · 어제를 따지는 새 조회는 `useCachedQuery` 로 쓸 것**(`useLiveQuery(…, [])` 는 날이 바뀌어도 다시 돌지 않는다).
  설치형 앱(Capacitor WebView)에서도 앱이 앞으로 돌아올 때 `visibilitychange` 가 온다 — 플립의 0.3.32 가 30분 뒤 돌아왔을 때 새 버전 창(0.3.32 → 0.3.34)을 띄우는 것으로 확인했다.
- '매일 실제로 쓰는 흐름' 점검(01-02, 헤드리스 새 프로필): 오늘의 어휘를 29문제(셋에 하나는 정답 보기) 풀어 20/20 → '학습 완료' → "510 연속 학습!" → 홈(100% · 추가 어휘 · 오늘 막대)까지 이어짐,
  핸즈프리는 가짜 음성 엔진(`localStorage.fakeSpeech`, 스크래치의 `hf_run.js` 방식: 조용함 · 오답 · yes · 잡음 · 정답 → 자동 넘김)으로 여덟 카드 동안 겹치거나 멈춘 듣기가 없었다. 옮겨온 기록으로 이미 아는 낱말은 780 가운데 97(레벨 29 · 30 은 3개뿐).
- 헤드리스 프로필 `chrome-sk` 는 IndexedDB 파일이 깨졌다(`NotReadableError: Data lost due to missing file` — 홈이 통째로 빔). 새 프로필 `chrome-0102` 를 쓴다(처음 열면 `shot.mjs` 가 레벨 30 으로 온보딩을 넘기고 앱이 기록을 들여온다).
- 이날 플립의 무선 연결은 30초쯤마다 'offline' 이 됐다: 명령마다 `adb disconnect` → `adb connect` 로 다시 붙이는 도우미(`on`)로 짧은 명령 · 캡처는 됐지만 `adb reverse` · `forward` 는 끊길 때마다 사라져 디버그 앱으로 맞대는 일은 하지 못했다.
  스크래치의 `tools/` 가 지워져 `w.sh` 의 `T` 는 낡았다 — `scripts/devtools/cap.py`(→ `scripts/devtools/out/phone/`) · `tw.py` · `ev.mjs` 를 직접 쓴다.
- 웹앱의 막대 색(01-02): 아래쪽 내비게이션 막대는 **매니페스트의 theme_color**(전에는 보라 #7c5cf5 — 플립 캡처에서 띠로 보였다 → 다크 탭 막대 색 #202122), 위쪽 상태바는 **theme-color 메타**라서 `setStatusBar` 가 웹에서는 그 메타를 바꾼다(퀴즈 #bce4e0 · 통계 #202122 · 홈 #121212 — 설치형과 같은 색). 매니페스트가 바뀐 것은 크롬이 웹앱을 다시 만들 때(하루쯤 뒤 · 다시 설치) 적용된다.
