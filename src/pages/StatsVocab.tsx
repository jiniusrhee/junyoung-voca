import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../db';
import { masteryOf } from '../lib/scheduler';
import { comprehension, displayVocab, gradeOf, latestMeasure, newSinceMeasure, percentileOf, vocabDateText } from '../lib/stats';
import { shiftDate, studyDateOf } from '../lib/time';
import { StArt } from '../components/StatsIcons';
import { GOLD_LAUREL, GOLD_TROPHY } from '../components/goldArt';
import type { ImportedProgress } from '../types';

/**
 * 학습 통계 > 어휘력 (말해보카 2026-11-18 개편판, 플립 실측 2026-11-28 — 수치는 docs/SPEC.md 맨 끝 "어휘력 탭" 절).
 * 위에서부터: 안내 띠 → 금빛 '나의 어휘력' → 어휘력 측정 결과(전체 · 1년 · 6개월, 점을 누르면 그 날의 값) → 이전 기록 보기
 * → 어휘 레벨별 학습 현황(막대 30) → 어휘 숙련도별 학습 현황(영역 그래프, 누르면 그 날의 수) + 바닥의 측정 안내 띠.
 * 금빛 카드의 트로피 · 월계수 · 빛살은 1.2.441 캡처에서 잰 것(components/goldArt.ts · styles/vocabgold.css ← gen_gold_art.py).
 */

type Pt = { date: string; vocab: number; pct: number; grade: string; plot?: [number, number] };
const RANGES = ['전체', '1년', '6개월'] as const;
const dot = (d: string) => d.replace(/-/g, '.');
const dayNo = (d: string) => Math.round(new Date(`${d}T12:00:00`).getTime() / 86400000);

/** 월계수 가지 (왼쪽 것. 오른쪽은 뒤집는다) — 윤곽은 goldArt.ts */
function Laurel({ flip }: { flip?: boolean }) {
  return (
    <svg className="vt-laurel" width={GOLD_LAUREL.w} height={GOLD_LAUREL.h} viewBox={GOLD_LAUREL.vb} style={flip ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true">
      <path d={GOLD_LAUREL.d} fill="#a8925a" />
    </svg>
  );
}

/** 별이 박힌 트로피 — 부분별 윤곽 · 색은 goldArt.ts (실제 캡처에서 잰 것) */
function GoldTrophy() {
  const t = GOLD_TROPHY;
  return (
    <svg width={t.w} height={t.h} viewBox={t.vb} aria-hidden="true">
      <defs>
        {t.grads.map((g) => (
          <linearGradient key={g.id} id={g.id} gradientUnits="userSpaceOnUse" x1="0" y1={g.y1} x2="0" y2={g.y2}>
            {g.stops.map(([o, c]) => (
              <stop key={o} offset={o} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <clipPath id="vtgBody">
          <path d={t.body} />
        </clipPath>
        <clipPath id="vtgStar">
          <path d={t.star} />
        </clipPath>
        <filter id="vtgBlur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>
      </defs>
      {t.layers.map(([fill, d], i) => (
        <path key={i} d={d} fill={fill} />
      ))}
      <g clipPath="url(#vtgBody)">
        <circle cx={t.shine.cx} cy={t.shine.cy} r={t.shine.r} fill={t.shine.fill} opacity={t.shine.opacity} />
        {/* 별이 컵에 드리우는 옅은 그늘: 아래 · 옆으로만 번진다(가장자리에서 5% 쯤 어둡다) */}
        <path d={t.star} fill="#000" opacity="0.115" transform="translate(0 3)" filter="url(#vtgBlur)" />
      </g>
      <path d={t.rim[1]} fill={t.rim[0]} />
      <g clipPath="url(#vtgStar)">
        {/* 면 사이로 틈이 비치지 않게 같은 색의 가는 테를 두른다 */}
        {t.facets.map(([fill, d], i) => (
          <path key={i} d={d} fill={fill} stroke={fill} strokeWidth="0.7" strokeLinejoin="round" />
        ))}
      </g>
    </svg>
  );
}

function Laureled({ children }: { children: React.ReactNode }) {
  return (
    <b className="vt-val">
      <Laurel />
      {/* 실제 앱은 여기를 한글 UI 글꼴로 그린다: 등급의 영문자(B2+ 의 B)는 나눔바른고딕, 숫자 · 기호는 Pretendard — lang="en" 을 붙이면 폰에서 영문자가 Roboto 가 된다 */}
      <span>{children}</span>
      <Laurel flip />
    </b>
  );
}

/** 어휘력 측정 결과: 가로는 날짜, 세로는 상위 %(작을수록 위). 점을 누르면 그 측정의 값이 아래에 나온다 */
function MeasureCard({ pts, old, comp, onClose }: { pts: Pt[]; old?: boolean; comp?: number | null; onClose?: () => void }) {
  const [range, setRange] = useState(0);
  const last = pts[pts.length - 1];
  const shown = useMemo(() => {
    if (range === 0) return pts;
    const from = shiftDate(last.date, range === 1 ? -365 : -183);
    const r = pts.filter((p) => p.date >= from);
    return r.length ? r : [last];
  }, [pts, range, last]);
  const [selDate, setSelDate] = useState(last.date);
  const sel = shown.find((p) => p.date === selDate) ?? shown[shown.length - 1];
  // 그림 상자 274.67 x 142 — 점은 x 27.33~247.33(폭 220) · y 18.33~111.67(높이 93.33) 사이에 놓인다(첫 점 왼쪽 아래, 끝 점 오른쪽 위).
  // 2026-12-07 캡처(1.2.441)에서 고리 28개를 하나하나 그려 맞춰 잰 값(scripts/devtools/ringfit.py)
  const X0 = 27.333;
  const X1 = 247.333;
  const Y0 = 18.333;
  const Y1 = 111.667;
  // 그려지는 자리: 보통은 기록의 날짜 · 상위 % 그대로지만, 실제 앱이 다르게 그리는 기록은 잰 자리(plot)를 쓴다
  const dayOf = (p: Pt) => dayNo(p.date) + (p.plot?.[0] ?? 0);
  const pctOf = (p: Pt) => p.plot?.[1] ?? p.pct;
  const d0 = Math.min(...shown.map(dayOf));
  const d1 = Math.max(...shown.map(dayOf));
  const lo = Math.min(...shown.map(pctOf));
  const hi = Math.max(...shown.map(pctOf));
  const px = (p: Pt) => (d1 === d0 ? (X0 + X1) / 2 : X0 + ((dayOf(p) - d0) / (d1 - d0)) * (X1 - X0));
  const py = (p: Pt) => (hi === lo ? (Y0 + Y1) / 2 : Y0 + ((pctOf(p) - lo) / (hi - lo)) * (Y1 - Y0));
  const pick = (r: number) => {
    setRange(r);
    setSelDate(last.date);
  };
  const first = shown[0];
  const end = shown[shown.length - 1];
  return (
    <div className={`vt-card vt-measure${old ? ' old' : ''}`}>
      {onClose && (
        <button className="vt-x" onClick={onClose} aria-label="닫기">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M1 1l10 10M11 1L1 11" fill="none" stroke="#8a8d91" strokeWidth="1.300" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <div className="vt-head">
        <b className="vt-title">{old ? '이전 어휘력 측정 결과' : '어휘력 측정 결과'}</b>
        <span className="vt-pager">
          <button className={range < RANGES.length - 1 ? '' : 'off'} onClick={() => range < RANGES.length - 1 && pick(range + 1)} aria-label="더 짧은 기간">
            <i className="l" />
          </button>
          <b>{RANGES[range]}</b>
          <button className={range > 0 ? '' : 'off'} onClick={() => range > 0 && pick(range - 1)} aria-label="더 긴 기간">
            <i className="r" />
          </button>
        </span>
      </div>
      <div className="vt-pill" lang="en">
        {dot(sel.date)}
      </div>
      <svg className="vt-chart" width="274.667" height="142" viewBox="0 0 274.667 142" aria-label="어휘력 측정 결과 그래프">
        <rect x={px(sel) - 6.5} y={4.333} width={13} height={113} rx={1.667} className="vt-selbar" />
        <polyline points={shown.map((p) => `${px(p).toFixed(2)},${py(p).toFixed(2)}`).join(' ')} className="vt-line" />
        {shown.map((p) => (
          <circle key={p.date} cx={px(p)} cy={py(p)} r={3.2} className="vt-dot" />
        ))}
        {shown.length > 1 && (
          <text x={px(first)} y={py(first) - 8.667} textAnchor="middle" className="vt-plabel">
            {first.pct}
          </text>
        )}
        <text x={px(end)} y={py(end) - 8.667} textAnchor="middle" className="vt-plabel">
          {end.pct}
        </text>
        {/* 누르는 자리: 가장 가까운 점을 고른다 */}
        <rect
          x="0"
          y="0"
          width="274.667"
          height="128"
          fill="transparent"
          onPointerDown={(e) => {
            const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width) * 274.667;
            let best = shown[0];
            for (const p of shown) if (Math.abs(px(p) - x) < Math.abs(px(best) - x)) best = p;
            setSelDate(best.date);
          }}
        />
        <text x={px(first)} y={130.9} textAnchor="middle" className="vt-axis">
          {dot(first.date).slice(2)}
        </text>
        {shown.length > 1 && (
          <text x={px(end)} y={130.9} textAnchor="middle" className="vt-axis">
            {dot(end.date).slice(2)}
          </text>
        )}
      </svg>
      {/* 값은 한글 UI 글꼴 묶음으로 그린다(등급의 B 는 나눔바른고딕 Bold, 숫자 · 기호는 Pretendard SemiBold) — lang="en" 을 붙이면 폰에서 B 가 Roboto 가 된다 */}
      <ul className="vt-rows">
        <li>
          <span>내가 알고 있는 어휘</span>
          <b>
            <small>약</small> <i>{sel.vocab.toLocaleString()}</i> <small>개</small>
          </b>
        </li>
        {old ? (
          <li>
            <span>나의 어휘 이해도</span>
            <b>
              <i>{comp == null ? '-' : (comp * 100).toFixed(2)}</i> <small>%</small>
            </b>
          </li>
        ) : (
          <li>
            <span>나의 어휘 등급</span>
            <b>
              <i>{sel.grade}</i>
            </b>
          </li>
        )}
        <li>
          <span>나의 어휘력은 대한민국</span>
          <b>
            <small>상위</small> <i>{sel.pct}</i> <small>%</small>
          </b>
        </li>
      </ul>
      {!old && (
        <p className="vt-note">
          {/* 문서 그림(접힌 귀 + 고리 그래프)은 캡처에서 딴 윤곽: statsArt.ts 의 noteDoc */}
          <StArt name="noteDoc" />
          어휘력은 학습이 진행될수록 점점 더 정확하게
          <br />
          측정됩니다.
        </p>
      )}
    </div>
  );
}

/** 숙련도별 학습 단어의 지난 기록(영역 그래프). 누르면 그 날의 수가 아래에 나온다 */
function MasteryCard({ imp, now }: { imp: ImportedProgress | null; now: { master: number; solid: number; weak: number; relearn: number } }) {
  const today = studyDateOf();
  const h = imp?.masteryHistory;
  // 가로: 지난 days 일. 들여온 기록의 끝이 오늘보다 앞이면 그 뒤는 오늘 값으로 잇는다
  const days = h?.days ?? 1097;
  const start = shiftDate(today, -days);
  const series = useMemo(() => {
    const out: { t: number; v: [number, number, number, number] }[] = [];
    if (h) {
      const hs = dayNo(h.end) - h.days;
      h.at.forEach((a, i) => {
        const t = (hs + a * h.days - dayNo(start)) / days;
        if (t >= 0 && t <= 1) out.push({ t, v: [h.master[i], h.solid[i], h.weak[i], h.relearn[i]] });
      });
    }
    if (!out.length) out.push({ t: 0, v: [0, 0, 0, 0] });
    if (out[out.length - 1].t < 1) out.push({ t: 1, v: [now.master, now.solid, now.weak, now.relearn] });
    else out[out.length - 1].v = [now.master, now.solid, now.weak, now.relearn];
    return out;
  }, [h, start, days, now.master, now.solid, now.weak, now.relearn]);
  const [selT, setSelT] = useState(1);
  const at = (t: number) => {
    let best = series[0];
    for (const p of series) if (Math.abs(p.t - t) < Math.abs(best.t - t)) best = p;
    return best;
  };
  const cur = selT >= 1 ? series[series.length - 1] : at(selT);
  const selDate = selT >= 1 ? today : shiftDate(start, Math.round(selT * days));
  const W = 268.667;
  const H = 110;
  const BASE = 107;
  const max = Math.max(1, ...series.map((p) => p.v[0] + p.v[1] + p.v[2] + p.v[3]));
  const K = 63.333 / max;
  // 아래에서부터: 매우 숙달 · 숙달 · 서툰 · 재학습 필요
  const layer = (n: number) => {
    const top = series.map((p) => `${(p.t * W).toFixed(2)},${(BASE - K * p.v.slice(0, n + 1).reduce((s, x) => s + x, 0)).toFixed(2)}`);
    return `M0,${BASE} L${top.join(' L')} L${W},${BASE}Z`;
  };
  const total = cur.v[0] + cur.v[1] + cur.v[2] + cur.v[3];
  const rows: [string, string, number][] = [
    ['m', '매우 숙달된 단어 :', cur.v[0]],
    ['s', '숙달된 단어 :', cur.v[1]],
    ['w', '아직 서툰 단어 :', cur.v[2]],
    ['r', '재학습 필요 단어 :', cur.v[3]],
  ];
  return (
    <div className="vt-card vt-mastery">
      <div className="vt-head">
        <b className="vt-title">어휘 숙련도별 학습 현황</b>
      </div>
      <div className="vt-pill" lang="en">
        {dot(selDate)}
      </div>
      <svg
        className="vt-area"
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        aria-label="숙련도별 학습 단어 그래프"
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setSelT(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
        }}
      >
        <path d={layer(3)} fill="#453d59" />
        <path d={layer(2)} fill="#574878" />
        <path d={layer(1)} fill="#6c599a" />
        <path d={layer(0)} fill="#7e6ab0" />
        {/* 고른 날 띠: 폭 5.67, 그 날의 자리에 가운데를 맞춘다(오늘이면 그림 오른쪽 끝 밖으로 반이 나간다). 색은 아래 그림에 더해진다(vt-selbar2) */}
        <rect x={cur.t * W - 2.833} y={0.667} width={5.667} height={BASE - 0.667} rx={1.667} className="vt-selbar2" />
        <path d={`M0 ${BASE + 0.167}H${W}`} stroke="#7e6ab0" strokeWidth="0.333" />
      </svg>
      <div className="vt-xaxis">
        <span>{days}일전</span>
        <span>오늘</span>
      </div>
      <ul className="vt-legend2">
        {rows.map(([k, label, n]) => (
          <li key={k}>
            <i className={`d-${k}`} />
            <span>{label}</span>
            <b lang="en">{n > 0 ? n.toLocaleString() : '-'}</b>
          </li>
        ))}
      </ul>
      <div className="vt-total">
        <span>
          총 학습 단어
          <i className="vt-q">?</i>
        </span>
        <b>
          <i>{total.toLocaleString()}</i> <small>개</small>
        </b>
      </div>
    </div>
  );
}

export default function VocabTab({ level, imp }: { level: number; imp: ImportedProgress | null }) {
  const nav = useNavigate();
  const comp = useLiveQuery(() => comprehension(), []);
  const testDate = useLiveQuery(async () => (await db.kv.get('levelTestDate'))?.value as string | undefined, []);
  const measured = useLiveQuery(() => latestMeasure(imp), [imp?.asOf]);
  const need = useLiveQuery(() => newSinceMeasure(imp), [imp?.asOf]);
  const local = useLiveQuery(async () => {
    // 이 앱에서 익힌 낱말: 레벨별 수 · 숙련도별 수 (들여온 기록보다 뒤에 본 카드만)
    const cards = await db.cards.toArray();
    const words = await db.words.bulkGet(cards.map((c) => c.wordId));
    const cut = imp ? new Date(`${imp.asOf}T04:00:00`).getTime() + 86400000 : 0;
    const byLevel = Array.from({ length: 30 }, () => 0);
    const m = { master: 0, solid: 0, weak: 0, relearn: 0 };
    cards.forEach((c, i) => {
      if (imp && !(c.last_review && new Date(c.last_review).getTime() >= cut)) return;
      const w = words[i];
      if (w && w.level >= 1 && w.level <= 30) byLevel[w.level - 1] += 1;
      const k = masteryOf(c);
      m[k === 'strong' ? 'master' : k === 'solid' ? 'solid' : k === 'fresh' ? 'weak' : 'relearn'] += 1;
    });
    const packs = Array.from({ length: 30 }, () => 0);
    (await db.words.toArray()).forEach((w) => {
      if (w.level >= 1 && w.level <= 30) packs[w.level - 1] += 1;
    });
    return { byLevel, m, packs };
  }, [imp?.asOf]);
  const hist = useLiveQuery(async () => ((await db.kv.get('vocabHistory'))?.value as { date: string; vocab: number; pct?: number; grade?: string }[] | undefined) ?? [], []);

  const vocabNow = measured?.vocab ?? displayVocab(level, comp ?? null, imp, testDate);
  const pctNow = measured ? measured.percentile : imp?.percentile != null && vocabNow === imp.vocabSize ? imp.percentile : percentileOf(vocabNow);
  const gradeNow = !measured && imp?.grade && vocabNow === imp.vocabSize ? imp.grade : gradeOf(vocabNow);
  const compShown = measured ? measured.comprehension : testDate && (!imp || testDate > imp.asOf) ? (comp ?? null) : (imp?.comprehension ?? comp ?? null);
  const dt = measured ? `${measured.date} 측정` : vocabDateText(imp, testDate);
  const dateText = dt ? dt.replace(/^(\d{4})-(\d{2})-(\d{2})/, (_, y, m, d) => `${y}년 ${Number(m)}월 ${Number(d)}일`) : '측정 전';

  const pts: Pt[] = useMemo(() => {
    const all: Pt[] = [...(imp?.vocabHistory ?? []), ...(hist ?? [])].map((h) => ({ date: h.date, vocab: h.vocab, pct: h.pct ?? percentileOf(h.vocab), grade: h.grade ?? gradeOf(h.vocab), plot: (h as { plot?: [number, number] }).plot }));
    const by = new Map(all.map((p) => [p.date, p]));
    return [...by.values()].sort((a, b) => a.date.localeCompare(b.date));
  }, [imp, hist]);

  // 레벨 막대: [학습한 몫, 알 가능성이 높은 몫]
  const bars = useMemo(() => {
    return Array.from({ length: 30 }, (_, i) => {
      const base = imp?.levelStats?.[i];
      const mine = local ? local.byLevel[i] / Math.max(local.packs[i], 1236) : 0;
      if (base) {
        const learned = Math.min(1, base[0] + mine);
        return [learned, Math.max(0, Math.min(1 - learned, base[1] - (learned - base[0])))] as [number, number];
      }
      const learned = local && local.packs[i] ? Math.min(1, local.byLevel[i] / local.packs[i]) : 0;
      const known = i + 1 < level ? (compShown ?? 0.9) : i + 1 === level ? (compShown ?? 0.9) / 2 : 0;
      return [learned, Math.max(0, Math.min(1 - learned, known - learned))] as [number, number];
    });
  }, [imp, local, level, compShown]);

  const mNow = {
    master: (imp?.mastery?.master ?? 0) + (local?.m.master ?? 0),
    solid: (imp?.mastery?.solid ?? 0) + (local?.m.solid ?? 0),
    weak: (imp?.mastery?.weak ?? 0) + (local?.m.weak ?? 0),
    relearn: (imp?.mastery?.relearn ?? 0) + (local?.m.relearn ?? 0),
  };

  return (
    <div className="vt">
      {/* 2026-12 새단장(1.2.441) 뒤로 '더 정확해진 어휘력!' · '어휘력 개편 이전 기록 보기' 띠는 없다 — 금빛 카드가 탭 줄 바로 아래에서 시작한다 */}

      <section className="vt-gold">
        <div className="vt-gold-in">
          <i className="vt-rays" aria-hidden="true" />
          <div className="vt-gold-head">
            <b>나의 어휘력</b>
            <span>{dateText}</span>
          </div>
          <div className="vt-trophy" style={{ left: GOLD_TROPHY.x, top: GOLD_TROPHY.y }}>
            <GoldTrophy />
          </div>
          <div className="vt-gold-panel">
            <span className="vt-lab">내가 알고 있는 어휘</span>
            <Laureled>
              {vocabNow.toLocaleString()} <em>개</em>
            </Laureled>
            <span className="vt-lab">나의 어휘 등급</span>
            <Laureled>{gradeNow}</Laureled>
            <span className="vt-lab">나의 어휘력은 대한민국</span>
            <Laureled>
              {pctNow}
              <i className="vt-pc">%</i>
            </Laureled>
          </div>
        </div>
      </section>

      {pts.length > 0 && <MeasureCard pts={pts} />}

      <div className="vt-card vt-levels">
        <div className="vt-head">
          <b className="vt-title">어휘 레벨별 학습 현황</b>
        </div>
        <ul className="vt-legend">
          <li>
            <i className="d-l" />
            학습한 어휘 수
          </li>
          <li>
            <i className="d-k" />
            학습 전이지만 알 가능성이 높은 어휘 수
          </li>
          <li>
            <i className="d-u" />
            학습 전이고, 모를 가능성이 높은 어휘 수
          </li>
        </ul>
        <div className="vt-bars">
          {bars.map(([l, k], i) => (
            <span key={i}>
              <i className="k" style={{ height: `${(l + k) * 100}%` }} />
              <i className="l" style={{ height: `${l * 100}%` }} />
            </span>
          ))}
        </div>
        <div className="vt-xaxis">
          <span>레벨1</span>
          <span>레벨30</span>
        </div>
      </div>

      <MasteryCard imp={imp} now={mNow} />

      {need != null &&
        (need > 0 ? (
          <div className="vt-float">새로운 어휘 {need}개 더 학습 후 측정 가능</div>
        ) : (
          <button className="vt-float go" onClick={() => nav('/measure')}>
            어휘력 측정하기
          </button>
        ))}
    </div>
  );
}
