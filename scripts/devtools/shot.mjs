// 헤드리스 Chrome(원격 디버깅 9333)에서 개발 서버(5180)의 앱을 플립 크기(360x820, dpr 3, 다크)로 열어 캡처한다.
// 사용법: node shot.mjs <hash> <out.png> [--wait ms] [--eval "<js>"] [--click "<버튼 글자>"]... [--w 360 --h 820 --dpr 3] [--light] [--date YYYY-MM-DD]
//   --date: 앱이 그 날을 오늘로 알게 한다(Date 를 날 수만큼 밀고 새로 고침) — 실제 캡처를 찍은 날과 같은 화면을 만들 때. 옵션 없이 다시 찍으면 원래 날짜로 돌아온다.
//   예) node shot.mjs "/all" all.png --wait 1500
//       node shot.mjs "/quiz" quiz.png --click "힌트 보기" --wait 600
//   --no-android-metrics: 헤드리스의 글줄을 폰 자리로 옮기는 보정(androidMetrics.js — 기본으로 켜져 있다)을 끈다. SHOT_DEBUG=1 이면 보정한 글꼴 · 크기를 찍는다.
//   --adb: 헤드리스 Chrome 대신 **폰의 디버그 앱**(개발 서버를 불러오는 com.junyoung.voca.debug, live-apk.sh)을 찍는다. 화면 크기 · 배율 · 소리 스텁을 건드리지 않고
//          WebView 의 DevTools(기본 9225, 바꾸려면 PHONE_CDP_PORT — `adb forward tcp:9225 localabstract:webview_devtools_remote_<pid>`)로 조작한 뒤 `adb exec-out screencap` 으로
//          화면 전체(1080 x 2636, 상태 막대 포함 — 실제 캡처와 같은 꼴)를 저장한다. 기기는 ANDROID_SERIAL. 폰의 미디어 볼륨이 0 인지 먼저 볼 것.
// 동작: speechSynthesis·SpeechRecognition 을 무음 스텁으로 바꾸고(이 PC는 헤드리스에서도 소리가 남), 설정이 없으면 레벨 30 으로 온보딩을 건너뛴다.
import { writeFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
// Git Bash 가 '/all' 같은 인자를 'C:/Program Files/Git/all' 로 바꿔 버리므로 되돌린다. 'all' 처럼 슬래시 없이 줘도 된다
let hash = (args[0] || '/').replace(/^[A-Za-z]:\/Program Files\/Git/, '');
if (!hash.startsWith('/')) hash = '/' + hash;
const out = args[1] || 'shot.png';
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const clicks = []; args.forEach((a, i) => { if (a === '--click') clicks.push(args[i + 1]); });
const evals = []; args.forEach((a, i) => { if (a === '--eval') evals.push(args[i + 1]); });
const W = Number(opt('--w', 360)), H = Number(opt('--h', 820)), DPR = Number(opt('--dpr', 3));
const wait = Number(opt('--wait', 1200));
const dark = !args.includes('--light');
const fakeDate = opt('--date', '');
const onPhone = args.includes('--adb');
const port = onPhone ? (process.env.PHONE_CDP_PORT || '9225') : (process.env.CDP_PORT || '9333');
const base = process.env.APP_URL || 'http://localhost:5180/junyoung-voca/';

const list = await (await fetch(`http://localhost:${port}/json`)).json();
let t = list.find((x) => x.type === 'page' && (!onPhone || /localhost:5180|junyoung/.test(x.url)));
if (!t) { t = await (await fetch(`http://localhost:${port}/json/new?about:blank`, { method: 'PUT' })).json(); }
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let id = 0; const pending = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return m.result?.exceptionDetails ? 'EXC ' + (m.result.exceptionDetails.exception?.description || '').slice(0, 300) : m.result?.result?.value; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await send('Page.enable');
await send('Runtime.enable');
// 배율: Chrome 을 `--force-device-scale-factor=3` 으로 띄웠으면(= 폰과 같은 조건) 그 배율을 그대로 쓴다.
// 에뮬레이션 배율(deviceScaleFactor: 3)은 상자를 CSS px 단위로 맞춰 그려서(기기 px 로는 3 의 배수 자리에만 놓인다) 폰과 ±1.5px 씩 어긋난다 (2026-12-12 확인).
const nativeDpr = Number(await ev('devicePixelRatio'));
if (!onPhone) {
if (nativeDpr !== DPR) console.log(`주의: Chrome 의 배율이 ${nativeDpr} 이다 — 에뮬레이션 배율 ${DPR} 로 찍는다(상자 자리가 CSS px 로 반올림된다). --force-device-scale-factor=${DPR} 로 띄울 것`);
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: nativeDpr === DPR ? 0 : DPR, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  try { const noop = () => {}; const synth = { speak: noop, cancel: noop, pause: noop, resume: noop, getVoices: () => [], speaking: false, pending: false, paused: false, addEventListener: noop, removeEventListener: noop, onvoiceschanged: null };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    delete window.SpeechRecognition; delete window.webkitSpeechRecognition;
    window.__shot = true; } catch (e) {}` });
}
// --date: Date 를 날 수만큼 민다(시각은 그대로). 이 스크립트는 이번 연결 동안만 살아 있으므로, 밀린 화면이 남지 않게 옵션이 없을 때도 새로 고친다
//   앱의 하루는 04:00 에 바뀐다(lib/time.ts) — 새벽 0 ~ 4시에 찍으면 그 날짜의 '전날'이 오늘이 되므로, 그때는 시각을 04:00 뒤로 더 민다(2026-12-18 에 걸렸다).
if (fakeDate) {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const D = Date; const t = new D(); const off = new D(${JSON.stringify(fakeDate)} + 'T00:00:00').getTime() - new D(t.getFullYear(), t.getMonth(), t.getDate()).getTime() + (t.getHours() < 4 ? (4 - t.getHours()) * 3600000 : 0);
    // 하위 클래스로 만들면 안 된다: IndexedDB 에서 읽은 날짜는 원래 Date 라서 Dexie 가 '기본 타입이 아닌 것'으로 보고
    // 빈 껍데기로 복사한다(→ "Date.prototype.toString called on incompatible receiver"). 원래 Date 를 그대로 돌려주고 constructor 만 바꾼다.
    function F(...a) { if (!new.target) return new D(D.now() + off).toString(); return a.length ? new D(...a) : new D(D.now() + off); }
    F.prototype = D.prototype; F.now = () => D.now() + off; F.parse = D.parse; F.UTC = D.UTC; D.prototype.constructor = F;
    window.Date = F; window.__fakeDate = ${JSON.stringify(fakeDate)}; })()` });
}
const hadFake = await ev('window.__fakeDate || ""');
if (fakeDate || hadFake) { await send('Page.reload'); await sleep(2500); }

// 온보딩 건너뛰기: kv 'settings' 가 없으면 레벨 30 + 다이노 테마로 저장
const cur = await ev('location.href');
if (!cur.startsWith(base)) { await send('Page.navigate', { url: base + '#/' }); await sleep(1500); }
const seeded = await ev(`(async()=>{const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('junyoung-voca');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onupgradeneeded=()=>{}});const db=await open();if(!db.objectStoreNames.contains('kv')){db.close();return 'nokv';}const get=()=>new Promise(r=>{const q=db.transaction('kv','readonly').objectStore('kv').get('settings');q.onsuccess=()=>r(q.result);});const row=await get();if(row&&row.value&&row.value.level!=null){db.close();return 'ok';}const v={...(row?.value||{}),level:30,theme:'dark',studyTheme:'dino',nickname:'준영'};await new Promise(r=>{const q=db.transaction('kv','readwrite').objectStore('kv').put({key:'settings',value:v});q.onsuccess=()=>r();});db.close();return 'seeded'})()`);
if (seeded === 'seeded' || seeded === 'nokv') { await send('Page.navigate', { url: base + '#/' }); await sleep(1800); }

// 같은 문서 안의 해시 이동은 location.hash 로 (Page.navigate 는 라우터가 못 받는 경우가 있음)
if (!(await ev('location.href')).startsWith(base)) { await send('Page.navigate', { url: base + '#/' }); await sleep(1500); }
// 앱이 막 뜬 직후엔 해시가 '#/' 로 되돌아오는 때가 있어 확인하며 최대 4번 다시 건다
const before = await ev('location.hash+"|"+document.body.innerText.slice(0,200)');
if (process.env.SHOT_DEBUG) console.log('before', before.slice(0, 60));
for (let k = 0; k < 4; k++) {
  await ev(`location.hash=${JSON.stringify('#' + hash)};'x'`);
  // 라우트 모듈을 개발 서버가 처음 변환할 때는 몇 초 걸리므로 화면 글자가 바뀔 때까지 기다린다
  let changed = false;
  for (let i = 0; i < 30; i++) {
    await sleep(200);
    const now = await ev('location.hash+"|"+document.body.innerText.slice(0,200)');
    if (now !== before && now.startsWith('#' + hash + '|')) { changed = true; break; }
    if (process.env.SHOT_DEBUG) console.log('poll', k, i, now.slice(0, 60));
  }
  if (changed || before.startsWith('#' + hash + '|')) break;
}
await sleep(wait);
// --eval 안에서도 `await __androidMetrics()` 를 부를 수 있게 먼저 실어 둔다(기준선을 재는 스니펫은 이것을 부른 뒤에 잴 것)
if (!onPhone) await ev(readFileSync(new URL('./androidMetrics.js', import.meta.url), 'utf8') + ';1');
for (const c of clicks) {
  const r = await ev(`(()=>{const b=[...document.querySelectorAll('button,a,[role=button]')].find(x=>x.textContent.trim().includes(${JSON.stringify(c)})||(x.getAttribute('aria-label')||'')===${JSON.stringify(c)});if(!b)return 'no:'+${JSON.stringify(c)};b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));b.click();return 'ok'})()`);
  if (r !== 'ok') console.log('click', c, '->', r);
  await sleep(Number(opt('--after', 700)));
}
for (const e of evals) console.log('eval ->', await ev(e));
// 폰과 같은 기준선: 안드로이드 Chrome 은 글꼴 크기에 따라 글줄을 1px 위에 놓는다(androidMetrics.js 머리말). 헤드리스에서는 그것을 흉내 낸 뒤에 찍는다.
if (!onPhone && !args.includes('--no-android-metrics')) {
  const am = await ev('window.__androidMetrics()');
  if (process.env.SHOT_DEBUG || /어긋남|EXC/.test(String(am))) console.log(am);
}
if (onPhone) {
  const adb = (process.env.LOCALAPPDATA || '') + '/Android/platform-tools/adb.exe';
  writeFileSync(out, execFileSync(adb, ['exec-out', 'screencap', '-p'], { maxBuffer: 64 * 1024 * 1024 }));
} else {
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
}
console.log(out, await ev('innerWidth+"x"+innerHeight+" | "+document.body.innerText.replace(/\\n+/g,"|").slice(0,120)'));
ws.close();
