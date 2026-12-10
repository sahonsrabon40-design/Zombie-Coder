# ফেজ AQ — Batch 2 — mission waste + correctness (২০২৬-১২-০৯)

Batch 2 — ভাইয়ার নিজের রিমোট অডিটের (D-01..D-28) P1 correctness আইটেম
D-12, D-13, D-14, D-15, D-16, D-17, D-18, D-19, D-20 — ৯টা। প্রতিটা
দাবি কোডে নিজে যাচাই করে তারপর ঠিক করা হয়েছে; একটাও "ডকে লেখা
আছে তাই" ঠিক করা হয়নি। **৯টাই true positive — একটাও false
positive নয়।** কোনো পুশ হয়নি — পুশ শুধু মেইন চ্যাট থেকে ভাইয়ার
কথায় + তাঁর নিজের tap-এ।

## §১ ভাইয়ার মিশন দর্শন (২০২৬-১২-০৯ ২২:৩৩ — এই ফেজের গভর্নিং নিয়ম)

> প্রতিটা এজেন্ট ঠিকমতো কাজ করলে মিশন নিজে থেকেই ঠিক হয় — মিশন আর
> কিছু নয়, এজেন্টদের একে অপরের সাথে debate/check করানোর orchestration
> লজিক: shared persona মানে প্রতিটা এজেন্ট নিজের নির্দিষ্ট অংশের
> ডেটা শেয়ার করে, সবাই নিজের কাজ ভাগ করে নেয়, তারপর একটা সিনিবিন্যাস
> হয়, debate হয়, checking চলে — এটুকুই। মিশন chat-completion
> execution-এর বাইরে নয়। মিশন আলাদা রাখা হয়েছে শুধু এই কারণে যে
> অনেক এজেন্ট চালানো সবসময় দরকার হয় না।

এর ফল (এই ফেজে মানা হয়েছে):

- **D-12** — debate/challenge রাউন্ডই মিশনের উদ্দেশ্য, তাই রাউন্ড
  মোছার আগে তাদের উত্তর final-এ জোড়া হয়েছে; মোছা হয়নি।
- **D-19** — একটাই মিশন implementation — একই DB-first resolveAgent,
  একই F-01 sanitization (resolve-এর পর sanitize), একই বাজেট নিয়ম।
- **D-17** — web chat আর `/v1/chat/completions` একই chat-completion
  execution, তাই parity-ই পছন্দ; "web chat limited" লেখা হয়নি।

## §২ D-12 — debate/challenge উত্তর ফেলে দেওয়া হতো

**দাবি (যাচাই):** `handleMission`-এর phase-2 debate/challenge কল
উত্তর গণনা করত কিন্তু combiner/final-এ পৌঁছাত না — ৪ এজেন্টে ৮টা
কল জ্বলত, `final` অপরিবর্তিত থাকত। `context` phase 1 থেকে একবার
বানানো হতো, আর আপডেট হতো না — `api.js` আর
`modules/mission/mission-executor.js` — দুই জায়গাতেই।

**ফিক্স:** এক্সিকিউটর উত্তরগুলো রাখে (`phases.phase2.debate` /
`.challenge` — `{agentId, answer, codeIssues}`) আর
`buildMissionContext` (mission-executor.js:63) দিয়ে পরের রাউন্ড +
combiner-এ ফেরত দেয় — ক্যাপ ৪০০০ অক্ষর, বেশি হলে সবচেয়ে পুরনো নোট
আগে বাদ, প্রতি নোট ১৫০০ অক্ষরে truncate + marker। Final sanitize
হয় `[CALL:]` resolve-এর **পরে** (F-01 — AO-র নিয়ম)।

**মাপ:** ৪-এজেন্ট মিশন = ১৩ কল (৪ phase-1 + ৪ debate + ৪ challenge
+ ১ combiner)। আগেও ১৩ কলই চলত — কিন্তু ৮টা debate/challenge
উত্তর final-এ যেত না। কল সংখ্যা বদলায়নি; অপচয় গেছে — কলগুলো এখন
কাজে লাগে।

**প্রমাণ:** `modules/mission/test-mission-executor.js` ৩৫/৩৫
(combiner context echo করে; final-এ `DEBATE-ONLY-MARKER` +
`CHALLENGE-ONLY-MARKER`); `tests/test-phase-aq.js` ৪১/৪১ (৪-এজেন্ট
মিশন end-to-end, `callsUsed === 3N+1`, final-এ দুই marker);
স্বতন্ত্র প্রোব `/tmp/aq-probe.js` ১৩/১৩ (অন্য wording-এও একই)।
**True positive।**

## §৩ D-13 — `/v1/models` provider disable মানত না

**দাবি (যাচাই):** কুয়েরি `SELECT provider, name, api_model FROM
models WHERE enabled = 1` — provider JOIN নেই; অথচ `refreshServed`
(api.js:270-273) JOIN করে (`m.enabled = 1 AND p.enabled = 1`)।

**ফিক্স:** `api.js:1817` — `SELECT m.provider, m.name, m.api_model
FROM models m JOIN providers p ON p.id = m.provider WHERE m.enabled
= 1 AND p.enabled = 1 ORDER BY m.priority ASC, m.provider ASC`
(refreshServed-এর হুবহু একই শর্ত)। Row DB-তেই থাকে — লুকানো হয়
শুধু, মোছা হয় না (§৬ দেখুন)।

**প্রমাণ:** custom_1 disable → `code-arch` `/v1/models` থেকে যায়;
re-enable → ফিরে আসে (re-seed ছাড়াই)। **True positive।**

## §৪ D-14 — চ্যাট history ফেলে দেওয়া হতো

**দাবি (যাচাই):** `runChatLoop` শুধু `[{role:"user", content:
input}]` বানাত; `body.messages`-এর history `lastUserInput` ছাড়া
আর কোথাও যেত না। `MAX_HISTORY`/`MAX_HISTORY_CHARS`
(lib/env.js:69-70; lib/size-budget.js) এই পথে মরা ছিল।

**ফিক্স:** `boundedHistory(messages, keepSystem)` (api.js:877) —
MAX_HISTORY=10, MAX_HISTORY_CHARS=6000 (`sizeLimit` থেকে); সবচেয়ে
পুরনো non-system টার্ন আগে বাদ, নতুনতম কখনো বাদ নয়; ক্লায়েন্টের
system মেসেজ `/v1` পথে বাদ (গেটওয়ে নিজেরটা বানায়), web-এর
`chatMessages`-এ রাখা হয়। `validateChatInput(body)` (api.js:896)
runChatLoop আর handleChatStream — দুই জায়গায় একটাই।

**প্রমাণ:** ৩-টার্ন কথোপকথনের আগের টার্ন ক্যানড প্রোভাইডার পর্যন্ত
পৌঁছায়; ১৫-টার্ন ১০-এ ক্যাপ হয়, নতুনতম টার্ন বাঁচে।
**True positive।**

## §৫ D-15 — trimMessages / SESSION_MAX_BYTES মরা ছিল

**দাবি (যাচাই):** `trimMessages` (lib/size-budget.js:89)-এর কোনো
production caller নেই (শুধু টেস্ট ফাইল); `SESSION_MAX_BYTES`
(2MB)-এরও কোনো production caller নেই।

**ফিক্স:** প্রোভাইডার কলের একটাই choke point-এ জোড়া — `callModel`
(api.js:648) আর `callModelStream` (api.js:790)-এর শুরুতে; মেসেজ
বাদ পড়লে `[BUDGET]` console.warn।

**প্রমাণ:** ৩০×১০০KB + শেষ মেসেজ (~৩MB) → প্রোভাইডার কল
২,০৪৮,৮১৯ বাইট (≤ ২MB), নতুনতম মেসেজ বাঁচে, ১০টা পুরনো মেসেজ
বাদ।

**জানা সীমা:** একটা SINGLE মেসেজ ২MB-র বেশি হলে ক্যাপ করা হয় না
(trimMessages নতুনতম মেসেজ কখনো বাদ দেয় না — বাদ দিলে
রিকোয়েস্টটাই বাদ যেত); বাইট ক্যাপ মেসেজ **সেটের** উপর।
**True positive।**

## §৬ D-16 — provider disable করলে মডেল মুছে যেত

**দাবি (যাচাই):** `seedModels` (`provider/models/models-seed.js`)
`p.enabled === false` প্রোভাইডার skip করত, তারপর সব stale
non-pinned row গ্লোবালি মুছে ফেলত — disabled প্রোভাইডারের মডেল
পরের বুটে DB থেকে উধাও। `mirrorProviderModels`-এ আগেই scoped
প্যাটার্ন ছিল, কমেন্টে স্বীকার করা ছিল গ্লোবাল delete বিপজ্জনক।

**ফিক্স:** stale prune এখন শুধু সেই প্রোভাইডারগুলোতে যারা এই run-এ
অংশ নিয়েছে (enabled — খালি মডেল তালিকাসহ; খালি মানে "এখন কিছু
serves করে না", row stale-ই); disabled প্রোভাইডারের row আর
admin-disabled (`enabled=0`) মডেল row কখনো prune হয় না।

**প্রমাণ:** seed ইউনিট (disabled প্রোভাইডারের আগের row বাঁচে;
admin-disabled মডেল row বাঁচে — ৩টা নতুন assert) + আসল reboot
(`node api.js` চাইল্ড, একই DATA_DIR): disable → reboot → row
আছে, serve হয় না; re-enable → re-seed ছাড়াই serve হয়।
**True positive।**

## §৭ D-17 — `/api/input` parity

**দাবি (যাচাই):** `webChatReply`/`streamWebTokens`
`{systemPrompt: null}` + `tools: undefined` পাঠাত; interpreter
নিজের generic system prompt ("You are the ZombieCoder web chat
assistant...") + bounded history (MAX_HISTORY=10,
MAX_HISTORY_CHARS=2000) + webContext বানাত; `WEB_CHAT_TOOLS =
["web_search"]` শুধু (get_time/calculate ওয়েব ক্যাটালগে মরা নাম)।

**ফিক্স:** ওয়েব চ্যাট এখন শেয়ার্ড `runChatLoop` দিয়ে চলে
(api.js:1254, 1275) — persona + context pack (opts দিয়ে,
`systemPrompt: null` ছাড়া), bounded history, delegate-এর
`allowedTools`; `systemPrompt: null` এখন `api.js`-এ কোথাও নেই;
web চ্যাটে `saveAgentTurn` যোগ (parity)।

**সৎ ফল:** delegate-এর নাম runChatLoop-এর ভেতরে builtins-এর সাথে
intersect হয় — ওয়েব ক্যাটালগের একমাত্র টুল `web_search`, সেটা
context হিসেবেই দেওয়া হয়, তাই আজ **কোনো dispatcher টুল দেওয়া
হয় না**; ক্যাটালগে executable builtin যোগ হলে আপনাআপনি আসবে।

**প্রমাণ:** `/api/input` "Review this code for a design pattern
issue" → reply-তে "You are Code Guru"; stream ভ্যারিয়েন্ট 200 +
`[DONE]`। **True positive** (টুল-সীমাসহ)।

## §৮ D-18 — handleChatStream 200 পাঠাত validation-এর আগে

**দাবি (যাচাই):** `handleChatStream` HTTP 200 হেডার আগে লিখত,
তারপর `runChatLoop` ডাকত; খারাপ ইনপুট JSON পথে 400 পেত, SSE পথে
200+error পেত।

**ফিক্স:** `validateChatInput` (api.js:896) `writeHead(200)`-এর
**আগে** চলে (api.js:1089); খারাপ ইনপুট `sendJson` দিয়ে JSON 400
পায়।

**প্রমাণ:** SSE-তে `messages: []` → 400 JSON, `event: error`
নেই; ভালো stream → 200 SSE + `[DONE]`। **True positive।**

## §৯ D-19 — mission-executor ডুপ্লিকেট

**দাবি (যাচাই):** TWO মিশন implementation — `mission-executor.js`
sync সংস্করণ production-এ কখনো ডাকা হতো না (api.js শুধু
`MAX_DEBATE_ROUNDS`/`MAX_CHALLENGE_ROUNDS` import করত); লাইভ
লজিক `api.js` handleMission-এ ডুপ্লিকেট ছিল। একটায় ফিক্স করলে
অন্যটায় যেত না।

**ফিক্স — দিক:** লাইভ মিশন `mission-executor.js`-এ নেওয়া হয়েছে
(puzzle নীতি: একটা ফাংশন, সব জায়গায়) — `executeMission(input,
pool, runAgent, opts)` (async, ২৫৮ লাইন) একটাই implementation;
`api.js` handleMission এখন পাতলা wrapper (api.js:1321) — লাইভ
deps inject করে (callModel wrapper, `sanitizeAnswer`,
`verifyCodeClaims`, `saveAgentTurn`, `state.pusher`, `resolveCalls`
closure) + ব্যর্থতা ম্যাপ করে (বাজেট → 400, কল ব্যর্থতা → 503)।
একটাই implementation যা রাখে: DB-first resolveAgent (injected
runAgent → callModel → resolveAgent), AO F-01 sanitization
(resolve-এর পর sanitize), D-12 debate wiring, বাজেট নিয়ম
(counter-র মালিক runAgent — এক্সিকিউটর শুধু ceiling চেক করে,
কখনো increment করে না, নইলে এক কলে দুইবার গোনা হতো)।
মোছা হয়েছে: `executeSingle`, `dispatchMessage`, sync `callAgent`।
`planning.js`-এর কমেন্ট `dispatchMessage` → `executeMission`।
opts: `{budget, sanitize (REQUIRED — না দিলে throw), verify
(default router.verifyCodeClaims), onAgentAnswer, pusher,
resolveCalls}`; `safePush` wrapper — pusher ফেল করলে মিশন ভাঙে না।

**প্রমাণ:** executor টেস্ট ৩৫/৩৫ + planning ১২৯ + AQ টেস্টে
মিশন end-to-end + grep প্রমাণ (api.js-এ "Phase 1: each selected
agent answers once" / `dispatchMessage` / `executeSingle` নেই;
শুধু `executeMission(text, state.pool` আছে)। **True positive।**

## §১০ D-20 — capability default contradiction

**দাবি (যাচাই):** `provider/index.js` `supports()` NULL
capability-কে ALLOW ধরত; `model-registry.js`
`supportsCapability` NULL-কে DENY ধরত। কাজের সময় তৃতীয়টাও
ধরা পড়ে: `provider/tools.js` `allowsTools`-ও NULL-তে TRUE
দিত।

**ফিক্স — এক নিয়ম, fail-closed (NULL = deny):**
`provider/index.js` `supports()` — row নেই / NULL → `false`
(110-116); `provider/tools.js` `allowsTools` — NULL/missing →
`false`। স্পষ্ট caller override (`opts.capabilities.tools`)
এখনো জেতে (api.js dispatcher দেওয়ার সময় `{tools:true}` force
করে — ২০২৬-১১-৩০ লাইভ-গেট প্রমাণের ভিত্তিতে)।

**প্রমাণ:** সরাসরি provider `chat()` টেস্ট — NULL + caps নেই →
টুল যায় না; NULL + `{tools:true}` → টুল যায়; `supports_tools=1`
→ টুল যায়; `supports_tools=0` → যায় না; 0 + explicit true →
যায় (explicit জেতে)। model-registry NULL→false আগেই
`test-model-registry.js`-এ প্রমাণিত; tools.js NULL→undefined
`tests/tool-budget-check.js` §৪-এ (cap চেক এখন
`supports_tools: 1` দিয়ে; নতুন চেক "prepare(NULL supports_tools)
denies tools")। **True positive।**

**ফল:** `caps.stream` কোথাও ব্যবহৃত হয় না (শুধু `caps.media`)।
media-র ফল: image attachment `supports_media=1` evidence থেকে
রেকর্ড না হওয়া পর্যন্ত strip হয় — ভাইয়ার কাছে খোলা আইটেম।

## §১১ টেস্ট + লাইভ বুট

- ইউনিট: `modules/mission/test-mission-executor.js` ৩৫/৩৫ (async-এ
  নতুন করে লেখা) + `modules/planning/test-planning.js` ১২৯ +
  `provider/models/test-models-seed.js`-এ D-16-র ৩টা নতুন assert।
- e2e: `tests/test-phase-aq.js` **৪১/৪১** (PORT ৫০৫১, fresh
  DATA_DIR, ক্যানড প্রোভাইডার — D-12 ৪-এজেন্ট মিশন, D-13 disable→
  লুকানো, D-14 ৩-টার্ন + ১৫-টার্ন ক্যাপ, D-15 oversized সেট trim,
  D-16 disable→reboot→row বাঁচে→re-enable, D-17 `/api/input`
  persona+pack, D-18 SSE 400, D-19 grep প্রমাণ, D-20 সরাসরি
  provider `chat()` NULL/explicit/1/0)।
- ফুল স্যুট: **৩,৩৭৫ assert, ০ fail (৭০টা ফাইল)** — SUM ৩,২৩৬ +
  ১৩৯ static `assert.` (পাঁচটা counter-ছাড়া `provider/models/`
  ফাইল — আগের ১৩৬ + D-16-র ৩টা)। আগের ৩,৩৩৩ থেকে +৪২ (৪১ নতুন
  AQ টেস্ট + ১ executor/planning নেট)।
- স্বতন্ত্র প্রোব: `/tmp/aq-probe.js` **১৩/১৩** — অন্য পোর্ট
  (৫০৫২/৫১৭৬), অন্য ইউজার, অন্য মিশন wording, অন্য ক্যানড মডেল
  নাম; debate উত্তর final বদলায় — এটা প্রোবেই প্রমাণিত।
- লাইভ বুট: `tools/live-boot-check-aq.js` → **LIVE_BOOT_AQ_OK**
  (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health 200,
  ৩-টার্ন চ্যাট 200, খারাপ SSE 400 JSON, ওয়েব চ্যাট persona,
  মিশন final-এ debate, `/v1/models` alias-only)।
- হিডেন চর: **৪৯** (বেসলাইন; ফেজ AQ-র ফাইলে ০)।
  `.verify/` আগে মোছা হয়েছে।
- কোডে বাংলা: **০** (১২টা বদলানো JS ফাইলে Python regex
  `[\u0980-\u09FF]` দিয়ে যাচাই)।
- `api.js` ৩,৬১৮ → **৩,৬৪২** লাইন।
- লগ: `~/workspace/your_files/phase-aq-test-log.txt` (পুরো স্যুট)
  + `~/workspace/your_files/phase-aq-boot-log.txt`
  (`LIVE_BOOT_AQ_OK`)।

## §১২ নোট — যা পাওয়া গেছে, যা বদলায়নি

- `tests/tool-budget-check.js` এখনো ৪টা OTHER চেক ফেল করে —
  **আগের থেকেই** (thin `api.js`-এ `tool-budget` রেফারেন্স শূন্য;
  legacy `*-check.js` counted স্যুটের বাইরে)। F16-পরিবার, AQ-র
  কারণে নয় — Batch 3-র কাজ।
- D-16 reboot প্রমাণে চাইল্ড `node api.js` দিয়ে বুট করা হয়েছে,
  `start.js --start-all` দিয়ে নয় — কারণ start.js dist কপি
  rebuild করে সেখান থেকে serve করে, আর সেই কপি `./package.json`
  require করতে পারে না (MODULE_NOT_FOUND)। এটা start.js/build-এর
  সমস্যা, D-16-র তথ্য নয় — Batch 3-এ দেখার মতো।
- D-15-র সীমা (§৫) আর D-17-র টুল-ফল (§৭) আর D-20-র media-ফল
  (§১০) উপরে লেখা আছে — লুকানো হয়নি।
- পুরনো টেস্ট একটাও বদলানো হয়নি — শুধু `tests/tool-budget-check.js`
  §৪ (cap চেক এখন `supports_tools: 1` দিয়ে + নতুন NULL-deny
  চেক) আর `modules/planning/test-planning.js` executor সেকশন
  (async কনভার্ট)। দুটোই নতুন আচরণের প্রমাণ, দুর্বল করা নয়।

## §১৩ গ্যাপ চেক, পুশ, খোলা আইটেম

- গ্যাপ চেক **বদলায়নি** — COVERED-NEW ৪৯, GAP ০, DROPPED ১
  (৪৯+৩৭+২৭+১৮+০+১ = ১৩২)। অডিট ফাইন্ডিং গ্যাপ রো নয়।
- পুশ হয়নি — পুশের পথ `~/workspace/phase-aq-push-paths.txt`-এ
  (NUL-separated)। পুশ শুধু মেইন চ্যাট থেকে ভাইয়ার কথায়।
- পরের ধাপ: Batch 3 (wire-or-doc) — ভাইয়ার নির্দেশের অপেক্ষায়।
- UNVERIFIED: মডেল সার্ভার ২০২৬-১২-০৭ থেকে down (Cloudflare
  1033) — লাইভ মডেল পথ বন্ধ, শুধু ক্যানড প্রোভাইডার; D-12–D-20-র
  লাইভ-মডেল প্রমাণ বাকি; আসল ব্রাউজার থেকে রুট/WS চেক হয়নি;
  UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা (২০২৬-১২-০৫ থেকে);
  auto-SSOT #২৮ এখনো PARTIAL; `storeModels()` (`start.js:1321`)-
  এর কোনো caller নেই — মরা ফাংশন (Batch 3); F16 legacy-check
  cleanup (৮৩টা stale `*-check.js`)।

## §১৪ A-to-Z re-check (ফেজ complete দেখানোর পর আবার যাচাই)

- ফুল স্যুট আবার: SUM ৩,২৩৬ + ১৩৯ static = **৩,৩৭৫ assert, ০ fail
  (৭০টা ফাইল)** — প্রথম run-এর হুবহু একই সংখ্যা।
- লাইভ বুট আবার: **LIVE_BOOT_AQ_OK**।
- স্বতন্ত্র প্রোব আবার: **১৩/১৩**।
- হিডেন চর আবার: **৪৯** (বেসলাইন; AQ ফাইলে ০)। `.verify/` আগে
  মোছা হয়েছে। (ফাইল গোনা ৬৬৭ → ৬৭১ — বুটের runtime আউটপুট
  `.missionbarisal/`-এর ৪টা JSON; রুটে ডকুমেন্ট এখনো শুধু
  `README.md`।)
- কোডে বাংলা আবার: **০**।
- ডক যাচাই: `api.js` ৩,৬৪২ লাইন (`wc -l`); INDEX গোনা — md
  ডক ১০৭টা, phase/ ৫৭টা; মিশন এজেন্ট গোনা আলাদা স্ক্রিপ্টে —
  AQ ইনপুটে ৪ এজেন্ট (security-hero, bug-hunter, perf-wizard,
  qa-tyrant), প্রোব ইনপুটে ২ এজেন্ট — ডকের "৪-এজেন্ট মিশন"
  দাবি যাচাই করা।
- এই re-check-এর পর আর কিছু বদলানো হয়নি — উপরের সংখ্যাই
  চূড়ান্ত।
