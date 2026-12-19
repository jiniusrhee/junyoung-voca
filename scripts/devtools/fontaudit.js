// fontaudit.js — 화면의 글자마다 "기기 px 로 몇 px 인가"를 찍는다. 실제 앱의 글자 크기는 기기 px 의 정수(N/1080)라서, 정수가 아닌 것은 어긋났을 가능성이 높다.
//   쓰는 법: node scripts/devtools/shot.mjs "<해시>" out.png --h 833 --date 2026-12-07 --wait 2500 --eval "$(cat scripts/devtools/fontaudit.js)"
//   한글(= 'MB UI', size-adjust 90.625%)은 선언 px × 2.71875, 숫자 · 영문 칸('MB Num' · 'MB NumP' · 'MB Roboto' · 'MB Rob' · 'MB Disp' · 'MB Lato')은 선언 px × 3.
//   한 줄 = 기기 px(정수가 아니면 앞에 !) · 글꼴 목록의 앞쪽 · 굵기 · 선택자 · 글자 앞부분. 같은 선택자 · 크기는 한 번만 찍는다.
(() => {
  const root = document.querySelector('#root') || document.body;
  const out = new Map();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const path = (el) => {
    const parts = [];
    for (let e = el, i = 0; e && e !== root && i < 3; e = e.parentElement, i++) {
      const cls = typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
      parts.unshift(e.tagName.toLowerCase() + cls);
    }
    return parts.join(' > ');
  };
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const t = n.textContent.replace(/\s+/g, ' ').trim();
    if (!t) continue;
    const el = n.parentElement;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const fams = cs.fontFamily.split(',').map((s) => s.trim().replace(/['"]/g, ''));
    const size = parseFloat(cs.fontSize);
    const kinds = [];
    const firstOf = (names) => fams.find((f) => names.includes(f));
    if (/[가-힣ㄱ-ㆎ]/.test(t)) kinds.push(['한', 2.71875]);
    if (/[0-9%+:/]/.test(t)) kinds.push(['수', firstOf(['MB Num', 'MB NumP', 'MB Rob', 'MB Disp', 'MB Lato', 'MB Roboto', 'MB UI']) === 'MB UI' ? 2.71875 : 3]);
    if (/[A-Za-z]/.test(t)) kinds.push(['영', firstOf(['MB Roboto', 'MB Lato', 'MB UI']) === 'MB UI' ? 2.71875 : 3]);
    if (!kinds.length) kinds.push(['기', fams[0] === 'MB UI' ? 2.71875 : 3]);
    const cells = kinds.map(([k, f]) => {
      const px = size * f;
      return (Math.abs(px - Math.round(px)) > 0.03 ? '!' : ' ') + k + ' ' + px.toFixed(2);
    });
    const key = path(el) + '|' + size + '|' + fams[0];
    if (!out.has(key)) out.set(key, cells.join('  ') + '  | ' + size.toFixed(3) + 'px ' + fams.slice(0, 2).join(',') + ' ' + cs.fontWeight + ' | ' + path(el) + ' | ' + t.slice(0, 18));
  }
  return '\n' + [...out.values()].join('\n');
})()
