// androidMetrics.js — PC(Windows) 헤드리스 Chrome 이 글줄의 기준선을 **폰(안드로이드 Chrome)과 같은 자리**에 놓게 한다.
// shot.mjs 가 캡처 직전에 `await window.__androidMetrics()` 로 돌린다(끄려면 --no-android-metrics). PRE · --eval 안에서 직접 불러도 된다.
//
// 까닭 (2026-12-23, 플립에서 확인 — docs/SPEC.md 맨 끝 "기기 ↔ 헤드리스" 절):
//   Chrome 은 글꼴의 오름 · 내림을 기기 px 로 반올림해서 줄을 짠다. 그런데 안드로이드 · 리눅스 판에는 한 줄이 더 있다:
//   **반올림한 내림이 실제 내림보다 작으면 내림 +1, 오름 −1**. 합은 같아서 상자는 그대로지만 기준선(= 글자)이 1px 올라간다.
//   Windows 판에는 이 줄이 없다 → 같은 CSS 인데 그런 크기의 글줄은 폰에서 1px 위에 그려진다(글꼴 · 크기마다 다르다. 'MB UI' 는
//   16.18 · 17.655 · 19.862 · 21.333 · 22.069px 에서 올라가고 11.034 · 12.6 · 14.713 · 16 · 24px 에서는 그대로).
//   fonts.css 의 ascent-override · descent-override 는 두 판이 같은 수에서 출발하게 할 뿐, 이 한 줄은 막지 못한다.
//
// 하는 일:
//   1. 화면의 모든 요소에서 (글꼴 목록, 크기)를 모아, 저마다 Chrome 이 지금 쓰는 오름 · 내림을 잰다(line-height: normal 인 탐침).
//   2. 그 줄의 기준 글꼴(목록에서 띄어쓰기가 든 첫 글꼴)이 우리 글꼴('MB …')이면 실제 내림 = 크기 x 배율 x size-adjust x descent-override 를 셈해
//      안드로이드에서 올라갈 크기인지 본다.
//   3. 올라가는 크기에는 그 크기 전용의 글꼴 이름('MB UI@48.54')을 만들어 준다 — 같은 글꼴 파일에 오름 −1 · 내림 +1 이 정수로 떨어지는
//      override 를 단 @font-face. 요소마다 font-family 를 인라인으로 적어 넣는다(자손이 다른 크기의 이름을 물려받지 않게 모든 요소에).
//   4. 다시 재서 기대한 수가 나왔는지 본다. 돌려주는 글: 올라간 (글꼴, 크기) 목록과 어긋난 것.
// 한계: ::before · ::after 가 제 크기를 따로 가진 경우는 따라가지 못한다. 글자의 그물눈(FreeType ↔ DirectWrite)은 그대로다 — 맞추는 것은 자리뿐.
(() => {
  const DPR = () => window.devicePixelRatio || 1;
  const pct = (v, d) => { const m = /([\d.]+)%/.exec(v || ''); return m ? Number(m[1]) / 100 : d; };
  const unq = (s) => s.trim().replace(/^["']|["']$/g, '');
  const base = (name) => name.replace(/@[\d.]+$/, '');

  function faces() {
    const out = {};
    const walk = (rules) => {
      for (const r of rules) {
        if (r.type === CSSRule.FONT_FACE_RULE) {
          const s = r.style; const fam = unq(s.getPropertyValue('font-family'));
          if (!fam.startsWith('MB ') || fam.includes('@')) continue;
          (out[fam] ||= []).push({
            weight: s.getPropertyValue('font-weight') || 'normal', style: s.getPropertyValue('font-style') || 'normal',
            src: s.getPropertyValue('src'), range: s.getPropertyValue('unicode-range'), display: s.getPropertyValue('font-display'),
            sa: pct(s.getPropertyValue('size-adjust'), 1), asc: pct(s.getPropertyValue('ascent-override'), null),
            desc: pct(s.getPropertyValue('descent-override'), null), gap: s.getPropertyValue('line-gap-override'),
          });
        } else if (r.cssRules) { try { walk(r.cssRules); } catch (e) { /* 다른 출처 */ } }
      }
    };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch (e) { /* 다른 출처 */ } }
    return out;
  }
  // 띄어쓰기(U+0020)가 든 얼굴이 있는가 — 줄의 기준 글꼴을 고르는 Chrome 의 기준
  const hasSpace = (fs) => fs.some((f) => {
    if (!f.range) return true;
    return f.range.split(',').some((p) => { const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(p); if (!m) return false; const a = parseInt(m[1].replace(/\?/g, '0'), 16); const b = m[2] ? parseInt(m[2], 16) : parseInt(m[1].replace(/\?/g, 'F'), 16); return a <= 0x20 && 0x20 <= b; });
  });

  window.__androidMetrics = async function () {
    const F = faces();
    let sheet = document.getElementById('__am_faces');
    if (!sheet) { sheet = document.createElement('style'); sheet.id = '__am_faces'; document.head.appendChild(sheet); }
    const made = new Set((sheet.textContent.match(/font-family: '([^']+)'/g) || []).map((s) => s.slice(14, -1)));
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:0;top:0;width:2000px;visibility:hidden;pointer-events:none;contain:layout';
    document.body.appendChild(box);

    // 1. (글꼴 목록, 크기) 모으기 — 별칭이 이미 붙은 요소는 원래 이름으로 되돌려 읽는다
    const els = [...document.querySelectorAll('body *')].filter((e) => !box.contains(e) && e.id !== '__am_faces');
    const groups = new Map();
    for (const el of els) {
      const cs = getComputedStyle(el);
      const stack = cs.fontFamily.split(',').map((s) => base(unq(s)));
      const key = stack.join('|') + '|' + cs.fontSize;
      let g = groups.get(key);
      if (!g) { g = { stack, size: parseFloat(cs.fontSize), els: [] }; groups.set(key, g); }
      g.els.push(el);
    }
    const quote = (n) => (/^[a-z-]+$/.test(n) ? n : `'${n}'`);
    const probe = (list) => {
      box.innerHTML = list.map((g) => `<div style="font:${g.size}px ${g.fam};line-height:normal;white-space:nowrap">E<span style="display:inline-block;width:1px;height:0"></span></div>`).join('');
      const d = DPR();
      return [...box.children].map((n) => { const r = n.getBoundingClientRect(); const b = n.firstElementChild.getBoundingClientRect().bottom - r.top; return [Math.round(b * d), Math.round((r.height - b) * d)]; });
    };
    const gs = [...groups.values()].filter((g) => g.stack.some((n) => F[n]));
    gs.forEach((g) => { g.fam = g.stack.map(quote).join(','); });
    const now = probe(gs);

    // 2 · 3. 안드로이드에서 올라갈 크기인지 보고 별칭 만들기
    const bumped = []; let css = '';
    gs.forEach((g, i) => {
      g.alias = null;
      const prim = g.stack.find((n) => (F[n] ? hasSpace(F[n]) : true));
      if (!prim || !F[prim]) return;                    // 기준 글꼴이 폰 글꼴이면 손대지 않는다
      const f = F[prim].find((x) => !x.range) || F[prim][0];
      if (f.desc == null || f.asc == null) return;
      const [A, D] = now[i];
      const fs = g.size * DPR() * f.sa;                 // 기기 px 로 본 글꼴 크기
      const realD = fs * f.desc;
      if (!(D < realD - 1e-3)) return;                  // 내림이 올림됐다 → 안드로이드도 그대로
      g.want = [A - 1, D + 1];
      const tag = '@' + String(Math.round(g.size * 1000) / 1000);
      g.alias = g.stack.map((n) => {
        const ff = F[n];
        if (!ff || ff[0].sa !== f.sa || ff[0].asc !== f.asc || ff[0].desc !== f.desc) return quote(n);
        const name = n + tag;
        if (!made.has(name)) {
          made.add(name);
          for (const x of ff) {
            css += `@font-face { font-family: '${name}'; font-weight: ${x.weight}; font-style: ${x.style}; src: ${x.src};` +
              (x.range ? ` unicode-range: ${x.range};` : '') + (x.sa !== 1 ? ` size-adjust: ${x.sa * 100}%;` : '') +
              ` ascent-override: ${((A - 1) / fs) * 100}%; descent-override: ${((D + 1) / fs) * 100}%; line-gap-override: ${x.gap || '0%'}; }\n`;
          }
        }
        return `'${name}'`;
      }).join(',');
      bumped.push(`${prim} ${g.size}px ${A}+${D}→${A - 1}+${D + 1} (${g.els.length})`);
    });
    if (css) sheet.textContent += css;
    // 모든 요소에 제 글꼴 목록을 인라인으로(별칭이 자손에게 물려지지 않게)
    for (const g of groups.values()) {
      const v = g.alias || g.stack.map(quote).join(',');
      for (const el of g.els) el.style.setProperty('font-family', v);
    }
    // 별칭 글꼴이 실릴 때까지
    box.innerHTML = gs.filter((g) => g.alias).map((g) => `<div style="font:${g.size}px ${g.alias}">E가1 .</div><div style="font:700 ${g.size}px ${g.alias}">E가1 .</div>`).join('');
    box.getBoundingClientRect();
    for (let k = 0; k < 40; k++) { await document.fonts.ready; if (document.fonts.status === 'loaded') break; await new Promise((r) => setTimeout(r, 50)); }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    // 4. 다시 재기
    const again = gs.filter((g) => g.alias);
    again.forEach((g) => { g.fam = g.alias; });
    const got = probe(again);
    const bad = again.map((g, i) => (got[i][0] === g.want[0] && got[i][1] === g.want[1] ? null : `${g.stack[0]} ${g.size}px: ${got[i].join('+')} (바란 값 ${g.want.join('+')})`)).filter(Boolean);
    box.remove();
    return `android-metrics: 올린 것 ${bumped.length} — ${bumped.join(', ') || '없음'}` + (bad.length ? ` | 어긋남: ${bad.join(', ')}` : '');
  };
})();
