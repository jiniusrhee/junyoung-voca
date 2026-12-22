#!/bin/bash
# quiz-voice-shot.sh [이름] : 어휘 퀴즈의 음성 모드(쉬는 마이크 · 키캡 보임 · 힌트 → 정답 보기까지 누른 상태)를 실제 캡처 u7_hf_off 와 같은 상태로 찍는다.
#   전제: SP(스크래치 폴더), 그 Chrome 프로필(CDP_PORT, 기본 9335)의 localStorage.fakeSpeech = '1'(가짜 음성 엔진 — 듣기가 시간 초과로 끝날 때까지 기다렸다가 찍는다),
#   $SP/q7pre.js(실제 카드의 글을 재는 동안만 DOM 에 넣는 스니펫 — 저장소에는 두지 않는다).
#   SET = 더 돌릴 JS(큰따옴표 없이). AUDIT=1 이면 lineaudit(실제 u7_hf_off 와 글줄 비교). ADB_SHOT=1 이면 폰에서(폰에도 fakeSpeech 가 켜져 있어야 한다).
cd "$(dirname "$0")/../.."
W="await new Promise(r=>setTimeout(r,"
CLK="const clk=t=>{const b=[...document.querySelectorAll('.toolbar .tool-btn,.vz-btn')].find(b=>b.textContent.includes(t));if(b)b.click();return !!b;};"
PRE="${W}1500));${CLK}clk('힌트 보기');${W}400));${HINT2-clk('정답 보기');}${W}400));clk('음성 모드');for(let i=0;i<140;i++){const f=window.__fakeSpeech;if(f&&f.log.some(x=>x.endsWith(' stop')))break;${W}100));}${W}${MISSWAIT:-3800}));$(cat "$SP/q7pre.js" | tr '\n' ' ')${SET:-}${W}600));"
export PRE
if [ -n "${AUDIT:-}" ]; then CDP_PORT="${CDP_PORT:-9335}" ROUTE='/quiz?target=30' H=833 WAIT=2500 AFTER=400 bash scripts/devtools/lineaudit.sh - "${1:-o7_hf}" 0 "${REAL:-u7_hf_off}"
else CDP_PORT="${CDP_PORT:-9335}" ROUTE='/quiz?target=30' H=833 WAIT=2500 AFTER=400 bash scripts/devtools/vshot.sh - "${1:-o7_hf}" 0; fi
