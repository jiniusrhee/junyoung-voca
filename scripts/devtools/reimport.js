// 디버그 앱의 하루 기록을 비우고 public/data/progress.json 을 다시 들여온다 — 옮겨온 기록을 실제 앱과 대조할 때.
// 사용법: oev "$(cat reimport.js)"  (remote.mjs 로 WebView 에서 실행). seed_real.js 가 채운 가짜 하루 기록 · 측정값은 지워진다.
(async () => {
  const { db } = await import('/junyoung-voca/src/db.ts');
  const imp = await import('/junyoung-voca/src/lib/imported.ts');
  const st = await import('/junyoung-voca/src/lib/settings.ts');
  const stats = await import('/junyoung-voca/src/lib/stats.ts');
  await db.daily.clear();
  await db.kv.bulkDelete(['imported', 'measured', 'vocabHistory', 'repairedDays', 'repairPens']);
  const r = await fetch('/junyoung-voca/data/progress.json', { cache: 'no-cache' });
  const data = await r.json();
  await imp.applyImported(data);
  await st.saveSettings({ nickname: 'jinius', streakGoal: 500, dailyGoal: 20, homeMode: 'vocab', theme: 'dark', studyTheme: 'dino' });
  const rows = await db.daily.count();
  return 'imported ' + rows + ' days, streak ' + (await stats.computeStreak());
})()
