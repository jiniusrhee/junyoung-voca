import { BellGlyph, MenuGlyph } from '../components/HeadGlyphs';
import { useLiveQuery } from 'dexie-react-hooks';
import { GRAMMAR_BOOKMARKS, getFolders } from '../lib/folders';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HPencil } from '../components/HomeIcons';
import { RIBBON_TROPHY, ROW_ART } from '../components/allRowArt';
import Icon, { type IconName } from '../components/Icon';
import ModeStart from '../components/ModeStart';
import { db } from '../db';
import { modeToday, modeSolved } from '../lib/modeStudy';
import { useSettings } from '../lib/settings';
import { getTalkProgress } from '../lib/talk';
import { studyDateOf } from '../lib/time';
import type { StudyMode } from '../types';

type Chip = 'vocab' | 'grammar' | 'expr' | 'talk' | 'listening';
const CHIPS: [Chip, string][] = [
  ['vocab', '어휘'],
  ['grammar', '문법'],
  ['expr', '표현'],
  ['talk', '실전 회화'],
  ['listening', '리스닝'],
];

/** 말해보카 '전체 학습' 탭 */
export default function AllLearning() {
  const nav = useNavigate();
  const settings = useSettings();
  const [params, setParams] = useSearchParams();
  const chip = (params.get('mode') as Chip) || 'vocab';
  const [start, setStart] = useState<StudyMode | null>(null);
  const counts = useLiveQuery(
    async () => ({
      fav: await db.favorites.count(),
      wrongs: await db.reviews.filter((r) => (r.wrongs?.length ?? 0) > 0 && !r.studyMode).count(),
      learned: await db.cards.count(),
      wordbook: await db.kv.get('wordbook').then((r) => ((r?.value as string[] | undefined) ?? []).length),
      gLearned: await db.mcards.where('mode').equals('grammar').count(),
      gMarks: (await getFolders(GRAMMAR_BOOKMARKS)).length,
      lLearned: await db.mcards.where('mode').equals('listening').count(),
      lMarks: await db.bookmarks.where('mode').equals('listening').count(),
      vToday: (await db.daily.get(studyDateOf()))?.total ?? 0,
      gToday: modeSolved(await modeToday('grammar')),
      lToday: (await modeToday('listening')).total,
      eLearned: await db.mcards.where('mode').equals('expr').count(),
      eToday: modeSolved(await modeToday('expr')),
      tToday: (await modeToday('talk')).total,
      course: settings?.exprCourse ? (await db.ecourses.get(settings.exprCourse))?.title : (await db.ecourses.orderBy('order').first())?.title,
      story: await lastStory(),
      saved: await db.kv.get('myExpressions').then((r) => ((r?.value as unknown[] | undefined) ?? []).length),
    }),
    [settings?.exprCourse],
  );
  if (!settings) return null;

  return (
    <div className="screen all-learning">
      <header className="home-head">
        <button className="head-menu" onClick={() => nav('/settings')} aria-label="설정 메뉴">
          <MenuGlyph />
          <span>{settings.nickname}</span>
        </button>
        <button className="head-bell" onClick={() => nav('/inbox')} aria-label="알림함">
          <BellGlyph />
        </button>
      </header>

      <h2 className="al-title">학습 모드</h2>
      <div className="al-chips">
        {CHIPS.map(([k, l]) => (
          <button key={k} className={`al-chip ${chip === k ? 'active' : ''}`} onClick={() => setParams({ mode: k }, { replace: true })}>
            {l}
          </button>
        ))}
      </div>

      {chip === 'vocab' && (
        <>
          <ModeCard color="voca" title="어휘 학습" sub={<>하루 목표 <strong className="mc-num">{settings.dailyGoal}</strong> <span className="mc-unit">개</span> <span className="mc-pen"><HPencil /></span></>} done={(counts?.vToday ?? 0) >= settings.dailyGoal} onPlay={() => ((counts?.vToday ?? 0) >= settings.dailyGoal ? setStart('vocab') : nav('/quiz'))} />
          <ul className="al-list">
            <Row to="/favorites" icon="heartFill" tint="pink" label="내가 좋아하는 문장" />
            <Row to="/wrongs" icon="xcircle" tint="plain" label="내가 좋아하는 오답노트" />
            <Row to="/words" icon="hourglass" tint="teal" label="내가 학습한 어휘" />
            <Row to="/wordbook" icon="bookmark" tint="blue" label="내 단어장" />
          </ul>
        </>
      )}
      {chip === 'grammar' && (
        <>
          <ModeCard color="grammar" title="문법 학습" sub={<>하루 목표 <strong className="mc-num">{settings.grammarGoal}</strong> <span className="mc-unit">개</span> <span className="mc-pen"><HPencil /></span></>} done={(counts?.gToday ?? 0) >= settings.grammarGoal} onPlay={() => setStart('grammar')} />
          <ul className="al-list">
            <Row to="/learned/grammar" icon="hourglass" tint="teal" label="내가 학습한 문법" />
            <Row to="/bookmarks/grammar" icon="bookmark" tint="blue" label="북마크" />
          </ul>
        </>
      )}
      {chip === 'expr' && (
        <>
          <ModeCard
            color="expr"
            title="표현 학습"
            beta
            sub={
              <>
                학습 코스 <i className="sep">|</i> {counts?.course ?? '코스 선택'} <span className="mc-pen"><HPencil /></span>
              </>
            }
            done={(counts?.eToday ?? 0) >= settings.exprGoal}
            onPlay={() => nav('/expr')}
          />
          <ul className="al-list">
            <Row to="/learned/expr" icon="hourglass" tint="teal" label="내가 학습한 표현" count={counts?.eLearned} />
          </ul>
        </>
      )}
      {chip === 'talk' && (
        <>
          <ModeCard
            color="talk"
            title="실전 회화 학습"
            beta
            sub={
              <>
                스토리 <i className="sep">|</i> {counts?.story ?? '스토리 선택'}
              </>
            }
            done={(counts?.tToday ?? 0) >= settings.talkGoal}
            onPlay={() => nav('/talk')}
          />
          <ul className="al-list">
            <Row to="/talk/recent" icon="hourglass" tint="teal" label="최근 학습한 에피소드" />
            <Row to="/talk/saved" icon="bookmark" tint="blue" label="내가 추가한 표현" count={counts?.saved} />
          </ul>
        </>
      )}
      {chip === 'listening' && (
        <>
          <ModeCard
            color="listen"
            title="리스닝 학습"
            sub={
              <>
                하루 목표 <strong className="mc-num">{settings.listeningGoal}</strong> <span className="mc-unit">개</span> <span className="mc-pen"><HPencil /></span> <i className="sep">|</i> {settings.listeningSpeed === 'slow' ? '듣기 평가 속도' : '실전 속도'} <span className="mc-pen"><HPencil /></span>
              </>
            }
            done={(counts?.lToday ?? 0) >= settings.listeningGoal}
            onPlay={() => setStart('listening')}
          />
          <ul className="al-list">
            <Row to="/learned/listening" icon="hourglass" tint="teal" label="내가 학습한 문장" count={counts?.lLearned} />
            <Row to="/bookmarks/listening" icon="bookmark" tint="blue" label="북마크" count={counts?.lMarks} />
          </ul>
        </>
      )}

      <div className="al-sep" />
      <h2 className="al-title">사전</h2>
      <ul className="al-list">
        <Row to="/dict" icon="search" tint="blue" label="단어 사전" />
        <Row to="/grammar-dict" icon="search" tint="salmon" label="문법 사전" />
      </ul>

      <h2 className="al-title al-etc">기타</h2>
      <ul className="al-list">
        <Row to="/pairs" icon="mic" tint="purple" label="발음 구분 연습" />
        <Row to="/guide" icon="note" tint="pink" label="사용 설명서" />
      </ul>
      {start && <ModeStart mode={start} onClose={() => setStart(null)} />}
    </div>
  );
}

async function lastStory(): Promise<string | undefined> {
  const prog = await getTalkProgress();
  const stories = await db.tstories.orderBy('order').toArray();
  let best: { t: number; title: string } | null = null;
  for (const st of stories) {
    const t = Math.max(0, ...st.episodes.map((e) => prog[e.id]?.ts ?? 0));
    if (t > 0 && (!best || t > best.t)) best = { t, title: st.title };
  }
  return best?.title ?? stories[0]?.title;
}

function ModeCard({ color, title, sub, beta, done, onPlay }: { color: string; title: string; sub: React.ReactNode; beta?: boolean; done?: boolean; onPlay: () => void }) {
  return (
    <button className={`mode-card ${color}`} onClick={onPlay}>
      {done && <Ribbon />}
      <span className="mode-card-text">
        <b>
          {title} {beta && <sup>beta</sup>}
        </b>
        <span>{sub}</span>
      </span>
      <span className="mode-card-play">
        {/* 실측(2026-12-12, u7_al_0, 기기 px): 53 x 62, 모서리 반지름 7.6 */}
        <svg width="17.667" height="20.667" viewBox="0 0 53 62" aria-hidden="true">
          <path d="M7.7 8V54.3L45.3 31.15Z" fill="#fff" stroke="#fff" strokeWidth="15.2" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}

/** 실제 캡처에서 딴 그림이 있는 아이콘(allRowArt.ts). 없으면 예전 Icon 을 쓴다 */
const ROW_ART_OF: Partial<Record<IconName, Record<string, string>>> = {
  heartFill: { pink: 'heart' },
  xcircle: { plain: 'note' },
  hourglass: { teal: 'hourglass' },
  bookmark: { blue: 'bookmark' },
  search: { blue: 'searchBlue', salmon: 'searchPink' },
  mic: { purple: 'mic' },
  note: { pink: 'envelope' },
};

function Row({ to, icon, label, tint, count }: { to: string; icon: IconName; label: string; tint: string; count?: number }) {
  const art = ROW_ART[ROW_ART_OF[icon]?.[tint] ?? ''];
  return (
    <li>
      <Link to={to} className="al-row">
        <span className={`al-icon ${tint}`}>
          {art ? (
            /* 칸 크기(100 x 100 기기 px)의 svg 안에 그림을 제자리(ox · oy)로 옮겨 그린다 */
            <svg width="33.333" height="33.333" viewBox="0 0 100 100" aria-hidden="true">
              <g transform={`translate(${art.ox ?? 0} ${art.oy ?? 0})`}>
                {art.layers.map(([fill, d]) => (
                  <path key={fill} fillRule="evenodd" d={d} fill={fill} />
                ))}
              </g>
            </svg>
          ) : (
            <Icon name={icon} size={20} />
          )}
        </span>
        <span className="al-label">{label}</span>
        {count != null && count > 0 && <span className="al-count">{count}</span>}
        <RowChev />
      </Link>
    </li>
  );
}

/** 줄 끝의 꺾쇠 — 실측(u7_al_0, 기기 px): 굵기 5 · 둥근 끝 · 팔 45도, 상자 20 x 34 */
function RowChev() {
  return (
    <svg className="al-chev" width="6.667" height="11.333" viewBox="0 0 20 34" aria-hidden="true">
      <polyline points="2.7 2.6 17 17 2.7 31.4" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 하루 목표 달성 트로피 리본 (32 x 40, 아래 가운데 홈 4.3px). 트로피는 allRowArt.ts 의 RIBBON_TROPHY(기기 px 좌표) */
function Ribbon() {
  const t = RIBBON_TROPHY;
  return (
    <svg className="mode-card-ribbon" width="32" height="42" viewBox="0 0 32 42" aria-hidden="true">
      <defs>
        <filter id="al-ribbon-shadow" x="-20%" y="-10%" width="140%" height="130%">
          <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#000" floodOpacity="0.22" />
        </filter>
      </defs>
      <path d="M1.200 0H30.800Q32 0 32 1.200V38.500Q32 40 30.700 40H29.800L16.500 35.800Q16 35.600 15.500 35.800L2.200 40H1.300Q0 40 0 38.500V1.200Q0 0 1.200 0Z" fill="#dfba4a" filter="url(#al-ribbon-shadow)" />
      <g transform={`scale(0.33333) translate(${t.ox ?? 0} ${t.oy ?? 0})`}>
        {t.layers.map(([fill, d]) => (
          <path key={fill} fillRule="evenodd" d={d} fill={fill} />
        ))}
      </g>
    </svg>
  );
}
