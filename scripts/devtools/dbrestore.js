(async()=>{const snap=window.__snap;if(!snap)return 'no snapshot';
const db=await new Promise((res,rej)=>{const r=indexedDB.open('junyoung-voca');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
const out={};
for(const s of ['cards','reviews','daily','mcards'].filter(n=>db.objectStoreNames.contains(n))){
  const cur=await new Promise((res,rej)=>{const tx=db.transaction(s,'readonly');const st=tx.objectStore(s);const a=st.getAll();const k=st.getAllKeys();tx.oncomplete=()=>res({rows:a.result,keys:k.result});tx.onerror=()=>rej(tx.error);});
  const K=k=>JSON.stringify(k);const before=new Map(snap[s].keys.map((k,i)=>[K(k),snap[s].rows[i]]));const now=new Map(cur.keys.map((k,i)=>[K(k),cur.rows[i]]));
  let del=0,put=0;
  await new Promise((res,rej)=>{const tx=db.transaction(s,'readwrite');const st=tx.objectStore(s);
    cur.keys.forEach(k=>{if(!before.has(K(k))){st.delete(k);del++;}});
    snap[s].keys.forEach((k,i)=>{const b=snap[s].rows[i];const n=now.get(K(k));if(n===undefined||JSON.stringify(n)!==JSON.stringify(b)){if(st.keyPath!=null)st.put(b);else st.put(b,k);put++;}});
    tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});
  out[s]={deleted:del,restored:put,total:snap[s].keys.length};}
db.close();return JSON.stringify(out);})()
