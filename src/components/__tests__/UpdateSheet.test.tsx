// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateInfo } from '../../lib/appUpdate';

const api = vi.hoisted(() => ({
  isNativeApp: vi.fn(() => true),
  checkForUpdate: vi.fn<() => Promise<UpdateInfo | null>>(),
  checkWebUpdate: vi.fn<() => Promise<UpdateInfo | null>>(),
  canInstall: vi.fn(async () => true),
  openInstallSettings: vi.fn(async () => undefined),
  downloadAndInstall: vi.fn<(url: string, onProgress?: (p: number) => void) => Promise<void>>(),
  applyWebUpdate: vi.fn(async () => undefined),
}));
vi.mock('../../lib/appUpdate', () => api);

import UpdateSheet from '../UpdateSheet';

const NEW: UpdateInfo = { version: '9.9.9', versionCode: 90909, url: 'https://example.invalid/app.apk', notes: '시험용 메모', publishedAt: '' };

/** 약속들이 풀리고 화면이 다시 그려질 때까지 */
const settle = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
const advance = async (ms: number) => {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
  await settle();
};
const comeBack = async () => {
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await settle();
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-02T10:00:00'));
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  for (const f of Object.values(api)) f.mockClear();
  api.isNativeApp.mockReturnValue(true);
  api.canInstall.mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('새 버전 안내 창(설치형 앱)', () => {
  it('켜고 2.5초 뒤 새 버전이 있으면 창이 뜬다', async () => {
    api.checkForUpdate.mockResolvedValue(NEW);
    render(<UpdateSheet />);
    expect(screen.queryByText('새 버전이 나왔어요')).toBeNull();
    await advance(2500);
    expect(screen.getByText('새 버전이 나왔어요')).toBeTruthy();
    expect(screen.getByText('9.9.9')).toBeTruthy();
    expect(screen.getByText('지금 업데이트')).toBeTruthy();
  });

  it('받는 중에 다시 확인해도 처음 단계로 돌아가지 않고, 다 받으면 설치 안내가 남는다', async () => {
    api.checkForUpdate.mockResolvedValue(NEW);
    let finish: () => void = () => undefined;
    api.downloadAndInstall.mockImplementation(
      (_url, onProgress) =>
        new Promise<void>((resolve) => {
          onProgress?.(40);
          finish = resolve;
        }),
    );
    render(<UpdateSheet />);
    await advance(2500);
    fireEvent.click(screen.getByText('지금 업데이트'));
    await settle();
    expect(screen.getByText('40% 받는 중…')).toBeTruthy();
    expect(screen.queryByText('지금 업데이트')).toBeNull();

    // 예전에는 단계가 바뀔 때마다 2.5초 뒤 다시 확인해서 '받는 중'이 지워졌다
    await advance(3000);
    await act(async () => {
      window.dispatchEvent(new Event('voca:check-update'));
    });
    await settle();
    expect(screen.getByText('40% 받는 중…')).toBeTruthy();
    expect(screen.queryByText('지금 업데이트')).toBeNull();

    await act(async () => {
      finish();
    });
    await settle();
    expect(screen.getByText('설치 화면 다시 열기')).toBeTruthy();
    await advance(3000);
    expect(screen.getByText('설치 화면 다시 열기')).toBeTruthy();
  });

  it('끄지 않고 오래 쓰다가 화면으로 돌아오면(30분 뒤) 다시 확인한다', async () => {
    api.checkForUpdate.mockResolvedValue(null);
    render(<UpdateSheet />);
    await advance(2500);
    expect(api.checkForUpdate).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('새 버전이 나왔어요')).toBeNull();

    // 10분 뒤에 돌아오면 다시 묻지 않는다
    await advance(10 * 60 * 1000);
    await comeBack();
    expect(api.checkForUpdate).toHaveBeenCalledTimes(1);

    // 그사이 새 버전이 올라왔고, 31분이 지나 돌아왔다
    api.checkForUpdate.mockResolvedValue(NEW);
    await advance(21 * 60 * 1000);
    await comeBack();
    expect(api.checkForUpdate).toHaveBeenCalledTimes(2);
    expect(screen.getByText('새 버전이 나왔어요')).toBeTruthy();
  });

  it("'나중에'로 닫으면 사라지고, '새 버전 확인'을 누르면 처음 단계로 다시 뜬다", async () => {
    api.checkForUpdate.mockResolvedValue(NEW);
    api.downloadAndInstall.mockResolvedValue(undefined);
    render(<UpdateSheet />);
    await advance(2500);
    fireEvent.click(screen.getByText('지금 업데이트'));
    await settle();
    expect(screen.getByText('설치 화면 다시 열기')).toBeTruthy();
    fireEvent.click(screen.getByText('나중에'));
    expect(screen.queryByText('새 버전이 나왔어요')).toBeNull();
    await act(async () => {
      window.dispatchEvent(new Event('voca:check-update'));
    });
    await settle();
    expect(screen.getByText('지금 업데이트')).toBeTruthy();
  });

  it("최신이면 '새 버전 확인'에 알림 글만 뜬다", async () => {
    api.checkForUpdate.mockResolvedValue(null);
    render(<UpdateSheet />);
    await advance(2500);
    await act(async () => {
      window.dispatchEvent(new Event('voca:check-update'));
    });
    await settle();
    expect(screen.getByText('지금이 최신 버전이에요.')).toBeTruthy();
    await advance(2500);
    expect(screen.queryByText('지금이 최신 버전이에요.')).toBeNull();
  });
});
