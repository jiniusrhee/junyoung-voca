// sentfit_tpl.js : (sentfit.py 가 __WORDS__ · __FAM__ · __SIZE__ · __BELOW__ 를 바꿔 넣어 돌린다) canvas 로 낱말마다 폭(커닝 포함) + 열별 잉크 양을 만든다.
(async () => {
  const words = __WORDS__;
  const fam = '__FAM__';
  const size = __SIZE__;
  // @font-face 글꼴은 실려 있지 않으면 canvas 가 말없이 다른 글꼴로 그린다
  try { await document.fonts.load('400 ' + size + 'px ' + fam, 'War.'); } catch (e) { /* 폰 기본 글꼴 이름이면 그냥 지나간다 */ }
  const out = {};
  for (const w of words) {
    const c = document.createElement('canvas'); const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.font = '400 ' + size + 'px ' + fam; const adv = ctx.measureText(w).width;
    c.width = Math.ceil(adv) + 40; c.height = Math.ceil(size * 1.5);
    const x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = '400 ' + size + 'px ' + fam; x.textBaseline = 'alphabetic';
    x.fillText(w, 20, Math.round(size * 1.1));
    const d = x.getImageData(0, 0, c.width, c.height).data; const p = [];
    const jmax = Math.min(c.height, Math.round(size * 1.1) + __BELOW__);
    for (let i = 0; i < c.width; i++) { let s = 0; for (let j = 0; j < jmax; j++) s += d[(j * c.width + i) * 4]; p.push(+(s / 255).toFixed(3)); }
    out[w] = { adv, p };
  }
  return JSON.stringify(out);
})()
