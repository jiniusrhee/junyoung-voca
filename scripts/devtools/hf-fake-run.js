(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fs = window.__fakeSpeech;
  if (!fs) return 'no __fakeSpeech';
  const db = await new Promise((res, rej) => { const r = indexedDB.open('junyoung-voca'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = await new Promise((r) => { const q = db.transaction('words', 'readonly').objectStore('words').getAll(); q.onsuccess = () => r(q.result); });
  db.close();
  const answerOf = () => {
    const ko = ((document.querySelector('.qcard .ko') || {}).textContent || '').trim();
    for (const w of all) for (const s of w.sentences) if (s.ko.replace(/\*\*/g, '') === ko) return { word: w.word, answer: s.answer };
    return null;
  };
  const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.replace(/\s+/g, '').includes(t) && b.offsetParent !== null);
  const st = () => {
    const pill = (document.querySelector('.hf-text') || {}).textContent || '';
    const hands = !!document.querySelector('.hands-btn.on');
    const notice = [...document.querySelectorAll('.voice-zone *')].filter((e) => e.children.length === 0 && /못했|다시|오류|권한/.test(e.textContent)).map((e) => e.textContent.trim()).join('/');
    const next = document.querySelector('.big-btn.next');
    return 'hands=' + (hands ? 1 : 0) + ' lis=' + (fs.listening ? 1 : 0) + ' n=' + fs.listens + ' ov=' + fs.overlaps + ' spk=' + (fs.speaking ? 1 : 0) + (pill ? ' pill=' + pill.slice(0, 14) : '') + (notice ? ' notice=' + notice : '') + (next && next.offsetParent ? ' [panel' + (next.classList.contains('fin') ? ':fin' : '') + ']' : '');
  };
  const waitFor = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return true; await sleep(100); } return false; };
  const log = [];
  if (!document.querySelector('.voice-zone')) { const v = btn('음성모드'); if (v) { v.click(); await sleep(900); } }
  log.push('voice: ' + st());
  const h = document.querySelector('.hands-btn');
  if (h && !h.classList.contains('on')) { h.click(); await sleep(700); }
  log.push('hands on: ' + st());
  const plan = ['silence', 'wrong', 'right', 'yes', 'right', 'noise', 'right', 'right'];
  for (const step of plan) {
    const a = answerOf();
    if (!a) { log.push('no card'); break; }
    const ok = await waitFor(() => fs.listening, 6000);
    if (!ok) { log.push(a.word + ' ' + step + ': NOT LISTENING ' + st()); break; }
    if (step === 'silence') { fs.silence(); await sleep(1200); log.push(a.word + ' silence: ' + st()); continue; }
    if (step === 'noise') { fs.say('the weather is nice'); await sleep(1200); log.push(a.word + ' noise: ' + st()); continue; }
    if (step === 'wrong') { fs.say('banana'); await sleep(2500); log.push(a.word + ' wrong: ' + st()); continue; }
    if (step === 'yes') { fs.say('yes'); await sleep(1500); log.push(a.word + ' yes: ' + st()); continue; }
    fs.say(a.answer);
    const panel = await waitFor(() => { const n = document.querySelector('.big-btn.next'); return n && n.offsetParent; }, 6000);
    log.push(a.word + ' right: ' + (panel ? '' : 'NO PANEL ') + st());
    // 문장 읽기가 끝난 것처럼
    await sleep(1200);
    fs.endSpeech();
    const before = a.word;
    const moved = await waitFor(() => { const b = answerOf(); return b && b.word !== before && !(document.querySelector('.big-btn.next') || {}).offsetParent; }, 9000);
    log.push('  -> ' + (moved ? 'next card ' : 'DID NOT ADVANCE ') + st());
    if (!moved) break;
  }
  log.push('tail log: ' + fs.log.slice(-6).join(' ; '));
  return log.join('\n');
})()
