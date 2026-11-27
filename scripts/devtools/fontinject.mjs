// fontinject.mjs name=path|weight[|sizeAdjust|ascent|descent] ... : 디버그 앱 WebView 에 글꼴 파일을 FontFace 로 넣는다(시험용, 새로고침하면 사라짐)
import fs from 'node:fs';
const port = process.env.DEVTOOLS_PORT || '9225';
const list = await (await fetch(`http://localhost:${port}/json`)).json();
const t = list.filter((x) => x.type === 'page' && /localhost|junyoung/.test(x.url))[0];
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result || m.error); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
for (const a of process.argv.slice(2)) {
  const [name, rest] = a.split('=');
  const [path, weight = '400', sa, asc, desc] = rest.split('|');
  const b64 = fs.readFileSync(path).toString('base64');
  const d = { weight };
  if (sa) d.sizeAdjust = sa;
  if (asc) { d.ascentOverride = asc; d.descentOverride = desc; d.lineGapOverride = '0%'; }
  const expr = `(async()=>{const s=atob('${b64}');const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);const f=new FontFace('${name}',b.buffer,${JSON.stringify(d)});await f.load();document.fonts.add(f);return '${name} ${weight} ok'})()`;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  console.log(r.result?.value ?? JSON.stringify(r).slice(0, 300));
}
ws.close(); process.exit(0);
