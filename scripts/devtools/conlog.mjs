// conlog.mjs [url] : 화면을 새로 고치고(또는 url 로 가고) 5초 동안 콘솔 오류 · 예외 · 실패한 요청을 찍는다 (CDP_PORT)
const url = process.argv[2];
const list = await (await fetch('http://localhost:' + (process.env.CDP_PORT || '9333') + '/json')).json();
const t = list.find((x) => x.type === 'page');
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
const reqs = {};
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.method === 'Runtime.exceptionThrown') console.log('EXC', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 600), m.params.exceptionDetails.url || '');
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) console.log('CON', m.params.type, m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 600));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') console.log('LOG', m.params.entry.text.slice(0, 300), m.params.entry.url || '');
  if (m.method === 'Network.requestWillBeSent') reqs[m.params.requestId] = m.params.request.url;
  if (m.method === 'Network.loadingFailed') console.log('NETFAIL', m.params.errorText, reqs[m.params.requestId] || '');
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) console.log('HTTP', m.params.response.status, m.params.response.url);
};
send('Runtime.enable'); send('Log.enable'); send('Network.enable');
if (url) send('Page.navigate', { url }); else send('Page.reload', { ignoreCache: true });
setTimeout(() => { ws.close(); process.exit(0); }, 6000);
