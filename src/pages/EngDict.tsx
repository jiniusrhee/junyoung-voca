import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { PUSH_MS } from '../lib/pageTransition';
import { useScreenActive } from '../lib/screenActive';
import { hasWebPane, hideWebPane, loadWebPane, onWebPaneState, showWebPane } from '../lib/webPane';

type SourceKey = 'oxford' | 'collins' | 'free';
interface Source {
  key: SourceKey;
  name: string;
  url: (word: string) => string;
  /** iframe 에 넣을 수 있는 사이트인가 (X-Frame-Options 를 보내지 않는다 — 2026-12-25 확인) */
  framable: boolean;
  /** 칩의 그림(우리 그림: 색 네모 위의 책)의 바탕색 */
  color: string;
}

const ENG_SOURCES: Source[] = [
  {
    key: 'oxford',
    name: "Oxford Learner's",
    // 검색 주소는 그 낱말의 뜻 화면으로 바로 넘어간다 (띄어쓰기가 든 표현도 찾아 준다)
    url: (w) => `https://www.oxfordlearnersdictionaries.com/search/english/?q=${encodeURIComponent(w)}`,
    framable: false,
    color: '#26467a',
  },
  {
    key: 'collins',
    name: 'Collins',
    url: (w) => `https://www.collinsdictionary.com/dictionary/english/${encodeURIComponent(w.toLowerCase().replace(/\s+/g, '-'))}`,
    framable: false,
    color: '#c4303b',
  },
  { key: 'free', name: 'Free Dictionary', url: (w) => `https://www.thefreedictionary.com/${encodeURIComponent(w)}`, framable: true, color: '#5b9fc9' },
];

/** 칩의 그림: 색 네모 위의 펼친 책 (사이트의 로고는 쓰지 않는다) */
function SourceIcon({ color }: { color: string }) {
  return (
    <svg className="ed2-ic" width="18.667" height="18.667" viewBox="0 0 56 56" aria-hidden="true">
      <rect width="56" height="56" rx="11" fill={color} />
      <path d="M28 18.5c-4.6-3-10.2-3.6-15.5-2.4v22.8c5.3-1.2 10.9-.6 15.5 2.4 4.6-3 10.2-3.6 15.5-2.4V16.1c-5.3-1.2-10.9-.6-15.5 2.4z" fill="#fff" />
      <path d="M28 18.5v22.8" stroke={color} strokeWidth="2.6" />
    </svg>
  );
}

/** 획마다의 진하기: 가장 밝은 획에서 시계 반대 방향으로 (r25_6 의 획 가운데 파랑 값 224 · 164 · 118 · 82 · 54 · 30 · 94 · 167 을 바탕 18 ~ 224 로 나눈 것) */
const SPIN_ALPHA = [1, 0.709, 0.485, 0.311, 0.175, 0.058, 0.369, 0.723];

/** 불러오는 동안 고른 칩의 그림 자리에서 도는 표시 (r25_6: 획 여덟 · 가운데에서 9.6 ~ 23.8(둥근 끝까지, 덮임으로 잰 값) · 굵기 5.94/1080 · 가장 밝은 획 #7d6be0) */
function Spinner() {
  return (
    <svg className="ed2-ic ed2-spin" width="18.667" height="18.667" viewBox="0 0 56 56" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M28 7.2v8.2" stroke="#7d6be0" strokeWidth="6" strokeLinecap="round" opacity={SPIN_ALPHA[i]} transform={`rotate(${i * -45} 28 28)`} />
      ))}
    </svg>
  );
}

/**
 * 영영사전 (말해보카 1.2.445 실측 2026-12-25, r25_6 · r25_6c): 머리줄 '< 영영사전', 그 아래 사전 칩 줄(옆으로 밀림), 그 아래를 사전 사이트가 채운다.
 * 앱에서는 사이트를 따로 띄운 WebView 판(lib/webPane.ts)으로 보여 준다 — 옥스퍼드 · 콜린스는 iframe 에 넣을 수 없다.
 * 웹(PWA · 헤드리스)에서는 넣을 수 있는 사이트만 iframe 으로, 나머지는 '새 창에서 열기' 단추로 대신한다.
 */
export default function EngDict() {
  const nav = useNavigate();
  const { word = '' } = useParams();
  const active = useScreenActive();
  const [src, setSrc] = useState<SourceKey>('oxford');
  const [loading, setLoading] = useState(false);
  const rowRef = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  const native = hasWebPane();
  const source = ENG_SOURCES.find((s) => s.key === src) ?? ENG_SOURCES[0];
  const url = source.url(word);
  const urlRef = useRef(url);
  urlRef.current = url;

  useEffect(() => onWebPaneState(setLoading), []);
  // 판은 화면이 다 밀려 들어온 뒤에 띄우고(그 전에 띄우면 밀려 들어오는 화면을 가린다), 화면이 숨거나 사라지면 치운다
  useEffect(() => {
    if (!native || !active) return;
    const t = window.setTimeout(() => {
      const top = rowRef.current?.getBoundingClientRect().bottom ?? 0;
      shown.current = true;
      setLoading(true);
      void showWebPane(urlRef.current, top);
    }, PUSH_MS + 30);
    return () => {
      window.clearTimeout(t);
      shown.current = false;
      setLoading(false);
      void hideWebPane();
    };
  }, [native, active]);
  useEffect(() => {
    if (!native) setLoading(source.framable);
    else if (shown.current) {
      setLoading(true);
      void loadWebPane(url);
    }
  }, [url, native, source.framable]);

  return (
    <div className="vs-page ed2">
      <header className="vs-head">
        <button className="vs-back" onClick={() => nav(-1)}>
          <Icon name="back" size={22} />
          <span>영영사전</span>
        </button>
      </header>
      <div className="ed2-row" ref={rowRef}>
        {ENG_SOURCES.map((s) => (
          <button key={s.key} className={`ed2-chip ${s.key === src ? 'on' : ''}`} onClick={() => setSrc(s.key)}>
            {s.key === src && loading ? <Spinner /> : <SourceIcon color={s.color} />}
            <span className="ed2-name">{s.name}</span>
          </button>
        ))}
      </div>
      <div className="ed2-body">
        {native ? null : source.framable ? (
          <iframe key={url} className="ed2-frame" src={url} title={source.name} onLoad={() => setLoading(false)} />
        ) : (
          <div className="ed2-out">
            <p>이 사전은 브라우저에서는 화면 안에 열 수 없어요.</p>
            <button className="ed2-open" onClick={() => window.open(url, '_blank', 'noopener')}>
              새 창에서 열기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
