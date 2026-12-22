// textrects.js — 화면에 보이는 글 조각마다 상자 · 글꼴 · 크기 · 경로를 JSON 으로 돌려준다(shot.mjs --eval 용, lineaudit.sh 가 쓴다).
// 상자는 기기 px(css x 배율). bump = 안드로이드에서 기준선이 1px 올라가는 크기인가(androidMetrics.js 가 별칭을 붙였는가).
(async () => {
  if (window.__androidMetrics) await window.__androidMetrics();
  const d = devicePixelRatio; const out = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = tw.nextNode())) {
    const s = n.nodeValue.replace(/\s+/g, ' ').trim(); const el = n.parentElement;
    if (!s || !el || el.closest('script,style,#__am_faces')) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) {
      if (r.width < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;
      const path = []; let e = el;
      for (let k = 0; k < 3 && e && e !== document.body; k++, e = e.parentElement) path.unshift(e.tagName.toLowerCase() + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''));
      out.push({ x0: r.left * d, y0: r.top * d, x1: r.right * d, y1: r.bottom * d, t: s.slice(0, 14), fs: parseFloat(cs.fontSize), fam: cs.fontFamily.split(',')[0].replace(/[\x22\x27]/g, ''), bump: /@/.test(cs.fontFamily.split(',').find((f) => /MB (UI|Roboto|Lato)/.test(f)) || ''), path: path.join(' > ') });
    }
  }
  return JSON.stringify(out);
})()
