(async () => {
  const N = 5;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const db = await new Promise((res, rej) => { const r = indexedDB.open('junyoung-voca'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = await new Promise((r) => { const q = db.transaction('words', 'readonly').objectStore('words').getAll(); q.onsuccess = () => r(q.result); });
  db.close();
  const tap = (el) => el && el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  const key = (ch) => [...document.querySelectorAll('.kb button')].find((b) => b.textContent.trim().toLowerCase() === ch && b.textContent.trim().length === 1);
  const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, '').includes(t) && b.offsetParent !== null);
  const out = [];
  window.__n = window.__n || 0;
  for (let i = 0; i < N; i++) {
    const fin0 = document.querySelector('.big-btn.next.fin');
    if (fin0 && fin0.offsetParent !== null) { out.push('FIN'); break; }
    const ko = ((document.querySelector('.qcard .ko') || {}).textContent || '').trim();
    let hit = null;
    for (const w of all) { for (const s of w.sentences) { if (s.ko.replace(/\*\*/g, '') === ko) { hit = { w, s }; break; } } if (hit) break; }
    if (!hit) { out.push('noanswer:' + ko.slice(0, 20)); break; }
    const badge = [...document.querySelectorAll('.qcard-wrap [class*="badge"], .qcard-wrap [class*="tab"]')].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 3).join('/');
    window.__n++;
    const dontKnow = window.__n % 3 === 0;
    if (dontKnow) {
      // 모르는 낱말: 힌트 → 정답 보기 → 따라 치기
      const h = btn('힌트보기'); if (h) { h.click(); await sleep(500); }
      const a = btn('정답보기'); if (a) { a.click(); await sleep(700); }
    }
    for (const ch of hit.s.answer) {
      if (ch === ' ') { tap(document.querySelector('button[aria-label="띄어쓰기"]')); await sleep(70); continue; }
      const k = key(ch.toLowerCase());
      if (!k) { out.push('nokey:' + ch); break; }
      tap(k); await sleep(55);
    }
    await sleep(2300);
    const nx = document.querySelector('.big-btn.next');
    const fin = nx && nx.classList.contains('fin');
    out.push(hit.w.word + '(L' + hit.w.level + (dontKnow ? ',모름' : '') + ')[' + badge + ']' + (nx ? '' : ' !nopanel'));
    if (fin) { out.push('FIN'); break; }
    if (nx) { nx.click(); await sleep(900); }
  }
  const top = ((document.querySelector('.quiz-top') || {}).textContent || '').replace(/\s+/g, ' ').trim();
  return out.join(' | ') + ' || top: ' + top;
})()
