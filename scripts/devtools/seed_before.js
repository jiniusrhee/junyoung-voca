// 디버그 앱: 옮겨온 기록에서 오늘 줄을 빼고(실제 앱에서 오늘 학습하기 전의 상태), 오늘 이 앱에서 __N__ 문제를 푼 것으로 만든다.
// 사용법: oev "$(sed 's/__N__/1/' seed_before.js)"  — 시작 창 · 홈의 '학습 전 / 학습 중' 모습을 실제 캡처와 맞대어 볼 때. 되돌리려면 reimport.js.
(async () => {
  const { db } = await import('/junyoung-voca/src/db.ts');
  const tm = await import('/junyoung-voca/src/lib/time.ts');
  const imp = await import('/junyoung-voca/src/lib/imported.ts');
  const N = __N__;
  const today = tm.studyDateOf(new Date());
  const row = await db.kv.get('imported');
  const data = row && row.value;
  if (data && data.days && data.days[today]) {
    delete data.days[today];
    if (data.marks) delete data.marks[today];
    data.streak = { days: data.streak.days - 1, asOf: tm.shiftDate(today, -1) };
    await db.kv.put({ key: 'imported', value: data });
    await imp.applyImportedDays(data);
  }
  if (N > 0) await db.daily.put({ date: today, total: N, newWords: 0, reviews: N, rvCorrect: N, correct: N, timeMs: N * 16000, solved: N, goal: 20, knownNew: 0 });
  else await db.daily.delete(today);
  await db.kv.put({ key: 'streakShown', value: today });
  return 'today ' + today + ' local ' + N;
})()
