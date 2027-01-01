import { useEffect, useRef, useState } from 'react';
import { applyWebUpdate, canInstall, checkForUpdate, checkWebUpdate, downloadAndInstall, isNativeApp, openInstallSettings, type UpdateInfo } from '../lib/appUpdate';
import Icon from './Icon';

type Step = 'idle' | 'permission' | 'downloading' | 'installing' | 'error';

/** 앱을 끄지 않고 오래 쓰면 '켤 때'가 오지 않는다 → 화면이 다시 보일 때도 이만큼 지났으면 확인한다 */
const RECHECK_MS = 30 * 60 * 1000;

/**
 * 새 버전 안내 시트. 설치형 앱(APK)과 웹앱(크롬으로 설치한 PWA) 둘 다에서 뜬다.
 * - 앱을 열 때, 화면이 다시 보일 때(30분에 한 번), 설정의 '새 버전 확인'(voca:check-update 이벤트)에서 확인한다.
 * - 설치형: '지금 업데이트' → (처음이면 '이 출처 허용' 설정) → 내려받기 진행률 → 안드로이드 설치 화면. 설치 버튼은 사용자가 한 번 누른다.
 * - 웹앱: '지금 업데이트' → 서비스 워커가 새 파일을 받으면 화면을 다시 연다(lib/appUpdate.ts 의 applyWebUpdate).
 */
export default function UpdateSheet() {
  const [info, setInfo] = useState<UpdateInfo | null>(null);
  const [step, setStep] = useState<Step>('idle');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const web = !isNativeApp();
  const lastCheck = useRef(0);
  const stepRef = useRef(step);
  stepRef.current = step;

  const check = async (manual: boolean) => {
    lastCheck.current = Date.now();
    try {
      const u = web ? await checkWebUpdate() : await checkForUpdate();
      if (u) {
        setInfo(u);
        // 받는 중 · 설치 화면을 연 뒤에는 단계를 되돌리지 않는다(예전에는 단계가 바뀔 때마다 다시 확인해서 '받는 중'이 처음으로 돌아갔다)
        setStep((s) => (s === 'error' ? 'idle' : s));
      } else if (manual) {
        setToast('지금이 최신 버전이에요.');
        window.setTimeout(() => setToast(null), 2400);
      }
    } catch (e) {
      if (manual) {
        setToast(e instanceof Error ? e.message : '확인하지 못했어요. 연결을 확인해 주세요.');
        window.setTimeout(() => setToast(null), 2600);
      }
    }
  };

  const start = async () => {
    if (!info) return;
    try {
      if (web) {
        setStep('downloading');
        setPercent(-1);
        await applyWebUpdate();
        return;
      }
      if (!(await canInstall())) {
        setStep('permission');
        await openInstallSettings();
        return;
      }
      setStep('downloading');
      setPercent(0);
      await downloadAndInstall(info.url, (p) => setPercent(Math.max(0, p)));
      setStep('installing');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStep('error');
    }
  };

  const startRef = useRef(start);
  startRef.current = start;

  useEffect(() => {
    // 개발 서버 · 테스트에는 배포된 버전 파일이 없다
    if (web && import.meta.env.DEV) return;
    const t = window.setTimeout(() => void check(false), 2500);
    const onManual = () => void check(true);
    window.addEventListener('voca:check-update', onManual);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      // 설정에서 '이 출처 허용'을 켜고 돌아오면 이어서 진행
      if (stepRef.current === 'permission') void startRef.current();
      else if (stepRef.current === 'idle' && Date.now() - lastCheck.current > RECHECK_MS) void check(false);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('voca:check-update', onManual);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 닫으면 처음 단계로 — 다음에 다시 뜰 때 '설치 화면 다시 열기'가 남아 있지 않게 */
  const close = () => {
    setInfo(null);
    setStep('idle');
  };

  if (toast) return <div className="toast">{toast}</div>;
  if (!info) return null;

  return (
    <div className="modal-dim update-dim" onClick={() => step !== 'downloading' && close()}>
      <div className="update-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="update-icon">
          <Icon name="gift" size={30} />
        </div>
        <h3>새 버전이 나왔어요</h3>
        <p className="update-ver">
          {__APP_VERSION__} → <b>{info.version}</b>
        </p>
        {info.notes && <pre className="update-notes">{info.notes.slice(0, 400)}</pre>}

        {step === 'permission' && <p className="update-msg">설정에서 준영보카의 &apos;이 출처 허용&apos;을 켠 뒤 돌아오면 바로 이어서 받아요.</p>}
        {step === 'downloading' && (
          <div className="update-progress">
            <div className="update-bar">
              <div style={{ width: `${Math.max(0, percent)}%` }} />
            </div>
            <span>{percent >= 0 ? `${percent}% 받는 중…` : '받는 중…'}</span>
          </div>
        )}
        {step === 'installing' && !web && <p className="update-msg">설치 화면이 열렸어요. &apos;설치&apos;를 누르면 새 버전으로 바뀌어요.</p>}
        {step === 'error' && <p className="update-msg error">실패했어요: {error}</p>}

        <div className="update-actions">
          {step !== 'downloading' && (
            <button className="btn gray big" onClick={close}>
              나중에
            </button>
          )}
          {(step === 'idle' || step === 'error' || step === 'permission') && (
            <button className="btn primary big" onClick={() => void start()}>
              {step === 'error' ? '다시 시도' : '지금 업데이트'}
            </button>
          )}
          {step === 'installing' && (
            <button className="btn primary big" onClick={() => void start()}>
              설치 화면 다시 열기
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
