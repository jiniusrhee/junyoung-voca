// 새 단어를 조각 파일로 써서 단어 팩에 얹는다.
// 사용법:
//   node scripts/devtools/words_add.mjs <조각.json> --check   조각만 검사(팩은 건드리지 않는다)
//   node scripts/devtools/words_add.mjs <조각.json>           검사에 통과하면 level-XX.json 의 끝에 얹는다
//   node scripts/devtools/words_add.mjs --roots               지금 팩에 든 어원 조각(t · m · 어근인지 · 쓰인 낱말)
//   node scripts/devtools/words_add.mjs --lint <레벨>          이미 팩에 든 그 레벨의 낱말을 새 낱말 규칙으로 다시 검사
//   node scripts/devtools/words_add.mjs --ids [레벨부터]       팩에 든 낱말을 레벨마다 한 줄씩(낱말 · 품사 · 첫 뜻) — 뜻이 가까운 낱말을 alts 에 넣을 때 본다
//   node scripts/devtools/words_add.mjs --uses <낱말>          그 낱말이 정답 · alts 로 쓰인 문장(레벨 · 표제어 · 문장) — 닮은 문장 · 서로 받아 주는지 볼 때
// 조각 파일은 { "words": [ … ] } 꼴이고 낱말마다 level 이 들어 있어야 한다(CONTENT.md 의 규칙 + 아래의 '새 낱말 규칙').
// 새 낱말 규칙: 문장 2개 · 문장마다 alts 2 ~ 3개 · ko 의 강조 한 쌍 · nuance · etym · ipa · def · forms 가 모두 있어야 하고,
//   alts 의 설명(m)에 정답 낱말을 쓰지 않는다.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePacks, loadPacks } from '../lib/validate.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = join(root, 'public', 'data', 'words');
const args = process.argv.slice(2);

function strict(w, errors, at) {
  const need = (ok, msg) => {
    if (!ok) errors.push(`${at}: ${msg}`);
  };
  need(Array.isArray(w.meanings) && w.meanings.length >= 1 && w.meanings.length <= 3, 'meanings 는 1 ~ 3개');
  need(Array.isArray(w.sentences) && w.sentences.length === 2, '문장은 2개');
  need(typeof w.nuance === 'string' && w.nuance.length >= 20 && w.nuance.length <= 220, 'nuance 는 20 ~ 220자');
  need(w.etym && typeof w.etym === 'object', 'etym 이 없음');
  need(typeof w.ipa === 'string' && /^\/[^/]+\/$/.test(w.ipa), 'ipa 는 /…/ 꼴');
  need(typeof w.def === 'string' && w.def.length >= 12 && w.def.length <= 130 && /^[\x20-\x7e]+$/.test(w.def), 'def 는 12 ~ 130자의 영어 풀이');
  need(Array.isArray(w.forms) && w.forms.every((f) => typeof f === 'string' && /^[A-Za-z][A-Za-z' -]* \([^()]+\)$/.test(f)), "forms 는 'form (라벨)' 의 배열");
  need(typeof w.id === 'string' && /^[a-z][a-z_' -]*$/.test(w.id), 'id 는 소문자');
  const base = String(w.word || '').toLowerCase();
  (w.sentences || []).forEach((s, j) => {
    const sat = `${at} 문장${j + 1}`;
    const bad = (ok, msg) => {
      if (!ok) errors.push(`${sat}: ${msg}`);
    };
    bad(typeof s.en === 'string' && !/^\s*___/.test(s.en), '문장 첫 낱말에 빈칸을 두지 않는다');
    bad(typeof s.en === 'string' && /[.!?]["']?$/.test(s.en.trim()), 'en 은 문장부호로 끝난다');
    bad(typeof s.ko === 'string' && (s.ko.match(/\*\*/g) || []).length === 2, 'ko 의 **강조** 는 한 쌍');
    if (s.ctx !== undefined) bad(typeof s.ctx === 'string' && !/[.。]$/.test(s.ctx), 'ctx 는 마침표 없이');
    bad(Array.isArray(s.alts) && s.alts.length >= 2 && s.alts.length <= 3, 'alts 는 2 ~ 3개');
    const ans = String(s.answer || '').toLowerCase();
    (s.alts || []).forEach((a, k) => {
      const m = String(a.m || '').toLowerCase();
      const hit = [ans, base].filter((x) => x && new RegExp(`(^|[^a-z])${x.replace(/[^a-z]/g, '.')}([^a-z]|$)`).test(m));
      if (hit.length) errors.push(`${sat} alts${k + 1}: 설명에 정답 낱말(${hit[0]})이 들어 있음`);
      if (a.m && !/[요죠다]\??[.!?]?['’)]?$/.test(String(a.m).trim()) && !/[?？]$/.test(String(a.m).trim())) errors.push(`${sat} alts${k + 1}: 설명은 해요체 문장으로 끝낸다`);
    });
    if (typeof s.en === 'string' && typeof s.answer === 'string') {
      const blanks = (s.en.match(/___/g) || []).length;
      if (blanks === 1 && /\s/.test(s.answer.trim()) === false) {
        const filled = s.en.replace('___', s.answer);
        if (/\b(a|an)\s+___/i.test(s.en)) {
          const an = /\ban\s+___/i.test(s.en);
          const vowel = /^[aeiou]/i.test(s.answer);
          if (an !== vowel && !/^(hour|honest|uni|use|eu|one)/i.test(s.answer)) errors.push(`${sat}: a/an 이 정답(${s.answer})과 맞지 않음 — ${filled}`);
        }
      }
    }
  });
}

if (args[0] === '--roots') {
  const seen = new Map();
  for (const { text } of loadPacks(dir)) {
    for (const w of JSON.parse(text).words) {
      for (const p of w.etym?.parts ?? []) {
        const key = `${p.t}\t${p.m}\t${p.root ? '어근' : '붙이'}`;
        seen.set(key, [...(seen.get(key) ?? []), w.word]);
      }
    }
  }
  [...seen.entries()].sort().forEach(([k, ws]) => console.log(`${k}\t${ws.join(', ')}`));
  process.exit(0);
}

if (args[0] === '--ids') {
  const from = Number(args[1]) || 1;
  for (const { text } of loadPacks(dir)) {
    const ws = JSON.parse(text).words;
    if (!ws.length || ws[0].level < from) continue;
    console.log(`L${ws[0].level}: ${ws.map((w) => `${w.word}(${w.pos}) ${w.meanings[0]}`).join(' | ')}`);
  }
  process.exit(0);
}

if (args[0] === '--uses') {
  const q = String(args[1] ?? '').toLowerCase();
  const stem = q.replace(/(e|es|ed|ing|s|y|ies)$/, '');
  const hit = (x) => x.toLowerCase() === q || (stem.length >= 4 && x.toLowerCase().startsWith(stem));
  for (const { text } of loadPacks(dir)) {
    for (const w of JSON.parse(text).words) {
      w.sentences.forEach((sn, i) => {
        const asAnswer = hit(sn.answer) || hit(w.word);
        const alt = (sn.alts ?? []).find((x) => hit(x.w));
        if (asAnswer || alt) console.log(`L${w.level} ${w.word} #${i + 1} ${asAnswer ? '[정답]' : `[alt ${alt.w}: ${alt.t}]`} ${sn.en.replace('___', `(${sn.answer})`)}`);
      });
    }
  }
  process.exit(0);
}

if (args[0] === '--lint') {
  const lv = String(args[1]).padStart(2, '0');
  const data = JSON.parse(readFileSync(join(dir, `level-${lv}.json`), 'utf8'));
  const errors = [];
  data.words.forEach((w, i) => strict(w, errors, `level-${lv}#${i + 1} (${w.word})`));
  errors.forEach((e) => console.log(e));
  console.log(`${data.words.length}개 가운데 지적 ${errors.length}건`);
  process.exit(errors.length ? 1 : 0);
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
if (!frag || !Array.isArray(frag.words) || !frag.words.length) {
  console.error('조각 파일에 words 배열이 없음');
  process.exit(1);
}
const packs = loadPacks(dir);
const res = validatePacks([...packs, { file: 'zz-조각', text: JSON.stringify(frag) }]);
const errors = res.errors.filter((e) => e.startsWith('zz-조각'));
const warnings = res.warnings.filter((e) => e.startsWith('zz-조각'));
frag.words.forEach((w, i) => {
  if (w && typeof w === 'object') strict(w, errors, `zz-조각#${i + 1} (${w.word ?? '?'})`);
});
warnings.forEach((w) => console.log(`주의 ${w}`));
errors.forEach((e) => console.log(`오류 ${e}`));
console.log(`조각 ${frag.words.length}개: 오류 ${errors.length} · 주의 ${warnings.length}`);
if (errors.length) process.exit(1);
if (checkOnly) process.exit(0);

const byLevel = new Map();
for (const w of frag.words) byLevel.set(w.level, [...(byLevel.get(w.level) ?? []), w]);
for (const [lv, ws] of byLevel) {
  const name = `level-${String(lv).padStart(2, '0')}.json`;
  if (!readdirSync(dir).includes(name)) {
    console.error(`${name} 이 없음`);
    process.exit(1);
  }
  const p = join(dir, name);
  const data = JSON.parse(readFileSync(p, 'utf8'));
  data.words.push(...ws);
  writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
  console.log(`${name}: ${ws.length}개를 얹음 (모두 ${data.words.length}개)`);
}
