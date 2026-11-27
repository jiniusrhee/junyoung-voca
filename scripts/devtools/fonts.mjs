// fonts.mjs "<css selector>" : 그 요소의 글자가 실제로 어떤 글꼴 파일로 그려지는지 (CSS.getPlatformFontsForNode)
const port = process.env.DEVTOOLS_PORT || '9225';
const list = await (await fetch(`http://localhost:${port}/json`)).json();
const t = list.filter((x) => x.type === 'page' && /localhost|junyoung/.test(x.url))[0];
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await send('DOM.enable'); await send('CSS.enable');
const doc = await send('DOM.getDocument', { depth: 0 });
for (const sel of process.argv.slice(2)) {
  const n = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: sel });
  if (!n.nodeId) { console.log(sel, 'NOT FOUND'); continue; }
  const f = await send('CSS.getPlatformFontsForNode', { nodeId: n.nodeId });
  console.log(sel, JSON.stringify(f.fonts));
}
ws.close(); process.exit(0);
