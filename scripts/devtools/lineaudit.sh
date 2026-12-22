#!/bin/bash
# lineaudit.sh <탭|-> <이름> <스크롤> <실제 캡처> : 우리 화면을 찍고(vshot.sh 와 같은 인자 · 환경변수) 글 조각마다 실제 캡처와의 어긋남을 찍는다.
#   헤드리스 Chrome 은 폰의 기준선으로 보정된 채 찍힌다(androidMetrics.js). ADB_SHOT=1 이면 폰의 디버그 앱에서 찍고 잰다.
#   '↑' = 안드로이드에서 기준선이 1px 올라가는 글꼴 크기. 글이 같은데 dy 가 −1 쯤이면 그 줄을 1px(0.334 css) 내린다.
#   ALL=1 이면 밀리지 않은 조각도 찍는다.
set -e
: "${SP:?SP(스크래치 폴더)를 정해 주세요}"
cd "$(dirname "$0")/../.."
# 글 조각의 상자는 찍는 그 순간의 화면에서 읽어 window.__tr 에 적어 둔다(헤드리스는 찍을 때만 360 x H 화면이다). 주석 줄은 빼고 한 줄로
JS="$(grep -v '^//' scripts/devtools/textrects.js | tr '\n' ' ')"
POST="window.__tr=await ${JS};" bash scripts/devtools/vshot.sh "$1" "$2" "$3" > /dev/null
if [ -n "${ADB_SHOT:-}" ]; then DEVTOOLS_PORT="${PHONE_CDP_PORT:-9225}" node scripts/devtools/remote.mjs "window.__tr" > "$SP/out/tr_$2.json"
else node scripts/devtools/ev.mjs "window.__tr" > "$SP/out/tr_$2.json"; fi
PYTHONUTF8=1 python scripts/devtools/lineaudit.py "$4" "$2" "$SP/out/tr_$2.json"
