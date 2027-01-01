// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../db';
import { useCachedQuery } from '../liveCache';
import { checkStudyDay, useStudyDay } from '../studyDay';
import { studyDateOf } from '../time';

function Day() {
  return <p data-testid="day">{useStudyDay()}</p>;
}

/** 오늘 날짜에 기대는 조회: 돌 때마다 그때의 학습일을 돌려준다 */
function Query({ runs }: { runs: string[] }) {
  const v = useCachedQuery('studyDayTest', async () => {
    await db.kv.get('settings');
    const d = studyDateOf();
    runs.push(d);
    return d;
  });
  return <p data-testid="q">{v ?? '-'}</p>;
}

describe('학습일이 바뀌면 화면이 따라온다', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2027-01-02T23:00:00'));
    checkStudyDay();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('04:00 전에는 어제, 지나면 오늘', () => {
    render(<Day />);
    expect(screen.getByTestId('day').textContent).toBe('2027-01-02');
    // 자정을 넘겨도 04:00 전이면 같은 날
    act(() => {
      vi.setSystemTime(new Date('2027-01-03T03:59:00'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('day').textContent).toBe('2027-01-02');
    // 앱을 켜 둔 채 이튿날 아침에 다시 봤다
    act(() => {
      vi.setSystemTime(new Date('2027-01-03T08:00:00'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('day').textContent).toBe('2027-01-03');
  });

  it('화면을 보고 있는 채로 04:00 을 넘기면 타이머가 알린다', () => {
    vi.setSystemTime(new Date('2027-01-03T03:59:30'));
    checkStudyDay();
    render(<Day />);
    // 화면이 보이게 된 때 다음 04:00 에 맞춰 타이머를 건다
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByTestId('day').textContent).toBe('2027-01-02');
    act(() => {
      vi.advanceTimersByTime(40_000);
    });
    expect(screen.getByTestId('day').textContent).toBe('2027-01-03');
  });

  it('앱으로 돌아왔을 때(resume) 부르는 checkStudyDay 는 바뀐 때에만 참', () => {
    render(<Day />);
    expect(checkStudyDay(new Date('2027-01-03T02:00:00'))).toBe(false);
    let changed = false;
    act(() => {
      vi.setSystemTime(new Date('2027-01-03T09:00:00'));
      changed = checkStudyDay();
    });
    expect(changed).toBe(true);
    expect(screen.getByTestId('day').textContent).toBe('2027-01-03');
    expect(checkStudyDay()).toBe(false);
  });

  it('날이 바뀌면 캐시된 조회가 다시 돈다 (기록이 하나도 안 바뀌어도)', async () => {
    const runs: string[] = [];
    render(<Query runs={runs} />);
    await vi.waitFor(() => expect(screen.getByTestId('q').textContent).toBe('2027-01-02'));
    const before = runs.length;
    act(() => {
      vi.setSystemTime(new Date('2027-01-03T08:00:00'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await vi.waitFor(() => expect(screen.getByTestId('q').textContent).toBe('2027-01-03'));
    expect(runs.length).toBeGreaterThan(before);
  });
});
