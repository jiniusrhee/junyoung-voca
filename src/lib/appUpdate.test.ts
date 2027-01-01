import { describe, expect, it } from 'vitest';
import { newerWebVersion, versionCodeOf } from './appUpdate';

describe('버전 코드', () => {
  it('major×10000 + minor×100 + patch', () => {
    expect(versionCodeOf('0.3.31')).toBe(331);
    expect(versionCodeOf('1.2.3')).toBe(10203);
    expect(versionCodeOf('0.10.0')).toBe(1000);
  });
});

describe('웹앱의 새 버전(version.json)', () => {
  it('배포된 버전이 더 높을 때만 새 버전으로 본다', () => {
    expect(newerWebVersion({ version: '0.3.32' }, '0.3.31')).toBe('0.3.32');
    expect(newerWebVersion({ version: '0.10.0' }, '0.9.12')).toBe('0.10.0');
    expect(newerWebVersion({ version: '0.3.31' }, '0.3.31')).toBeNull();
  });

  it('배포가 덜 퍼져 옛 버전이 보여도 되돌리지 않는다', () => {
    expect(newerWebVersion({ version: '0.3.30' }, '0.3.31')).toBeNull();
  });

  it('버전 파일이 아닌 것은 무시한다', () => {
    expect(newerWebVersion(null, '0.3.31')).toBeNull();
    expect(newerWebVersion('0.3.32', '0.3.31')).toBeNull();
    expect(newerWebVersion({}, '0.3.31')).toBeNull();
    expect(newerWebVersion({ version: 332 }, '0.3.31')).toBeNull();
    expect(newerWebVersion({ version: 'latest' }, '0.3.31')).toBeNull();
  });
});
