#!/bin/bash
# quiz-answer-shot.sh [이름] : 어휘 퀴즈(자판 모드)를 '답한 뒤'(정답 패널) 또는 '치는 중' 상태로 찍는다. SP = 스크래치 폴더(캡처는 $SP/phone/<이름>.png).
#   기본 = 정답을 쳐서 정답 뒤 패널(실제 u7_a_panel). HINT=1 이면 힌트 → 정답 보기를 먼저 누른다(말풍선이 .flat).
#   TYPE=heari 이면 그 글자만 치고 멈춘다(치는 중 — 실제 녹화 ans1 의 프레임. 답하지 않으므로 기록이 남지 않는다).
#   TEXTJS=파일 … : 찍기 직전에 돌릴 JS 파일들(실제 캡처와 같은 글로 바꿔 넣기 — 자료 파일이 아니라 화면의 글자만 바꾼다). SET = 더 돌릴 JS(큰따옴표 없이).
#   AUDIT=1 REAL=<실제 캡처 이름> 이면 lineaudit, ADB_SHOT=1 이면 폰의 디버그 앱에서.
#   답하면 학습 기록(cards · reviews · daily)이 정말로 바뀐다 → 답하기 전에 통째로 떠 두고(dbsnap.js → window.__snap) 찍은 뒤 되돌린다(dbrestore.js). 끝에 찍히는 'restore' 줄을 확인할 것.
cd "$(dirname "$0")/../.."
D=scripts/devtools
one() { tr '\n' ' ' < "$1"; }
W="await new Promise(r=>setTimeout(r,"
CLK="const clk=t=>{const b=[...document.querySelectorAll('.toolbar .tool-btn')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b;};"
HP=""; SRC="[...document.querySelectorAll('.qcard-bottom .blank .blank-size')].map(e=>e.textContent).join(' ')"
[ -n "${HINT:-}" ] && { HP="clk('힌트 보기');${W}400));clk('정답 보기');${W}500));"; SRC="[...document.querySelectorAll('.qcard-bottom .blank .ghost')].map(e=>e.textContent).join('')"; }
[ -n "${TYPE:-}" ] && SRC="'$TYPE'"
KEYS="document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));const ans=$SRC;window.__ans=ans;for(const c of ans){window.dispatchEvent(new KeyboardEvent('keydown',{key:c,bubbles:true}));${W}70));}"
TXT=""; for f in ${TEXTJS:-}; do TXT="$TXT$(one "$f")"; done
HOLD=${HOLD:-3200}; [ -n "${TYPE:-}" ] && HOLD=700
export PRE="${W}1500));$(one $D/dbsnap.js)${CLK}${HP}${KEYS}${W}${HOLD}));${TXT}${SET:-}${W}600));"
N="${1:-o_answer}"
if [ -n "${AUDIT:-}" ]; then ROUTE='/quiz?target=30' H=833 WAIT=2500 AFTER=400 bash $D/lineaudit.sh - "$N" 0 "${REAL:-u7_a_panel}"
else ROUTE='/quiz?target=30' H=833 WAIT=2500 AFTER=400 bash $D/vshot.sh - "$N" 0; fi
if [ -n "${ADB_SHOT:-}" ]; then echo "restore(phone) -> $(DEVTOOLS_PORT="${PHONE_CDP_PORT:-9225}" node $D/remote.mjs "$(one $D/dbrestore.js)" | tail -1)"
else echo "restore -> $(node $D/ev.mjs "$(one $D/dbrestore.js)")"; fi
