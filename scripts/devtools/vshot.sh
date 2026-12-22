#!/bin/bash
# vshot.sh <탭: 기간별|학습별|어휘력> <이름> <스크롤 css | bottom> [어휘력 측정 그래프에서 누를 x(css)]
#   학습 통계의 한 탭을 실제 캡처와 같은 자리로 밀어 헤드리스로 찍는다 → $SP/phone/<이름>.png (1080 폭, 위에 상태 막대 92 를 붙임).
#   다른 화면은 ROUTE=<해시>(예: ROUTE=all, ROUTE=/) 에 탭 자리를 '-' 로 준다.
#   SP = 캡처를 두는 스크래치 폴더(phone/ · out/ 이 그 안에 있다). DATE 로 '오늘'(기본 2026-12-07 = u7 캡처를 찍은 날), H 로 화면 높이
#   (실제 플립의 웹 영역은 헤드리스 848 보다 15.33 낮다 — 화면 끝까지 민 것을 맞댈 때는 H=833).
#   AFTER = 스크롤한 뒤 기다릴 ms(기본 600 — 홈의 '오늘' 막대처럼 화면에 들어온 뒤 움직이는 것이 있으면 2000).
#   PRE = 찍기 전에 먼저 돌릴 JS 문장(끝에 ; 를 붙일 것. 큰따옴표는 쓰지 않는다) — 예: 시험용 <style> 을 넣어 두 모습을 견줄 때.
#   POST = 스크롤하고 기다린 뒤(찍기 직전)에 돌릴 JS 문장 — 그 자리의 값을 window 에 적어 두었다가 ev.mjs 로 읽을 때(lineaudit.sh).
#   ADB_SHOT=1 = 헤드리스 대신 폰의 디버그 앱을 찍는다(shot.mjs --adb — 화면 전체 캡처라 상태 막대를 덧붙이지 않는다. H 는 쓰이지 않는다).
#   실제 캡처의 스크롤 자리는 `valign.py <실제> <우리 긴 캡처>` 로 찾는다(긴 캡처: H=1900 으로 스크롤 0).
set -e
: "${SP:?SP(스크래치 폴더)를 정해 주세요}"
TAB="$1"; N="$2"; Y="${3:-0}"; TAP="${4:-}"
cd "$(dirname "$0")/../.."
CLICK=(); [ "$TAB" != "기간별" ] && [ "$TAB" != "-" ] && CLICK=(--click "$TAB")
PHONE=(); [ -n "${ADB_SHOT:-}" ] && PHONE=(--adb)
node scripts/devtools/shot.mjs "${ROUTE:-stats}" "$SP/out/g_$N.png" --h "${H:-848}" --date "${DATE:-2026-12-07}" --wait "${WAIT:-900}" "${PHONE[@]}" "${CLICK[@]}" --eval "(async()=>{${PRE:-}const tap='$TAP';if(tap){const svg=document.querySelector('.vt-chart');const r=svg.getBoundingClientRect();const hit=[...svg.querySelectorAll('rect')].pop();hit.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.left+Number(tap),clientY:r.top+60}));await new Promise(r=>setTimeout(r,300));}const els=[document.scrollingElement,...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+40&&getComputedStyle(e).overflowY!='visible'&&getComputedStyle(e).overflowY!='hidden');const e=els[0]||document.scrollingElement;const y='$Y'==='bottom'?1e6:Number('$Y');e.scrollTop=y;window.scrollTo(0,y);await new Promise(r=>setTimeout(r,${AFTER:-600}));${POST:-}})()" > /dev/null
if [ -n "${ADB_SHOT:-}" ]; then cp "$SP/out/g_$N.png" "$SP/phone/$N.png"; exit 0; fi
PYTHONUTF8=1 python -c "
from PIL import Image
b=Image.open(r'$SP/out/g_$N.png').convert('RGB'); c=Image.new('RGB',(1080,max(2636,b.height+92)),(0,0,0)); c.paste(b,(0,92)); c.save(r'$SP/phone/$N.png')"
