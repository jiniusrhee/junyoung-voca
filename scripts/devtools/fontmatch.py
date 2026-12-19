"""fontmatch.py <캡처 이름> x0 y0 x1 y1 <글자> : 실제 캡처의 글자 조각이 어느 글꼴 · 크기 · 자간인지 찾는다.
헤드리스 Chrome(원격 디버깅 9333 — 다른 포트는 CDP_PORT, 개발 서버 5180)의 canvas 에 public/fonts 의 글꼴로 그 글자를 그려 보며 캡처와의 차(rms)가 작은 순으로 찍는다.
SIZES=처음,끝(기기 px, 기본 24,44). FAMS=Rob,RobM,Pret … 로 후보를 줄일 수 있다(Pret · PretSB · Lato · NBG · NBGB · RobL · Rob · RobM · RobSB · RobB). scratchpad 의 fonts/Roboto-VF.ttf(공개 Roboto, 저장소에는 넣지 않는다)가 있으면 그것도 후보에 넣는다.
맞는 글꼴이면 rms 가 글자 대비의 3 ~ 4% 로 나온다(예: Pretendard SemiBold 60px 의 '21' → 5.7). 10% 를 넘으면 그 글꼴이 아니거나 낱자 자리가 다른 것.
한글 + 띄어쓰기가 섞인 글은 맞지 않는다(실제 앱의 띄어쓰기는 다른 글꼴) — 낱말 하나로 잴 것.
시험용 글꼴은 끝나면 화면에서 다시 뺀다(쌓이면 여러 번 돌렸을 때 Chrome 의 렌더러가 메모리 부족으로 죽는다)."""
import sys, base64, io, json, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from inkbox import S
SCR = os.path.dirname(os.path.dirname(S.rstrip('/'))) if False else S.rstrip('/').rsplit('/', 1)[0]
cap=sys.argv[1]; reg=tuple(int(v) for v in sys.argv[2:6]); text=sys.argv[6]
im=Image.open(S+cap+'.png').convert('L').crop(reg); buf=io.BytesIO(); im.save(buf,'PNG'); b64=base64.b64encode(buf.getvalue()).decode()
W,H=im.size
js="""(async()=>{
const fs={Pret:'PretendardStd-Regular.woff2',PretSB:'PretendardStd-SemiBold.woff2',Lato:'Lato-Regular.woff2',NBG:'NanumBarunGothic-Regular.woff2',NBGB:'NanumBarunGothic-Bold.woff2'};
const added=[];
for(const [k,f] of Object.entries(fs)){const ff=new FontFace('T'+k,'url(/junyoung-voca/fonts/'+f+')');await ff.load();document.fonts.add(ff);added.push(ff);}
if('ROBOTO_B64'.length>10){const s=atob('ROBOTO_B64');const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);for(const [nm,wg] of [['RobL','300'],['Rob','400'],['RobM','500'],['RobSB','600'],['RobB','700']]){const ff=new FontFace('T'+nm,b.buffer.slice(0),{weight:wg});await ff.load();document.fonts.add(ff);added.push(ff);fs[nm]=wg;}}
const img=new Image();img.src='data:image/png;base64,%s';await img.decode();
const W=%d,H=%d;const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
g.drawImage(img,0,0);const R=g.getImageData(0,0,W,H).data;const real=new Float32Array(W*H);let bg=R[0],mx=R[0];for(let i=0;i<W*H;i++){real[i]=R[i*4];if(Math.abs(R[i*4]-bg)>Math.abs(mx-bg))mx=R[i*4];}
const res=[];const text=%s;
for(const fam of Object.keys(fs)){
 if(FAMS.length&&!FAMS.includes(fam))continue;
 for(let size=SZ0;size<=SZ1;size+=0.5){
  let best=null;
  for(const ls of [0,-0.4,-0.8,-1.2,-1.6]){
  for(let dx=0;dx<1;dx+=0.25){for(let by=H*0.55;by<H-2;by+=0.5){
   g.fillStyle='rgb('+bg+','+bg+','+bg+')';g.fillRect(0,0,W,H);g.fillStyle='rgb('+mx+','+mx+','+mx+')';g.font=(fs[fam]==='500'?'500 ':'')+size+'px T'+fam;g.letterSpacing=ls+'px';g.textBaseline='alphabetic';
   const m=g.measureText(text);const w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight;
   for(const x0 of [ (W-w)/2+m.actualBoundingBoxLeft+dx-1, (W-w)/2+m.actualBoundingBoxLeft+dx, (W-w)/2+m.actualBoundingBoxLeft+dx+1 ]){
    g.fillStyle='rgb('+bg+','+bg+','+bg+')';g.fillRect(0,0,W,H);g.fillStyle='rgb('+mx+','+mx+','+mx+')';
    g.fillText(text,x0,by);const D=g.getImageData(0,0,W,H).data;let e=0;for(let i=0;i<W*H;i++){const d=D[i*4]-real[i];e+=d*d;}
    if(!best||e<best[0])best=[e,ls,+x0.toFixed(2),by];
   }}}}
  res.push([fam,size,Math.round(Math.sqrt(best[0]/(W*H))*100)/100,best[1],best[2],best[3]]);
 }}
for(const ff of added)document.fonts.delete(ff);c.width=c.height=0;
res.sort((a,b)=>a[2]-b[2]);return JSON.stringify(res.slice(0,14));})()""" % (b64,W,H,json.dumps(text))
sz=os.environ.get('SIZES','24,44').split(',')
js=js.replace('SZ0',sz[0]).replace('SZ1',sz[1]).replace('FAMS',json.dumps([f for f in os.environ.get('FAMS','').split(',') if f]))
rob=SCR+'/fonts/Roboto-VF.ttf'
js=js.replace('ROBOTO_B64',base64.b64encode(open(rob,'rb').read()).decode() if os.path.exists(rob) else '')
out=SCR+'/out/_fm_%d.js' % os.getpid()   # 여러 개를 한꺼번에 돌려도 섞이지 않게 프로세스마다 따로
open(out,'w',encoding='utf-8').write(js)
RUN="""const fs=require('fs');const js=fs.readFileSync(process.argv[1],'utf8');
(async()=>{const list=await (await fetch('http://localhost:'+(process.env.CDP_PORT||'9333')+'/json')).json();const t=list.find(x=>x.type==='page');const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
ws.onmessage=ev=>{const m=JSON.parse(ev.data);if(m.id===1){const v=m.result?.result?.value;try{console.log('글꼴  크기  rms  자간  x  기준선');for(const r of JSON.parse(v))console.log(r.join('  '))}catch(e){console.log(JSON.stringify(m).slice(0,600))}ws.close();process.exit(0)}};
ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:js,awaitPromise:true,returnByValue:true}}));})();"""
try:
    subprocess.run(['node','-e',RUN,out])
finally:
    os.remove(out)
