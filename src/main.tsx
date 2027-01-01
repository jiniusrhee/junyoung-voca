import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/fonts.css';
import './styles.css';
import './styles/quiz.css';
import './styles/home.css';
import './styles/all.css';
import './styles/stats.css';
import './styles/vocabtab.css';
import './styles/vocabgold.css';
import './styles/settings.css';
import './styles/update.css';
import './styles/lists.css';
import './styles/pages.css';
import './styles/transition.css';
import './styles/startpop.css';
import './styles/goalpop.css';
import './styles/subhead.css';
import './styles/modeset.css';
import './styles/dict.css';
import './styles/worddetail.css';
import './styles/wordpop.css';
import './styles/engdict.css';
import './styles/gdict.css';
import './styles/grammar.css';
import './styles/listening.css';
import './styles/expr.css';
import './styles/exprmap.css';
import './styles/talk.css';
import './styles/streakpop.css';
import './styles/streakpop-anim.css';
import './styles/streak.css';
import './styles/radiodlg.css';
import { installNativeBack } from './lib/nativeBack';
import { reassertBars, setStatusBar } from './lib/statusBar';
import { checkStudyDay } from './lib/studyDay';

// 안드로이드 앱: 상태바를 WebView 위에 겹치지 않게, 어두운 배경
import('@capacitor/core').then(({ Capacitor }) => {
  if (!Capacitor.isNativePlatform()) return;
  void import('@capacitor/status-bar').then(({ StatusBar }) => {
    void StatusBar.setOverlaysWebView({ overlay: false });
    setStatusBar('#121212', true);
  });
  // 스플래시가 걷히며 막대 색이 테마 값으로 되돌아가므로 켠 직후 몇 번, 그리고 앱으로 돌아올 때마다 다시 칠한다
  for (const ms of [300, 900, 2000, 4000]) window.setTimeout(reassertBars, ms);
  void import('@capacitor/app').then(
    ({ App }) =>
      void App.addListener('resume', () => {
        reassertBars();
        checkStudyDay();
      }),
  );
});

void installNativeBack();

// 개발 서버에서만: `localStorage.fakeSpeech = '1'` 이면 마이크 대신 가짜 음성 엔진을 쓴다 (기기에서 핸즈프리 흐름을 소리 없이 점검 — lib/fakeSpeech.ts)
if (import.meta.env.DEV && typeof localStorage !== 'undefined' && localStorage.getItem('fakeSpeech') === '1') {
  void import('./lib/fakeSpeech').then(({ createFakeEngine }) => {
    (window as unknown as { __fakeSpeech?: unknown }).__fakeSpeech = createFakeEngine();
  });
}

createRoot(document.getElementById('root')!).render(<App />);
