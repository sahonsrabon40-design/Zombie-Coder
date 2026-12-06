# ফেজ AA — Git Runtime Download (#৪৫)

- তারিখ: ২০২৬-১২-০৬ (ম্যানুয়াল — ভাইয়ার সরাসরি নির্দেশে; আগের AA কোঅর্ডিনেটর + ওয়ার্কার লুপ বাতিলের সময় মাঝপথে থেমেছিল — কোড + টেস্ট তৈরি ছিল, ডক/অডিও/পুশ-পথ বাকি ছিল; এই ফেজে বাকিটা শেষ করা হয়েছে)
- গ্যাপ: #৪৫ Git Runtime Download (`downloadFromGit`) — #৭-এর দ্বিতীয় অর্ধেক (ক্যাশ অর্ধেক ফেজ W-তে হয়েছে)
- নতুন মডিউল: `modules/git-runtime/git-runtime.js` (`createGitRuntime`)
- রুট: `POST /api/admin/git-sync` (admin-only)
- টেস্ট: unit ৫৯/৫৯ + `tests/test-phase-aa.js` ৩৪/৩৪; যাচাই করা মোট ২,২৭০ assert, ০ fail (৪৭টা ফাইল)

## পুরনো কোডে কী ছিল

- `downloadFromGit(url)` (পুরনো `api.js` ~১৭৪৫): Promise-ভিত্তিক; খারাপ URL বা যেকোনো এররে নীরবে `null` ফেরত দিত — ব্যর্থতা দেখাই যেত না।
- `loadSkills()`/`loadInstructions()`: ডাউনলোড করা টেক্সট `^### ` মার্কারে ভাগ করে `SKILLS_DIR/*.md` ফাইলে লিখত (ফাইলের নাম প্রথম লাইন থেকে, sanitized), আর instructions-এর পুরো টেক্সট `SKILLS_DIR/_instructions.md`-এ যেত।
- ডাউনলোড হতো বুটের সময় — রিমোট মরা থাকলে বুটই ভাঙতে পারত।

## নতুন মডিউলে কী আছে

`createGitRuntime({skillsDir, maxBytes, timeoutMs, allowPrivate, validateRemoteUrl, dnsLookup})`:

- `downloadFromGit(url, opts)` — সব ব্যর্থতা সৎ `{ok:false, reason}` (কখনো নীরব `null` নয়): খারাপ URL, খারাপ scheme, non-200 স্ট্যাটাস, timeout, নেটওয়ার্ক এরর, oversize body, বেশি redirect, refuse করা URL-এ redirect। ব্যর্থ ডাউনলোড কিছুই লেখে না।
- SSRF গার্ড এখানে নতুন করে লেখা হয়নি — `external-mcp/`-এর `validateRemoteUrl` একটাই ফাংশন, একটাই জায়গা — প্রতিটা redirect hop-এ আবার চালানো হয় (সর্বোচ্চ ৩ hop; এর বেশি হলে `too-many-redirects`)।
- ক্যাপ env SSOT থেকে (`lib/env.js` DEFAULTS: `GIT_DOWNLOAD_MAX_BYTES` ১ MiB, `GIT_DOWNLOAD_TIMEOUT_MS` ১৫০০০ — পুরনো মান) — `lib/size-budget.js` দিয়ে পড়া হয়; কোডে কোনো সংখ্যার লিটারাল নেই।
- `syncSkills()`/`syncInstructions()`/`syncPersonas()` + `sync({skills, instructions, personas})` — `sync()` আগে সবগুলো ডাউনলোড করে, তারপর লেখে: একটা ডাউনলোড ফেল করলে কিছুই লেখা হয় না (অর্ধেক সিঙ্ক নয় — e2e-তে প্রমাণিত: skills ৪০৪ + instructions ২০০ → ৫০২, ফাইল একটাও নতুন লেখা হয়নি)।
- `splitSkillBlocks()` — পুরনো `^### ` নিয়মই রাখা হয়েছে: প্রথম মার্কারের আগের preamble ফেলা হয়, প্রতিটা ব্লক `### ` সহ ফাইলে যায়, ফাইলের নাম sanitized (A-Za-z0-9_- ছাড়া সব `_`, সর্বোচ্চ ৪০ অক্ষর; খালি নামের ব্লক বাদ)।
- লেখা atomic (tmp + rename, প্রতিটা ফাইল আলাদা)।
- git CLI নেই, child_process নেই — শুধু HTTPS GET, zero-dependency।

## Personas — ডাউনলোড হয়, লেখা হয় না

`GIT_PERSONAS_URL` গ্রহণ করা হয় আর ডাউনলোডও করা হয়, কিন্তু লেখা হয় না — পুরনো কোডে personas-remote-এর কোনো ফরম্যাট নেই, তাই নতুন ফরম্যাট বানানো হয়নি: সফল ডাউনলোড শেষ হয় `{ok:false, reason:"personas-remote-unsupported"}`-এ, কিছুই লেখা হয় না। এটা UNVERIFIED হিসেবে রেকর্ড করা হলো — ফরম্যাট ঠিক করতে হলে ভাইয়ার সিদ্ধান্ত লাগবে।

## ওয়্যারিং (api.js)

- বুটের "db" ধাপে `state.gitRuntime = createGitRuntime({skillsDir: path.join(paths.appRoot, "skills")})` — skills ডিরেক্টরি গেটওয়ের নিজের `skills/` (যেখানে `_instructions.md` আগেই থাকে)। বুটে কোনো ডাউনলোড হয় না — ফ্যাক্টরি শুধু env URL পড়ে; মরা রিমোট বুট ভাঙতে পারে না (e2e-তে প্রমাণিত: বুটের পর fixture-এ হিট ০)।
- `POST /api/admin/git-sync` (admin-only — অথ ছাড়া ৪০১, user role ৪০৩): body শুধু বাছাই করে — `skills`/`instructions`/`personas` (boolean `true`); অচেনা key → ৪০০ `unknown-key` (key-র নাম সহ); কিছু বাছা না হলে ৪০০ `nothing-selected`। URL কখনো body থেকে আসে না — শুধু env (`GIT_*_URL`) থেকে, তাই কলার সার্ভারকে যেকোনো রিমোটে পাঠাতে পারে না। উত্তরে কখনো URL বা absolute path থাকে না (e2e-তে যাচাই)।
- স্ট্যাটাস: কনফিগ-কারণের ব্যর্থতা (`no-url-configured`, `personas-remote-unsupported`, `nothing-selected`) → ৪০০; বাকি সব ডাউনলোড ব্যর্থতা → ৫০২।

## Env SSOT

`lib/env.js` DEFAULTS + `lib/size-budget.js` + `.env.example` (§, ১৭২–১৭৬ লাইন):

- `GIT_PERSONAS_URL=` / `GIT_SKILLS_URL=` / `GIT_INSTRUCTIONS_URL=` (খালি = কনফিগ করা হয়নি)
- `GIT_DOWNLOAD_MAX_BYTES=1048576` (একটা ডাউনলোড করা ফাইল, ১ MiB)
- `GIT_DOWNLOAD_TIMEOUT_MS=15000` (একটা ডাউনলোড রিকোয়েস্ট, পুরনো মান)
- `GIT_ALLOW_PRIVATE_URLS=1` শুধু private চেক বাদ দেয়, scheme চেক কখনো নয় (টেস্ট/লোকাল ডেভের জন্য — প্রোডাকশনে ডিফল্ট false)।

## টেস্ট

- unit `modules/git-runtime/test-git-runtime.js` ৫৯/৫৯: fixture HTTP সার্ভার (আসল নেটওয়ার্ক নেই, আসল রিপো নেই) — খারাপ URL/scheme, non-200, timeout, oversize, redirect (৩ hop পর্যন্ত, refuse করা টার্গেটে redirect), private URL refuse, sanitized নাম, preamble ফেলা, খালি heading বাদ, ৪০ অক্ষরের ক্যাপ, personas unsupported, mixed sync-এ কিছুই লেখা হয় না।
- e2e `tests/test-phase-aa.js` ৩৪/৩৪ (PORT ৫০৫০, fresh DATA_DIR, ক্যানড provider, fixture git সার্ভার): অথ ম্যাট্রিক্স (৪০১/৪০৩, refuse করা কলে ডাউনলোড ০), body validation, skills ফাইল sanitized নামে ডিস্কে, instructions `_instructions.md`-এ, personas ৪০০ + কিছুই লেখা হয়নি, খারাপ URL ৫০২ + partial write নেই, mixed sync-এ কিছুই লেখা হয়নি, বুটে কখনো ডাউনলোড হয় না (রিবুটের পরও)।
- মোট যাচাই করা assert: **২,২৭০, ০ fail (৪৭টা ফাইল — সব test-*.js; আগের ২,১৭৭ + ৫৯ + ৩৪)**। গোনার নিয়ম আগের মতোই — `provider/models/`-এর ৫টা counter-ছাড়া ফাইলের ১৩৬ `assert.` স্ট্যাটিক গোনা; `modules/mission/`-এর ২টা + `modules/planning/`-এর ১টা ফাইলের `N PASS, 0 fail` / `N tests passed` লাইন গোনা (৩৭ + ৫২ + ১২৯ = ২১৮); বাকি ফাইলগুলোর `passed=N failed=0` / `N TESTS: ... passed` লাইন গোনা। গোনার কাজটা এখন `tools/run-all-tests.sh` স্ক্রিপ্টে আছে (সব ৪টা ফরম্যাট ধরে)।
- লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, রুট লিস্টে `POST /api/admin/git-sync`, অথ ছাড়া ৪০১; temp DATA_DIR মুছে ফেলা হয়েছে)।
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AA-র ফাইলে ০)। কোডে বাংলা ০। `node --check` clean।

## ইচ্ছে করে করা হয়নি / বাকি

- Personas-remote ফরম্যাট নেই (উপরে দেখো — UNVERIFIED)।
- সিঙ্ক শুধু লেখে, মোছে না — রিমোটে আর নেই এমন পুরনো skill ফাইল ডিস্কে থেকে যায় (পুরনো কোডের আচরণই রাখা হয়েছে; মুছে ফেলা হলে ডেটা হারানোর ঝুঁকি — সিদ্ধান্ত লাগলে ভাইয়া বলবেন)।
- আসল নেটওয়ার্কের বিরুদ্ধে প্রমাণ নেই (fixture সার্ভার দিয়ে যাচাই — অন্য ফেজগুলোর মতোই)।
- ব্রিজের OS-entry প্রশ্ন খোলাই আছে (ডিজাইন ডক §৬)।

## গ্যাপ চেক

- #৪৫ → COVERED-NEW; #৭ এখন পুরো COVERED-NEW (ক্যাশ অর্ধেক ফেজ W + Git অর্ধেক এই ফেজ)।
- COVERED-NEW ৩৫ → ৩৬, GAP ১৫ → ১৪ (P0: ০, P1: ০, P2: ১৫ → ১৪)।
- পাজল নোট এখন ৮৪ টুকরো।

## পুশ

পুশ হয়নি — পুশের পথ `~/workspace/phase-aa-push-paths.txt`-এ। ভাইয়া ২০২৬-১২-০৬ ১৭:৪৪-এ অনুমতি দিয়েছেন (পরের ধাপ বানিয়ে পুশ করতে) — পুশটা মূল চ্যাট থেকে হবে, তাঁর allow-সহ।
