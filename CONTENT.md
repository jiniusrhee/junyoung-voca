# 단어 데이터 작성 가이드

단어 팩은 `public/data/words/level-XX.json` (XX = 01~30). 한 파일에 그 레벨의 단어들을 담는다.

```json
{
  "words": [
    {
      "id": "probably", "word": "probably", "pos": "adv", "level": 4,
      "meanings": ["아마"],
      "sentences": [
        {
          "en": "He'll ___ say yes.",
          "ko": "걔 **아마** 좋다고 할 거야.",
          "answer": "probably",
          "ctx": "친구 고백을 응원하며",
          "note": "그럴 확률이 80~90% 된다는 뜻",
          "alts": [
            { "w": "maybe", "t": "near", "m": "확률이 반반쯤일 때 maybe라고 해요." },
            { "w": "perhaps", "t": "wrong", "m": "perhaps는 맨 앞에 와야 자연스러워요." }
          ]
        }
      ],
      "nuance": "...",
      "etymology": "..."
    }
  ]
}
```

## 규칙

- `id`: 소문자 단어. 같은 단어가 다른 품사로 또 들어가면 `word_pos` (예: `increase_n`). 전체 팩에서 유일해야 한다.
- `pos`: n, v, adj, adv, prep, conj, pron, det, num, interj, phr 중 하나.
- `level`: 1(가장 일상적)~30(가장 격식·희귀). 파일 이름의 레벨과 같게.
- `meanings`: 한국어 뜻 1~3개. 핵심 뜻을 앞에.
- `sentences`: 2개 권장. 첫 문장은 기본형, 두 번째는 변화형이면 복습 때 번갈아 나와 좋다.
  - `en`: 빈칸 `___`(밑줄 3개). 빈칸은 1개이거나, 정답이 여러 단어로 떨어져 있으면 단어 수만큼(`Let's ___ ___ ten-minute ___.` + `take a break`). 문장 첫 단어에 빈칸을 두지 않는다.
  - `answer`: 빈칸에 들어갈 **그 문장에서의 형태**(achieved, carries 등).
  - `ko`: 자연스러운 번역. 빈칸 단어에 해당하는 부분을 `**굵게**` 한 쌍으로 표시(퀴즈에서 초록색).
  - `ctx` (선택, 30자 이하): 한국어 문장 위에 작게 보이는 상황 설명. 마침표 없이.
  - `note` (선택, 40자 이하): 같은 한국어 뜻에 영어 단어가 여럿일 때 구분해 주는 메모. 화면에 `※`가 붙는다.
  - `alts` (권장 2~3개): 학습자가 칠 법한 다른 답과 그 설명. 퀴즈에서 말풍선으로 뜬다.
    - `w`: 빈칸에 맞는 형태 그대로. 정답과 같으면 안 되고, 정답의 기본형이나 단순 오타는 넣지 않는다(앱이 자동 처리).
    - `t`: `ok`(정답으로 인정되는 유의어, 초록, 감점 없음) / `near`(비슷하지만 여기엔 안 맞는 말, 노랑) / `wrong`(오답, 빨강)
    - `m`: 해요체 한두 문장, 90자 이하. 정답 단어를 직접 쓰지 않는다. 큰따옴표 대신 작은따옴표.
- `nuance`: 비슷한 말과의 차이, 자주 쓰는 구조, 흔한 실수를 1~2문장으로.
- `etymology`: 선택. 짧게. `etym` 이 있으면 화면에는 `etym` 이 쓰이고 이것은 쓰이지 않는다.
- `etym` (선택, 낱말 상세의 '어원' 팝업): 조각 띠 + 풀이 글.
  ```json
  "etym": {
    "parts": [{ "t": "re-", "m": "맞서" }, { "t": "luct", "m": "몸싸움하다", "root": true }, { "t": "-ant", "m": "~하는" }],
    "text": "라틴어 reluctari 는 re-(맞서, 거슬러)와 luctari(몸싸움하다)가 합쳐진 말로, … '꺼리는, 마지못해 하는'이 됐어요."
  }
  ```
  - `parts`: 1~4개, 낱말 안의 순서대로. `t` 는 소문자 철자이고 붙이는 하이픈을 붙인다(접두사 `re-`, 접미사 `-ant`, 어근은 하이픈 없이). `m` 은 그 조각의 뜻, 14자 이하.
  - 어근(`"root": true`)은 정확히 하나. 화면에서 초록으로 칠해진다.
  - '같은 어원 단어' 는 이 조각으로 찾는다(`src/lib/etym.ts`). 붙이는 철자만 같으면 묶이고, 어근은 **철자와 뜻이 모두 같아야** 묶인다. 그래서 같은 어근은 낱말마다 같은 `m` 으로 쓴다(동형 어근 main · par · port 처럼 뜻이 다르면 다른 `m` 으로 두어 갈라지게).
  - `text`: 30~260자, 직접 쓴 해요체 풀이. 기원이 확실하지 않은 낱말은 단정하지 않게 쓴다('~에서 왔다고 보는 견해가 많아요').

## 작업 순서 (새 세션에서 단어 추가할 때)

1. `npm run content:coverage [레벨]`로 아직 없는 흔한 단어를 확인한다. 사용자의 현재 레벨 ±2 범위부터 채운다.
2. 새 낱말을 조각 파일(`{ "words": [ … ] }`, 한 번에 20개쯤)로 쓰고 `node scripts/devtools/words_add.mjs <조각.json> --check` 로 검사한 뒤, `--check` 없이 다시 돌려 `level-XX.json` 끝에 얹는다.
   이 도구는 새 낱말에 더 엄한 규칙을 건다: 문장 2개 · 문장마다 alts 2 ~ 3개 · `nuance` · `etym` · `ipa` · `def` · `forms` 가 모두 있어야 하고, alts 의 설명에 정답 낱말을 쓰면 안 된다.
   어원 조각은 `words_add.mjs --roots` 의 표에 이미 있는 것과 같은 `m` 으로 쓴다. 뜻이 가까운 낱말이 이미 팩에 있으면(`--ids 19` 로 훑고 `--uses <낱말>` 로 그 문장을 본다) 새 낱말의 문장에서 그 낱말을 alts 의 ok 로 받아 준다(한쪽에만 적어도 앱이 반대쪽 문장에서 같이 받아 준다 — `src/lib/synonyms.ts`. 옛 문장에 직접 덧붙일 때는 `words_add.mjs --alts`) — 안 넣으면 맞는 동의어를 쳐도 오답이 된다. 여러 레벨을 한꺼번에 늘릴 때는 낱말 목록을 먼저 나눠 주고(겹침 방지) 쓴 사람과 다른 눈으로 한 번 더 검토한다(2026-12-26 의 워크플로 방식).
3. `npm run content:validate` → 오류 0개 확인.
4. `npm test`와 `npm run build`로 매니페스트 재생성과 빌드가 되는지 확인한다.
5. 커밋 메시지에 추가한 레벨과 개수를 적고 push. 배포되면 폰에서 앱을 열 때 자동으로 새 팩을 받는다.

## 문법 (`public/data/grammar/g-XX.json`)

- `{ topics: [{ id, level('N-M'), title, category, lesson{ key, summary, blocks[] } }], sentences: [{ id('<주제>-NN'), topic, ko, en, distractors[], alts?[{ en, note }] }] }`
- **문장은 그 주제가 든 파일에 넣는다**(앱이 파일마다 주제의 레벨을 읽는다 — 다른 파일에 두면 레벨 1 로 떨어진다). 새 주제는 새 파일(`g-05.json` …)에 주제 10개쯤씩.
- 새 문장 · 새 주제는 조각 파일로 써서 `node scripts/devtools/grammar_add.mjs <조각.json> --check` → `--check` 없이 얹는다(`--topics`: 주제 표, `--show <주제>`: 설명글과 지금 있는 문장). 이미 있는 문장을 고칠 때는 `--patch <덧댐.json>`(보기 바꾸기 · 다른 답 덧붙이기). 파일의 줄 모양은 도구가 맞춘다 — 손으로 고쳤으면 `--format`.
- 문장 규칙: 낱말 4 ~ 12개 · 숫자는 글자로 · 문장 중간에 쉼표 등 문장부호 없음 · 보기(distractors) 2 ~ 3개. 문장 첫 낱말은 카드에서 소문자가 되므로 사람 · 곳 이름으로 시작하려면 `src/lib/grammar.ts` 의 `PROPER_FIRST` 에 든 이름만, 요일 · 달 이름은 첫머리에 두지 않는다. 보기도 소문자로 쓴다(대문자 보기는 혼자 튄다).
- **보기 낱말로 다른 맞는 문장이 만들어지면 안 된다.** 만들어지면 보기를 바꾸거나 그 문장을 alts 에 넣는다(설명은 해요체). 카드를 다 쓰는 다른 어순(앞으로 보낸 if · when · although 절, 때를 나타내는 구, 분사구문, that · when 을 뺀 꼴)은 alts 로 받아 준다 — 맞는 영어를 오답으로 치는 것이 이 모드에서 가장 나쁜 흠이다.
  한국어 문장이 가리키는 뜻과 다른 문장(시제 · 수가 바뀐 것, 비교 대상이 뒤바뀐 것), 카드를 남기는 답은 받지 않는다.
- 설명글(lesson): `key`(요약 카드의 머리말 = 문법 용어, 20자 이하) · `summary`(해요체 한 문장) · `blocks`(p · h · ex{en, ko, hl} · chunks{parts[{text, label}]} · tip, 8 ~ 16개, 첫 블록은 p). `==…==` 는 형광 강조, `**…**` 는 굵게. 모두 직접 쓴 글이고, 지역 · 격식에 따라 갈리는 용법은 단정하지 않게 쓴다.
- 늘릴 때는 낱말과 같은 방식(파일마다 쓰는 에이전트 → 따로 검증하는 에이전트, 둘씩). 검증은 주제마다 닮은 틀 · 설명글의 예문과 닮은 문장 · 빠진 다른 답 · 한국어가 주어를 감춘 곳을 본다.

## 표현 코스 (`public/data/expr/<course>.json`)

- `{ id, title, group, stars(1~3), icon('cup'|'plane'), order, patterns[], items[] }`
- 패턴 `{ id, ko('~로 계산할 수 있을까요?'), en('Can I pay with ~?'), meaning, note, order }`
- 문제 `{ id: '<course>-<pattern>-NN', pkey: '<course>:<pattern>', partner{en,ko}, en(빈칸 ___ 하나), answer(패턴 단어들), ko(정답 부분을 **…**로), alts[{w,t:'ok'|'near'|'wrong',m}], order }`
- 패턴마다 문제 2개 이상, alts 는 오답 노트에 그대로 보이므로 '왜 아닌지'를 해요체로 100자 이내

## 회화 스토리 (`public/data/talk/<story>.json`)

- `{ id, title, subtitle, category(일상|연애|학교|직장|여행|스페셜), cefr(A1~C2), scene(street|campus|office|city|home|cafe), order, episodes[] }`
- 에피소드 `{ id, title, partner, mission, lines[] }`, 내 대사 4개 이상
- 상대 대사 `{ who:'npc', en, ko }`, 내 대사 `{ who:'me', ko, answer, accept[1개 이상], keys[{k:'표현|다른 표현', tip}], hint, words[{ko,en}], expr?{en,ko,note} }`
- keys 의 각 변형은 answer 와 모든 accept 에 통째 단어로 들어 있어야 하고, words.ko 는 ko 안에 있어야 한다 (검증기가 확인)
- 채점기는 `src/lib/__tests__/content-grading.test.ts` 로 모든 answer/accept 가 별 3개인지 확인한다

