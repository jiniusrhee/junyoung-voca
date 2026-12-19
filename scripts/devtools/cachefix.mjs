// cachefix.mjs : (CDP_PORT) 브라우저 캐시를 비우고 앱을 다시 불러 뿌리가 그려졌는지 본다
const port = process.env.CDP_PORT || '9333';
const list = await (await fetch('http://localhost:' + port + '/json')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = {};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend[i] = res; ws.send(JSON.stringify({ id: i, method, params })); });
let fails = 0;
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; } if (m.method === 'Network.loadingFailed') fails++; };
await send('Network.enable');
await send('Network.clearBrowserCache');
await send('Page.navigate', { url: 'http://localhost:5180/junyoung-voca/#/' });
await new Promise((r) => setTimeout(r, 1500));
await send('Page.reload', { ignoreCache: true });
await new Promise((r) => setTimeout(r, 6000));
const r = await send('Runtime.evaluate', { expression: "document.getElementById('root').innerHTML.length+' '+document.body.innerText.slice(0,40).replace(/\\n/g,' ')", returnByValue: true });
console.log(port, 'failed requests', fails, '| root', r.result?.result?.value);
ws.close(); process.exit(0);
