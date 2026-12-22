// 앱 WebView(DevTools 포트 9224)에서 JS 식을 실행해 값만 출력. 사용법: node remote.mjs "<js>"
const port = process.env.DEVTOOLS_PORT || '9224';
let list;
try {
  list = await (await fetch(`http://localhost:${port}/json`)).json();
} catch (e) {
  console.log('NO-DEVTOOLS');
  process.exit(2);
}
const targets = list.filter((x) => x.type === 'page' && /localhost|junyoung/.test(x.url));
if (!targets.length) {
  console.log('NO-TARGET');
  process.exit(2);
}
const t = targets[0];
const ws = new WebSocket(t.webSocketDebuggerUrl);
const opened = await new Promise((r) => { ws.onopen = () => r(true); ws.onerror = () => r(false); setTimeout(() => r(false), 4000); });
if (!opened) { console.log('WS-FAIL'); process.exit(2); }
let timer;
const res = await new Promise((resolve) => {
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) resolve(m); };
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: process.argv[2], awaitPromise: true, returnByValue: true } }));
  timer = setTimeout(() => resolve(null), 15000);
});
clearTimeout(timer);
let out;
if (!res) { out = 'TIMEOUT'; process.exitCode = 3; } else {
  const v = res.result?.result;
  if (res.result?.exceptionDetails) out = 'EXC ' + (res.result.exceptionDetails.exception?.description || '').slice(0, 300);
  else out = typeof v?.value === 'string' ? v.value : JSON.stringify(v?.value ?? v?.description ?? null);
}
// process.exit 를 부르지 않는다 — Windows 의 node 가 큰 출력 뒤 닫히는 소켓을 두고 나가다가 죽는다(UV_HANDLE_CLOSING).
// 다 찍은 뒤 소켓을 닫으면 남은 것이 없어 스스로 끝난다.
process.stdout.write(out + '\n', () => ws.close());
