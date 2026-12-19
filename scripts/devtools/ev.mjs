// ev.mjs "<js 식>" : 헤드리스 Chrome(9333)의 지금 화면에서 JS 를 돌려 값을 찍는다
const js = process.argv[2];
const list = await (await fetch('http://localhost:' + (process.env.CDP_PORT || '9333') + '/json')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) { console.log(m.result?.result?.value ?? JSON.stringify(m).slice(0, 800)); ws.close(); process.exit(0); } };
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: js, awaitPromise: true, returnByValue: true } }));
