const __open=()=>new Promise((res,rej)=>{const r=indexedDB.open('junyoung-voca');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
const __all=(db,s)=>new Promise((res,rej)=>{const tx=db.transaction(s,'readonly');const st=tx.objectStore(s);const a=st.getAll();const k=st.getAllKeys();tx.oncomplete=()=>res({rows:a.result,keys:k.result});tx.onerror=()=>rej(tx.error);});
{const db=await __open();const snap={};for(const s of ['cards','reviews','daily','mcards'].filter(n=>db.objectStoreNames.contains(n)))snap[s]=await __all(db,s);db.close();window.__snap=snap;}
