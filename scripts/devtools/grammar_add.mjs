// 문법 자료(public/data/grammar/g-XX.json)에 새 문장 · 새 주제를 조각 파일로 써서 얹는다.
// 사용법:
//   node scripts/devtools/grammar_add.mjs --topics                주제 표(레벨 · id · 이름 · 갈래 · 문장 수 · 파일)
//   node scripts/devtools/grammar_add.mjs --show <주제 id>         그 주제의 요약 · 설명글 · 지금 있는 문장(보기 · 다른 답까지)
//   node scripts/devtools/grammar_add.mjs <조각.json> --check      조각만 검사(파일은 건드리지 않는다)
//   node scripts/devtools/grammar_add.mjs <조각.json>              검사에 통과하면 얹는다
//   node scripts/devtools/grammar_add.mjs --lint <g-XX.json>      그 파일을 새 문장 규칙으로 다시 검사(주제마다 8번째 문장부터, 새 주제 파일은 전부)
//   node scripts/devtools/grammar_add.mjs --format [g-XX.json]    문법 파일을 정해진 줄 모양으로 다시 쓴다(내용은 그대로 — 손으로 고친 뒤에 돌린다. 여럿이 같이 일할 때는 제 파일만)
//   node scripts/devtools/grammar_add.mjs --patch <덧댐.json> [--check]   이미 있는 문장을 고친다
//       [{ "id", "en"?, "ko"?, "distractors"?, "alts"?(통째로 바꿈 · [] 이면 지움), "addAlts"?([{ en, note }] 를 덧붙임) }]
// 조각 파일: { "file": "g-04.json", "topics": [ … ], "sentences": [ … ] }
//   - sentences 만 있으면 file 은 없어도 된다: 문장은 그 주제가 든 파일에, 같은 주제의 마지막 문장 뒤에 들어간다.
//   - topics 가 있으면 file 이 있어야 한다(없는 파일이면 새로 만든다). 새 주제의 문장도 그 파일에 들어간다.
//   - 문장의 id 는 '<주제 id>-NN' 이고 번호는 지금 있는 문장 다음부터 차례로 이어야 한다.
// 새 문장 규칙(검증기 규칙 + 더 엄한 것): 낱말 4 ~ 12개 · 숫자 없음 · 보기(distractors) 2 ~ 3개 · ko 는 문장부호로 끝남 ·
//   이미 있는 문장과 같은 영어 문장 금지 · 다른 답(alts)의 설명은 해요체 · 문장 첫 낱말이 사람 · 곳 이름이면 PROPER_FIRST(src/lib/grammar.ts)에 든 이름만.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDir, validateGrammar, tokenize } from '../lib/validate-extra.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = join(root, 'public', 'data', 'grammar');
const args = process.argv.slice(2);

// ── 줄 모양 ──────────────────────────────────────────────
const inline = (v) => {
  if (Array.isArray(v)) {
    if (!v.length) return '[]';
    if (v.every((x) => typeof x !== 'object' || x === null)) return `[${v.map((x) => JSON.stringify(x)).join(', ')}]`;
    return `[ ${v.map(inline).join(', ')} ]`;
  }
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    return ks.length ? `{ ${ks.map((k) => `${JSON.stringify(k)}: ${inline(v[k])}`).join(', ')} }` : '{}';
  }
  return JSON.stringify(v);
};

function topicText(t) {
  const head = Object.keys(t)
    .filter((k) => k !== 'lesson')
    .map((k) => `${JSON.stringify(k)}: ${inline(t[k])}`)
    .join(', ');
  const out = ['    {', `      ${head}${t.lesson ? ',' : ''}`];
  if (t.lesson) {
    out.push('      "lesson": {');
    const ks = Object.keys(t.lesson);
    ks.forEach((k, i) => {
      const comma = i < ks.length - 1 ? ',' : '';
      if (k === 'blocks' && Array.isArray(t.lesson.blocks)) {
        out.push('        "blocks": [');
        t.lesson.blocks.forEach((b, j) => out.push(`          ${inline(b)}${j < t.lesson.blocks.length - 1 ? ',' : ''}`));
        out.push(`        ]${comma}`);
      } else out.push(`        ${JSON.stringify(k)}: ${inline(t.lesson[k])}${comma}`);
    });
    out.push('      }');
  }
  out.push('    }');
  return out.join('\n');
}

function sentenceText(s) {
  const { alts, ...rest } = s;
  const head = Object.keys(rest)
    .map((k) => `${JSON.stringify(k)}: ${inline(rest[k])}`)
    .join(', ');
  if (!alts) return `    { ${head} }`;
  if (alts.length < 2) return `    { ${head},\n      "alts": ${inline(alts)} }`;
  return `    { ${head},\n      "alts": [\n${alts.map((x) => `        ${inline(x)}`).join(',\n')}\n      ] }`;
}

export function formatPack(data) {
  const extra = Object.keys(data).filter((k) => k !== 'topics' && k !== 'sentences');
  if (extra.length) throw new Error(`모르는 열쇠: ${extra.join(', ')}`);
  // 문장 목록은 주제가 바뀔 때마다 한 줄 띈다
  const ss = data.sentences ?? [];
  const lines = ss.map((x, i) => `${i > 0 && ss[i - 1].topic !== x.topic ? '\n' : ''}${sentenceText(x)}`);
  return `{\n  "topics": [\n${(data.topics ?? []).map(topicText).join(',\n')}\n  ],\n  "sentences": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 줄 끝은 LF 로 보고 견준다(git 이 작업 폴더의 파일을 CRLF 로 바꿔 놓아도 '줄 모양이 다름' 이 뜨지 않게)
const readPacks = () => loadDir(dir).map(({ file, text }) => ({ file, text: text.replace(/\r\n/g, '\n'), data: JSON.parse(text) }));
function writePack(file, data) {
  const text = formatPack(data);
  if (!same(JSON.parse(text), data)) throw new Error(`${file}: 다시 읽은 내용이 다름`);
  writeFileSync(join(dir, file), text);
}

// ── 새 문장 · 새 주제 규칙 ────────────────────────────────
const PROPER_FIRST = new Set(
  (readFileSync(join(root, 'src', 'lib', 'grammar.ts'), 'utf8').match(/const PROPER_FIRST = new Set\(\[([^\]]+)\]\)/)?.[1] ?? '').split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean),
);
/** 문장 첫머리에 오는 대문자 낱말 가운데 이름이 아닌 것(월 · 요일 …)은 문장 중간에서도 대문자다 → 카드도 대문자여야 한다 */
const CAP_WORDS = new Set(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December', 'Christmas', 'English', 'Korean', 'French', 'Japanese', 'Chinese', 'Spanish']);
/** 문장 첫머리에만 나오기 쉬운 보통 낱말(이름이 아님) */
const LOWER_OK = new Set('a an the this that these those there here it he she we they you my your his her our their its what which who whose whom where when why how do does did is are am was were be been being have has had having can could will would shall should may might must if unless although though because since while when whenever wherever whoever whatever whichever never rarely seldom hardly scarcely little only not no nor neither either both all some any each every most many much few several one two three please let lets thank thanks sorry yes ok okay maybe perhaps actually honestly unfortunately luckily fortunately sometimes usually often always today tomorrow yesterday tonight now then so but and or as at by for from in into of on to with without after before during until under over between about against through nobody nothing nowhere nobody none everyone everybody everything someone somebody something anyone anybody anything people students children kids parents teachers doctors workers customers visitors passengers tourists'.split(' '));
const NAMEISH = /^(Mr|Mrs|Ms|Dr|Mom|Dad|Grandma|Grandpa)$/;
const polite = (m) => /[요죠다]\??[.!?]?['’)]?$/.test(m.trim()) || /[?？]$/.test(m.trim());
const key = (en) => en.toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/\s+/g, ' ').trim();

function strictSentence(s, at, errors, warnings, others) {
  const tk = typeof s.en === 'string' ? tokenize(s.en) : null;
  if (!tk) return;
  const n = tk.tokens.length;
  if (n < 4 || n > 12) errors.push(`${at}: 낱말은 4 ~ 12개 (${n})`);
  if (/[0-9]/.test(s.en)) errors.push(`${at}: 숫자는 글자로 쓴다`);
  if (!Array.isArray(s.distractors) || s.distractors.length < 2 || s.distractors.length > 3) errors.push(`${at}: 보기(distractors)는 2 ~ 3개`);
  else if (new Set(s.distractors.map((d) => String(d).toLowerCase())).size !== s.distractors.length) errors.push(`${at}: 보기가 겹침`);
  if (typeof s.ko !== 'string' || !/[.?!]$/.test(s.ko.trim())) errors.push(`${at}: ko 는 문장부호로 끝난다`);
  const extra = Object.keys(s).filter((k) => !['id', 'topic', 'ko', 'en', 'distractors', 'alts'].includes(k));
  if (extra.length) errors.push(`${at}: 모르는 열쇠 (${extra.join(', ')})`);
  const first = tk.tokens[0];
  if (/^[A-Z][a-z]+$/.test(first) && !PROPER_FIRST.has(first) && (CAP_WORDS.has(first) || NAMEISH.test(first)) && !tk.tokens.slice(1).includes(first))
    errors.push(`${at}: 첫 낱말 ${first} 는 카드에서 소문자가 된다 — 문장 첫머리에 두지 않는다`);
  else if (/^[A-Z][a-z]+$/.test(first) && !PROPER_FIRST.has(first) && !tk.tokens.slice(1).includes(first) && !others.some((o) => tokenize(o.en)?.tokens.slice(1).includes(first.toLowerCase())) && !LOWER_OK.has(first.toLowerCase()))
    warnings.push(`${at}: 첫 낱말 ${first} 가 이름이면 카드에서 소문자가 된다(PROPER_FIRST 에 든 이름만 문장 첫머리에)`);
  for (const [k, a] of (s.alts ?? []).entries()) {
    if (typeof a?.note === 'string' && !polite(a.note)) errors.push(`${at} alt#${k + 1}: 설명은 해요체 문장으로 끝낸다`);
    if (typeof a?.en === 'string' && key(a.en) === key(s.en)) errors.push(`${at} alt#${k + 1}: 정답과 같은 문장`);
  }
  const mine = key(s.en);
  const dup = others.find((o) => o.id !== s.id && key(o.en) === mine);
  if (dup) errors.push(`${at}: 같은 영어 문장이 이미 있음 (${dup.id})`);
  const set = new Set(mine.split(' '));
  for (const o of others) {
    if (o.id === s.id || o.topic !== s.topic) continue;
    const b = new Set(key(o.en).split(' '));
    const inter = [...set].filter((x) => b.has(x)).length;
    if (inter / (set.size + b.size - inter) >= 0.7) warnings.push(`${at}: ${o.id} 와 많이 닮음 — ${o.en}`);
  }
}

function strictTopic(t, at, errors, levels) {
  if (levels.filter((l) => l === t.level).length > 1) errors.push(`${at}: level ${t.level} 이 다른 주제와 겹침`);
  const l = t.lesson ?? {};
  if (typeof l.key !== 'string' || !l.key) errors.push(`${at}: lesson.key(요약 카드의 머리말) 가 없음`);
  if (typeof l.summary !== 'string' || l.summary.length < 15 || l.summary.length > 70 || !polite(l.summary)) errors.push(`${at}: lesson.summary 는 15 ~ 70자의 해요체 한 문장`);
  const bs = Array.isArray(l.blocks) ? l.blocks : [];
  if (bs.length < 8 || bs.length > 16) errors.push(`${at}: lesson.blocks 는 8 ~ 16개`);
  if (bs.filter((b) => b.t === 'ex').length < 3) errors.push(`${at}: 예문(ex)은 3개 이상`);
  if (bs.filter((b) => b.t === 'h').length < 2) errors.push(`${at}: 소제목(h)은 2개 이상`);
  if (!bs.some((b) => b.t === 'tip')) errors.push(`${at}: tip 이 없음`);
  if (bs[0]?.t !== 'p') errors.push(`${at}: 첫 블록은 p`);
  bs.forEach((b, k) => {
    if ((b.t === 'p' || b.t === 'tip') && typeof b.text === 'string' && !polite(b.text.replace(/[=*]+$/g, ''))) errors.push(`${at} block#${k + 1}: 해요체 문장으로 끝낸다`);
    if (b.t === 'ex' && !b.hl) errors.push(`${at} block#${k + 1}: ex 에 hl(강조할 글자)이 없음`);
  });
}

// ── 명령 ─────────────────────────────────────────────────
if (args[0] === '--format') {
  for (const p of readPacks().filter((x) => !args[1] || x.file === args[1])) {
    const text = formatPack(p.data);
    if (!same(JSON.parse(text), p.data)) throw new Error(`${p.file}: 다시 읽은 내용이 다름`);
    if (text !== p.text) {
      writeFileSync(join(dir, p.file), text);
      console.log(`${p.file}: 줄 모양을 다시 맞춤`);
    } else console.log(`${p.file}: 그대로`);
  }
  process.exit(0);
}

if (args[0] === '--topics') {
  const packs = readPacks();
  const rows = packs.flatMap((p) => p.data.topics.map((t) => ({ t, file: p.file, n: packs.flatMap((q) => q.data.sentences).filter((s) => s.topic === t.id).length })));
  const ord = (lv) => lv.split('-').map(Number).reduce((a, b) => a * 10 + b);
  rows.sort((a, b) => ord(a.t.level) - ord(b.t.level));
  for (const { t, file, n } of rows) console.log(`${t.level}\t${t.id}\t${t.title}\t${t.category}\t문장 ${n}\t${file}`);
  process.exit(0);
}

if (args[0] === '--show') {
  const packs = readPacks();
  const t = packs.flatMap((p) => p.data.topics).find((x) => x.id === args[1]);
  if (!t) {
    console.error('그런 주제가 없음');
    process.exit(1);
  }
  console.log(`[${t.level}] ${t.id} — ${t.title} (${t.category})`);
  console.log(`요약: ${t.lesson.summary}`);
  for (const b of t.lesson.blocks) {
    if (b.t === 'ex') console.log(`  예) ${b.en} — ${b.ko}`);
    else if (b.t === 'chunks') console.log(`  틀) ${b.parts.map((x) => `${x.text}(${x.label})`).join(' + ')}`);
    else console.log(`  ${b.t === 'h' ? '■' : b.t === 'tip' ? 'TIP' : ' '} ${b.text}`);
  }
  for (const s of packs.flatMap((p) => p.data.sentences).filter((x) => x.topic === t.id))
    console.log(`${s.id} | ${s.en} | ${s.ko} | 보기: ${s.distractors.join(', ')}${s.alts ? ` | 다른 답: ${s.alts.map((a) => `${a.en} (${a.note})`).join(' / ')}` : ''}`);
  process.exit(0);
}

if (args[0] === '--lint') {
  const packs = readPacks();
  const p = packs.find((x) => x.file === args[1]);
  if (!p) {
    console.error('그런 파일이 없음');
    process.exit(1);
  }
  const errors = [];
  const warnings = [];
  const res = validateGrammar(packs.map(({ file, text }) => ({ file, text })));
  errors.push(...res.errors.filter((e) => e.startsWith(p.file)));
  if (formatPack(p.data) !== p.text) errors.push(`${p.file}: 줄 모양이 다름 — --format 을 돌린다`);
  const all = packs.flatMap((x) => x.data.sentences);
  const oldFile = /^g-0[1-3]\.json$/.test(p.file);
  const seen = new Map();
  let checked = 0;
  for (const s of p.data.sentences) {
    const n = (seen.get(s.topic) ?? 0) + 1;
    seen.set(s.topic, n);
    if (s.id !== `${s.topic}-${String(n).padStart(2, '0')}`) errors.push(`${s.id}: 번호가 차례대로가 아님(${n}번째)`);
    if (oldFile && n <= 7) continue;
    checked++;
    strictSentence(s, s.id, errors, warnings, all);
  }
  if (!oldFile) {
    const levels = packs.flatMap((x) => x.data.topics.map((t) => t.level));
    p.data.topics.forEach((t) => strictTopic(t, `topic ${t.id}`, errors, levels));
  }
  warnings.forEach((w) => console.log(`주의 ${w}`));
  errors.forEach((e) => console.log(`오류 ${e}`));
  console.log(`${p.file}: 문장 ${checked}개를 봄 · 오류 ${errors.length} · 주의 ${warnings.length}`);
  process.exit(errors.length ? 1 : 0);
}

if (args[0] === '--patch') {
  // 이미 있는 문장을 고친다: [{ "id", "en"?, "ko"?, "distractors"?, "alts"?(통째로 바꿈), "addAlts"?(덧붙임) }]
  const packs = readPacks();
  const list = JSON.parse(readFileSync(args[1], 'utf8'));
  const errors = [];
  const touched = new Set();
  const byId = new Map(packs.flatMap((p) => p.data.sentences.map((s) => [s.id, { s, p }])));
  for (const [i, e] of list.entries()) {
    const at = `#${i + 1} ${e?.id}`;
    const hit = byId.get(e?.id);
    if (!hit) {
      errors.push(`${at}: 그런 문장이 없음`);
      continue;
    }
    const bad = Object.keys(e).filter((k) => !['id', 'en', 'ko', 'distractors', 'alts', 'addAlts'].includes(k));
    if (bad.length) errors.push(`${at}: 모르는 열쇠 (${bad.join(', ')})`);
    const { s, p } = hit;
    const before = JSON.stringify(s);
    if (typeof e.en === 'string') s.en = e.en;
    if (typeof e.ko === 'string') s.ko = e.ko;
    if (Array.isArray(e.distractors)) s.distractors = e.distractors;
    // 열쇠의 차례는 id · topic · ko · en · distractors · alts 그대로 둔다
    if (Array.isArray(e.alts)) {
      delete s.alts;
      if (e.alts.length) s.alts = e.alts;
    }
    for (const a of e.addAlts ?? []) {
      if ((s.alts ?? []).some((x) => key(x.en) === key(a.en))) errors.push(`${at}: 이미 있는 다른 답 — ${a.en}`);
      else s.alts = [...(s.alts ?? []), a];
    }
    for (const [k, a] of (s.alts ?? []).entries()) {
      if (typeof a?.en !== 'string' || typeof a?.note !== 'string') errors.push(`${at} alt#${k + 1}: en · note 가 있어야 함`);
      else if (!polite(a.note)) errors.push(`${at} alt#${k + 1}: 설명은 해요체 문장으로 끝낸다`);
      if (typeof a?.en === 'string' && key(a.en) === key(s.en)) errors.push(`${at} alt#${k + 1}: 정답과 같은 문장`);
      if (typeof a?.en === 'string' && tokenize(a.en)?.end !== tokenize(s.en)?.end) errors.push(`${at} alt#${k + 1}: 끝 문장부호가 정답과 다름`);
    }
    if (new Set((s.distractors ?? []).map((d) => String(d).toLowerCase())).size !== (s.distractors ?? []).length) errors.push(`${at}: 보기가 겹침`);
    if (typeof e.en === 'string') {
      const dup = [...byId.values()].find((o) => o.s.id !== s.id && key(o.s.en) === key(s.en));
      if (dup) errors.push(`${at}: 같은 영어 문장이 이미 있음 (${dup.s.id})`);
    }
    if (JSON.stringify(s) === before) errors.push(`${at}: 바뀌는 것이 없음`);
    else touched.add(p.file);
  }
  const res = validateGrammar(packs.map((p) => ({ file: p.file, text: JSON.stringify(p.data) })));
  errors.push(...res.errors);
  errors.forEach((x) => console.log(`오류 ${x}`));
  if (errors.length) {
    console.log(`오류 ${errors.length}개 — 얹지 않음`);
    process.exit(1);
  }
  if (args.includes('--check')) console.log(`검사 통과: 문장 ${list.length}개를 고칠 수 있음 (${[...touched].join(', ')})`);
  else {
    for (const p of packs) if (touched.has(p.file)) writePack(p.file, p.data);
    console.log(`문장 ${list.length}개를 고침 (${[...touched].join(', ')})`);
  }
  process.exit(0);
}

const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('조각 파일을 주세요');
  process.exit(2);
}
const checkOnly = args.includes('--check');
let frag;
try {
  frag = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`조각 파일의 JSON 이 틀림: ${e.message}`);
  process.exit(1);
}
const fTopics = Array.isArray(frag.topics) ? frag.topics : [];
const fSents = Array.isArray(frag.sentences) ? frag.sentences : [];
if (!fTopics.length && !fSents.length) {
  console.error('조각 파일에 topics · sentences 가 없음');
  process.exit(1);
}
const packs = readPacks();
const errors = [];
const warnings = [];
if (fTopics.length && !/^g-\d\d\.json$/.test(frag.file ?? '')) errors.push("topics 가 있으면 file('g-NN.json')이 있어야 함");
const homeOf = new Map(packs.flatMap((p) => p.data.topics.map((t) => [t.id, p.file])));
for (const t of fTopics) {
  if (homeOf.has(t.id)) errors.push(`topic ${t.id}: 이미 있는 주제`);
  else homeOf.set(t.id, frag.file);
}
// 얹은 모습을 만들어 통째로 검사한다
const next = new Map(packs.map((p) => [p.file, { topics: [...p.data.topics], sentences: [...p.data.sentences] }]));
if (fTopics.length && frag.file) {
  if (!next.has(frag.file)) next.set(frag.file, { topics: [], sentences: [] });
  next.get(frag.file).topics.push(...fTopics);
}
const counts = new Map();
for (const p of packs) for (const s of p.data.sentences) counts.set(s.topic, (counts.get(s.topic) ?? 0) + 1);
for (const s of fSents) {
  const home = homeOf.get(s.topic);
  if (!home || !next.has(home)) {
    errors.push(`${s.id}: 없는 주제 (${s.topic})`);
    continue;
  }
  const n = (counts.get(s.topic) ?? 0) + 1;
  counts.set(s.topic, n);
  if (s.id !== `${s.topic}-${String(n).padStart(2, '0')}`) errors.push(`${s.id}: id 는 ${s.topic}-${String(n).padStart(2, '0')} 이어야 함(번호를 차례로 잇는다)`);
  const list = next.get(home).sentences;
  let at = -1;
  list.forEach((x, i) => {
    if (x.topic === s.topic) at = i;
  });
  if (at < 0) list.push(s);
  else list.splice(at + 1, 0, s);
}
const res = validateGrammar([...next].map(([f, data]) => ({ file: f, text: JSON.stringify(data) })));
const mine = new Set(fSents.map((s) => s.id));
const mineTopics = new Set(fTopics.map((t) => t.id));
errors.push(...res.errors.filter((e) => [...mine].some((id) => e.includes(`(${id})`)) || [...mineTopics].some((id) => e.includes(`(${id})`)) || e.includes('JSON')));
warnings.push(...res.warnings.filter((w) => [...mineTopics].some((id) => w.includes(`topic ${id}:`))));
const all = [...next.values()].flatMap((d) => d.sentences);
for (const s of fSents) strictSentence(s, s.id, errors, warnings, all);
const levels = [...next.values()].flatMap((d) => d.topics.map((t) => t.level));
for (const t of fTopics) {
  strictTopic(t, `topic ${t.id}`, errors, levels);
  const n = fSents.filter((s) => s.topic === t.id).length;
  if (n < 12) errors.push(`topic ${t.id}: 새 주제의 문장은 12개 이상 (${n})`);
}
warnings.forEach((w) => console.log(`주의 ${w}`));
errors.forEach((e) => console.log(`오류 ${e}`));
console.log(`조각: 주제 ${fTopics.length}개 · 문장 ${fSents.length}개 — 오류 ${errors.length} · 주의 ${warnings.length}`);
if (errors.length) process.exit(1);
if (checkOnly) process.exit(0);
const touched = new Set([...fSents.map((s) => homeOf.get(s.topic)), ...(fTopics.length ? [frag.file] : [])]);
for (const f of touched) {
  writePack(f, next.get(f));
  console.log(`${f}: 주제 ${next.get(f).topics.length}개 · 문장 ${next.get(f).sentences.length}개`);
}
