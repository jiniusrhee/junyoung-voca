// 디버그 앱의 기록을 실제 말해보카 계정(플립, 2026-11-27)과 같은 모양으로 채운다 — 블라인드 대조용.
// 사용법: oev "$(cat seed_real.js)"  (remote.mjs 로 WebView 에서 실행). __DAYS__ = 연속 학습 일수, __TODAY__ = 오늘 푼 어휘 수.
(async () => {
  const { db } = await import('/junyoung-voca/src/db.ts');
  const st = await import('/junyoung-voca/src/lib/settings.ts');
  const tm = await import('/junyoung-voca/src/lib/time.ts');
  const DAYS = __DAYS__;
  const TODAY = __TODAY__;
  const today = tm.studyDateOf(new Date());
  const rows = [];
  for (let i = 0; i < DAYS; i++) {
    const date = tm.shiftDate(today, -i);
    // 실제 계정(2026-11-27): 오늘 20문제(새 7 · 복습 13) 13:08, 지난 날은 하루 21문제 11분쯤
    const n = i === 0 ? TODAY : 21;
    if (i === 0 && n === 0) continue;
    const nw = i === 0 ? 7 : 6;
    rows.push({ date, total: n, newWords: nw, reviews: n - nw, correct: Math.round(n * 0.85), timeMs: i === 0 ? 788000 : 660000, solved: n, goal: 20, knownNew: 2 });
  }
  await db.daily.clear();
  await db.daily.bulkPut(rows);
  // 복습 정답률 84%: 최근 7일 복습 25개 중 21개를 한 번에
  const old = await db.reviews.where('studyDate').aboveOrEqual(tm.shiftDate(today, -6)).primaryKeys();
  await db.reviews.bulkDelete(old);
  const w = (await db.words.limit(25).toArray()).map((x) => x.id);
  const revs = w.map((wordId, k) => ({ wordId, ts: Date.now() - 86400000 - k * 60000, studyDate: tm.shiftDate(today, -1), rating: 3, firstTry: k < 21, hints: 0, showedAnswer: false, wrongAttempts: k < 21 ? 0 : 1, mode: 'keyboard', elapsedMs: 8000, isNew: false }));
  await db.reviews.bulkAdd(revs);
  await db.kv.put({ key: 'measured', value: { date: '2026-11-25', vocab: 22100, comprehension: 0.8, percentile: 0.017, level: 30 } });
  await st.saveSettings({ nickname: 'jinius', streakGoal: 500, dailyGoal: 20, homeMode: 'vocab', theme: 'dark', studyTheme: 'dino' });
  return 'seeded ' + rows.length + ' days, today ' + today;
})()
