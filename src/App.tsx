import { useEffect, useRef, type ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useParams, type Location } from 'react-router-dom';
import BottomNav from './components/BottomNav';
import PageHost from './components/PageHost';
import StreakPopup from './components/StreakPopup';
import UpdateSheet from './components/UpdateSheet';
import { syncContent } from './lib/content';
import { useSettings } from './lib/settings';
import { applySoundSettings } from './lib/sfx';
import StudyReminder from './components/StudyReminder';
import { setNavBarColor } from './lib/statusBar';
import { useApplyTheme } from './lib/theme';
import { isRoot, isStudy } from './lib/pageTransition';
import { ScreenActive, StudyBelow } from './lib/screenActive';
import { cancelListening, stopSpeaking } from './lib/speech';
import AllLearning from './pages/AllLearning';
import ExprHome, { ExprCourses, ExprDict, ExprNotebook } from './pages/ExprHome';
import ExprQuiz from './pages/ExprQuiz';
import TalkHome, { TalkLevel, TalkRecent, TalkSaved } from './pages/TalkHome';
import TalkPlay from './pages/TalkPlay';
import GrammarDict, { GrammarLesson } from './pages/GrammarDict';
import GrammarQuiz from './pages/GrammarQuiz';
import Guide from './pages/Guide';
import LearnedList from './pages/LearnedList';
import LearnedMenu, { LearnedWords } from './pages/Learned';
import ModeNotebook, { ModeLearnedMenu } from './pages/ModeNotebook';
import GBookmarks, { GBookmarkDetail } from './pages/GBookmarks';
import ListeningQuiz from './pages/ListeningQuiz';
import Pairs, { PairQuiz } from './pages/Pairs';
import Wordbook, { WordbookDetail } from './pages/Wordbook';
import Dictionary from './pages/Dictionary';
import EngDict from './pages/EngDict';
import Favorites from './pages/Favorites';
import Home from './pages/Home';
import Quiz from './pages/Quiz';
import ModeSettings from './pages/ModeSettings';
import Settings from './pages/Settings';
import Stats from './pages/Stats';
import Streak from './pages/Streak';
import Welcome from './pages/Welcome';
import Measure from './pages/Measure';
import Inbox from './pages/Inbox';
import WordDetail from './pages/WordDetail';
import Words from './pages/Words';
import WrongNotes from './pages/WrongNotes';

const TABS = ['/', '/stats', '/all'];

function ExprDictRoute() {
  const { key } = useParams();
  return <ExprDict keyParam={key} />;
}

/**
 * 학습 화면을 숨긴 채로 남겨 두는 상자 (lib/screenActive.ts).
 * 숨을 때 읽기 · 한 번 듣기를 멈춘다 — 화면이 사라질 때 하던 일이다(핸즈프리는 화면이 스스로 막는다).
 */
function StudyKeep({ active, children }: { active: boolean; children: ReactNode }) {
  useEffect(() => {
    if (active) return;
    stopSpeaking();
    cancelListening();
  }, [active]);
  return (
    <ScreenActive.Provider value={active}>
      <div className="study-keep" style={{ display: active ? 'contents' : 'none' }}>
        {children}
      </div>
    </ScreenActive.Provider>
  );
}

/**
 * 지금 남겨 둔 학습 화면: 학습 화면이 지금 화면이거나, 그 위에 하위 화면이 쌓여 있으면 그 학습 화면의 자리.
 * 기록(history)의 자리 idx 로 판단한다 — 하위 화면에서 학습 화면보다 아래로 돌아가거나 뿌리 화면(탭)으로 가면 버린다.
 */
function useKeptStudy(loc: Location): { loc: Location; id: number } | null {
  const kept = useRef<{ loc: Location; idx: number; id: number } | null>(null);
  const seq = useRef(0);
  const prevPath = useRef(loc.pathname);
  const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
  if (isStudy(loc.pathname)) {
    const returning = kept.current?.loc.key === loc.key;
    // 학습 화면끼리의 이동(회화의 다음 에피소드 등)은 지금처럼 같은 화면이 이어 받는다
    if (!kept.current || (!returning && !isStudy(prevPath.current))) seq.current += 1;
    kept.current = { loc, idx, id: seq.current };
  } else if (kept.current && (isRoot(loc.pathname) || idx <= kept.current.idx)) {
    kept.current = null;
  }
  prevPath.current = loc.pathname;
  return kept.current;
}

function Shell() {
  const settings = useSettings();
  const loc = useLocation();
  const kept = useKeptStudy(loc);
  const studyNow = isStudy(loc.pathname);
  useApplyTheme(settings?.theme);
  useEffect(() => {
    if (settings) applySoundSettings(settings);
  }, [settings]);
  // 내비게이션 바(화면 맨 아래 제스처 막대 자리) 색: 하단 탭이 있는 화면은 탭 배경, 없으면 화면 배경. 어휘 퀴즈는 자판·패널 색으로 직접 맞춘다
  useEffect(() => {
    // 학습 화면들은 자판 · 패널 · 장면 색에 맞춰 직접 칠한다. 여기서 건드리면 설정이 저장될 때마다(레벨 · 입력 방식 등) 기본색으로 덮어쓴다
    const ownsBar = /^\/(quiz|test|grammar|listening|expr\/quiz)$/.test(loc.pathname) || /^\/talk\/[^/]+\/[^/]+$/.test(loc.pathname);
    if (!settings || ownsBar) return;
    const dark = document.documentElement.dataset.theme === 'dark';
    const tabs = TABS.includes(loc.pathname) && !(loc.pathname === '/' && settings.level == null);
    // 사전은 아래 검색 줄(#27292b)이 화면 끝까지 이어진다. 표현 코스 지도는 테마와 상관없이 어두운 바탕(#191a1d)이다
    setNavBarColor(loc.pathname === '/expr' ? '#191a1d' : tabs ? (dark ? '#202122' : '#ffffff') : dark ? (loc.pathname === '/dict' ? '#27292b' : '#121212') : '#f4f5f9');
  }, [loc.pathname, settings]);
  if (!settings) return <div className="screen center muted">불러오는 중…</div>;
  const needsOnboarding = settings.level == null;
  const showNav = TABS.includes(loc.pathname) && !(loc.pathname === '/' && needsOnboarding);
  const routes = (
    <>
      <Route path="/" element={needsOnboarding ? <Navigate to="/welcome" replace /> : <Home />} />
      <Route path="/welcome" element={<Welcome />} />
      <Route path="/test" element={<Quiz mode="test" />} />
      <Route path="/measure" element={<Measure />} />
      <Route path="/inbox" element={<Inbox />} />
      <Route path="/quiz" element={needsOnboarding ? <Navigate to="/welcome" replace /> : <Quiz mode="study" />} />
      <Route path="/stats" element={<Stats />} />
      <Route path="/streak" element={<Streak />} />
      <Route path="/all" element={<AllLearning />} />
      <Route path="/grammar" element={<GrammarQuiz />} />
      <Route path="/listening" element={<ListeningQuiz />} />
      <Route path="/grammar-dict" element={<GrammarDict />} />
      <Route path="/grammar-dict/:id" element={<GrammarLesson />} />
      <Route path="/expr" element={<ExprHome />} />
      <Route path="/expr/courses" element={<ExprCourses />} />
      <Route path="/expr/notebook" element={<ExprNotebook />} />
      <Route path="/expr/quiz" element={<ExprQuiz />} />
      <Route path="/expr-dict" element={<ExprDictRoute />} />
      <Route path="/expr-dict/:key" element={<ExprDictRoute />} />
      <Route path="/talk" element={<TalkHome />} />
      <Route path="/talk/level" element={<TalkLevel />} />
      <Route path="/talk/recent" element={<TalkRecent />} />
      <Route path="/talk/saved" element={<TalkSaved />} />
      <Route path="/talk/:story/:ep" element={<TalkPlay />} />
      <Route path="/pairs" element={<Pairs />} />
      <Route path="/pairs/:stage/:mode" element={<PairQuiz />} />
      <Route path="/learned/:mode/:kind" element={<ModeNotebook />} />
      <Route path="/learned/:mode" element={<ModeLearnedMenu />} />
      <Route path="/bookmarks/grammar" element={<GBookmarks />} />
      <Route path="/bookmarks/grammar/:id" element={<GBookmarkDetail />} />
      <Route path="/bookmarks/:mode" element={<LearnedList kind="bookmarks" />} />
      <Route path="/wordbook" element={<Wordbook />} />
      <Route path="/wordbook/:id" element={<WordbookDetail />} />
      <Route path="/guide" element={<Guide />} />
      <Route path="/dict" element={<Dictionary />} />
      <Route path="/eng-dict/:word" element={<EngDict />} />
      <Route path="/words" element={<LearnedMenu />} />
      <Route path="/words/all" element={<Words />} />
      <Route path="/learned-words/:kind" element={<LearnedWords />} />
      <Route path="/words/:id" element={<WordDetail />} />
      <Route path="/favorites" element={<Favorites />} />
      <Route path="/wrongs" element={<WrongNotes />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/settings/mode/:mode" element={<ModeSettings />} />
      <Route path="/settings/:section" element={<Settings />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </>
  );
  return (
    <div className={`app ${showNav ? 'with-nav' : ''}`}>
      <StudyReminder />
      <PageHost>
        {!studyNow && (
          <StudyBelow.Provider value={kept ? kept.loc.pathname : null}>
            <Routes>{routes}</Routes>
          </StudyBelow.Provider>
        )}
        {kept && (
          <StudyKeep key={kept.id} active={studyNow}>
            <Routes location={kept.loc}>{routes}</Routes>
          </StudyKeep>
        )}
      </PageHost>
      {showNav && <BottomNav />}
      {!needsOnboarding && <StreakPopup />}
      {!needsOnboarding && <UpdateSheet />}
    </div>
  );
}

export default function App() {
  useEffect(() => {
    syncContent().catch((e) => console.warn('단어 데이터 동기화 실패', e));
  }, []);
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}
