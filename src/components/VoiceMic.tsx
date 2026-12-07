import { VOICE_MIC_D } from './voiceBarArt';

/**
 * 음성 모드의 마이크 원 (어휘 · 표현 · 리스닝 공용). 치수 · 움직임은 styles/quiz.css 의 "음성 모드" 절.
 * 실제 앱(60fps 녹화 2026-11-29):
 *  - 듣는 동안: 보라 원 + 흰 네모, 원 둘레에서 옅은 원이 0.67초마다 하나씩 퍼져 나가고 고리가 1초 주기로 굵어졌다 가늘어진다.
 *    '듣고 있어요'는 듣기 시작 약 1.4초 뒤에 서서히 나타난다.
 *  - 못 들었거나(약 9초) 원을 눌러 멈추면: 어두운 원 + 마이크(자리는 그대로) 아래에 '듣지 못했어요' → '다시 해 보세요' 가 차례로 한 번씩 떴다 사라진다.
 *  - Enter 키캡은 화면을 누르기 전까지만 보인다(`showKey`).
 */
export default function VoiceMic({
  listening,
  noSpeech,
  noSpeechKey = 0,
  showKey,
  onStart,
  onStop,
}: {
  listening: boolean;
  noSpeech: boolean;
  /** 같은 안내를 다시 띄울 때 바꿔 준다 (움직임이 처음부터 다시 돈다) */
  noSpeechKey?: number;
  showKey: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  return (
    <div className={`vz-mic${listening ? ' listening' : ''}${noSpeech && !listening ? ' nospeech' : ''}`}>
      <i className="vz-halo h1" />
      <i className="vz-halo h2" />
      <i className="vz-halo h3" />
      <i className="vz-ring" />
      <button className="mic-big" onClick={() => (listening ? onStop() : onStart())} aria-label={listening ? '듣는 중' : '말하기'}>
        {listening ? (
          <>
            <span className="stop-square" />
            <small className="vz-hearing">듣고 있어요</small>
          </>
        ) : (
          <>
            <svg className="vz-mic-ic" width="25.333" height="38" viewBox="0 0 76 114" aria-hidden="true">
              <path d={VOICE_MIC_D} fill="currentColor" />
            </svg>
            {noSpeech && (
              <>
                <small className="vz-miss m1" key={`m1-${noSpeechKey}`}>
                  듣지 못했어요
                </small>
                <small className="vz-miss m2" key={`m2-${noSpeechKey}`}>
                  다시 해 보세요
                </small>
              </>
            )}
          </>
        )}
      </button>
      {showKey && <span className="vz-key enter">Enter</span>}
    </div>
  );
}
