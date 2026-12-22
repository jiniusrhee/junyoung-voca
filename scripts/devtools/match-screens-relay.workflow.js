export const meta = {
  name: 'match-screens-relay',
  description: 'Match screens to real 1.2.441 captures in headless Chrome with checkpointed relay rounds (notes on disk), then adversarially verify each',
  phases: [
    { title: 'Distill', detail: 'turn the raw log of the interrupted attempt into a compact notes file' },
    { title: 'Match', detail: 'relay rounds per screen: read notes, measure, fix, re-measure, write notes' },
    { title: 'Verify', detail: 'independent re-measure of each fix, regression sweep, missed differences' },
  ],
}

const SP = 'C:/Users/user/AppData/Local/Temp/claude/5dc5b5acd84862b9/8a6699d3-73eb-4e73-b24e-84003fe616b1/scratchpad'
const REPO = 'c:/Data/(PROJECTS)/junyoung_voca'
const KEYS = (args && args.keys) || ['exprmap', 'grammar']
const MAX_ROUNDS = (args && args.rounds) || 3

const QUIZ_FACTS = `
- The redesigned card head (level tab with a curved shoulder sitting on a green base strip behind the card, the badge as a tab standing on that strip) is ALREADY implemented and matched to 0.3 device px for the vocab quiz: class qc2 on .qcard-wrap, markup in src/components/QuizCard.tsx (read-only for you), rules '#root .vocab-quiz .qc2 ...' at the end of src/styles/quiz.css (read-only). Your screen's root also carries the class vocab-quiz, so giving your own wrap the class qc2 (with the same child markup: .qcard-head > .qcard-tab + .qcard-badges, then .qcard) applies those rules. If the real capture of your screen shows the same head (it almost certainly does), adopt it instead of re-deriving it, then measure only what differs on your screen (label text, badge kind, offsets) and override in your own stylesheet.
- Facts measured on the vocab quiz (u7_q0, committed 2026-12-19, written up at the very end of docs/SPEC.md) that very likely hold on your screen too - confirm each with ONE measurement instead of re-deriving it: sky #bce4e0; header arrow and gear #829d91; card top section #252627 and bottom section #202122; card corner radius 64.4 device px (21.467 CSS px); main text #dfdfdf, muted text #919292; tab #89a579, tab text #deead8; text sizes are integers in device px (level tab 30 bold, badge 28 bold, Korean sentence 50, small note 32, English sentence Roboto 64); in English learning sentences every space is 3 device px wider than Roboto's own space (word-spacing: 1px, which must be set on the element that directly holds the text because the global '*' rule resets word-spacing and letter-spacing on every child); the blank box is the text advance + 32 device px wide with radius 18.`

const ITEMS = [
  {
    key: 'grammar', n: 1, port: 9334, prefix: 'wg',
    title: 'Grammar quiz (문법 퀴즈), route /grammar',
    own: 'src/pages/GrammarQuiz.tsx, src/styles/grammar.css, and src/lib/grammar.ts only for layout rules (tierOf, orderMarks) if a measurement demands it',
    brief: `
- Real capture: u7_gq = the first question of a grammar session, nothing placed yet: header with "0/10", level tab ("레벨 17-13" + round "?"), "New" badge, the card (Korean prompt on two lines, the answer rule lines, the small dot at the right end of the first rule line), the round mic button that overlaps the card's lower right corner, the chip tray (two rows of word chips), the bottom bar (purple "정답 보기" with the check icon + the wide grey "확인"), the dinosaur landscape between card and tray.
- Our shot: ROUTE=/grammar H=833 WAIT=2500.
- The sentence differs (we write our own data), so chip widths and the number of prompt lines differ. Compare what does not depend on the words: every box (card, tab, badge, tray, bar, buttons, mic), radii, colours, the first text line's left edge and baseline, line pitch (the real prompt has two lines; make ours show two lines through PRE if needed to compare the pitch), rule-line positions and colours, chip height / horizontal padding / gap / row pitch / radius / border / font (chips with the same word exist in both captures, e.g. "I" and "to" - compare those boxes directly), the tray's left margin and top offset, button label fonts and icon.
- The header (back arrow, badge circle, progress bar, "0/10" label, gear) is the shared QuizTop component (components/QuizShell.tsx + styles/quiz.css), already re-matched by the main loop on the vocab quiz. Measure where the header sits in the grammar screen and fix only grammar-specific offsets in grammar.css.
- Other states of this screen (chips placed, wrong answer, answered panel, hint, three-row trays) have no u7 capture. Older captures are ref/flip/g_*.png and the numbers are in docs/SPEC.md (section "2026-11-14 문법 학습"). Do not regress them; change them only where the redesign clearly implies it (for example a colour or font token that changed in the first-question state and is used by the other states too).${QUIZ_FACTS}`,
    verifyExtra: `Regression sweep for this screen: place some chips (click chips through PRE), a wrong and a right answer (the answered panel), a long sentence with three chip rows if you can reach one, and the vocab quiz (/quiz?target=30) to make sure nothing leaked out of '#root .grammar-quiz'.`,
  },
  {
    key: 'listen', n: 2, port: 9335, prefix: 'wl',
    title: 'Listening quiz in voice mode (리스닝 퀴즈 · 주관식 · 음성 모드), route /listening',
    own: 'src/pages/ListeningQuiz.tsx, src/styles/listening.css, and src/lib/listening.ts only if a measurement demands a logic change',
    brief: `
- Real capture: u7_lq = listening quiz, 주관식 with 음성 모드 (voice input), first question: header with "0/10", level tab "레벨 31", the dark card with a placeholder pill and two rule lines, the landscape, the underwater scene with the big round mic button (rings around it, an "Enter" keycap above it), and the bottom row: "다시 듣기" (speaker icon, three green dots under the label, keycap "1") and "키보드 모드" (keyboard icon, keycap "0").
- Our shot: ROUTE=/listening H=833 WAIT=2500. Your profile is in 주관식; make sure it is in voice mode - by tapping our "음성 모드" through PRE or by changing the stored setting (look in src/lib/settings.ts and ListeningQuiz.tsx for the input-mode setting). shot.mjs removes window.SpeechRecognition and stubs speechSynthesis so nothing is ever spoken or heard; if our voice zone refuses to appear without a recogniser, localStorage.fakeSpeech (src/lib/fakeSpeech.ts) simulates one. The keycaps are only shown on the first card before any touch - make sure your shot is in that state. The real capture is the idle look right after the card appears (the sentence may be playing); freeze or wait out animations so the rings are in the same phase, and say which phase you compared.
- Shared pieces you may NOT edit: components/VoiceMic.tsx, components/voiceBarArt.ts, components/SeaScene.tsx, components/DinoScene.tsx, the "음성 모드" rules in styles/quiz.css. For a difference inside them, add an override in listening.css under '#root .listen-quiz ...' (plus the dark-theme twin selector when the rule you override has one) and ALSO report it in shared_requests, saying whether it would apply to the vocab / expression voice mode as well (they use the same VoiceMic), so the main loop can move it into the shared file.
- The underwater creatures and plants are our own drawings (SeaScene) and differ by design: do not redraw them. Match the flat areas (water colours, water line position, the hill line), the mic circle (centre, radii, ring widths, colours, icon), keycaps (box, radius, colour, font), the two bottom buttons (icon position/size/colour, label font, dots), the card (box, radius, colour, placeholder pill, rule lines), the level tab.
- If budget remains, compare the keyboard-mode look as well: no u7 capture exists; the older ones are ref/flip/l_*.png and docs/SPEC.md section "리스닝 학습". Do not regress the multiple-choice (객관식) mode.${QUIZ_FACTS}`,
    verifyExtra: `Regression sweep for this screen: keyboard mode (주관식 · 키보드), multiple choice (객관식), a finished card (result panel), and the vocab quiz in voice mode (/quiz with 음성 모드) to make sure overrides under '#root .listen-quiz' did not leak.`,
  },
  {
    key: 'exprq', n: 3, port: 9336, prefix: 'we',
    title: 'Expression quiz (표현 퀴즈), route /expr/quiz',
    own: 'src/pages/ExprQuiz.tsx, src/styles/expr.css, and src/lib/expr.ts only if a measurement demands a logic change',
    brief: `
- Real capture: u7_eq = the first question of an expression session: header with "0/15" (this screen's header sits 10 CSS px higher than in the other quiz screens), the card: a top strip with a speech-bubble icon and a Korean gloss, the "449일 전" badge, a character with an English speech bubble (with a small icon in its lower right corner), the sentence with one blank box, a Korean line with a green part; then the tool row ("길이 보기" and "음성 모드" with their icons), the keyboard in upper case with an apostrophe key, and "확인".
- Our shot: ROUTE=/expr/quiz H=833 WAIT=2500.
- The sentence differs (own data). Their character is a mascot we must not copy: ours is our own owl - match only its box (position and size). Compare everything else: card box / radius / colours, the strip (height, colour, icon, text font and position), badge (box, colour, font), speech bubble (box, radius, colour, border, text font / first baseline / line pitch, the corner icon), the blank box (height, radius, colour, vertical position relative to the text), sentence font / size / baseline, the Korean line (font, size, colours, position), the tool row (icons, labels, divider), keyboard (key boxes should coincide already; check the upper-case letter glyphs' size and position per row, the apostrophe key, the backspace and space glyphs, the "확인" key), the landscape strip between card and keyboard.
- The keyboard (components/Keyboard.tsx + the tail of styles/quiz.css) and the header are shared and owned by the main loop: for a difference there, override in expr.css only when it is specific to this screen (and then also add the dark-theme twin - see CLAUDE.md "2026-11-29 재대조": on the phone the dark rule wins), otherwise report it in shared_requests.
- Other states (길이 보기, 힌트 보기, 정답 보기, answered panel with examples, wrong answer) have no u7 capture; older ones are ref/flip/e_q_*.png and docs/SPEC.md section "표현 학습". Do not regress them.${QUIZ_FACTS}`,
    verifyExtra: `Regression sweep for this screen: 길이 보기 (length shown), typing a few letters (use the on-screen keys through PRE), the answered panel, and the vocab quiz keyboard (/quiz?target=30) to make sure nothing leaked out of '#root .expr-quiz'.`,
  },
  {
    key: 'exprmap', n: 4, port: 9337, prefix: 'wm',
    title: 'Expression course map (표현 학습 코스 지도), route /expr',
    own: 'src/pages/ExprHome.tsx (only the ExprHome component and helpers used by it - leave ExprCourses, ExprNotebook and everything else in that file as it is), src/styles/exprmap.css (exists, only a header comment, already imported right after expr.css), and ONE new file src/components/ExprMapArt.tsx for SVG art',
    brief: `
- Real captures: u7_emap and u7_eb1 (same screen, taken two minutes apart: in u7_emap a light sheen is sweeping across the bottom button, in u7_eb1 the button is flat), plus ${REPO}/ref/flip/e_map.png (the same screen three weeks earlier - identical layout, so the redesign did not change this screen; use all three to separate what is static from what animates).
  What they show: header ("표현 학습" + small "beta", trophy icon + count, star icon + count), a course pill ("여행 영어 - 레벨 업" + caret in a small box) and a round notebook button, both floating over the map; a winding dark road with gold star coins on it (each coin has a lighter face, a star and a darker lip), two decorative pictures beside the road (a luggage cart on the left, shopping boxes and bags on the right), a purple FINISH sign on two posts at the end of the road, and a wide pill button "오늘의 학습" (book icon) fixed to the bottom. The top coin is half hidden under the header: the capture is scrolled to the end of a finished course.
- Our shot: ROUTE=/expr H=833 WAIT=2500. This screen was never matched (CLAUDE.md lists it under "아직 실제와 다른 곳"): the current markup uses old generic classes whose rules live in src/styles.css. REBUILD it: new root class and new class names with the prefix xm- (do not reuse .expr-home / .expr-map / .coin / .finish / .today-btn - those old rules stay untouched in styles.css), all rules in src/styles/exprmap.css written as '#root .xmap ...'. The header of sub-screens must stay a <header> that is the first child of the screen root (PageHost swaps it first during the slide-in transition).
- Measure and reproduce: header (height, colours, back arrow, title font/size, the "beta" superscript, trophy and star icons and their numbers - numbers are Pretendard, see the number-label notes in CLAUDE.md), the pill and the round button (boxes, radii, colours, borders, fonts, caret box), the road (width, colour, the centre line through the coins - fit the coin centres of all three captures to find the curve: is it a sine of the row index? what are the pitch and amplitude in device px?), the coin (diameter, lip offset and colours, star size - a plain gold coin with a star is generic, draw your own version with the measured geometry), FINISH sign (box, colours, font, posts), the bottom button (box, radius, colours, the icon, label font, the sheen: estimate its width/angle/colours from u7_emap; the timing cannot be measured from stills - choose a calm period and say so), bottom padding, scroll range and where the list ends relative to the button.
- The two pictures are their course art: do NOT trace or imitate them. Draw our own simple flat objects (new file src/components/ExprMapArt.tsx; a small set per course theme - our courses have an "icon" field: "plane" for travel, otherwise daily life) and place them where the real ones sit relative to the road (same side pattern, same vertical rhythm, similar box size).
- States: the real account has finished the whole course, so every coin is gold. We also need "current" (the next pattern to learn - ours shows a label bubble with the Korean gloss; keep that idea) and "locked" coins; no real reference exists for those, so design them in the same visual language (same geometry, muted colours) and say in "Left on purpose" that they are unverified. To compare the gold look, force all coins to done through PRE or seed your own profile's records.
- Numbers in the header: the real 30 and 582 equal the totals shown in 학습 통계 > 학습별 > 표현 (표현 트로피 30 · 총 학습 문제 582). Our Stats page already merges local records with the imported account totals for these (see StudyModes in src/pages/Stats.tsx and src/lib/imported.ts - both read-only for you). Use the same source so both screens always show the same two numbers; if that needs a small shared helper to be extracted from Stats.tsx, do not edit Stats.tsx - compute it locally with the same functions and describe the wanted refactor under shared requests.
- Keep the behaviours: back, course pill → /expr/courses, notebook → /expr/notebook, coin → /expr-dict/<key>, button → /expr/quiz (with ?target= after the goal is met), scrolling to the current coin on entry.
- Hooks go above any early return (CLAUDE.md: a hook placed under an early return once blanked a whole screen and tsc does not catch it).
- Order of work for the rebuild: round 1 gets the new structure on screen first (root, header, pill, notebook button, road with coins at the measured centres, FINISH sign, bottom button) with tsc clean and the behaviours kept, even if rough; later rounds refine geometry, colours, fonts, art and states. Never leave the screen broken at the end of a round.`,
    verifyExtra: `Extra checks for this screen: an unfinished course (current + locked coins: nothing overlaps, the label bubble stays on screen, entry scroll lands on the current coin), the other course, viewport heights 780 and 900 CSS px (the button stays fixed at the bottom, the list scrolls under it), tapping a coin / the pill / the notebook / the button navigates as before (use PRE clicks and read location.hash), the page transition header rule (the <header> is the first child of the root), no rule in exprmap.css matches outside '#root .xmap', and that the two decorative pictures are our own drawings rather than traces of the real ones.`,
  },
]

function envSection(it, who) {
  return `
# Environment (already running - do not start, stop or restart the dev server; never touch another agent's Chrome)
- Repo: ${REPO}  (Bash tool = Git Bash syntax; begin every command with: cd "${REPO}")
- Scratch folder: export SP="${SP}"
  - $SP/phone/ holds captures, addressed by bare name. Real captures are u7_*.png: Galaxy Z Flip, 1080x2636 device px = 360 CSS px x 3, taken 2026-12-07. Rows 0..91 are the Android status bar, the web area starts at y=92, the last ~45 rows are the gesture bar. READ-ONLY.
  - ${REPO}/ref/flip/*.png are OLDER real captures (2026-11, before the redesign). Use them only for states that have no u7 capture; where both exist, u7 wins.
  - $SP/out/ is for scratch output. $SP/notes/ holds the notes files.
  - Everything you create outside the repo must be named ${it.prefix}${who}_... (shots in $SP/phone, images in $SP/out, helper scripts in $SP). Existing ${it.prefix}_* files come from earlier rounds: use them, extend them, do not delete them. Never overwrite a file that carries another prefix.
- Dev server: http://localhost:5180/junyoung-voca/ (Vite, shared; edits show up through HMR within a second).
- Your own headless Chrome: remote-debugging port ${it.port}, profile $SP/chrome-w${it.n} (its own copy of the app database, seeded with the real account's imported records; our nickname differs from the real one - ignore that). Put CDP_PORT=${it.port} in front of every command that talks to Chrome (vshot.sh, shot.mjs, fontmatch.py, ev.mjs). Never use any other port in 9333..9337.
  - If   curl -s -m 3 http://localhost:${it.port}/json/version   prints nothing, start it with the Bash tool (run_in_background: true):
      "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=${it.port} --user-data-dir="$SP/chrome-w${it.n}" --mute-audio --no-first-run --disable-gpu --force-device-scale-factor=3 --disable-lcd-text --window-size=360,848 about:blank
  - If a shot comes out blank: run  CDP_PORT=${it.port} node scripts/devtools/conlog.mjs  (reloads and prints console errors and failed requests). "ERR_CACHE_READ_FAILURE" means the browser's disk cache broke (it happened today; the code is fine): run  CDP_PORT=${it.port} node scripts/devtools/cachefix.mjs  and shoot again. A Vite error overlay naming a file that is not yours means another agent is mid-edit: wait 20-30 s and retry.
  - If shots keep failing ("Out of memory", "cannot be decoded") after two retries: find the single process listening on your port ( netstat -ano | grep LISTENING | grep ":${it.port} " ), stop exactly that PID ( taskkill //PID <pid> //T //F ), then start it again as above. Never stop anything else.

# Shooting our app
   CDP_PORT=${it.port} ROUTE=<hash route> H=<viewport height, CSS px> [DATE=YYYY-MM-DD] [WAIT=ms] [AFTER=ms] [PRE='<js>'] bash scripts/devtools/vshot.sh - <name> <scrollY in CSS px>
writes $SP/phone/<name>.png: 1080 px wide with a 92-px black strip on top, so its coordinates equal those of the real captures (compare only y >= 92). DATE defaults to 2026-12-07, the day the real captures were taken - keep it. PRE is JavaScript run inside the page right before the shot: statements each ending with ";", await allowed, NO double quotes inside it (use single quotes). Use PRE to click things, force a label or value, freeze animations, or inject a test <style> so you can A/B a rule without editing files.
- Use H=833 for this screen: the real web area is 833 CSS px tall, and bottom-anchored things only line up at that height. Our shot is then 2499 px tall; below y=2591 the real capture shows the gesture bar.
- To read numbers from the live page in the 360-px layout (getBoundingClientRect, getComputedStyle), call shot.mjs directly - it prints "eval -> <value>":
   CDP_PORT=${it.port} node scripts/devtools/shot.mjs "<route>" "$SP/out/${it.prefix}${who}_tmp.png" --h 833 --date 2026-12-07 --wait 2500 --eval "(async()=>{ ...; return JSON.stringify(...) })()"
  The page has the 360-px layout only during a shot; between shots it does not, so always measure inside a shot.
- State lives in your Chrome profile (IndexedDB) and survives between shots. Prefer forcing what is displayed through PRE over really answering questions; if you change stored state, write it down in the notes.

# Measuring tools (python with PYTHONUTF8=1; export SP first; capture names are bare names in $SP/phone; all in scripts/devtools/, usage in the first lines of each file and in scripts/devtools/README.md)
- cells.py <real> <ours> x0 y0 x1 y1 [skip boxes x0,y0,x1,y1 ...]   blind diff: blobs of differing pixels, largest first (env TOP=n). Whole page = 0 92 1080 2590.
- cen.py <real> <ours> x0 y0 x1 y1 [gap=3] [thr=40]   ink runs in a region: box, sub-pixel centroid and ink amount for both captures side by side (region must start on plain background).
- zz.py <real> <ours> x0 y0 x1 y1 [zoom=6] [out]   writes $SP/out/<out>.png: real / ours / overlay (red = real only, green = ours only). Look at it with the Read tool.
- edge.py <real> <ours> h:y:x0:x1 | v:x:y0:y1 ...   position of a straight edge to 0.1 px from the blended edge pixel (the real app does NOT snap boxes to device pixels, so edges sit at fractional positions; threshold-based "first pixel" readings are off by 1-2 px). eprof.py: a curved edge per row / column. cfit.py: radius of a rounded corner (env R0, R1 = search range in device px).
- prof.py (one-colour shape: coverage per row / column), face.py (top and bottom of a flat face), fontmatch.py (font, size, letter-spacing of a text crop; needs CDP_PORT; if the text argument starts with "/" put MSYS2_ARG_CONV_EXCL="*" in front), inkruns.py, rowink.py, probe.py, hscan.py, vscan.py, trace.py and trace_layers.py (outline of a simple flat icon as an SVG path), arcfit.py, trifit.py, starfit.py, gearfit.py, fontaudit.js (text sizes on screen in device px).
- PIL, numpy and cv2 are installed; scipy and fontTools are not. Do not install anything. A tool call is cut off at 120 s: prefix long commands with "timeout 100".
- Images are expensive to read: never Read a whole 1080x2636 capture at full size. Build a reduced side-by-side sheet (at most ~1500 px wide) for an overview, use zz.py crops for details, and decide from numbers.
`
}

function rulesSection(it) {
  return `
# Hard rules
- You may edit ONLY: ${it.own}. Everything else in the repo is read-only for you - in particular src/styles/quiz.css, src/styles.css, src/main.tsx, every shared component, docs/SPEC.md, CLAUDE.md and scripts/devtools/. Another agent is working on a different screen in this same working tree at the same time. When something shared needs a change: put a rule in your own stylesheet if it is specific to your screen; otherwise do not make the change - describe it precisely under "Shared requests" in the notes (file, selector or component, old value → new value, the measurement that proves it).
- No git write operations of any kind (add, commit, push, stash, checkout, restore, reset, clean). "git diff -- <your files>" and "git log" are fine. Do not run npm run build, the whole test suite, or anything that writes files outside your own. "npx tsc --noEmit -p ." is allowed and required after TSX/TS edits: your files must be free of errors (ignore errors in files that are not yours, but mention them). If you change logic under src/lib, run only the matching test file with "npx vitest run <file>".
- Never use adb, the phone or the real app. Nothing may make a sound.
- Content rules: do not copy 말해보카's characters, mascots, logo, brand symbol (the purple flame with a check mark), explanatory copy, or word / sentence data. Where the real screen shows one of their characters or illustrations, ours shows our own drawing - match only its box (position, size), never the drawing itself. Simple one-colour functional icons (arrows, gears, microphones, key glyphs, books) may be traced from a capture with trace.py. Short functional labels may be identical. Do not build excluded features (league, premium, shop, challenges, rubies, promo banners, AI answers).
- Write CSS the way the neighbouring rules are written: Korean comments that carry the measured device-px numbers, borders as N.334px instead of N.333px, selectors in the screen's established form; when you override a rule that has a dark-theme twin (":root[data-theme='dark'] #root ..."), add the twin too - the app runs in the dark theme. Do not tidy, rename or reformat anything you were not measuring. Do not write planning or report documents other than the notes file.
- Be exact and honest: every number you write as "ours" must come from a measurement made after your last edit; say plainly what you could not verify.
`
}

const NOTES_FORMAT = `Sections, in this order (markdown, compact; device px unless said otherwise; "real | ours" pairs; mark anything uncertain with "?"):
## Recipes        how to produce every shot / state (exact commands, PRE snippets), helper scripts under $SP and what each prints, stored state that was changed
## Real           measurements of the real capture(s): boxes, edges, radii, colours, fonts and sizes, text origins. These never change - later rounds must not redo them.
## Ours           measurements of our screen that are still current (delete or update an entry when an edit changes it)
## Done           fixes applied AND verified: file, selector, before → after, real | ours after the fix (one line each)
## Todo           open differences, most important first: what, where, real | ours numbers, the rule / file it probably lives in
## Shared requests  changes needed in files this task may not edit (file, selector, old → new, evidence)
## Left on purpose  differences that stay (content, own art, excluded features, unverifiable) and why`

function distillPrompt(it) {
  return `You are preparing the handover notes for a screen-matching task on 준영보카 (a personal clone of the Korean app 말해보카; the project CLAUDE.md is in your context). Screen: **${it.title}**.

An earlier agent worked on this task for 34 minutes (about 115 tool calls: reading code, shooting our app in headless Chrome, measuring the real capture and ours) and was then cut off by a usage limit BEFORE it edited any repo file. Its reasoning is lost; what remains:
- the raw log of every command it ran with the (truncated) output: ${SP}/notes/${it.prefix}_prev_run.txt  (about 3000 lines)
- its helper scripts ${SP}/${it.prefix}_* and its shots ${SP}/phone/${it.prefix}_*.png, ${SP}/out/${it.prefix}_*.png

# Your job
Read that log COMPLETELY, in order, with the Read tool in consecutive chunks of about 700 lines (do not skip chunks, do not grep instead of reading), then write the notes file  ${SP}/notes/${it.prefix}_notes.md  with the Write tool, so that the next agent can continue the task without repeating the measurements. You only read and write: take no shots, measure nothing, edit nothing in the repo. You may look at the first lines of a helper script (Read) to describe what it does and how it is called.

${NOTES_FORMAT}

Rules for the notes:
- Copy numbers verbatim from the log outputs, with what they measure and in which capture. When the log shows the agent re-measuring something with a better method, keep the later value and drop the earlier one. Do not invent or infer numbers that are not in an output; if a command's output was cut off or failed, say so instead of guessing.
- "Done" stays empty ("nothing edited yet"). Build "Todo" from the differences the log reveals between real and ours (largest / most visible first), each with its numbers and - where the log shows the relevant code - the file and selector involved. Add at the end of "Todo" the parts of the screen the earlier agent had not reached yet (compare with the task description below).
- Keep it under about 300 lines: facts and recipes, no narrative.

# The task the notes are for (so you know what matters)
${it.brief}

# Output
Return { ok, lines (line count of the notes file), summary (3-6 sentences: what the earlier attempt had established, what it had not reached) }.`
}

function roundPrompt(it, round) {
  return `You are round ${round} (of at most ${MAX_ROUNDS}) in a relay of agents working on 준영보카. The project CLAUDE.md is already in your context: its measuring method, CSS traps, naming conventions and content rules all apply.

# Goal of the relay
Make ONE screen of our app indistinguishable from the real 말해보카 1.2.441 (the 2026-12-03 redesign): **${it.title}**. Measure the real screenshot(s) against headless-Chrome shots of our app, fix our CSS / TSX, re-measure, and repeat until the only remaining differences are content (their sentences vs ours), art we deliberately draw ourselves, or features we deliberately do not build. No phone is connected; everything is done with the captures on disk and headless Chrome.

# Relay protocol (this is how the work survives interruptions - follow it exactly)
Each round is a fresh agent. The ONLY memory between rounds is the working tree and the notes file:
   NOTES = ${SP}/notes/${it.prefix}_notes.md
1. Start by reading NOTES completely (it was distilled from an interrupted first attempt and updated by earlier rounds). Then run  git diff --stat -- <your files> . If the tree contains an edit that "Done" does not mention, an earlier round was cut off mid-fix: re-measure that element first, then finish the edit or undo it by hand (never with git) and record it.
2. Trust "Real" (do not re-measure the real capture except to spot-check at most two entries, or where an entry is marked "?"). Reuse the recipes and helper scripts instead of writing new ones.
3. Work in SMALL loops, one element at a time, taking "Todo" from the top: measure real | ours → edit → re-shoot → re-measure → IMMEDIATELY update NOTES (add the line to "Done", remove the item from "Todo", refresh "Ours"). Never hold a measured-but-unapplied fix and never batch several unrecorded fixes: a usage limit can end you at any moment, and whatever is not in the tree or in NOTES is lost. New real-side measurements go into "Real" as soon as you make them, new recipes / scripts into "Recipes".
4. Budget: about 60 tool calls for this round. When you get there - or when "Todo" is empty - stop at a clean point: every edit measured, "npx tsc --noEmit -p ." clean for your files if you touched TS / TSX, the screen not broken, NOTES up to date with an ordered "Todo" for the next round. Do not try to finish the whole screen in one round, and do not spend the budget re-deriving what NOTES already says.
5. Report done=true only when "Todo" is empty AND a fresh whole-page blind diff (cells.py) shows nothing above ~150 px except content, own art or excluded features (list those blobs in "Left on purpose").

# Targets
Positions and sizes within 1 device px (edges usually within 0.3 with edge.py), flat colours exact (sample the middle of a face; the real colours are dithered by ±1), text with the right font family and weight, size (real text sizes are integers in device px; declared CSS size = device px / 3 / 0.90625 for the Korean UI font 'MB UI', no correction for the number / Latin fonts), x origin and baseline. Small Korean glyphs are hinted on the real phone (1-3 px taller and bolder than in Chrome): for Korean align baselines, box bottoms and left edges; trust centroids only for digits, Latin letters and shapes. White text is 2-8% heavier in PC Chrome than on the phone; that cannot be fixed here. When a rule seems not to apply, read the computed style: old rules in src/styles.css and the dark-theme rules often win.

# This screen
${it.brief}
${envSection(it, '')}${rulesSection(it)}
# Output
Return { done, fixed (one short line per fix made in THIS round: what, before → after, real | ours after), todo_left (the remaining "Todo" items, one short line each), tsc_ok, note (anything the main loop must know right now: a broken state you could not repair, a shared file that blocks progress) }.`
}

function verifyPrompt(it, rounds) {
  return `You are the independent verifier for one screen of 준영보카: **${it.title}**. A relay of agents has just edited our files to make this screen match the real 말해보카 1.2.441 captures; their contexts are gone. What remains: the working tree, the notes file ${SP}/notes/${it.prefix}_notes.md (sections Recipes / Real / Ours / Done / Todo / Shared requests / Left on purpose) and the short round reports below. The project CLAUDE.md is already in your context. Another screen is being worked on by other agents in the same working tree at the same time.

# Your job - be adversarial
Assume every claim under "Done" is wrong until you have measured it yourself.
1. Read the notes, then what actually changed: git diff -- <the files listed under "may edit"> (new files: read them whole). Check the diff against the rules below (content rules, selector form, dark-theme twins, no stray edits, hooks above early returns, no lang="en" on Korean-font labels, comments carry the measured numbers).
2. Reproduce the state(s) with fresh shots under your own names (${it.prefix}v_...) and, for EACH entry under "Done", measure real | ours yourself with the numeric tools (re-measure the real side too for the entries you check - do not trust "Real"). Verdict per entry: confirmed (within 1 device px / exact colour), refuted (say what you measured), corrected (you fixed it - say how and give the numbers after your fix), unverifiable (say why). When a claim is doubtful, A/B it: inject the previous value through PRE and see which variant is closer to the real capture.
3. Hunt for what was missed: run the blind diff over the whole page and account for every blob above ~150 px - content / own art / excluded feature, or a real difference. Work through the notes' "Todo" as well. Fix real differences that you can measure cleanly; list the rest.
4. Regression sweep. ${it.verifyExtra}
5. Run "npx tsc --noEmit -p ." (the files of this screen must be clean) and, if anything under src/lib was changed, the matching vitest file.
You may edit the same files as the relay (and only those) to correct or complete its work; every edit of yours must be measured after the edit and appended to the notes' "Done" right away (a usage limit can end you at any moment).

# This screen
${it.brief}
${envSection(it, 'v')}${rulesSection(it)}
# The round reports (JSON)
${JSON.stringify(rounds, null, 1)}

# Output
Return the structured verdict: verdicts (one per "Done" entry you checked), regressions (what broke, evidence, what you did), extra_fixes (differences the relay missed and you fixed: file, what, real | ours after the fix), remaining (differences still open after your pass, with the reason), shared_requests (the notes' requests that you confirmed, plus your own - drop the ones you refuted), rule_violations (what, where, what you did about it), spec_notes (in Korean, compact, corrected where the notes' numbers were off: the measured numbers and rules worth recording in docs/SPEC.md for this screen), tsc_ok.`
}

const DISTILL = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, lines: { type: 'number' }, summary: { type: 'string' } },
  required: ['ok', 'lines', 'summary'],
}

const ROUND = {
  type: 'object',
  properties: {
    done: { type: 'boolean' },
    fixed: { type: 'array', items: { type: 'string' } },
    todo_left: { type: 'array', items: { type: 'string' } },
    tsc_ok: { type: 'boolean' },
    note: { type: 'string' },
  },
  required: ['done', 'fixed', 'todo_left', 'tsc_ok', 'note'],
}

const VERDICT = {
  type: 'object',
  properties: {
    screen: { type: 'string' },
    verdicts: { type: 'array', items: { type: 'object', properties: { change: { type: 'string' }, verdict: { type: 'string', enum: ['confirmed', 'refuted', 'corrected', 'unverifiable'] }, evidence: { type: 'string' } }, required: ['change', 'verdict', 'evidence'] } },
    regressions: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, evidence: { type: 'string' }, action: { type: 'string' } }, required: ['what', 'evidence', 'action'] } },
    extra_fixes: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, what: { type: 'string' }, evidence: { type: 'string' } }, required: ['file', 'what', 'evidence'] } },
    remaining: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, where: { type: 'string' }, why_left: { type: 'string' } }, required: ['what', 'why_left'] } },
    shared_requests: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, change: { type: 'string' }, evidence: { type: 'string' } }, required: ['file', 'change', 'evidence'] } },
    rule_violations: { type: 'array', items: { type: 'object', properties: { what: { type: 'string' }, where: { type: 'string' }, action: { type: 'string' } }, required: ['what', 'where', 'action'] } },
    spec_notes: { type: 'string' },
    tsc_ok: { type: 'boolean' },
  },
  required: ['screen', 'verdicts', 'regressions', 'extra_fixes', 'remaining', 'shared_requests', 'rule_violations', 'spec_notes', 'tsc_ok'],
}

const items = ITEMS.filter((it) => KEYS.includes(it.key))
log(`screens: ${items.map((it) => it.key).join(', ')} - up to ${MAX_ROUNDS} relay rounds each`)

const results = await pipeline(
  items,
  // 1. distill the interrupted attempt's raw log into the notes file
  (it) => agent(distillPrompt(it), { label: `distill:${it.key}`, phase: 'Distill', schema: DISTILL, effort: 'medium' })
    .then((d) => {
      if (!d || !d.ok) throw new Error(`distill:${it.key} produced no notes`)
      log(`distill:${it.key} wrote ${d.lines} lines`)
      return d
    }),
  // 2. relay rounds
  async (distilled, it) => {
    const rounds = []
    for (let r = 1; r <= MAX_ROUNDS; r++) {
      const out = await agent(roundPrompt(it, r), { label: `match:${it.key}#${r}`, phase: 'Match', schema: ROUND, effort: 'high' })
      if (!out) {
        log(`match:${it.key}#${r} returned nothing (interrupted?) - stopping the relay for this screen; the notes file keeps what it wrote`)
        return { key: it.key, distilled, rounds, interrupted: true }
      }
      rounds.push({ round: r, ...out })
      log(`match:${it.key}#${r}: ${out.fixed.length} fixes, ${out.todo_left.length} left${out.done ? ', done' : ''}`)
      if (out.done) break
    }
    return { key: it.key, distilled, rounds, interrupted: false }
  },
  // 3. adversarial verification (only when the relay was not interrupted)
  (relay, it) => {
    if (relay.interrupted || !relay.rounds.length) return { ...relay, verdict: null }
    return agent(verifyPrompt(it, relay.rounds), { label: `verify:${it.key}`, phase: 'Verify', schema: VERDICT, effort: 'high' })
      .then((v) => ({ ...relay, verdict: v }), (e) => ({ ...relay, verdict: null, error: String((e && e.message) || e) }))
  },
)
return results
