// 디버그 앱: 오늘의 하루 기록을 __N__ 문제 푼 상태로 바꾸고(0 이면 지움) "N 연속 학습!" 창을 다시 뜰 수 있게 한다.
// 사용법: oev "$(sed 's/__N__/20/' seed_today.js)"  — 끝내기 흐름(연속 학습 창 · 홈 복귀 연출)을 실제 녹화와 맞대어 볼 때.
(async () => {
  const { db } = await import('/junyoung-voca/src/db.ts');
  const tm = await import('/junyoung-voca/src/lib/time.ts');
  const N = __N__;
  const today = tm.studyDateOf(new Date());
  if (N > 0) await db.daily.put({ date: today, total: N, newWords: Math.min(7, N), reviews: Math.max(0, N - 7), rvCorrect: Math.max(0, N - 7), correct: N, timeMs: N * 31000, solved: N, goal: 20, knownNew: 0 });
  else await db.daily.delete(today);
  await db.kv.delete('streakShown');
  return 'today ' + today + ' = ' + N;
})()
