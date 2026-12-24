import type { CSSProperties, ReactElement } from 'react';

export type IconName =
  | 'back'
  | 'quote'
  | 'notew'
  | 'micFill'
  | 'close'
  | 'gear'
  | 'trophy'
  | 'heart'
  | 'heartFill'
  | 'question'
  | 'mic'
  | 'check'
  | 'book'
  | 'speaker'
  | 'rabbit'
  | 'turtle'
  | 'play'
  | 'slowplay'
  | 'turtleBig'
  | 'bookmarkStar'
  | 'chat'
  | 'plus'
  | 'bag'
  | 'info'
  | 'medal'
  | 'gift'
  | 'plane'
  | 'cup'
  | 'note'
  | 'bulb'
  | 'keyboard'
  | 'search'
  | 'flame'
  | 'star'
  | 'chart'
  | 'chevron'
  | 'pencil'
  | 'wave'
  | 'backspace'
  | 'list'
  | 'caret'
  | 'bell'
  | 'hourglass'
  | 'xcircle'
  | 'bookPerson'
  | 'shield'
  | 'house'
  | 'pie'
  | 'grid'
  | 'ruby'
  | 'dict'
  | 'clock'
  | 'gbook'
  | 'talk'
  | 'headphones'
  | 'drop'
  | 'hand'
  | 'bookmark'
  | 'shift'
  | 'retry'
  | 'lock'
  | 'sliders'
  | 'voices'
  | 'share';

interface Props {
  name: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

export default function Icon({ name, size = 24, className, style }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      style={style}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}

const PATHS: Record<IconName, ReactElement> = {
  quote: (
    <g fill="currentColor" stroke="none">
      <path d="M4.5 3h15A2.5 2.5 0 0 1 22 5.5v11a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.2c-.6.5-1.3 0-1.3-.6V19h0A2.5 2.5 0 0 1 2 16.5v-11A2.5 2.5 0 0 1 4.5 3z" />
      <path d="M8.2 14.2c1.6-.6 2.3-1.6 2.3-3.2H8.3V7.6h3.9v3.1c0 2.6-1.1 4.1-3.4 4.8zM14.1 14.2c1.6-.6 2.3-1.6 2.3-3.2h-2.2V7.6h3.9v3.1c0 2.6-1.1 4.1-3.4 4.8z" fill="#262627" />
    </g>
  ),
  notew: (
    <g fill="currentColor" stroke="none">
      <path d="M8 2.5h11A2.5 2.5 0 0 1 21.5 5v14a2.5 2.5 0 0 1-2.5 2.5h-14A2.5 2.5 0 0 1 2.5 19V8z" />
      <path d="M6.2 8.8l1.9 6.4 2-4.6 2 4.6 1.9-6.4" fill="none" stroke="#262627" strokeWidth={2.1} strokeLinejoin="round" strokeLinecap="round" />
    </g>
  ),
  micFill: (
    <g fill="currentColor" stroke="none">
      <rect x="8.2" y="2" width="7.6" height="12.5" rx="3.8" />
      <path d="M5 11.2a1.1 1.1 0 0 1 2.2 0 4.8 4.8 0 0 0 9.6 0 1.1 1.1 0 0 1 2.2 0 7 7 0 0 1-5.9 6.9v2.2h2.1a1.1 1.1 0 0 1 0 2.2H8.8a1.1 1.1 0 0 1 0-2.2h2.1v-2.2A7 7 0 0 1 5 11.2z" />
    </g>
  ),
  back: <polyline points="15 4 7 12 15 20" strokeWidth={2.6} />,
  close: (
    <>
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </>
  ),
  gear: (
    <g fill="currentColor" stroke="none">
      {/* 가운데는 흰 점이 아니라 뚫린 구멍 (말해보카의 톱니는 모두 한 가지 색) */}
      <path
        fillRule="evenodd"
        d="M10.3 2h3.4l.5 2.6a8 8 0 0 1 1.9 1.1l2.5-.9 1.7 2.9-2 1.8a8 8 0 0 1 0 2.2l2 1.8-1.7 2.9-2.5-.9a8 8 0 0 1-1.9 1.1l-.5 2.6h-3.4l-.5-2.6a8 8 0 0 1-1.9-1.1l-2.5.9-1.7-2.9 2-1.8a8 8 0 0 1 0-2.2l-2-1.8 1.7-2.9 2.5.9a8 8 0 0 1 1.9-1.1zM12 8.800a3.200 3.200 0 1 0 0 6.400 3.200 3.200 0 0 0 0-6.400z"
      />
    </g>
  ),
  trophy: (
    <g fill="currentColor" stroke="none">
      <path d="M7 3h10v6a5 5 0 0 1-10 0z" />
      <path d="M7 5H4v2a4 4 0 0 0 4 4M17 5h3v2a4 4 0 0 1-4 4" fill="none" stroke="currentColor" strokeWidth={1.8} />
      <rect x="10.8" y="13" width="2.4" height="4" />
      <rect x="7.5" y="17" width="9" height="3" rx="1" />
    </g>
  ),
  heart: <path d="M12 20.5s-7.2-4.4-9-9.1C1.7 7.8 4.3 4.5 7.6 4.5c1.9 0 3.4 1 4.4 2.5 1-1.5 2.5-2.5 4.4-2.5 3.3 0 5.9 3.3 4.6 6.9-1.8 4.7-9 9.1-9 9.1z" />,
  heartFill: (
    <path
      d="M12 20.5s-7.2-4.4-9-9.1C1.7 7.8 4.3 4.5 7.6 4.5c1.9 0 3.4 1 4.4 2.5 1-1.5 2.5-2.5 4.4-2.5 3.3 0 5.9 3.3 4.6 6.9-1.8 4.7-9 9.1-9 9.1z"
      fill="currentColor"
    />
  ),
  question: (
    <g>
      <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" />
      <path d="M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 3.8" stroke="#fff" strokeWidth={2.2} />
      <circle cx="12" cy="17.2" r="1.3" fill="#fff" stroke="none" />
    </g>
  ),
  mic: (
    <g>
      <rect x="9" y="2.5" width="6" height="11.5" rx="3" fill="currentColor" stroke="none" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <line x1="12" y1="17.5" x2="12" y2="21" />
    </g>
  ),
  check: <polyline points="4 12.5 9.5 18 20 6" strokeWidth={3} />,
  book: (
    <g fill="currentColor" stroke="none">
      <path d="M2 4.500C4.800 3.400 8.300 3.600 11 5.300v15.200c-2.700-1.600-6.200-1.800-9-.800z" />
      <path d="M22 4.500c-2.800-1.100-6.300-.900-9 .800v15.200c2.700-1.600 6.200-1.800 9-.800z" />
    </g>
  ),
  speaker: (
    <g>
      <path d="M3 9.5h4l5-4.5v14l-5-4.5H3z" fill="currentColor" stroke="none" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
    </g>
  ),
  rabbit: (
    <g fill="currentColor" stroke="none">
      <ellipse cx="8.5" cy="6" rx="1.8" ry="4.6" transform="rotate(-18 8.5 6)" />
      <ellipse cx="13" cy="5.5" rx="1.8" ry="4.6" transform="rotate(12 13 5.5)" />
      <ellipse cx="11.5" cy="15" rx="7.5" ry="5.5" />
      <circle cx="5.2" cy="12.2" r="3.4" />
      <circle cx="19.4" cy="15.2" r="1.8" />
    </g>
  ),
  turtle: (
    <g fill="currentColor" stroke="none">
      <path d="M3.5 15a8.5 7 0 0 1 17 0z" />
      <circle cx="21" cy="12.6" r="2.2" />
      <rect x="5" y="15" width="3" height="3.4" rx="1.4" />
      <rect x="15" y="15" width="3" height="3.4" rx="1.4" />
      <path d="M2.2 15.2l-1.4 1.4" stroke="currentColor" strokeWidth={1.6} />
    </g>
  ),
  play: <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none" />,
  /* 끊어진 동그라미 안의 ▶ ('x0.8 듣기' — 플립 실측 2026-11-14): 10시 → 5시는 이어진 호, 왼쪽 아래는 끊어진 줄 셋 */
  slowplay: (
    <g>
      <g fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round">
        <path d="M3.686 7.2A9.6 9.6 0 1 1 16.8 20.314" />
        <path d="M13.34 21.506A9.6 9.6 0 0 1 9.99 21.387" />
        <path d="M6.494 19.864A9.6 9.6 0 0 1 4.136 17.506" />
        <path d="M2.613 14.01A9.6 9.6 0 0 1 2.494 10.66" />
      </g>
      <path d="M9.7 8.2c0-.8.9-1.3 1.6-.9l5.6 3.8c.6.4.6 1.3 0 1.7l-5.6 3.8c-.7.4-1.6-.1-1.6-.9z" fill="currentColor" stroke="none" />
    </g>
  ),
  /* 도구 줄의 거북 (정답 패널의 큰 거북과 같은 그림을 줄인 것: 폭 25.2 — 상자 밖으로 조금 나간다) */
  turtleBig: (
    <path
      transform="translate(-0.62 -0.44) scale(0.545)"
      d="M0 24C0 20.300 3 17.500 6.600 17.500c2 0 3.500.900 4.400 2.400C13.200 13.200 19.800 8.700 27.500 8.700c8.300 0 14 6.800 14 16.300v1c1.800.200 3.600.900 4.800 2-1 1.200-2.800 1.600-4.600 1.400h-2.500v5.800a2.200 2.200 0 0 1-2.200 2.200h-3.700a2.200 2.200 0 0 1-2.200-2.200v-4.600h-10v4.600a2.200 2.200 0 0 1-2.200 2.200h-4a2.200 2.200 0 0 1-2.200-2.200v-5c-1.500-.300-3.200-.900-4.400-1.400-1 .300-2 .400-3.100.400C2.300 29.200 0 27 0 24z"
      fill="currentColor"
      stroke="none"
    />
  ),
  /* 별이 파인 책갈피 ('북마크' — 플립 실측: 17.4 x 19.8, 위 모서리 둥글게) */
  bookmarkStar: (
    <path
      fillRule="evenodd"
      d="M5.5 2.2h13a2.2 2.2 0 0 1 2.2 2.200v16.500a.6.6 0 0 1-.85.55L12 18.300l-7.850 3.150a.6.6 0 0 1-.85-.55V4.400A2.200 2.200 0 0 1 5.500 2.200zM12 6.300l1.150 2.350 2.600.38-1.880 1.830.44 2.580L12 12.220l-2.310 1.220.44-2.580-1.880-1.830 2.600-.38z"
      fill="currentColor"
      stroke="none"
    />
  ),
  chat: (
    <g>
      <path d="M4 4h16a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 17h-8l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 4z" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="10.5" r="1.2" fill="#fff" stroke="none" />
      <circle cx="12" cy="10.5" r="1.2" fill="#fff" stroke="none" />
      <circle cx="15.5" cy="10.5" r="1.2" fill="#fff" stroke="none" />
    </g>
  ),
  note: (
    <g>
      <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" stroke="none" />
      <path d="M6.5 8l2.2 8 2.2-6 2.2 6 2.2-8" stroke="#fff" strokeWidth={1.9} />
    </g>
  ),
  bulb: (
    <g>
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V17h5.2v-1.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" fill="currentColor" stroke="none" />
      <path d="M9.6 20h4.8" />
    </g>
  ),
  keyboard: (
    <g>
      <rect x="2" y="5" width="20" height="14" rx="2.5" fill="currentColor" stroke="none" />
      <g fill="#fff" stroke="none">
        <rect x="5" y="8" width="2" height="2" rx=".5" />
        <rect x="9" y="8" width="2" height="2" rx=".5" />
        <rect x="13" y="8" width="2" height="2" rx=".5" />
        <rect x="17" y="8" width="2" height="2" rx=".5" />
        <rect x="7" y="14" width="10" height="2" rx="1" />
      </g>
    </g>
  ),
  search: (
    <g>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <line x1="15.5" y1="15.5" x2="20.5" y2="20.5" strokeWidth={2.6} />
    </g>
  ),
  flame: (
    <path
      d="M12 2.5c.6 3.2 3.8 4.9 4.9 8.2 1.4 4.4-1.6 9.3-6 9.3-3.9 0-6.8-3-6.8-6.6 0-2.7 1.5-4.4 2.8-5.6.2 1.8 1 3.1 2.2 3.6-.5-3.3 1.3-6.6 2.9-8.9z"
      fill="currentColor"
      stroke="none"
    />
  ),
  star: <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor" stroke="none" />,
  chart: (
    <g fill="currentColor" stroke="none">
      <rect x="3" y="12" width="4" height="9" rx="1.2" />
      <rect x="10" y="6" width="4" height="15" rx="1.2" />
      <rect x="17" y="2.5" width="4" height="18.5" rx="1.2" />
    </g>
  ),
  chevron: <polyline points="9 5 16 12 9 19" />,
  pencil: (
    <g>
      <path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z" />
      <line x1="13.5" y1="7" x2="17" y2="10.5" />
    </g>
  ),
  wave: (
    <g strokeWidth={2.4}>
      <line x1="4" y1="10" x2="4" y2="14" />
      <line x1="8" y1="7" x2="8" y2="17" />
      <line x1="12" y1="4" x2="12" y2="20" />
      <line x1="16" y1="7" x2="16" y2="17" />
      <line x1="20" y1="10" x2="20" y2="14" />
    </g>
  ),
  backspace: (
    <g>
      <path d="M8 5h12a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H8l-6-7z" />
      <line x1="11" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="11" y2="15" />
    </g>
  ),
  list: (
    <g>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </g>
  ),
  caret: <path d="M6 9l6 6 6-6z" fill="currentColor" stroke="none" />,
  bell: (
    <g fill="currentColor" stroke="none">
      <path d="M12 2.5a1.6 1.6 0 0 1 1.6 1.6v.6A6.5 6.5 0 0 1 18.5 11v4.2l1.8 2.3c.4.5 0 1.3-.7 1.3H4.4c-.7 0-1.1-.8-.7-1.3l1.8-2.3V11a6.5 6.5 0 0 1 4.9-6.3v-.6A1.6 1.6 0 0 1 12 2.5z" />
      <path d="M9.5 20h5a2.5 2.5 0 0 1-5 0z" />
    </g>
  ),
  hourglass: (
    <g fill="currentColor" stroke="none">
      <rect x="5" y="2.5" width="14" height="2.4" rx="1.2" />
      <rect x="5" y="19.1" width="14" height="2.4" rx="1.2" />
      <path d="M7 5h10c0 3.5-3 5.2-3 7s3 3.5 3 7H7c0-3.5 3-5.2 3-7S7 8.5 7 5z" />
    </g>
  ),
  xcircle: (
    <g>
      <circle cx="9" cy="10" r="6.5" stroke="#3fb67a" strokeWidth={2.4} />
      <line x1="13" y1="13" x2="21" y2="21" stroke="#f0566a" strokeWidth={2.6} />
      <line x1="21" y1="13" x2="13" y2="21" stroke="#f0566a" strokeWidth={2.6} />
    </g>
  ),
  bookPerson: (
    <g fill="currentColor" stroke="none">
      <circle cx="12" cy="5.5" r="3.2" />
      <path d="M2 10.5c3.6-1.2 7-.8 9.3 1.3v9.6c-2.4-1.8-5.7-2.1-9.3-1z" />
      <path d="M22 10.5c-3.6-1.2-7-.8-9.3 1.3v9.6c2.4-1.8 5.7-2.1 9.3-1z" />
    </g>
  ),
  house: <path d="M3 11.2 12 3.5l9 7.7V20a1.5 1.5 0 0 1-1.5 1.5H15v-6h-6v6H4.5A1.5 1.5 0 0 1 3 20z" fill="currentColor" stroke="none" />,
  pie: (
    <g fill="currentColor" stroke="none">
      <path d="M11 3.1A9 9 0 1 0 20.9 13H11z" />
      <path d="M13 2.1V11h8.9A9 9 0 0 0 13 2.1z" opacity="0.75" />
    </g>
  ),
  grid: (
    <g fill="currentColor" stroke="none">
      <rect x="3" y="3" width="8" height="8" rx="2.2" />
      <rect x="13" y="3" width="8" height="8" rx="2.2" />
      <rect x="3" y="13" width="8" height="8" rx="2.2" />
      <rect x="13" y="13" width="8" height="8" rx="2.2" />
    </g>
  ),
  ruby: (
    <g stroke="none">
      <path d="M6 4h12l4 5-10 12L2 9z" fill="#ff6b81" />
      <path d="M2 9h20L12 21z" fill="#e8475f" />
      <path d="M8.5 4 7 9h10l-1.5-5z" fill="#ffa3b1" />
    </g>
  ),
  gbook: (
    <g stroke="none">
      <path d="M5 3h12.5A1.5 1.5 0 0 1 19 4.5V19H6.5A1.5 1.5 0 0 0 5 20.5z" fill="currentColor" />
      <path d="M5 20.5A1.5 1.5 0 0 1 6.5 19H19v2H6.5A1.5 1.5 0 0 1 5 20.5z" fill="currentColor" opacity="0.6" />
      <text x="12" y="15" textAnchor="middle" fontSize="10" fontWeight="800" fill="#1d2b33" fontFamily="system-ui, sans-serif">G</text>
    </g>
  ),
  talk: (
    <g stroke="none" fill="currentColor">
      <path d="M8 3h12a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 14h-1.5v3l-3.5-3H8a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 8 3z" />
      <path d="M4 8h1.5v5.5A2.5 2.5 0 0 0 8 16h6l-2 2H7.5l-3 2.5V18H4a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 4 8z" opacity="0.7" />
      <rect x="10" y="6.5" width="8" height="1.6" rx="0.8" fill="#2b3320" />
      <rect x="10" y="9.5" width="5.5" height="1.6" rx="0.8" fill="#2b3320" />
    </g>
  ),
  hand: (
    <g>
      <path d="M7 11V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M10 10V4a1.5 1.5 0 0 1 3 0v7" />
      <path d="M13 10.5V5.5a1.5 1.5 0 0 1 3 0V12" />
      <path d="M16 12V8.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6.5 7S6 18 6 15v-3.5a1.5 1.5 0 0 1 3 0V13" />
    </g>
  ),
  drop: <path d="M12 2.5c-3.2 4.6-6.5 7.9-6.5 11.7a6.5 6.5 0 0 0 13 0C18.5 10.4 15.2 7.1 12 2.5z" fill="currentColor" stroke="none" />,
  headphones: (
    <g>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" strokeWidth={2.4} />
      <rect x="2.5" y="13.5" width="5" height="7.5" rx="2" fill="currentColor" stroke="none" />
      <rect x="16.5" y="13.5" width="5" height="7.5" rx="2" fill="currentColor" stroke="none" />
    </g>
  ),
  shift: <path d="M12 3 3 12h5v8h8v-8h5z" fill="currentColor" stroke="none" />,
  /* 복습 주기: 손잡이가 달린 가로줄 세 개 */
  sliders: (
    <g strokeWidth={2}>
      <path d="M3 6h9M17 6h4M3 12h3M11 12h10M3 18h10M18 18h3" />
      <circle cx="14.500" cy="6" r="2.300" fill="none" />
      <circle cx="8.500" cy="12" r="2.300" fill="none" />
      <circle cx="15.500" cy="18" r="2.300" fill="none" />
    </g>
  ),
  /* 공유하기: 세 점을 잇는 두 선(흔히 쓰는 공유 기호 — 직접 그림) */
  share: (
    <g>
      <path d="M17.200 6.300L7.200 11.300M7.200 12.700l10 5" strokeWidth={2.4} />
      <g fill="currentColor" stroke="none">
        <circle cx="17.800" cy="5.600" r="3.100" />
        <circle cx="6.300" cy="12" r="3.100" />
        <circle cx="17.800" cy="18.400" r="3.100" />
      </g>
    </g>
  ),
  /* 다른 성별 음성: 사람 둘 */
  voices: (
    <g fill="currentColor" stroke="none">
      <circle cx="7.500" cy="6.500" r="3.200" />
      <circle cx="16.500" cy="6.500" r="3.200" />
      <path d="M7.500 10.800L2.300 20h10.400z" />
      <path d="M11.800 11.500h9.400l-2 8.500h-5.400z" />
    </g>
  ),
  retry: (
    <g strokeWidth={2.6}>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <polyline points="20 3 20 8 15 8" />
    </g>
  ),
  lock: (
    <g>
      <rect x="5" y="10" width="14" height="11" rx="2.5" fill="currentColor" stroke="none" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </g>
  ),
  bookmark: <path d="M6 3h12v18l-6-4.5L6 21z" fill="currentColor" stroke="none" />,
  plus: <path d="M12 5v14M5 12h14" strokeWidth={2.6} />,
  bag: (
    <g>
      <path d="M5 9h14l-1.2 11a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z" fill="currentColor" stroke="none" />
      <path d="M8.5 9V7a3.5 3.5 0 0 1 7 0v2" strokeWidth={1.8} />
    </g>
  ),
  info: (
    <g>
      <circle cx="12" cy="12" r="9" strokeWidth={1.8} />
      <path d="M12 7.5v5.5" strokeWidth={2} />
      <circle cx="12" cy="16.5" r="1.1" fill="currentColor" stroke="none" />
    </g>
  ),
  medal: (
    <g>
      <path d="M8 2.5h8l-2 6H10z" fill="#8b6cf6" stroke="none" />
      <circle cx="12" cy="15" r="6.5" fill="currentColor" stroke="none" />
      <path d="M12 11.5l1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z" fill="#fff" stroke="none" opacity="0.9" />
    </g>
  ),
  gift: (
    <g>
      <rect x="3" y="9" width="18" height="12" rx="2" fill="currentColor" stroke="none" />
      <rect x="2" y="6" width="20" height="4" rx="1.5" fill="currentColor" stroke="none" opacity="0.7" />
      <path d="M12 6v15M12 6c-2-4-6-3-5-1s5 1 5 1zm0 0c2-4 6-3 5-1s-5 1-5 1z" stroke="#fff" strokeWidth={1.4} />
    </g>
  ),
  plane: (
    <path
      d="M21 15.5v-1.8l-7.5-4.6V4.2a1.5 1.5 0 0 0-3 0v4.9L3 13.7v1.8l7.5-2.3v4.9l-2 1.5v1.4l3.5-1 3.5 1v-1.4l-2-1.5v-4.9z"
      fill="currentColor"
      stroke="none"
    />
  ),
  cup: (
    <g>
      <path d="M4 8h12v6.5A4.5 4.5 0 0 1 11.5 19h-3A4.5 4.5 0 0 1 4 14.5z" fill="currentColor" stroke="none" />
      <path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" strokeWidth={2} />
      <path d="M7.5 3.5c0 1.2 1 1.2 1 2.4M11.5 3.5c0 1.2 1 1.2 1 2.4" strokeWidth={1.6} />
      <line x1="3" y1="21" x2="17" y2="21" strokeWidth={2} />
    </g>
  ),
  clock: (
    <g>
      <circle cx="12" cy="12" r="9.5" fill="#cfe0f7" stroke="none" />
      <circle cx="12" cy="12" r="7.6" fill="#fff" stroke="none" />
      <path d="M12 7.5V12l3 2" stroke="#3b6fb6" strokeWidth={2} />
    </g>
  ),
  dict: (
    <g>
      <rect x="3" y="2.5" width="14" height="19" rx="2" fill="#5b8fd6" stroke="none" />
      <rect x="5.5" y="5" width="9" height="2" rx="1" fill="#cfe2ff" stroke="none" />
      <circle cx="16" cy="15.5" r="4.2" fill="#2b3a55" stroke="#cfe2ff" strokeWidth={1.8} />
      <line x1="19" y1="18.5" x2="21.5" y2="21" stroke="#cfe2ff" strokeWidth={2.2} />
    </g>
  ),
  shield: (
    <g>
      <path d="M12 2.5l7.5 3v6c0 4.6-3.2 8.4-7.5 10-4.3-1.6-7.5-5.4-7.5-10v-6z" fill="currentColor" stroke="none" />
      <polyline points="8.5 12 11 14.5 15.5 9.5" stroke="#fff" strokeWidth={2.2} />
    </g>
  ),
};
