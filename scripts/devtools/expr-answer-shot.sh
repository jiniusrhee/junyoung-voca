#!/bin/bash
# expr-answer-shot.sh [이름] : 표현 퀴즈(자판 모드)를 '답한 뒤'(정답 패널) 상태로 찍는다. SP = 스크래치 폴더(캡처는 $SP/phone/<이름>.png).
#   헤드리스는 표현용 Chrome(CDP_PORT, 보통 9336), ADB_SHOT=1 이면 폰의 디버그 앱에서. ROUTE 기본 /expr/quiz.
#   정답은 화면의 뜻(.eq-ko)으로 코스 자료에서 찾아 친다(자동 채점). SET = 찍기 직전에 돌릴 JS(예: '다른 예문' 열기 · 실제 캡처와 같은 글 넣기), HOLD = 답한 뒤 기다릴 ms.
#   답하면 학습 기록(mcards · reviews · daily)이 정말로 바뀐다 → 답하기 전에 통째로 떠 두고(dbsnap.js) 찍은 뒤 되돌린다(dbrestore.js). 끝에 찍히는 'restore' 줄을 확인할 것.
cd "$(dirname "$0")/../.."
D=scripts/devtools
one() { tr '\n' ' ' < "$1"; }
W="await new Promise(r=>setTimeout(r,"
FIND="const ko0=((document.querySelector('.eq-ko')||{}).textContent||'').trim();let ans='';for(const c of ['daily-basic','daily-levelup','travel-basic','travel-levelup']){const d=await (await fetch('/junyoung-voca/data/expr/'+c+'.json')).json();const it=d.items.find(i=>i.ko.split('**').join('')===ko0);if(it){ans=it.answer;break;}}window.__ans=ans;"
KEYS="document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));for(const c of ans){window.dispatchEvent(new KeyboardEvent('keydown',{key:c,bubbles:true}));${W}70));}"
export PRE="${W}1500));$(one $D/dbsnap.js)${FIND}${KEYS}${W}${HOLD:-3200}));${SET:-}${W}600));"
N="${1:-o_expr_answer}"
ROUTE="${ROUTE:-/expr/quiz}" H="${H:-833}" WAIT=2500 AFTER=400 bash $D/vshot.sh - "$N" 0
if [ -n "${ADB_SHOT:-}" ]; then echo "restore(phone) -> $(DEVTOOLS_PORT="${PHONE_CDP_PORT:-9225}" node $D/remote.mjs "$(one $D/dbrestore.js)" | tail -1)"
else echo "restore -> $(node $D/ev.mjs "$(one $D/dbrestore.js)")"; fi
