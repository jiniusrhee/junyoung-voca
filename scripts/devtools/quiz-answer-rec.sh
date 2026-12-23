#!/bin/bash
# quiz-answer-rec.sh <이름> [글자 사이 ms] : 폰의 디버그 앱에서 어휘 한 문제를 쳐서 맞히는 동안을 60fps 로 녹화하고 프레임을 뽑는다.
#   결과: $SP/orec/<이름>.mp4 · $SP/orec/<이름>/f_NNNN.png · pts.txt (N 번째 프레임 = pts.txt 의 N 번째 줄, 0 부터)
#   먼저: ANDROID_SERIAL · adb reverse tcp:5180 · WebView DevTools 를 tcp:9225 로(PHONE_CDP_PORT). 폰의 미디어 소리는 0 으로(정답 뒤에 문장을 읽는다).
#   답하면 학습 기록이 정말로 바뀐다 → 답하기 전에 떠 두고(dbsnap.js) 녹화 뒤 되돌린다(dbrestore.js). 끝의 'restore' 줄을 확인할 것.
#   LIMIT = 녹화 길이(초, 기본 12) · HOLD = 답한 뒤 기다림(ms, 기본 3000). 그 뒤: answertl.py · paneltl.py
cd "$(dirname "$0")/../.."
D=scripts/devtools; ADB="${ADB:-$LOCALAPPDATA/Android/platform-tools/adb.exe}"; export MSYS_NO_PATHCONV=1
one() { tr '\n' ' ' < "$1"; }
N="${1:-o_ans}"; GAP="${2:-500}"; O="$SP/orec"; mkdir -p "$O/$N"
R() { DEVTOOLS_PORT="${PHONE_CDP_PORT:-9225}" node $D/remote.mjs "$1" | tail -1; }
# 같은 주소로는 다시 들어가지지 않는다 → 홈을 거친다
R "location.hash='#/'; 'home'" >/dev/null; sleep 2
R "location.hash='#/quiz?target=30'; 'nav'" >/dev/null; sleep 3.5
R "(async()=>{$(one $D/dbsnap.js) return 'snap '+Object.keys(window.__snap).map(k=>k+':'+window.__snap[k].rows.length).join(' ')})()"
"$ADB" shell "screenrecord --bit-rate 24000000 --time-limit ${LIMIT:-12} /sdcard/$N.mp4" &
RP=$!
sleep 1.6
R "(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));const ans=[...document.querySelectorAll('.qcard-bottom .blank .blank-size')].map(e=>e.textContent).join(' ');for(const c of ans){window.dispatchEvent(new KeyboardEvent('keydown',{key:c,bubbles:true}));await W($GAP);}await W(${HOLD:-3000});return 'typed '+ans})()"
wait $RP
"$ADB" pull "/sdcard/$N.mp4" "$O/$N.mp4" >/dev/null 2>&1; "$ADB" shell rm "/sdcard/$N.mp4"
echo "restore(phone) -> $(R "$(one $D/dbrestore.js)")"
rm -f "$O/$N"/f_*.png
ffmpeg -v fatal -i "$O/$N.mp4" -fps_mode passthrough -start_number 0 "$O/$N/f_%04d.png"
ffprobe -v error -select_streams v -show_entries frame=pts_time -of csv=p=0 "$O/$N.mp4" > "$O/$N/pts.txt"
echo "$O/$N: $(ls "$O/$N" | grep -c png) frames"
