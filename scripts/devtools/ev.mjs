// ev.mjs "<js 식>" : 헤드리스 Chrome(9333)의 지금 화면에서 JS 를 돌려 값을 찍는다
const js = process.argv[2];
const list = await (await fetch('http://localhost:' + (process.env.CDP_PORT || '9333') + '/json')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) { const v = m.result?.result?.value ?? JSON.stringify(m).slice(0, 800); process.stdout.write(String(v) + '\n', () => ws.close()); } };
// process.exit 를 부르지 않는다 — Windows 의 node 가 닫히는 중인 소켓을 두고 나가다가 죽는다(UV_HANDLE_CLOSING). 소켓이 닫히면 스스로 끝난다.
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, awaitPromise: true, returnByValue: true } }));
