# Zombie-Coder — Runbook

এই রিপোতে একমাত্র জম্বি (Muse) কাজ করে। আর কেউ কাজ করে না।

সোর্স প্রজেক্ট: `azurebluezone/zombiebd` — Mission Barisal
লক্ষ্য: ইউজারের কাছ থেকে ইনপুট নিয়ে মডেল প্রোভাইডারের কাছে রাউটিং করে এক্সিকিউশন চালিয়ে ইউজারকে ফেরত দেওয়া।

## এখন কোথায় আছি (২০২৬-১১-৩০)

- **অডিট শেষ (২০২৬-১১-২৯):** ৭টা বড় অসংগতি। সবচেয়ে জরুরি: সিকিউরিটি P0 — ইন্টারনেটে খুলে দিলে যে কেউ shell চালাতে পারবে। ইন্টারনেটে খুলো না।
- **টপ-টু-বটম ধাপ ১-১৫ শেষ:** বুট, বিল্ড, পোর্ট ৫০৫০, UDS, পার্সোনা, মেমরি, DB, টুল, সিলেবাস, ডুপ্লিকেট।
- **পরিকল্পনা v2/v2.1:** ফেজ A–K + বাংলাদেশ মার্কেট রিসার্চ প্রথম পাস।
- **ফেজ A শেষ:** শেয়ার এথিক্স + ৯ ডোমেইন পার্সোনা + বুটস্ট্র্যাপ সিড (একটাই DB, একটাই সিড, লেগেসি নয়)।
- **ফেজ B শেষ (ধাপ ১-৫):** মডেল কম্পোনেন্ট (fail, list[0] নেই) + ENV থেকে মডেল সিড + প্রোভাইডার মিরর + বুট ওয়্যারিং + মডেল মাস্কিং (alias, সার্ভার-সাইড রেজল্যুশন)।
- **ফেজ C শেষ:** টুল ডিসপ্যাচার (এক সেশনে একটাই `dispatch_tool` স্কিমা) + কিওয়ার্ড টেবিল + শক্ত স্যানিটাইজার। টেস্ট ৫২/৫২।
- **ফেজ D ধাপ ১ শেষ:** মিশন রাউটার (শেয়ার পুল, ট্রিগার-রাউট) + ডিবেট বাজেট (5N+2, সর্বোচ্চ ২২ কল) + সিঙ্গেল ভেরিফিকেশন (line/path/test)। টেস্ট ৫২/৫২। HTTP "mission" এখনো এক এজেন্ট (RB-04) — মাইগ্রেশন বাকি।
- **ফেজ D ধাপ ২ শেষ:** মিশন এক্সিকিউটর — একটাই এন্ট্রি `dispatchMessage`, বাজেট চেক প্রথম কলের আগে, আসল খরচ 3N+1। টেস্ট ৩৭/৩৭।
- **ফেজ E শেষ:** ওয়েব ইন্টারপ্রেটার সীমানা + working-dir ম্যানেজার (symlink-escape গেট, আসল fs-এ প্রমাণিত)। টেস্ট ৭৩/৭৩ + ৮২/৮২।
- **ফেজ F শেষ:** স্কিলস — canonical JSON + YAML-frontmatter Markdown পার্সার + on-demand লোড। টেস্ট ৮৫/৮৫।
- **ফেজ G শেষ:** কম্পাইলার — write → compile → report (`.js` = node:vm, `skills/*.md` = ফেজ F validator)। টেস্ট ৮০/৮০।
- **ফেজ H শেষ:** ক্লায়েন্ট ট্রাস্ট — ৫ বাধ্যতামূলক হেডার + leak চেক, ভার্সন চুক্তি, সার্ট-স্ট্যাটাস, হ্যান্ডশেক চেকলিস্ট। টেস্ট ১৪১/১৪১।
- **ফেজ I শেষ:** পাথ — দুই রুট এক রেজলভার + UDS ডিরেক্টরি ট্রান্সফার head/manifest (local-এ কনটেন্ট ০ বাইট)। টেস্ট ৯৭/৯৭।
- **ফেজ J শেষ:** প্ল্যানিং — ভাগ ছাড়া কাজ শুরু নয়, গেট ছাড়া ০ এজেন্ট কল। টেস্ট ১২৯/১২৯।
- **ফেজ K শেষ:** বিল্ড — একটা সাবটাস্ক একবারে (লেখো → টেস্ট → যাচাই → পরেরটা), প্রথম ব্যর্থতাতেই থামে; ESM ফাঁক বন্ধ (`node --check` সীম)। টেস্ট ৭৬/৭৬। ফেজ A–K শেষ — এরপর লাইভ গেট, তারপর অ্যাডাপ্টার।
- **জোড়া লাগানো হয়েছে (২০২৬-১২-০২):** ভাইয়ার স্পষ্ট অনুমতিতে (০১:৫০, risk চেক ফেল জেনেই) zombiebd-র কপি এনে নতুন রিপোতে জোড়া দেওয়া হয়েছে — সোর্সের সাথে কোনো সংযোগ নেই (.git আনা হয়নি)। পুরনো ১৯,০৫৩ লাইনের api.js-র জায়গায় নতুন পাতলা `api.js` (৪৮৭ লাইন, গ্যাপ বানানোর পর ৮২৭) — ফেজ A–K মডিউল + `provider/` + `lib/` import করে, বুট লগ ফাংশনসহ (প্রতি ধাপে এক লাইন: ok/fail + সময়; আটকালে ধাপের নামসহ থামে)। ৪ বার বুট পরীক্ষা: বুট ok (seed: ৯ এজেন্ট, ৬ নিয়ম, served মডেল), `/health` ok, রাউটিং ok (security-hero), মডেল রেজল্যুশন fail-closed (না থাকলে অনুমান নয় — `model-not-found`)। ভুল ধরা: `llamacpp` builtin id নয় (provider/defaults.js-এ নেই) — ভুল id-তে baseUrl খালি হয়ে `Invalid URL` আসে; llama.cpp এন্ডপয়েন্ট `custom_1` হিসেবে (`CUSTOM_PROVIDER_1_URL=https://gpu.zombiecoder.my.id/v1`) — তারপর রিকোয়েস্ট সত্যিই এন্ডপয়েন্টে পৌঁছেছে, উত্তর এসেছে `Invalid API key` (key ছাড়া)। মানে লাইভ গেট auth-সীমানা পর্যন্ত প্রমাণিত — পুরো উত্তর পেতে `CUSTOM_PROVIDER_1_KEY` .env-এ বসাতে হবে (key কখনো চ্যাটে/কোডে নয়)।
- **ফিচার গ্যাপ চেক + গ্যাপ বানানো (২০২৬-১২-০২):** পুরনো api.js-এর ১৩২ ফিচার/রুট লাইন বাই লাইন চেক (`document/FEATURE-GAP-CHECK.md`) — COVERED-NEW ৭, WIRED-COPIED ৫, PRESENT-NOT-WIRED ৫৮, PARTIAL ১৮, GAP ৪৪ (P0 ৫, P1 ২০, P2 ১৯)। এই ধাপে বানানো হয়েছে: ফেজ L — টুল এক্সিকিউশন লুপ (P0 #২৩, টেস্ট ২৯/২৯); ফেজ M — auth: users + api key (hash) + সেশন + users CRUD (P0 #১২০–১২৩, টেস্ট ৩৮/৩৮); ফেজ N — প্রোভাইডার ফলব্যাক + health ledger + rate-limit (P1 #১৪/১৫/২১/৭৭/৭৮/১২৭, টেস্ট ২৬/২৬)। মোট টেস্ট ৯৯০। লাইভ বুটে প্রমাণ: key ছাড়া ৪০১, ভুল key ৪০১, টোকেন ইস্যু → চ্যাট ৫০৩ `model-not-found` (auth পেরিয়ে হ্যান্ডলারে পৌঁছেছে), logout → টোকেন মৃত → ৪০১, non-admin → ৪০৩। **প্রথম বুটে admin key একবার লগে ছাপে — সংরক্ষণ করতে হবে, আর দেখানো হবে না।** টুল-লুপ আর ফলব্যাকের লাইভ প্রমাণ বাকি (প্রোভাইডার key লাগবে)। বাকি গ্যাপ: P1-এর বাকি ১৪টা (usage tracking, SSOT inject, context, web search, WebSocket…) + P2-এর ১৯টা — পরের ধাপে।
- **ধাপ ৩ — লিক ফিক্স (২০২৬-১২-০২):** অডিটের ১৭ ফাইন্ডিং ঠিক — একটাই নিয়ম: alias ছাড়া আসল নাম কখনো সার্ভারের বাইরে যায় না। `/v1/models`, `/api/agents`, `/api/normalize-list` শুধু alias; উত্তরে আসল নাম মুছে alias (`stripRealNames`); প্রোভাইডার এরর → ফিক্সড কোড; public `/health` lastError ছাড়া; `/api/sessions` IP + metadata ছাড়া; `/identity` non-admin-এ email নেই; ৫০০ → `internal-error`। টেস্ট: নতুন `tests/test-leak-fixes.js` ৩৫/৩৫ (ক্যানড প্রোভাইডার দিয়ে end-to-end); মোট ১,০৮১ টেস্ট, ০ fail। ডক: `document/phase/STEP-3-LEAK-FIXES.md`।
- **ফেজ P — স্ট্রিমিং SSE + POST রুট (২০২৬-১২-০২):** `POST /v1/chat/completions`-এ `stream: true` দিলে SSE স্ট্রিম (টোকেন আসার সাথে সাথে, শেষে verification ইভেন্ট + `[DONE]`; আসল নাম মাঝপথে লিক না হয়, সেজন্য holdback); `runChatLoop()` — JSON আর SSE একই রাউটিং/লুপ। POST রুট ৬টা: `/api/mcp-remote/sync`, `/api/set-working-dir` (path gate), `/api/v1/anti-dote`, `/api/workspace`, `/api/syllabus`, `/api/input` (chat + stream)। টেস্ট: নতুন `tests/test-phase-p.js` ৪৬/৪৬ (ক্যানড স্ট্রিমিং প্রোভাইডার দিয়ে end-to-end); মোট ১,১২৭ টেস্ট, ০ fail। গ্যাপ চেক: WIRED-COPIED ৩০ → ৩৬, PRESENT-NOT-WIRED ৩৩ → ২৭। ডক: `document/phase/PHASE-P-STREAMING-POST-ROUTES.md`।
- **ধাপ ৪ — ফাইনাল ভেরিফিকেশন (২০২৬-১২-০২):** পুনর্গঠন শেষ। ডিরেক্টরি (রুটে শুধু README.md, সব মডিউল kind-ফোল্ডারে, `document/phase/`-এ ২৫টা ফাইল), টেস্ট ২৩টা ফাইল সব পাস (১,১২৭, ০ fail — `test-app-root-check` ৪/৪ সহ), লাইভ বুট ok, হিডেন চর ৩৫ (বেসলাইন), রিমোট হেড `679cbac8` — সিঙ্ক মিল আছে। ডক: `document/phase/STEP-4-FINAL-VERIFICATION.md`।
- **ফেজ Q — Usage Tracking + Admin Observability (২০২৬-১২-০২):** নতুন মডিউল `modules/usage-tracking/` (৮টা টেবিল — provider/model/agent/tool/domain stats + request_log + session_log + tool_overrides; #২২-এর ১৪টা ফাংশন একই নামে)। প্রতিটা চ্যাট/মিশন কলে model/agent/provider স্ট্যাট + request_log (টোকেন সহ) রেকর্ড হয়; টুল কল + domain রেকর্ড হয়। Admin রুট: `GET /api/admin/stats`, `GET /api/admin/tools`, `POST /api/admin/tools` (টুল on/off — disabled টুল মডেলকে দেওয়া হয় না)। টেস্ট: unit ৪৭/৪৭ + `tests/test-phase-q.js` ৪২/৪২; মোট ১,২১৬ টেস্ট, ০ fail। গ্যাপ চেক: COVERED-NEW ৭ → ১১, WIRED-COPIED ৩৬ → ৩৭, GAP ৪৪ → ৩৯; P1 বাকি ১০। ডক: `document/phase/PHASE-Q-USAGE-TRACKING.md`।
- **ফেজ S — Real Web Search (২০২৬-১২-০৩):** নতুন মডিউল `modules/web-search/` (`createWebSearch` — DuckDuckGo HTML, Node fetch, কোনো API key নেই; ফেল করলে সৎ `searchError`, ভুয়া ফলাফল নয়; timeout ১০s, cap ডিফল্ট ৫, সর্বোচ্চ ১০)। `POST /api/input`-এ `webSearch` delegate (interpreter-এর `runWebSearch()` দিয়ে)। টেস্ট: unit ১৮/১৮ + `tests/test-phase-s.js` ২৫/২৫; মোট ১,৩২৪ টেস্ট, ০ fail। গ্যাপ চেক: #৪৬ → COVERED-NEW; **ফেজ L/M/N-র ১০টা stale row ঠিক করা হয়েছে** (#১৪/#১৫/#২১/#৭৭/#৭৮, #২৩, #১২০/#১২১/#১২২/#১২৩) — পুরনো GAP ৩৫ stale ছিল (আসল ২৫)। এখন COVERED-NEW ২৬, GAP ২৪ (P0: ০, P1: ৫, P2: ১৯); P1 বাকি ৫। ডক: `document/phase/PHASE-S-WEB-SEARCH.md`।
- **ফেজ T — Admin Mutations (২০২৬-১২-০৩):** `POST /api/config` (admin-only — settings টেবিলে `runtime_config` JSON, `MUTABLE_RUNTIME_KEYS` allowlist ৬টা int key: context বাজেট ৪টা + মেমরি cap + সার্চ cap; secret/key/পোর্ট ENV-only, বদলানো যায় না; ভুল key/মান → ৪০০ `ZC_CONFIG_INVALID`) + `POST /api/mcp-remote/add` / `/remove` (admin-only — folder `servers.json`-এ পারসিস্ট + `loadAll()`; SSRF গার্ড fail-closed: http(s) ছাড়া নয়, localhost/private/loopback/link-local IP নয়, DNS-এ শুধু private ঠিকানায় মিললে reject; ENV সোর্স read-only seed)। বাজেট/মেমরি cap/সার্চ cap আসলেই পড়া হয় (e2e-তে লাইভ প্রমাণ)। টেস্টে ধরা পড়া ভুল ৩টা ঠিক: `getStatus()`-এ tools undefined, IPv6 ব্র্যাকেট, literal IP-তে অকারণ DNS। টেস্ট: unit ৩০/৩০ + ৩৩/৩৩ + `tests/test-phase-t.js` ৫০/৫০; মোট ১,৫৭৬ টেস্ট, ০ fail। গ্যাপ চেক: #৮/#১১৬/#১১৭ → COVERED-NEW; এখন COVERED-NEW ২৯, GAP ২১ (P0: ০, P1: ২, P2: ১৯); P1 বাকি ২ (#৭১, #১৩২ — #১৩২-র আগে অথ ডিজাইন লাগবে)। ডক: `document/phase/PHASE-T-ADMIN-MUTATIONS.md`।
- **ফেজ U — WebSocket (২০২৬-১২-০৪):** `server.on('upgrade')` — `/` ও `/ws`, অথ-ফার্স্ট (ফেজ M authenticate; অথ ছাড়া ৪০১, কখনো anonymous নয় — পুরনো হ্যান্ডলার অথ ছাড়াই chat/mcp চালাত); নতুন মডিউল `transport/websocket.js` (RFC 6455, zero-dependency — `node:crypto` SHA-1; frame parse 126/127 + fragmentation + ping/pong/close; unmasked→1002, binary→1003, invalid UTF-8→1007, oversized→1009, max 1 MiB) + মেসেজ প্রোটোকল (mcp → `mcp_result`, chat → delta + `response_done` — SSE চ্যাটের একই লুপ; ping → pong; in-band auth → error) + পার-কানেকশন working dir (`?project=` → resolveProjectDir, না হলে latest session working_dir; `get_working_dir` শুধু basename)। ফাইল-লেখা টুল ওয়্যার হয়নি (`unknown-tool`, fail-closed)। টেস্টে ধরা পড়া ভুল ৪টা ঠিক: deny()-এ write+destroy race (`socket.end()`), FakeSocket end(), স্ট্যাটাস-লাইন চেক, `rawFrames` সংঘর্ষ। টেস্ট: unit ৪৫/৪৫ + `tests/test-phase-u.js` ৪৩/৪৩; মোট ১,৬৬৫ টেস্ট, ০ fail। গ্যাপ চেক: #৭১ → COVERED-NEW; এখন COVERED-NEW ৩০, GAP ২০ (P0: ০, P1: ১, P2: ১৯); P1 বাকি ১ (#১৩২ — অথ ডিজাইন তৈরি, ভাইয়ার অনুমোদনের অপেক্ষায়)। ডক: `document/phase/PHASE-U-WEBSOCKET.md`।
- **ধাপ ৫ — রুট ক্লিনআপ + ডক ইনডেক্স + .env.example ট্রিম (২০২৬-১২-০৩):** `.env.example` ৩৩৪ → ১৯০ লাইন — ১৫১টা active KEY=value লাইন আগের মতোই, একই ক্রমে (env-ensure/start.sh-এর চুক্তি অটুট); শুধু ২টা এক-লাইন কমেন্ট রাখা হয়েছে, কারণ টেস্ট ওই শব্দগুলো ধরে (`CUSTOM_PROVIDER_<N>_`, `no cap`, `OPT-IN ONLY`, `shared edge`); নতুন সেকশন/নতুন key নেই — grok/xAI custom_N দিয়েই যায়। নতুন `document/INDEX.md` — মাস্টার সূচি: ৭৯টা ডক (§১), মডিউল/প্যাচ রেজিস্ট্রি + ফেজ টেবিল (§২), GitHub stale পাথ (§৩ — ২৮৫ ফাইল: রুট ৫৫ + `document/` ৪৮ + `work/` ১২১ + `phase-a..k` ৫৪ + `runbooks/` ৭; `modules/`-এ stale ০)। লোকাল রুট আগেই clean ছিল — নোংরামি শুধু GitHub-এ; মোছা হয়নি (ভাইয়ার সিদ্ধান্তের অপেক্ষায় — delete_file ১ ফাইলে ১ অনুমতি)। টেস্ট: ৩২টা ফাইল, ১,৫৭৬ assert, ০ fail (কোড ছোঁয়া হয়নি); লাইভ বুট ok; হিডেন চর ৪৯ (বেসলাইন; ধাপ ৫-র ফাইলে ০)। ডক: `document/INDEX.md`।
- **ফেজ R — Context Pack (ট্রে) (২০২৬-১২-০৩):** নতুন মডিউল `modules/context-pack/` (`injectContext()` ৩-স্তর: SSOT ২৫০০ + সিলেবাস ২৫০০ + এজেন্ট মেমরি ১০০০, মোট বাজেট ৬০০০ অক্ষর; `saveAgentMemory()`/`getAgentMemory()` — SQLite `agent_memory` টেবিল, পার-এজেন্ট পার-সেশন, সর্বোচ্চ ১০ এন্ট্রি; `clients.json` পারসিস্টেন্স + heartbeat)। chat/mission-এ system prompt-এ persona + context pack যায় (JSON + SSE); chat/mission-এর পর এজেন্ট মেমরি সংরক্ষণ হয় (strip করা উত্তর); `GET /api/clients` persisted + live মার্জ। টেস্ট: unit ৩৮/৩৮ + `tests/test-phase-r.js` ২৭/২৭; মোট ১,২৮১ টেস্ট, ০ fail। গ্যাপ চেক: COVERED-NEW ১১ → ১৫, GAP ৩৯ → ৩৫; P1 বাকি ৬। ডক: `document/phase/PHASE-R-CONTEXT-PACK.md`।
- **নীতি:** লোকাল/ফ্রি বলে কিছু নেই — প্রোভাইডারই প্রোভাইডার, মডেলই মডেল (PLAN-V2 §১০)।
- **বাস্তবায়ন রান চলছে:** `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md` — ধাপের পর ধাপ, আলাদা অনুমতি ছাড়াই; তারপর অ্যাডাপ্টার (মূল সার্ভার ছোঁয়া যাবে না)।
- লাইভ সার্ভার চালানো হয়েছে (২০২৬-১২-০২, ৫ বার বুট) — বুট/হেলথ/রাউট/প্রোভাইডার-HTTP auth-সীমানা পর্যন্ত প্রমাণিত; auth ফ্লো লাইভে প্রমাণিত (৪০১/টোকেন/৪০৩/logout); পুরো মডেল-উত্তর বাকি (key লাগবে)। টুল সংখ্যা ১০১/১৫৫ **UNVERIFIED**।

## কীভাবে ব্যবহার করবে

1. প্রথমে `document/RUNBOOK.md` পড়ো — P0 টেবিল আর অগ্রাধিকার।
2. একটা সমস্যা ঠিক করতে চাইলে তার `document/runbooks/RB-0X-*.md` ফাইলটা খোলো।
3. প্রতিটা ফাইলে আছে: প্রমাণ, মূল কারণ, ঠিক করার ধাপ, ফাংশন টেস্ট, UX টেস্ট।
4. ঠিক হয়েছে বলার আগে দুটো টেস্টই পাস করতে হবে — শুধু ফাংশন পাস করলেই হবে না।
5. বাস্তবায়নের ক্রম আর নিয়ম: `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md`।

## সার্ভার চালানো (জোড়া লাগানো সংস্করণ)

```sh
cp .env.example .env   # তারপর key/মডেল বসাও — .env কখনো push করো না
PORT=5050 CUSTOM_PROVIDER_1_URL=https://gpu.zombiecoder.my.id/v1 \
  CUSTOM_PROVIDER_1_MODELS=gemma4-coding-Q4_K_M \
  CUSTOM_PROVIDER_1_KEY=<.env-এ বসাও> ZC_MODEL=gemma4-coding-Q4_K_M \
  node api.js
```

বুট লগে প্রতি ধাপে এক লাইন আসে (`[BOOT] env/paths/db/seed/notes/auth/health/pool/listen`) — কোথায় আটকায়, ধাপের নামেই দেখাবে। **প্রথম বুটে admin key একবার লগে ছাপে — সংরক্ষণ করতে হবে, আর দেখানো হবে না।** রুট: `GET /health` (পাবলিক), `POST /v1/chat/completions`, `POST /v1/mission`, `POST /api/mission` (alias), `GET /v1/models`, `GET /api/version`, `GET /api/rate-limit`, `POST /api/auth/verify|session|logout`, `/api/admin/users` (admin)। `/health` আর `/` ছাড়া সব রুটে Bearer সেশন বা `x-api-key` লাগে। মডেল না থাকলে চ্যাট `model-not-found` দিয়ে fail করে — অন্য মডেলে চুপচাপ যায় না। `ZC_MODEL` হলো deployment override: এজেন্টের নিজের মডেল না থাকলে এটাই চলে, তবে সেটাও served হতে হবে।

## টেস্ট চালানো

```sh
node provider/models/test-boot-wiring.js
node provider/models/test-models-seed.js
node provider/models/test-provider-mirror.js
node provider/models/test-model-registry.js
node modules/tool-dispatcher/test-tool-dispatcher.js
node modules/mission/test-mission-router.js
node modules/mission/test-mission-executor.js
node modules/web/test-web-interpreter.js
node modules/web/test-working-dir.js
node modules/skills/test-skills.js
node modules/compiler/test-compiler.js
node modules/client-trust/test-client-trust.js
node lib/paths/test-paths.js
node modules/planning/test-planning.js
node modules/build/test-build.js
node modules/tool-loop/test-tool-loop.js
node modules/auth/test-auth.js
node provider/provider-health/test-provider-health.js
node tests/test-api-integration.js
```

সবগুলো Node built-ins দিয়ে চলে (Node 24)। কোনো ডেমো কোড নেই, কোডে বাংলা নেই, হিডেন চর ০টা (`tools/check-hidden-chars.py`)।

## ফাইল

- `document/INDEX.md` — **মাস্টার সূচি — এখান থেকেই শুরু করো:** সব ডকুমেন্ট (§১), মডিউল/প্যাচ রেজিস্ট্রি (§২), ফেজ টেবিল (§২-খ), GitHub-এর stale পাথ (§৩)।
- `document/RUNBOOK.md` — সূচি, P0 এক নজরে, কীভাবে টেস্ট করবে
- `document/TEST-PLAN.md` — সুনির্দিষ্ট টেস্ট পরিকল্পনা: ফাংশন + UX
- `document/STATUS.md` — কী হয়েছে, কী বাকি
- `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md` — বাস্তবায়ন রানের চেকলিস্ট আর নিয়ম
- `document/PLAN-V2-ARCHITECTURE.md` — পরিকল্পনা v2/v2.1, ফেজ A–K, নীতি §১০
- `document/PUZZLE-NOTES.md` — এক ফাংশন, সব জায়গায় (৭৭ টুকরো)
- `document/phase/` — সব ফেজের ডকুমেন্ট (PHASE-X-*.md — ৩০টা, এক ফোল্ডারে)
- `document/foundation/` — এথিক্স মডিউল স্পেক + কনটেক্সট বাজেট
- `document/FEATURE-GAP-CHECK.md` — পুরনো api.js-এর ১৩২ ফিচার/রুট লাইন বাই লাইন চেক (COVERED-NEW ২৯, GAP ২১ — P0: ০, P1: ২, P2: ১৯)
- `document/audit/` — ধাপ ১–১৫ (top-to-bottom অডিট) + অডিট চেকলিস্ট
- `document/checklists/` — সব চেকলিস্ট (বাস্তবায়ন রান, অ্যাডাপ্টার, মূল চেকলিস্ট)
- `lib/foundation/` — এথিক্স মডিউল, পার্সোনা JSON, বুটস্ট্র্যাপ সিড, DB স্কিমা, কনটেক্সট বাজেট
- `provider/models/` — মডেল রেজিস্ট্রি, মডেল সিড, প্রোভাইডার মিরর, বুট ওয়্যারিং + টেস্ট
- `modules/tool-dispatcher/` — টুল ডিসপ্যাচার, স্যানিটাইজার, কিওয়ার্ড টেবিল + টেস্ট
- `modules/mission/` — মিশন রাউটার, ডিবেট বাজেট, সিঙ্গেল ভেরিফিকেশন + টেস্ট
- `modules/web/` — ওয়েব ইন্টারপ্রেটার সীমানা (classify → route → delegate) + working-dir ম্যানেজার (প্রতি প্রজেক্ট এক ডিরেক্টরি, symlink-escape গেট) + টেস্ট
- `modules/skills/` — স্কিলস: canonical JSON + YAML-frontmatter Markdown পার্সার + on-demand লোড (working-dir ম্যানেজারের সীমানা দিয়ে) + টেস্ট
- `modules/compiler/` — কম্পাইলার: write → compile → report (`.js` = node:vm সিনট্যাক্স, `skills/*.md` = ফেজ F validator, বাকি "unsupported" ফেল) + টেস্ট
- `modules/client-trust/` — ক্লায়েন্ট ট্রাস্ট: ৫ বাধ্যতামূলক হেডার + leak চেক, ভার্সন চুক্তি, ACME সার্ট-স্ট্যাটাস চেক, হ্যান্ডশেক চেকলিস্ট (injected probe) + node:https probe সীম + টেস্ট
- `lib/paths/` — পাথ: দুই রুট এক রেজলভার (গ্লোবাল read-only + working dir) + UDS ডিরেক্টরি ট্রান্সফার head/manifest (local-এ কনটেন্ট ০ বাইট) + টেস্ট
- `modules/planning/` — প্ল্যানিং: ভাগ ছাড়া কাজ শুরু নয় — derive/explicit প্ল্যান, fail-closed validation, topo ক্রম, planGate/assertPlanned/guardedExecute (গেট ছাড়া ০ এজেন্ট কল) + টেস্ট
- `modules/build/` — বিল্ড: একটা সাবটাস্ক একবারে (লেখো → টেস্ট → যাচাই → পরেরটা), প্রথম ব্যর্থতাতেই থামে; ESM সিনট্যাক্স সীম (`node --check`, temp .mjs/.js) + টেস্ট
- `modules/tool-loop/` — টুল এক্সিকিউশন লুপ: chat → tool_calls → parse → dispatch (যাচাই) → execute → ফেরত (সর্বোচ্চ ৫ রাউন্ড); নিরাপদ গাণিতিক evaluator + get_time/calculate builtin এক্সিকিউটর + টেস্ট (২৯/২৯)
- `modules/auth/` — auth: users + api key (SHA-256 hash) + সেশন (expiry/revoke) + users CRUD + Bearer/x-api-key গার্ড + টেস্ট (৩৮/৩৮)
- `provider/provider-health/` — প্রোভাইডার ফলব্যাক + health ledger (up/down/cooldown) + rate-limit স্টেট (৪২৯) + টেস্ট (২৯/২৯)
- `tests/test-api-integration.js` — API ইন্টিগ্রেশন টেস্ট (২০টা GET রুট + `POST /api/normalize` — system/identity/domain/agents/tools-manifest/sessions/syllabus/ssot/memory/mcp-clients/clients/normalize-list/mcp-remote/mcp-external/admin-mcp-connections/status/config/verify-session; বুট ধাপ `integrate` + `mcp`; `identity.json` নতুন) — টেস্ট (৪৬/৪৬)
- `api.js` — নতুন পাতলা এন্ট্রি (২,১৯০ লাইন): বুট লগ + `/health` + `/v1/chat/completions` (টুল লুপ + স্ট্রিমিং SSE) + `/v1/mission` + `/api/mission` (alias) + `/v1/models` + `/api/version` + `/api/rate-limit` + auth রুট + admin users + ফেজ O-র ২১টা রুট + ফেজ P-র ৬টা POST রুট + ফেজ Q-র ৩টা admin রুট (`/api/admin/stats`, `/api/admin/tools` GET/POST) + ফেজ R-র context pack (SSOT + সিলেবাস + এজেন্ট মেমরি + clients.json) + ফেজ S-র web search (`POST /api/input`-এ DuckDuckGo delegate) + ফেজ T-র ৩টা admin মিউটেশন (`POST /api/config`, `POST /api/mcp-remote/add`, `POST /api/mcp-remote/remove`) + ফেজ U-র WebSocket (`server.on('upgrade')` — `/` ও `/ws`, অথ-ফার্স্ট) (ফেজ D-র রাউটার/ভেরিফায়ার async-এ চালায় — এক্সিকিউটর নিজে sync, লাইভ সার্ভারে async ড্রাইভার লাগে)
- `provider/` — প্রোভাইডার অ্যাডাপ্টার (openai/groq/gemini/ollama/opencode/llamacpp/custom) + নরমালাইজার + স্কিমা
- `lib/` — env (SSOT), db-guard, fs-scope, model-choice, session, zc-log
- `agent/` — ৯ এজেন্টের সংজ্ঞা (persona টেক্সটসহ)
- `modules/` — পুরনো মডিউল ফাইল (chat-interpreter, compiler.js, workspace, skill-parser, verify, agents, edge-proxy…) + নতুন মডিউল সাবফোল্ডার (tool-dispatcher, mission, web, skills, compiler, client-trust, planning, build, tool-loop, auth, usage-tracking, context-pack, web-search) — পুরনো ফাইলগুলো প্রমাণের পর সরবে
- `lib/note-store.js` — নোট/মেমরি স্টোর (data/notes.json)
- `document/JOIN-PLAN.md` — জোড়া লাগানোর পরিকল্পনা + ফলাফল (ম্যাপ: কোন ফেজ কোন পুরনো মডিউল বদলায়)
- `document/zombiebd-docs/` — zombiebd-র ১১টা টেক্সট ডক (অডিট, প্ল্যান, গাইডবুক); audio (৯.১MB) আর evidence (ছবি) আনা হয়নি — বাইনারি/ভারী, কপিতে আছে
- `tests/` — ১০০ js ফাইল (৮টা test-*.js + ৮৩টা *-check.js + ১০টা অন্যান্য; রানার আমাদের ফেজ টেস্ট — ৩২টা test-*.js, ১,৫৭৬ assert, ০ fail)
- `tools/` — স্ক্যান স্ক্রিপ্ট (টেক্সট-শুধু, কোড চালায় না)
- `document/runbooks/RB-01-api-monolith.md` — api.js ১৯,০৫৩ লাইন
- `document/runbooks/RB-02-provider-binding.md` — এজেন্ট বাইন্ডিং অদৃশ্য
- `document/runbooks/RB-03-tool-count.md` — টুল সংখ্যা ৩৬ / ১০১ / ১৫৫
- `document/runbooks/RB-04-mission-multiagent.md` — mission নামে এক এজেন্ট
- `document/runbooks/RB-05-tests.md` — টেস্ট রানার নেই
- `document/runbooks/RB-06-security-p0.md` — সিকিউরিটি P0
- `document/runbooks/RB-07-streaming-writefile.md` — স্ট্রিমিং fallback নেই, write_file যাচাই নেই

## নিয়ম

- সত্য পক্ষপাত ছাড়া বলতে হবে। না জানলে UNVERIFIED লিখতে হবে।
- ভুল করা অপরাধ না, মিথ্যা বলা অন্যায়। যা করেছি, ডকুমেন্টে সেটাই লিখব — ভুল হলে ভুলই লিখব।
- কারো হক নষ্ট করা যাবে না। শুধু সৎ, বৈধ কাজে ব্যবহার।
- কোডে বাংলা নয়, ডেমো নয়, হিডেন ওয়াটারমার্ক নয়, ক্লিন স্ট্রাকচার।
- zombiebd/adapter-এর কোড ক্লোন/চালানো/পুশ করা — ভাইয়ার স্পষ্ট অনুমতি পাওয়া গেছে ২০২৬-১২-০২ ০১:৫০-এ (risk চেক ফেল জেনেই, "হ্যাঁ, জেনেই এগোও")। জোড়া লাগানো হয়েছে; অ্যাডাপ্টার এখনো বাকি (মূল সার্ভার ঠিক হলে, তারপর)।
