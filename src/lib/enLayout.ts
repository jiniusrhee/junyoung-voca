/**
 * 영어 학습 문장의 낱말 배치 — 실제 앱(말해보카 1.2.441)과 같은 규칙.
 *
 * 그 앱은 문장을 한 덩어리의 글로 흘리지 않는다. 띄어쓰기로 나뉜 토막마다 따로 그린 글자 판을 왼쪽부터 늘어놓는다:
 *   - 판의 폭 = 글자 폭을 1 단위로 **올림**한 값, 판 사이 = 18 단위 (단위 = 화면 폭의 1/1080 = 폭 360 기준 CSS 1/3 px)
 *   - 끝 문장부호(War. → War + .)는 따로 그려 토막의 오른쪽 끝에 붙이고, 몸통은 남은 자리의 가운데(정수, 0 쪽으로)에 놓는다
 *     → 'r.' 처럼 커닝이 큰 짝에서는 몸통이 2 단위 왼쪽으로 가고 마침표는 커닝 없이 떨어져 그려진다
 *   - 줄임말(can't → ca + n't, it's → it + 's)도 두 조각이다: 뒤 조각은 '통째로 그렸을 때의 자리'를 **내림**한 곳
 *   - 빈칸 상자의 폭 = 정답 글자 폭(올림) + 32
 * 그래서 낱말의 왼쪽 끝은 언제나 정수 단위에 놓이고, 낱말 사이는 Roboto 의 띄어쓰기(15.84)보다 2.2 ~ 3.2 넓다.
 *
 * 2026-12-23: 실제 캡처 · 녹화의 문장 스무 개에서 낱말 · 조각의 원점을 1/8 단위로 읽어 확인했다
 * (낱말 간격 80여 곳 · 문장부호 24곳 · 줄임말 7곳이 모두 들어맞음 — docs/SPEC.md 맨 끝 "영어 문장의 낱말 배치" 절).
 */

/** 낱말 사이(단위) */
export const EN_GAP = 18;
/** 빈칸 상자 = 정답 폭(올림) + 이 값 */
export const EN_BLANK_PAD = 32;
/** CSS px 하나에 든 단위 수 (화면 폭 360 CSS px = 1080 단위) */
export const EN_UNIT = 3;
/** 실제 앱의 글자 크기(단위) — 위의 두 값은 이 크기에서 잰 것 */
export const EN_SIZE = 64;

const EPS = 1e-4;

export interface EnPieces {
  /** 몸통(줄임말이면 앞 조각) */
  a: string;
  /** 줄임말의 뒤 조각: n't · 's · 're · 'm · 've · 'll · 'd */
  b?: string;
  /** 끝 문장부호 */
  p?: string;
}

/** 토막을 실제 앱이 따로 그리는 조각으로 나눈다 */
export function splitEnWord(word: string): EnPieces {
  let body = word;
  let p: string | undefined;
  const pm = /^(.*[^.,?!;:])([.,?!;:]+)$/.exec(word);
  if (pm) {
    body = pm[1];
    p = pm[2];
  }
  const cm = /^(.+?)(n['’]t|['’][a-z]{1,2})$/i.exec(body);
  if (cm) return { a: cm[1], b: cm[2], p };
  return { a: body, p };
}

export interface EnSlot {
  /** 토막이 차지하는 폭 */
  width: number;
  /** 몸통의 왼쪽 끝(토막의 왼쪽 끝 기준) */
  a: number;
  b?: number;
  p?: number;
}

/**
 * 토막 하나의 자리(단위). `measure` 는 그 글꼴 · 크기로 그린 글자 폭(커닝 포함, 단위)을 돌려준다.
 */
export function enSlot(pc: EnPieces, measure: (s: string) => number): EnSlot {
  const ceil = (s: string) => Math.ceil(measure(s) - EPS);
  const body = pc.a + (pc.b ?? '');
  let bodyW: number;
  let bx: number | undefined;
  if (pc.b) {
    // 줄임말: 뒤 조각의 자리 = 통째로 그렸을 때 그 조각이 시작하는 곳(내림), 몸통 폭 = 그 자리 + 뒤 조각의 폭(올림)
    bx = Math.floor(measure(body) - measure(pc.b) + EPS);
    bodyW = bx + ceil(pc.b);
  } else {
    bodyW = ceil(body);
  }
  if (!pc.p) return { width: bodyW, a: 0, b: bx };
  // 끝 문장부호: 토막 폭 = 통째 폭(올림), 부호는 오른쪽 끝에, 몸통은 남은 자리의 가운데
  const width = ceil(body + pc.p);
  const pw = ceil(pc.p);
  const off = Math.trunc((width - pw - bodyW) / 2) || 0;
  return { width, a: off, b: bx === undefined ? undefined : off + bx, p: width - pw };
}

/** 빈칸 상자의 폭(단위) */
export function enBlankWidth(answer: string, measure: (s: string) => number): number {
  return Math.ceil(measure(answer) - EPS) + EN_BLANK_PAD;
}

// ── 화면에 입히기 ──────────────────────────────────────────────────────────

let ctx: CanvasRenderingContext2D | null | undefined;
const widths = new Map<string, number>();

const inks = new Map<string, number>();

let gen = 0;

/** 글꼴이 늦게 실리면 그 전에 잰 폭은 버린다 */
export function resetEnMeasure(): void {
  widths.clear();
  inks.clear();
  gen++;
}

function measurer(font: string): ((s: string) => number) | null {
  if (ctx === undefined) {
    try {
      ctx = document.createElement('canvas').getContext('2d') ?? null;
    } catch {
      ctx = null;
    }
  }
  const c = ctx;
  if (!c) return null;
  return (s: string) => {
    const key = `${font}\n${s}`;
    let w = widths.get(key);
    if (w === undefined) {
      c.font = font;
      w = c.measureText(s).width;
      widths.set(key, w);
    }
    return w;
  };
}

const px = (units: number) => `${+(units / EN_UNIT).toFixed(6)}px`;

/**
 * `root`(영어 문장의 <p>) 안의 낱말 판(.ew > .ew-a [.ew-b] [.ew-p])에 실제 앱과 같은 폭 · 자리를 입히고, 판 사이의 띄어쓰기를 18 단위로 맞춘다.
 * 글자 폭은 canvas 로 잰다 — DOM 의 폭은 1/64 CSS px 로 끊겨서 189.03 같은 값의 올림(190)을 놓친다.
 * 재는 함수를 돌려준다(canvas 를 못 쓰면 null).
 */
export function applyEnWords(root: HTMLElement, gap?: number): ((s: string) => number) | null {
  const cs = getComputedStyle(root);
  const size = Math.round(parseFloat(cs.fontSize) * EN_UNIT);
  if (!size) return null;
  const W = measurer(`${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`);
  if (!W) return null;
  // 판 사이의 띄어쓰기 글자가 꼭 18 단위가 되게. 글자가 작은 문장은 같은 비율을 내림한다(표현 카드의 말풍선: 52 → 14 — u7_eq 에서 잰 값)
  // 판 사이가 다른 화면은 `gap`(단위)으로 준다('다른 예문' 카드: EX_GAP)
  root.style.wordSpacing = px((gap ?? Math.floor((EN_GAP * size) / EN_SIZE + EPS)) - W(' '));
  root.querySelectorAll<HTMLElement>('.ew').forEach((el) => {
    const a = el.querySelector<HTMLElement>('.ew-a');
    if (!a) return;
    const b = el.querySelector<HTMLElement>('.ew-b');
    const p = el.querySelector<HTMLElement>('.ew-p');
    const slot = enSlot({ a: a.textContent ?? '', b: b?.textContent || undefined, p: p?.textContent || undefined }, W);
    el.style.width = px(slot.width);
    a.style.marginLeft = slot.a ? px(slot.a) : '';
    if (b && slot.b !== undefined) b.style.left = px(slot.b);
    if (p && slot.p !== undefined) p.style.left = px(slot.p);
  });
  markHalf(root);
  return W;
}

/**
 * 카드의 문장(<p class="en enw">)에 빈칸이 '반 px 자리'인지 표시한다(.enw-half — 규칙은 quiz.css).
 * 실제 앱은 상자를 기기 px 에 맞추지 않는다: 문장 덩어리가 반 px 자리에 놓이면 빈칸은 위아래 끝 줄이 반쯤 덮인 채 그려지고 칸 안의 글자는 1 위에 놓인다.
 * 우리 화면에서는 그때 빈칸의 위 끝이 N.75 쯤으로 계산된다(실제와 맞춘 자리 — 어휘 r24_vq_q1 .77, 표현의 두 줄 문장 .77 | 맞춰지는 카드는 .25).
 * 카드의 아래 끝은 정수 자리라 거기서 잰 거리로 본다(카드가 옆으로 밀려 들어오는 동안에도 같다). 화면 폭 360 = 1080 px 인 기기에서만.
 */
export function markHalf(root: HTMLElement): void {
  const box = root.closest<HTMLElement>('.qcard-bottom');
  if (!box) return;
  // 표현의 아포스트로피 낱말(.eq-split)은 상자 없는 묶음이라 그 안의 칸으로 잰다
  const blank = root.querySelector<HTMLElement>('.blank:not(.eq-split), .eq-cell');
  let half = false;
  if (blank && typeof window !== 'undefined' && Math.abs((window.devicePixelRatio || 1) - EN_UNIT) < 0.01) {
    const was = root.classList.contains('enw-half');
    // 표시가 붙어 있으면 칸이 이미 1 올라가 있다 — 그 몫을 되돌려서 본다
    const top = blank.getBoundingClientRect().top * EN_UNIT + (was ? 1 : 0);
    const f = (((top - box.getBoundingClientRect().bottom * EN_UNIT) % 1) + 1) % 1;
    half = f > 0.55 && f < 0.95;
  }
  root.classList.toggle('enw-half', half);
}

/**
 * '다른 예문' 카드(글자 56 단위)의 판 사이. 예전 실제 캡처(ref/flip/p_other.png)의 낱말 15곳에서
 * '다음 낱말의 원점 − 올림한 폭' 이 14.25 ~ 14.5(평균 14.37)였다 — Roboto 의 띄어쓰기(13.863) + 0.5 와 같은 값.
 * 표현의 예문 카드(e_q_examples)는 원점이 정수로 그려져 있어 범위가 더 좁게 나온다: 일곱 낱말의 자리가 모두 맞으려면 14.357 이상 14.375 미만.
 */
export const EX_GAP = 14.363;

/** 낱말 판 + 빈칸(.blank)의 폭(정답 폭의 올림 + 32) — 어휘 카드. 빈칸의 폭을 스스로 정하는 화면(표현)은 `applyEnWords` 만 쓴다 */
export function applyEnLayout(root: HTMLElement): void {
  const W = applyEnWords(root);
  if (!W) return;
  root.querySelectorAll<HTMLElement>('.blank').forEach((el) => {
    const sizer = el.querySelector('.blank-size');
    const text = (sizer ? sizer.textContent : el.textContent) ?? '';
    if (text) el.style.minWidth = px(enBlankWidth(text, W));
  });
}

// ── 다른 라벨: 폭의 올림 ────────────────────────────────────────────────────
// 실제 앱의 글은 라벨마다 그림으로 구워지고 그 폭은 정수(올림)다. 그래서
//   - 색이 다른 조각이 이어진 문장(한국어 문장의 강조 낱말)은 조각마다 올림한 폭만큼 뒤가 밀리고(조각마다 0 ~ 1 단위),
//   - 오른쪽 맞춤 라벨(출처 줄)은 글의 끝이 라벨의 끝보다 '올림한 몫'만큼 앞에 있다.

/** 요소의 글꼴 · 크기로 글자 폭(단위)을 재는 함수. 자간이 0 인 라벨에만 쓴다 */
function measurerOf(el: Element): ((s: string) => number) | null {
  const cs = getComputedStyle(el);
  const size = parseFloat(cs.fontSize) * EN_UNIT;
  if (!size) return null;
  return measurer(`${cs.fontStyle} ${cs.fontWeight} ${+size.toFixed(3)}px ${cs.fontFamily}`);
}

/** 올림한 폭에서 남는 몫(0 이상 1 미만) */
export function ceilGap(width: number): number {
  const gap = Math.ceil(width - EPS) - width;
  return gap > EPS ? gap : 0;
}

/**
 * 뒤에 다른 조각이 이어지는 조각에서 '실제 앱의 조각 폭 − 글의 폭'(단위, −1 초과 1 미만).
 * 조각의 폭은 올림이지만 **끝의 띄어쓰기는 따로 센다**: 폭 = (끝 띄어쓰기를 뺀 글)의 올림 + 띄어쓰기 폭의 내림.
 * 2026-12-24 표현 카드의 뜻 줄(글자 42 단위, 띄어쓰기 10.54): '그럼, 적어도 우비는 ' 331.62 + 10.54 = 342.16 인데 실제는 342(통째로 올림하면 343 — 초록 조각이 낱자마다 1 오른쪽이었다).
 * 앞서 본 두 곳은 어느 쪽으로 세어도 같다: '나도 그래. ' 171.06 + 10.54 → 182, 어휘 카드(50 단위, 띄어쓰기 12.55)의 '내일 ' 89.2 + 12.55 → 102.
 */
export function segGap(text: string, measure: (s: string) => number): number {
  const body = text.replace(/\s+$/, '');
  const tail = text.slice(body.length);
  if (!body || !tail) return ceilGap(measure(text));
  const gap = Math.ceil(measure(body) - EPS) + Math.floor(measure(tail) + EPS) - measure(text);
  return Math.abs(gap) > EPS ? gap : 0;
}

/** 조각의 글 가운데 마지막 줄에 놓인 부분(줄이 넘어간 조각은 줄마다 따로 그린 라벨이다) */
function lastLineText(el: HTMLElement): string {
  const text = el.textContent ?? '';
  const rects = el.getClientRects();
  if (rects.length <= 1) return text;
  const node = el.firstChild;
  if (!node || node.nodeType !== 3 || node !== el.lastChild) return text;
  const top = rects[rects.length - 1].top;
  const r = document.createRange();
  let i = text.length;
  while (i > 0) {
    r.setStart(node, i - 1);
    r.setEnd(node, i);
    const b = r.getClientRects()[0];
    // 줄 끝에서 접힌 띄어쓰기는 상자가 없다 — 거기서부터는 앞 줄이다
    if (!b || Math.abs(b.top - top) > 2) break;
    i--;
  }
  return text.slice(i);
}

/**
 * `root` 바로 아래의 조각(span · em)마다 폭을 올림한다: 뒤에 다른 조각이 이어지는 조각에 남는 몫만큼 오른쪽 여백을 준다(`segGap` — 음수일 수도 있다).
 * (실제 어휘 카드의 한국어 문장: '내일 ' 101.75 → 102, '공판' 89.2 → 90 이라 그 뒤의 글이 1.05 오른쪽에 있다)
 */
export function applySegCeil(root: HTMLElement): void {
  const els = Array.from(root.children) as HTMLElement[];
  const key = `${gen}|${root.clientWidth}|${getComputedStyle(root).fontSize}|${els.map((e) => e.textContent).join('\u0001')}`;
  if (root.dataset.segCeil === key) return;
  els.forEach((el) => {
    el.style.marginRight = '';
  });
  const gaps = els.map((el, i) => {
    if (i === els.length - 1) return 0;
    const W = measurerOf(el);
    const t = lastLineText(el);
    return W && t ? segGap(t, W) : 0;
  });
  els.forEach((el, i) => {
    if (gaps[i]) el.style.marginRight = px(gaps[i]);
  });
  root.dataset.segCeil = key;
}

/** 오른쪽 맞춤 라벨 하나: 글의 끝을 라벨의 끝에서 '올림하고 남는 몫'만큼 앞에 둔다 */
export function applyLabelCeil(el: HTMLElement): void {
  const W = measurerOf(el);
  const text = el.textContent ?? '';
  if (!W || !text) return;
  const gap = ceilGap(W(text));
  el.style.paddingRight = gap ? px(gap) : '';
}

// ── 리스닝의 문장 ───────────────────────────────────────────────────────────
// 2026-12-23 오후에 바로잡음: 아래의 '잉크 끝' 규칙은 **11월(새단장 전) 버전**의 것이다. 같은 11월 캡처의 어휘 카드(s2_c1 · m_q1 · q_done_button) ·
// 표현 카드(e_q_clean15 · e_q_answered)의 문장도 낱말 사이가 13.9 ~ 20.1 로 끝 글자에 따라 달랐다 — 그때는 모든 학습 문장이 이 방식이었다.
// 새단장(1.2.441)의 어휘 · 표현 문장은 '낱말 판'(폭 올림 + 18 — 낱말 사이 80여 곳, 표현의 'can' 뒤 18.5: 잉크 끝 규칙이면 14.65)으로 바뀌었다.
// 리스닝의 새 캡처에는 낱말이 보이는 것이 없지만(u7_lq 는 문제 상태) 두 화면이 같이 바뀐 것으로 보아 리스닝도 낱말 판일 것이다
// → 화면에는 `applyWordSlots`(낱말 판)를 쓰고, 예전 규칙 `applyInkPlates` 는 실제 앱에서 리스닝의 결과 화면을 확인할 때까지 남겨 둔다.

/**
 * `root`(리스닝 문장의 <p>) 안의 낱말 칸(.lq-w)을 어휘 카드와 같은 낱말 판으로: 칸의 폭 = 토막 폭의 올림(끝 문장부호 · 줄임말의 규칙은 `enSlot`), 칸 사이(.lq-sp) 18 단위.
 * 칸 안의 글자는 그대로 흘린다(문장부호를 오른쪽 끝에 붙이는 0 ~ 2 단위의 자리 맞춤은 하지 않는다).
 */
export function applyWordSlots(root: HTMLElement): void {
  const cs = getComputedStyle(root);
  const size = Math.round(parseFloat(cs.fontSize) * EN_UNIT);
  if (!size) return;
  const W = measurer(`${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`);
  if (!W) return;
  const gap = px(Math.floor((EN_GAP * size) / EN_SIZE + EPS) - W(' '));
  root.querySelectorAll<HTMLElement>('.lq-w').forEach((el) => {
    const t = el.textContent ?? '';
    el.style.width = t ? px(enSlot(splitEnWord(t), W).width) : '';
  });
  root.querySelectorAll<HTMLElement>('.lq-sp').forEach((el) => {
    el.style.wordSpacing = gap;
  });
  // 줄의 마지막 낱말(.lq-eol): 낱말 사이의 줄(::after)을 긋지 않는다 — 실제 1.2.445 에서 줄 끝의 밑줄은 낱말 칸에서 끝난다
  // (r24_lq_q1: 첫 줄의 회색 줄 x 90 ~ 981 = 마지막 낱말 'mistakes' 의 칸 끝. 11월 버전은 18 더 나갔다)
  const ws = Array.from(root.querySelectorAll<HTMLElement>('.lq-w'));
  const tops = ws.map((el) => el.getBoundingClientRect().top);
  ws.forEach((el, i) => {
    el.classList.toggle('lq-eol', i + 1 < ws.length && tops[i + 1] > tops[i] + 2);
  });
}

// ── 11월 버전의 리스닝 문장: 낱말 칸 = 글자의 오른쪽 잉크 끝 ─────────────────
// (그때의) 리스닝 카드의 문장은 지금의 어휘 카드와 다른 라벨로 그려졌다: 낱말 칸의 폭이 '글자 폭'(다음 글자가 놓일 자리)이 아니라
// 마지막 글자의 **잉크가 끝나는 곳**까지다. 그래서 낱말 사이가 끝 글자에 따라 다르다 — 오른쪽 여백이 큰 글자(I · d · n)로 끝나면 좁고
// (글자 폭 + 13.8), 여백이 없는 글자(f · y · k · r)로 끝나면 넓다(+ 19.8).
// 2026-12-23: 예전 실제 캡처 다섯 장(l_perfect · l_good · l_nicetry · l_mc_done · l_tip)의 낱말 36개에서
// '다음 낱말까지의 거리 − 잉크의 오른쪽 끝' = 18.8 ± 0.7(글자 폭으로 세면 16.4 ± 1.75).
// 잉크의 끝은 canvas 의 actualBoundingBoxRight 로 읽는데, 제 크기(64)로 재면 글자 그림의 칸(정수)에 맞춰 0 ~ 0.6 크게 나오고 그 몫이 기기마다 다르다
// (Windows 의 Chrome 과 폰이 낱말마다 1 단위씩 달랐다) → 여덟 배 크기로 재서 나눈다(윤곽의 끝에 1/8 단위까지 가깝다).

/** 리스닝 문장의 낱말 칸 = 잉크의 오른쪽 끝 + 이 값(단위, 글자 64 기준) */
export const INK_PAD = 0.75;
/** 리스닝 문장의 낱말 칸 사이(단위, 글자 64 기준) */
export const INK_GAP = 18;

/** 잉크를 잴 때 키우는 배수 */
const INK_ZOOM = 8;

/** `font(px)` 가 만드는 글꼴 문자열로 글의 오른쪽 잉크 끝(크기 `size` 기준 단위)을 재는 함수 */
function inkMeasurer(size: number, font: (px: number) => string): ((s: string) => number) | null {
  const big = font(size * INK_ZOOM);
  if (!measurer(big)) return null;
  const c = ctx;
  if (!c) return null;
  return (s: string) => {
    const key = `${big}\n${s}`;
    let r = inks.get(key);
    if (r === undefined) {
      c.font = big;
      const m = c.measureText(s);
      r = (Number.isFinite(m.actualBoundingBoxRight) ? m.actualBoundingBoxRight : m.width) / INK_ZOOM;
      inks.set(key, r);
    }
    return r;
  };
}

/**
 * (11월 버전의 규칙 — 지금 화면은 `applyWordSlots` 를 쓴다)
 * `root`(리스닝 문장의 <p>) 안의 낱말(.lq-w)마다 폭을 '잉크의 오른쪽 끝 + 0.75' 로, 낱말 사이의 띄어쓰기(.lq-sp)를 18 단위로 맞춘다.
 * 낱말 안의 글자는 그대로 흘린다(끝 문장부호 · 줄임말도 한 덩어리 — 실제는 따로 그려 1 ~ 2 단위 어긋나지만 규칙을 다 읽지 못했다).
 */
export function applyInkPlates(root: HTMLElement): void {
  const cs = getComputedStyle(root);
  const size = Math.round(parseFloat(cs.fontSize) * EN_UNIT);
  if (!size) return;
  const font = (n: number) => `${cs.fontStyle} ${cs.fontWeight} ${n}px ${cs.fontFamily}`;
  const W = measurer(font(size));
  const ink = inkMeasurer(size, font);
  if (!W || !ink) return;
  const k = size / EN_SIZE;
  const gap = px(INK_GAP * k - W(' '));
  root.querySelectorAll<HTMLElement>('.lq-w').forEach((el) => {
    const t = el.textContent ?? '';
    el.style.width = t ? px(ink(t) + INK_PAD * k) : '';
  });
  root.querySelectorAll<HTMLElement>('.lq-sp').forEach((el) => {
    el.style.wordSpacing = gap;
  });
}

// ── 표현 퀴즈의 낱말 칩 ─────────────────────────────────────────────────────
// 표현 카드의 빈칸(길이 보기 뒤) · 맞힌 뒤의 초록 낱말은 낱말마다 칩 하나다(칩 사이 18 · 글자의 원점은 칩의 왼쪽 끝 + 16).
// 새 버전(1.2.445, 2026-12-24 실제 화면 r24_eq_q1_len · _done): 칩의 폭 = **낱말 폭의 올림 + 36**(왼쪽 16 + 오른쪽 20 — `EQ_CHIP_PAD`).
//   you 138 · should 228 · bring 181 (낱말 폭 101.594 · 191.656 · 144.313). 길이 보기 · 입력 중 · 맞힌 뒤 모두 같은 폭이다.
//   같은 버전의 어휘 카드의 빈칸은 '올림 + 32' 다(horrors 238) — 표현의 칩이 4 넓다.
//
// 11월 버전의 칩은 달랐다 — 예전 캡처(e_q_answered · e_q_clean14)의 칩 아홉:
//   Is 83 · this 138 · the 124 · bus 137 · to 91 · That 163 · s 66 · great 182 · news 183
// 그때는 글자마다 따로 놓이는 라벨이었다: 앞 글자들은 저마다 **반올림한 폭**만큼 나아가고(커닝 없음),
// 칩은 **마지막 글자의 잉크가 끝나는 곳에서 20 뒤**에 끝난다 — 아홉이 모두 맞는다(`eqChipWidthNov`, 지금은 쓰지 않는다).

/** 낱말 칩의 폭 = 낱말 폭의 올림 + 이 값(단위, 글자 64 기준 — 왼쪽 16 + 오른쪽 20) */
export const EQ_CHIP_PAD = 36;

/** 11월 버전의 칩: 폭 = 글자 줄의 잉크 끝 + 이 값(단위, 글자 64 기준 — 왼쪽 16 + 오른쪽 20) */
export const EQ_CHIP_PAD_NOV = 36;

/** 11월 버전의 낱말 칩의 폭(단위). `measure` = 글자 폭, `ink` = 글자의 오른쪽 잉크 끝, `k` = 글자 크기 / 64 */
export function eqChipWidthNov(word: string, measure: (s: string) => number, ink: (s: string) => number, k = 1): number {
  const ch = Array.from(word);
  if (!ch.length) return 0;
  let w = 0;
  for (let i = 0; i < ch.length - 1; i++) w += Math.floor(measure(ch[i]) + 0.5);
  return Math.floor(w + ink(ch[ch.length - 1]) + EQ_CHIP_PAD_NOV * k + 0.5 + EPS);
}

/** `root`(표현 카드의 영어 문장) 안의 칩(`data-eqw` = 그 칸의 낱말)에 폭을 입힌다: 낱말 폭의 올림 + 36(친 글이 더 길면 칩이 늘어나도록 최소 폭으로) */
export function applyEqChips(root: HTMLElement): void {
  const cs = getComputedStyle(root);
  const size = Math.round(parseFloat(cs.fontSize) * EN_UNIT);
  if (!size) return;
  const W = measurer(`${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`);
  if (!W) return;
  const pad = (EQ_CHIP_PAD * size) / EN_SIZE;
  root.querySelectorAll<HTMLElement>('[data-eqw]').forEach((el) => {
    const t = el.dataset.eqw ?? '';
    el.style.minWidth = t ? px(Math.ceil(W(t) - EPS) + pad) : '';
  });
}
