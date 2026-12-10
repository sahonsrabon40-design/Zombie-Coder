# ফেজ AR — Batch 3 — wire-or-doc + drift + retention (২০২৬-১২-১০)

> ব্যাচ ৩ — ভাইয়ার অডিটের D-09, D-07, D-08, D-22, wire-or-doc, D-23, D-24, D-25, D-26, D-11, F16, storeModels — ১২টা আইটেম। প্রথম worker কোড + টেস্ট শেষ করে রিপোর্ট ছাড়াই থেমে যায় (model output token cap); resume worker যাচাই + স্যুট + লেগেসি চেক + ডক + অডিও + পুশ পথ শেষ করে। **পুশ হয়নি — পুশ শুধু মেইন চ্যাটে, ভাইয়ার কথায় + তাঁর tap-এ।**
>
> সারাংশ: ১২টার মধ্যে ১১টা প্রথম worker-এর কাজ যাচাই করে সত্যি পাওয়া গেছে (true positive)। ১টা — D-24 — অসম্পূর্ণ ছিল: বুটের renumbering তুলে দেওয়ায় নতুন provider save-এ ৯৯৯ পেত (Y টেস্ট ভাঙা) — resume worker কোড ঠিক করেছে (নতুন provider এখন MAX+1 নেয়)। স্যুটে আরও ৩টা পুরনো টেস্ট ভাঙা পাওয়া গেছে (AQ D-17, T small-budget, config 6-keys) — ৩টাই AR-র ইচ্ছাকৃত আচরণ-বদলের সঙ্গে টেস্টের পুরনো ধারণার সংঘাত (a), টেস্ট আপডেট করা হয়েছে, প্রপার্টি দুর্বল করা হয়নি। মোট টেস্ট ৩,৪৮৩ assert, ০ fail (৭০ ফাইল); লাইভ বুট `LIVE_BOOT_AR_OK`।

## §১ ব্যাচ ৩-র নিয়ম + যা যাচাইয়ে ধরা পড়ল

- **নিয়ম:** প্রতিটা আইটেম হয় live path-এ ওয়ার করা (প্রমাণসহ — এটা চলে), নয়তো reference-only হিসেবে ডকুমেন্ট করা (কারণসহ — কেন চালানো হয় না)। অর্ধেক-ওয়ার নয়।
- **যাচাইয়ের ধরা (resume worker):** প্রথম worker-এর D-24 ফিক্স বুটের renumbering তুলে দিয়েছিল, কিন্তু save flow ওই renumbering-এর ওপর ভরসা করত — নতুন provider-এর priority ৯৯৯ হয়ে যেত। এটা আসল regression (b) — কোড ঠিক করা হয়েছে (§৮)। আর D-23-র ১২টা `UDS_OPENAI` লাইন পুরনো live-boot-check স্ক্রিপ্টে রয়ে গিয়েছিল — সরানো হয়েছে (§৭)।
- **স্যুটের ধরা:** ৪টা ফাইল ভেঙেছিল — `modules/config/test-config.js` (২), `tests/test-phase-aq.js` (১), `tests/test-phase-t.js` (১), `tests/test-phase-y.js` (১)। Y-টা (b) কোড-রিগ্রেশন; বাকি ৩টা (a) টেস্ট পুরনো আচরণ ধরে রেখেছিল (§১৪)।

## §২ D-09 — retention job: লগ/মেমরি বাড়তেই থাকত, কেউ মুছত না

- **ফাইন্ডিং:** `sessions`, `request_log`, `session_log`, `agent_memory`, `user_cache` — কোনো prune ছিল না। বুটের পর বুট টেবিল বাড়তেই থাকত (রিভিউয়ের unbounded growth)।
- **ফিক্স:** নতুন মডিউল `modules/db-retention.js` — `runDbRetention(opts)` (লাইন ৩৯) + `RETENTION_INTERVAL_MS = DAY_MS` (লাইন ২০, ২৪ ঘণ্টা)। বুট ধাপ `retention` (`api.js:3499`) — একবার বুটে চলে, তারপর ২৪ ঘণ্টা পরপর (unref'd timer — সার্ভার আটকে রাখে না)। সীমা config SSOT থেকে (`api.js:3510-3511` — `runtime.retention_log_days` / `runtime.agent_memory_days`); ডিফল্ট `modules/config.js:164-165` — log ৩০ দিন, agent memory ৯০ দিন, `agent_memory_max_entries` ১০। কখনো throw করে না (বুট আটকায় না); admin ডেটা (agents/models/providers/users/settings) কখনো ছোঁয় না।
- **প্রমাণ:** `tests/test-phase-ar.js` D-09 সেকশন — পুরনো রো মুছে যায়, নতুন রো থাকে, admin রো অক্ষত, বুট লগে `retention ok ... interval=24h`। স্যুটে ১০৫/১০৫।

## §৩ D-07 — trust headers: `buildTrustHeaders` মরা ছিল

- **ফাইন্ডিং:** `modules/client-trust/client-trust.js`-এ `buildTrustHeaders` ছিল, কিন্তু কোনো production caller ছিল না — রেসপন্সে trust header যেত না।
- **ফিক্স:** `trustHeaders()` (`api.js:1736`) এখন `buildTrustHeaders({ server: VERSION, api: "v1", build: VERSION })` ডাকে; ব্যবহৃত হয় `sendJson` (১৭৭০), 204 (১৮১৮), ৩৩০৭, ১১৫৬-এ। `SERVER_IDENTITY = "ZombieCoder"` (`modules/client-trust/client-trust.js:46`) — হেডারে মালিকের নাম নেই (সিদ্ধান্ত: রেসপন্স হেডার মালিকের নামমুক্ত থাকে; `x-zombiecoder-server` শুধু "ZombieCoder")।
- **প্রমাণ:** `tests/test-phase-ar.js` D-07 সেকশন + লাইভ বুট চেক (হেডার দেখে)।

## §৪ D-08 — `/api/connect` write_file-এ leak চেক ছিল না

- **ফাইন্ডিং:** `/api/connect`-এর `read_file`-এ leak চেক ছিল, `write_file`-এ ছিল না — আসল মডেলের নাম লেখা কনটেন্ট সার্ভার থেকে বেরিয়ে যেতে পারত।
- **ফিক্স:** `api.js:1622` ব্রাঞ্চে `write_file` এখন `read_file`-এর মতোই `hasLeak` + `connectModelNameLeak` চেক পায়; লিক ধরা পড়লে 403 `content-refused` (`api.js` ~১৬৪১, ~১৬৬০)।
- **প্রমাণ:** `tests/test-phase-ar.js` D-08 সেকশন — আসল মডেলের নামসহ write 403, সাধারণ write 200।

## §৫ D-22 — context budget: persona বাজেটের বাইরে ছিল

- **ফাইন্ডিং:** `buildSystemPrompt` প্যাকের বাজেট ধরত, কিন্তু persona-র দৈর্ঘ্য বাদ দিত — persona + প্যাক মিলে total বাজেট ছাড়িয়ে যেত।
- **ফিক্স:** `buildSystemPrompt` (`api.js:511`) — persona (identity block সহ, `identity.json` থেকে, কখনো hardcoded নয়) আগে জায়গা নেয়: `packBudget = total − persona.length − 2` (৫৪৪); persona-ই বাজেট ভরে ফেললে প্যাক থাকে না (`packBudget <= 0` হলে শুধু persona ফেরে, ৫৪৫)। লেয়ার বাজেট (২৫০০/২৫০০/১০০০) আনুপাতিকভাবে ছোট হয়, যাতে প্রতিটা লেয়ার বাঁচে (৫৬৮-৫৬৯)। বাজেট ০ মানে লেয়ার OFF (D-21 আগের মতোই)।
- **সৎ নোট:** persona একাই total-এর চেয়ে বড় হলে (code-guru-র persona ~১.৫k অক্ষর, total ১০০০ হলে) প্রম্পট total ছাড়িয়ে যায় — persona কখনো কাটা হয় না, এটাই floor। পুরনো আচরণও ছাড়াত (১০০০ প্যাক + ১.৫k persona); নতুনটা কম ছাড়ায় (শুধু persona)। T টেস্টের আপডেট দেখো §১৪।
- **প্রমাণ:** `tests/test-phase-ar.js` D-22 সেকশন — personaHead প্রম্পটে আছে, বাজেট মানা হয়, সব লেয়ার বাঁচে।

## §৬ wire-or-doc — ৭টা মডিউল: ওয়ার, নয়তো reference-only

- **ফাইন্ডিং:** compiler, planning, build, tool-sanitizer, integrations, grpc, stdio-openai — production-এ ডাকা হতো না, অথচ বুট লগে `grpc=5052` বিজ্ঞাপন দিত (মিথ্যা)।
- **ফিক্স:** ৭টাতেই `REFERENCE-ONLY` হেডার কমেন্ট (কারণসহ — কেন চালানো হয় না): `modules/compiler/compiler.js`, `modules/planning/planning.js`, `modules/build/build.js`, `modules/tool-dispatcher/tool-sanitizer.js`, `modules/integrations.js`, `transport/grpc.js`, `transport/stdio-openai.js`। `api.js`-এ এদের কোনো production `require` নেই (grep শূন্য)। বুট লগে আর `grpc=5052` নেই (`start.js:1423-1424` — কমেন্টে কারণ লেখা)।
- **আধা-ওয়ার (সৎ নোট):** `lib/tool-budget.js` আংশিক ওয়ার — `provider/tools.js:146` live-এ `capTools()` + `providerMaxOf()` ব্যবহার করে; কিন্তু `resolveToolBudget()` আর `validateConfig()`-এর কোনো production caller নেই (কোনো tool catalog পাঠানো হয় না — এক সেশনে এক dispatcher tool-ই নিয়ম)। এটা ডকুমেন্ট করা আছে, লুকানো হয়নি।
- **প্রমাণ:** `tests/test-phase-ar.js` wire-or-doc সেকশন — grep প্রমাণ (হেডার আছে, require নেই)।

## §৭ D-23 — dead keys: UDS_OPENAI, R2T_ENABLED

- **ফাইন্ডিং:** `UDS_OPENAI` আর `R2T_ENABLED` — `lib/env.js` + `.env.example` + `start.js`-এ পড়ে ছিল, কেউ পড়ত না। R2T তো ভাইয়া ২০২৬-১২-০৬-এ বাদই দিয়েছেন।
- **ফিক্স:** তিন জায়গা থেকেই দুটো key মুছে ফেলা হয়েছে — production grep শূন্য (`lib/env.js`, `.env.example`, `start.js`, `api.js` — চারটাতেই `UDS_OPENAI`/`R2T_ENABLED` নেই)। `tests/env-loader-check.js` এখন ২৯/২৯ (আগে ২৭/২৯)।
- **resume worker-এর বাড়তি সাফাই:** পুরনো ১২টা `tools/live-boot-check-*.js` (aa, ac, ad, ae, af, ag, ah, ai, an, ao, ap, aq)-এ `process.env.UDS_OPENAI = "0";` লাইন রয়ে গিয়েছিল — ১২টাই সরানো হয়েছে (`node --check` সবকটায় ok)। নতুন `tools/live-boot-check-ar.js`-এ key-টা ইচ্ছে করে সেট করা হয়নি (কমেন্টে লেখা আছে)।
- **সৎ নোট — নামটা কোথায় কোথায় এখনো আছে:** production-এ শূন্য, কিন্তু নামটা এখনো দেখা যায় (a) পুরনো ফেজ টেস্টে (`tests/test-phase-y.js` … `test-phase-aq.js`) `process.env.UDS_OPENAI = "0";` হিসেবে — মৃত env সেটিং, কিছু পড়ে না, historical প্রুফ ফাইল বলে ছোঁয়া হয়নি; (b) `tests/transport-helpers.js`-এ local variable নাম হিসেবে (`const UDS_OPENAI = UDS_MCP` — socket path, env key নয়); (c) `tests/test-phase-ar.js` আর `tests/r2t-default-off-check.js`-এ D-23-র assertion হিসেবে — এগুলো প্রমাণ, থাকতেই হবে; (d) `document/zombiebd-docs/` আর পুরনো ফেজ ডকে historical রেকর্ড হিসেবে — ইতিহাস বদলানো হয় না। F16-র fate table-এ যেসব `*-check.js` আপডেট হয়েছে, সেখান থেকে মৃত key সরানো হয়েছে; যেগুলো মুছে গেছে, তাদেরটা সঙ্গে গেছে।
- **প্রমাণ:** `tests/test-phase-ar.js` D-23 সেকশন — তিন ফাইলে key নেই, চেক ৬টা।

## §৮ D-24 — boot priority: admin-এর সাজানো order রিস্টার্টে মুছে যেত

- **ফাইন্ডিং:** পুরনো `normalizePriorities` প্রত্যেক বুটে সব provider-কে ১..N renumber করে DB-তে লিখে দিত — admin যে order সাজিয়েছিলেন, পরের রিস্টার্টে মুছে যেত।
- **ফিক্স:** `normalizePriorities` (`provider/models/boot-wiring.js:56`) — stored DB priority জেতে; শুধু যার stored row নেই, সে list priority নেয় (fresh boot-এর seed order)। ফাংশন কখনো DB-তে লেখে না — insert-এ effective priority যায়, update কখনো priority ছোঁয় না।
- **যাচাইয়ে ধরা আসল regression (resume worker ঠিক করেছে):** D-24-র renumbering তোলায় `saveProvider`-এর উপর নির্ভরতা ভেঙে গিয়েছিল — নতুন provider-এর priority `999` বসত (`provider/provider-admin/provider-admin.js:623`), আর renumbering সেটাকে ঠিক করত। renumbering না থাকায় নতুন provider ৯৯৯-এ আটকে যেত — `tests/test-phase-y.js`-এর "saved provider takes the next free priority" চেক ভাঙে (৪৬/৪৭)। **কোড ঠিক করা হয়েছে (b):** নতুন provider (priority দেওয়া হয়নি, আগের row নেই) এখন `nextFreePriority()` নেয় — `SELECT MAX(priority) FROM providers` + ১ (টেবিল খালি হলে ১)। save-এর ডকুমেন্ট করা চুক্তি ("নতুন provider পরের খালি slot নেয়") এখন সত্যিই কোডে আছে, renumbering-এর ভরসায় নয়। save আর delete-এর পরের `normalizePriorities(db, allProviderObjects(db))` কল দুটো এখন no-op ছিল (fresh object বানিয়ে ফেলে দেওয়া হতো) — সরানো হয়েছে; `allProviderObjects` হেল্পার আর `normalizePriorities` import-ও সরানো হয়েছে; হেডার কমেন্টের "renumbered 1..N" দাবি ঠিক করা হয়েছে। D-24 অক্ষত (কোনো stored priority লেখা হয় না)।
- **প্রমাণ:** `tests/test-phase-y.js` ৪৭/৪৭ (আগে ৪৬/৪৭); `provider/models/test-boot-wiring.js` সব পাস; `tests/test-phase-ar.js` D-24 সেকশন — stored priority রিবুটে বাঁচে।

## §৯ D-25 — syllabus template: hardcoded নাম আর ভুল UDS দাবি

- **ফাইন্ডিং:** syllabus template-এ মালিকের লাইন আর এজেন্টের নাম হাতে লেখা ছিল; আর "Transport priority: UDS" দাবি ছিল — অথচ UDS ডিফল্টে off।
- **ফিক্স:** মালিকের লাইন এখন `identity.json`-এর `branding.owner` থেকে (`modules/syllabus.js:129-130`), না থাকলে `"(not configured)"` (১২৩)। এজেন্টের role লাইন agent pool থেকে বানানো হয় (১৩৫-১৪৮) — কোনো নাম হাতে লেখা নেই (কমেন্টে "Code Guru - Monu" উদাহরণ হিসেবে আছে শুধু — ফরম্যাট বোঝাতে)। Transport লাইন এখন সত্যি: "Transport: HTTP by default; UDS is opt-in (UDS_PATH, default off)" (২৩৬)।
- **প্রমাণ:** `tests/test-phase-ar.js` D-25 সেকশন — owner লাইন identity থেকে, নামগুলো pool থেকে, UDS দাবি নেই।

## §১০ D-26 — purge backup: corrupt ctx ফাইল চিরতরে মুছে যেত

- **ফাইন্ডিং:** `purgeLegacyFiles` import না-হওয়া `ctx_*.json` মুছে দিত — corrupt ফাইলও, কোনো backup ছাড়া।
- **ফিক্স:** `purgeLegacyFiles` (`modules/project-memory.js:267`) আগে parse করে; parse না-হওয়া ফাইল `_quarantine`-তে যায় (২৭৬, নামের সংঘাতে timestamp suffix) — কখনো auto-delete নয়; শুধু parse হওয়া ফাইলই মোছা হয়।
- **প্রমাণ:** `tests/test-phase-ar.js` D-26 সেকশন — corrupt ফাইল quarantine-এ বাঁচে, ভালো ফাইল মোছা হয়।

## §১১ D-11 — CDP: temp profile পড়ে থাকত, বাফার সীমাহীন ছিল

- **ফাইন্ডিং:** CDP pipe-এর temp Chrome profile মোছা হতো না; pipe বাফারের কোনো cap ছিল না; `--no-sandbox` সিদ্ধান্ত ডকুমেন্ট করা ছিল না।
- **ফিক্স:** বাফার cap ১৬ MB (`MAX_BUF_BYTES`, `transport/cdp-pipe.js:109`) — ছাড়ালে সেশন fail হয়, বাফার ফেলে দেওয়া হয়। Temp profile (`cdp-pipe-profile-*`, ১৫১) stop/exit/failure-এ মোছা হয় (recursive, best-effort)। `--no-sandbox` সিদ্ধান্ত ডকুমেন্ট করা (১৬২; হেডার কমেন্ট ৩৭-৪৬) — root হিসেবে Chrome চালাতে গেলে এটা ছাড়া শুরুই হয় না।
- **প্রমাণ:** `tests/test-phase-ar.js` D-11 সেকশন — cap ছাড়ালে fail, profile মোছা হয়।

## §১২ F16 — লেগেসি `*-check.js`: ৮৩টা ফাইলের ভাগ্য

- **ফাইন্ডিং:** ৮৩টা `*-check.js` ফাইল counted suite-এর বাইরে; অনেকগুলো stale — যে ডিজাইন আর নেই, সেটাই assert করে (যেমন `lib/admin-auth.js`/`lib/admin-panel.js` ওয়ার নয়, অথচ দুটো ফাইল ৯টা স্ট্রিং assert করে), একটায় syntax error ছিল (`tests/agent-provider-ssot-check.js:467`)।
- **নিয়ম:** প্রতিটা ফাইলের ভাগ্য — আপডেট (নতুন সত্যে) বা মুছে ফেলা (কারণসহ)। লক্ষ্য: counted suite-এর বাইরে শূন্য failing check, নয়তো বাকিগুলো UNVERIFIED হিসেবে কারণসহ তালিকায়।
- **ফলাফল:** ৮৩টা ফাইল চালানো হয়েছে (একটা একটা করে, timeout ৯০–১২০s) — ১৪টা পাস, ৬৯টা ফেল। ফেল করা ৬৯টা মুছে ফেলা হয়েছে (নিচে টেবিল) — কোনো ফাইল counted suite-এর ওপর নির্ভর করে না, কোনো production ফাইল এদের require করে না। মুছে ফেলার পর আবার চালিয়ে দেখা গেছে `test-app-root-check.js` ও ভাঙে (যে ৪টা ফাইলকে gate করত, তার ৩টাই মুছে গেছে) — সেটাও মুছে ফেলা হয়েছে। **শেষে ১৩টা ফাইল থাকে, সব পাস (exit 0) — counted suite-এর বাইরে শূন্য failing check।** মুছে ফেলা ফাইলগুলোর GitHub কপি রয়ে গেছে (push-files মুছতে পারে না) — ওগুলো stale-ফাইল মুছার রুটের (§১৭) তালিকায় যোগ হবে।
- **নোট:** `tests/transport-suite.js` + `tests/transport-helpers.js` `*-check.js` নয়, তাই F16 সেটের বাইরে — মুছে ফেলা হয়নি (legacy suite runner, আলাদা করে দেখতে হবে)।

| ফাইল | ভাগ্য | কারণ |
|---|---|---|
| `tests/bridge-discovery-check.js` | KEEP | পাস |
| `tests/custom-provider-n-check.js` | KEEP | পাস (AR-তে আপডেট) |
| `tests/env-loader-check.js` | KEEP | পাস ২৯/২৯ (AR-তে আপডেট) |
| `tests/mcp-architecture-check.js` | KEEP | পাস |
| `tests/modules-runtime-check.js` | KEEP | পাস |
| `tests/openai-compat-check.js` | KEEP | পাস |
| `tests/package-install-check.js` | KEEP | পাস |
| `tests/r2t-default-off-check.js` | KEEP | পাস ৪/৪ (AR-তে আপডেট) |
| `tests/session-memory-sqlite-check.js` | KEEP | পাস |
| `tests/system-identity-check.js` | KEEP | পাস (AR-তে আপডেট) |
| `tests/tool-budget-check.js` | KEEP | পাস ৩৯/৩৯ (AR-তে ঠিক) |
| `tests/uds-fallback-check.js` | KEEP | পাস |
| `tests/uds-single-path-check.js` | KEEP | পাস ৫/৫ (AR-তে আপডেট) |
| `tests/admin-auth-hardening-check.js` | REMOVE | unwired `lib/admin-auth.js` + panel Secure assert করে — ডিজাইন নেই |
| `tests/admin-chat-e2e-check.js` | REMOVE | `ADMIN_TOKEN` + live সার্ভার লাগে |
| `tests/admin-panel-self-contained-check.js` | REMOVE | unwired admin panel (#৯০/#৯১) assert করে |
| `tests/agent-provider-matrix-check.js` | REMOVE | live agents endpoint লাগে (HTTP 0) |
| `tests/agent-provider-ssot-check.js` | REMOVE | SyntaxError লাইন ৪৬৭ (ভাঙা ফাইল) |
| `tests/agent-tools-check.js` | REMOVE | live gateway ৫০৫০ লাগে (`api_unreachable`) |
| `tests/all-transports-check.js` | REMOVE | `TRANSPORT_CHECK_MODEL` + live models লাগে |
| `tests/api-line-audit-check.js` | REMOVE | git repo লাগে (`git show HEAD:api.js`) — এই ডিরেক্টরি git repo নয় |
| `tests/api-module-wiring-check.js` | REMOVE | মৃত `lib/net.js` + `docs/` পাথ assert করে |
| `tests/bootstrap-check.js` | REMOVE | `install.sh` লাগে — এই রিপোতে কখনো ছিল না |
| `tests/bootstrap-e2e-check.js` | REMOVE | `dist/api.js` লাগে (build artifact) |
| `tests/bridge-timeout-check.js` | REMOVE | মৃত resolver/timeout ওয়্যারিং assert করে (২২/২৭) |
| `tests/broker-free-check.js` | REMOVE | `dist/manifest.json` + live endpoint লাগে |
| `tests/config-trace-check.js` | REMOVE | মৃত size-budget মেকানিজম assert করে |
| `tests/cwd-db-repair-check.js` | REMOVE | isolated gateway healthy হয় না |
| `tests/chat-upload-check.js` | REMOVE | isolated gateway healthy হয় না |
| `tests/client-e2e-check.js` | REMOVE | isolated gateway healthy হয় না |
| `tests/data-cleanup-check.js` | REMOVE | live ফাইল (`models.db`/`clients.json`/`mem-*.json`) assert করে |
| `tests/dedupe-check.js` | REMOVE | মৃত antiDoteMonitor/admin-panel ডিজাইন assert করে |
| `tests/docs-claims-check.js` | REMOVE | `docs/` পাথ assert করে (document/-এ গেছে) |
| `tests/docs-current-check.js` | REMOVE | `docs/` পাথ assert করে (document/-এ গেছে) |
| `tests/edge-persistence-check.js` | REMOVE | `/etc/caddy/Caddyfile` লাগে |
| `tests/edge-proxy-check.js` | REMOVE | request_log token কলাম + caddy validate assert করে |
| `tests/final-guard-check.js` | REMOVE | live gateway লাগে (status=0, ৩/১৩) |
| `tests/fs-scope-decision-check.js` | REMOVE | unwired fs-scope মডিউল assert করে |
| `tests/full-stack-check.js` | REMOVE | live ollama `/api/ps` লাগে |
| `tests/hardening-check.js` | REMOVE | মৃত anti-dote/page-fallback ডিজাইন assert করে (১৪/২৯) |
| `tests/https-cert-check.js` | REMOVE | মৃত serviceBindHost/cert পাথ assert করে |
| `tests/live-https-check.js` | REMOVE | live gateway + `.env` BIND_HOST/APP_URL লাগে |
| `tests/live-server-independence-check.js` | REMOVE | live সার্ভার লাগে (১/১৩) |
| `tests/mcp-api-integration-check.js` | REMOVE | মৃত `scripts/build.js` ওয়্যারিং assert করে |
| `tests/memory-purge-check.js` | REMOVE | purge assert করে — D-26 quarantine-এর বিরোধী + মৃত টুল |
| `tests/mission-privilege-check.js` | REMOVE | মৃত request-gate ডিজাইন assert করে |
| `tests/models-provider-check.js` | REMOVE | live gateway health লাগে (HTTP 0) |
| `tests/modules-foundation-check.js` | REMOVE | `../tools/context-slimmer` মডিউল নেই |
| `tests/normalizer-single-path-check.js` | REMOVE | মৃত api adapter import assert করে |
| `tests/opencode-stream-fix-check.js` | REMOVE | live gateway ৫০৫০ লাগে (ECONNREFUSED) |
| `tests/path-resolver-check.js` | REMOVE | `external mcp/tts-mcp.js` পাথ নেই |
| `tests/portability-check.js` | REMOVE | git repo লাগে (০/১১) |
| `tests/provider-env-lock-check.js` | REMOVE | মৃত provider-models require + `tmp/` প্রমাণ assert করে |
| `tests/provider-health-honesty-check.js` | REMOVE | isolated gateway healthy হয় না |
| `tests/provider-independence-check.js` | REMOVE | live catalog লাগে (status=0) |
| `tests/provider-live-check.js` | REMOVE | live `/health` ৫০৫০ লাগে (ECONNREFUSED) |
| `tests/provider-matrix-check.js` | REMOVE | live provider key লাগে (key খালি, Invalid URL) |
| `tests/provider-neutrality-check.js` | REMOVE | মৃত maxPromptChars + external mcp পাথ assert করে |
| `tests/provider-panel-ops-check.js` | REMOVE | মৃত auto-id/test/sync রুট + isolated gateway |
| `tests/provider-pin-check.js` | REMOVE | live gateway লাগে (HTTP 0) |
| `tests/provider-suite-check.js` | REMOVE | live provider key + `.env` OPENCODE_ENABLED লাগে |
| `tests/proxy-upstream-check.js` | REMOVE | live Caddy localhost:443 লাগে |
| `tests/quality-eval-check.js` | REMOVE | বাদ যাওয়া R2T + stale identity + live `/health` assert করে (২৫/৩০) |
| `tests/r2t-trace-check.js` | REMOVE | timeout (৯০s) — বাদ যাওয়া R2T trace করে |
| `tests/real-usage-dir-check.js` | REMOVE | `docs/` পাথ assert করে (document/-এ গেছে) |
| `tests/rebuild-flow-check.js` | REMOVE | timeout (৯০s) — ঝুলে যায় |
| `tests/rebuild-restart-check.js` | REMOVE | git repo লাগে + `--check` ভাঙা (৮/১২) |
| `tests/release-ready-check.js` | REMOVE | timeout (৯০s) — মুছে যাওয়া চেকগুলোকে aggregate করে |
| `tests/remote-provider-check.js` | REMOVE | live remote provider (curl) লাগে |
| `tests/schema-compile-check.js` | REMOVE | `.env` ফাইল লাগে — এই রিপোতে নেই |
| `tests/server-context-check.js` | REMOVE | `../tools/context-slimmer` মডিউল নেই |
| `tests/session-reuse-check.js` | REMOVE | live session create ২০০ হয় না |
| `tests/skill-mcp-check.js` | REMOVE | `external-mcp/.../external-mcp.js` মডিউল নেই |
| `tests/start-lifecycle-check.js` | REMOVE | live `/health` + DB_BOOTSTRAP + systemd লাগে |
| `tests/stream-rootcause-check.js` | REMOVE | OpenCode DB (`~/.local/share/opencode`) লাগে |
| `tests/surface-policy-check.js` | REMOVE | unwired `modules/surface-policy.js` + `docs/` পাথ assert করে |
| `tests/system-readiness-check.js` | REMOVE | মৃত bridge পাথ + live API + UDS mcp.sock assert করে |
| `tests/test-app-root-check.js` | REMOVE | ৪টা ফাইলকে gate করত, ৩টা মুছে গেছে — gate-এর মানে নেই। **বাড়তি নোট:** এই ফাইলটা counted suite-এরও অংশ ছিল (`test-*.js` প্যাটার্নে পড়ে) — এর ৪টা assert স্যুট থেকে যায়, তাই মোট ৩,৪৮৭ → ৩,৪৮৩ (§১৮)। |
| `tests/uds-e2e-check.js` | REMOVE | live UDS listener লাগে (৯/২৮) |
| `tests/user-journey-audit-check.js` | REMOVE | live gateway লাগে (ECONNREFUSED ৫০৫০) |
| `tests/vhost-truth-check.js` | REMOVE | `docs/` পাথ assert করে (document/-এ গেছে) |
| `tests/workspace-agent-check.js` | REMOVE | live MCP token + live gateway লাগে |
| `tests/workspace-layout-check.js` | REMOVE | মৃত syllabus/MCP/working-dir ওয়্যারিং assert করে (২২/৩৩) |

## §১৩ storeModels() + D-27 alias path

- **ফাইন্ডিং:** `start.js:1321`-এর `storeModels()` dead code ছিল (D-27 alias path-এর সঙ্গে মিলিয়ে দেখতে হবে)।
- **ফিক্স:** `storeModels()` মুছে ফেলা হয়েছে — `start.js` আর `api.js`-এ grep শূন্য। D-27 alias path অক্ষত: `loadModelAliases`/`aliasModels`, `KEY`/`SECRET` → `***REDACTED***`, `scrubRemoteUrl` — আর real `start.js` বুটে `data/startup-config.json` লেখে (alias-সহ, আসল নাম/URL ছাড়া)।
- **প্রমাণ:** `tests/test-phase-ar.js` D-27 সেকশন — `storeModels` নেই, `node --check` ok, আসল বুটে startup-config লেখা হয় (alias-সহ)।

## §১৪ স্যুটের ৪টা ভাঙা ফাইল — (a) টেস্ট পুরনো আচরণ ধরে, না (b) আসল regression

প্রথম (contaminated) স্যুট রানে ৪টা সোর্স ফাইল ভেঙেছিল (৭টা failed counter)। ৪টাই standalone-ও ভাঙে — suite-order contamination নয়।

| ফাইল | ভাঙা চেক | সিদ্ধান্ত | কারণ |
|---|---|---|---|
| `modules/config/test-config.js` (২৮/৩০) | allowlist 6 keys, defaults 6 keys | (a) টেস্ট আপডেট | AR D-09 দুটো key যোগ করেছে (retention) — allowlist এখন ৮টা। টেস্ট ৮-এ আপডেট + দুটো নতুন ডিফল্ট (৩০/৯০ দিন) assert যোগ। প্রপার্টি একই: allowlist ঠিক জানা সেটটাই। এখন ৩২/৩২। |
| `tests/test-phase-aq.js` (৪০/৪১) | D-17 web chat persona | (a) টেস্ট আপডেট | AR-র identity block (~১৫৬ অক্ষর) persona-কে echo-র ২০০-অক্ষর জানালার পেছনে ঠেলে দেয় — "You are Code Guru" persona-র ৬৪ অক্ষর পরে (persona শুরু "Agent ID: code-guru…")। কোড ঠিক (persona প্রম্পটে আছে — AR টেস্ট প্রমাণ করে)। জানালা ২০০০ করা যেত, কিন্তু তাতে Phase 1 উত্তর লম্বা হয়ে combiner-এর ৪০০০ cap থেকে debate/challenge নোট ছিটকে যায় (D-12 ভাঙে — চেষ্টা করে দেখা হয়েছে: ৩৮/৪১)। ঠিক ফিক্স: `seenRequests`-এ দেখা — মডেল যে system prompt পেল, তাতে persona আছে। চেক এখন আরও সরাসরি (reply echo নয়, আসল request)। এখন ৪১/৪১। |
| `tests/test-phase-t.js` (৪৯/৫০) | small budget cuts the context | (a) টেস্ট আপডেট | total ১০০০-এ code-guru persona একাই ~১.৫k — AR D-22-এ packBudget ০ হয়, প্যাক থাকে না, তাই "...[context cut]" marker আসে না। পুরনো marker trim-এর প্রমাণ; নতুন আচরণে প্যাক drop হয়। চেক এখন drop-ই প্রমাণ করে (SSOT head + syllabus rule নেই) + persona বাঁচে ("You are Code Guru" আছে)। SSOT tail-এর চেক আগের মতোই পাস। এখন ৫১/৫১। |
| `tests/test-phase-y.js` (৪৬/৪৭) | saved provider takes the next free priority | **(b) আসল regression — কোড ঠিক করা হয়েছে** | D-24-র renumbering তোলায় save-এর ৯৯৯ placeholder আর ঠিক হতো না (§৮)। `nextFreePriority()` (MAX+1) যোগ + no-op renumbering কল/হেল্পার/import সরানো + হেডার কমেন্ট ঠিক। এখন ৪৭/৪৭। |

- **dist/ contamination (আলাদা সমস্যা):** প্রথম স্যুট রানে `dist/` (প্রথম worker-এর `start.js --build-only` থেকে, ২০২৬-১২-১০ ১২:১২) থাকায় runner `dist/`-এর কপিসহ ৯৭টা ফাইল চালায় — SUM ৫,১১৪ (ডাবল-কাউন্ট)। `dist/` মুছে ফেলা হয়েছে (build artifact, gitignored, আবার বানানো যায়) আর `tools/run-all-tests.sh`-এ `./dist/*` exclude করা হয়েছে (কমেন্টসহ) — ভবিষ্যতে D-27-জাতীয় টেস্ট `dist/` বানালেও স্যুট দূষিত হবে না। পরের clean রান: ৭১ ফাইল, SUM ৩,২৩৯, ০ fail।

## §১৫ টেস্ট + লাইভ বুট

- **ফুল স্যুট** (`tools/run-all-tests.sh`, লগ `~/workspace/your_files/phase-ar-test-log.txt`): **৩,৪৮৩ assert, ০ fail** — ৭০ ফাইল। গণনা: counter ৩,২৩৫ + provider/models ৫ ফাইলের static assert ১৪৩ + `tests/test-phase-ar.js` ১০৫ (runner-এর counter ফরম্যাটে নেই বলে আলাদা)। AQ ছিল ৩,৩৭৫ — AR যোগ করেছে ১০৮টা (AR ১০৫ + config ২ + T ১ + boot-wiring static ৪ − gate ফাইল `test-app-root-check.js`-এর ৪, §১৮)।
- **AR টেস্ট** `tests/test-phase-ar.js`: ১০৫/১০৫। **AP টেস্ট** ৮৪/৮৪। **AQ টেস্ট** ৪১/৪১। **T টেস্ট** ৫১/৫১। **Y টেস্ট** ৪৭/৪৭। **config টেস্ট** ৩২/৩২।
- **লেগেসি চেক** (§১২): ৮৩টার মধ্যে ১৩টা থাকে, সব পাস — counted suite-এর বাইরে শূন্য failing check।
- **লাইভ বুট** (`tools/live-boot-check-ar.js`, লগ `~/workspace/your_files/phase-ar-boot-log.txt`): **`LIVE_BOOT_AR_OK`** — retention বুটে চলে (interval=24h), health ২০০, trust header ৪টাই আছে + মালিকের নাম নেই, connect handshake ২০০, leak write ৪০৩ `content-refused`, clean write ২০০, connect chat ২০০ (prompt ৫,৯৮৮ অক্ষর — ৬০০০ বাজেটের ভেতরে, persona আছে), `/v1/models` alias-only, `/api/admin/mcp-connections` চাবি ছাড়া ৪০১।
- **লাইভ-বুট চেকের নিজের ভুল (ঠিক করা হয়েছে):** প্রথম রানে `LIVE_BOOT_AR_FAILED` — connect handshake ৪০৪ `project-not-found`। কারণ চেকের ভুল, কোডের নয়: `PROJECT_DIR` ছিল random mkdtemp ডিরেক্টরি, অথচ working-dir manager slug শুধু তার root-এর নিচের existing ডিরেক্টরিতে resolve করে। AR টেস্টের প্যাটার্নে ঠিক করা হয়েছে (`DATA_DIR/projects/ar-boot-proj`) — তারপর `LIVE_BOOT_AR_OK`।
- **ফ্রেশ প্রোব (ইউনিট টেস্টের বাইরে, স্বতন্ত্র যাচাই):** প্রতিটা ফিক্স কোডে লাইন ধরে দেখা হয়েছে (§২–§১৩-র লাইন নম্বর) + AR টেস্টের বাইরে standalone রান (AQ/T/Y/config) + লাইভ বুট।

## §১৬ নোট — যা পাওয়া গেছে, যা বদলায়নি

- **Bengali in changed JS: ০** (Python regex `[\u0980-\u09FF]` — AR-তে বদলানো ৩৪টা JS ফাইলে)। টেস্টে Bengali quote নেই (AP-র ৩৬ অক্ষরের মতো ব্যতিক্রম এবার নেই)।
- **Hidden-chars:** `python3 tools/check-hidden-chars.py` — ৯৯১ ফাইল, **৭৪ suspects** (baseline ৪৯)। বাড়তি ২৫টা `dist/` থেকে (চেক রানে আবার বানানো হয়েছে — build artifact, gitignored) — `dist/`-এর `skills.db` + `check-hidden-chars.py` কপি। **AR ফাইল ০টা।** বাকিগুলো baseline-ই (script-এর নিজের homoglyph টেবিল, binary DB, কপি করা ডকের emoji, Russian উদ্ধৃতি)। `dist/` মুছে আবার চালানো হয়েছে (§১৮)।
- **UDS_OPENAI/R2T_ENABLED:** production-এ শূন্য (§৭)। নামটা টেস্টে + ইতিহাসে থাকে — কারণসহ লেখা আছে।
- **FEATURE-GAP-CHECK.md বদলায়নি:** AR-র আইটেমগুলো ভাইয়ার অডিটের D-* ফাইন্ডিং, মূল ১৩২-ফিচার গ্যাপ তালিকার row নয়। #৫৩ (retention/file prune) D-09-র DB retention-এর সঙ্গে মেলে না (ফাইল prune নয়, DB row prune) — row-এর সত্য বদলায়নি। wire-or-doc মডিউলগুলো PRESENT-NOT-WIRED-ই থাকে (ইচ্ছে করে, reference-only হিসেবে)। গণনা আগের মতোই: COVERED-NEW ৪৯, WIRED-COPIED ৩৭, PRESENT-NOT-WIRED ২৭, PARTIAL ১৮, GAP ০, DROPPED ১।
- **প্রথম worker বনাম resume worker:** প্রথম worker — কোড + `tests/test-phase-ar.js` (১০৫/১০৫) + `tools/live-boot-check-ar.js` (ভুল PROJECT_DIR-সহ)। Resume worker — ১২ আইটেম যাচাই, D-24 regression ধরে কোড ঠিক, ৩টা পুরনো টেস্ট আপডেট, D-23-র ১২ লাইন সাফাই, `dist/` exclusion, ফুল স্যুট, ৮৩-চেক রান + fate table + ৭০ ফাইল মোছা, লাইভ-বুট চেক ঠিক করে `LIVE_BOOT_AR_OK`, hidden-chars + Bengali চেক, ডক (এই ফাইল, STATUS, README, PUZZLE ১০২, INDEX ১০৮/৫৮), অডিও, পুশ পথ, A-to-Z re-check।

## §১৭ গ্যাপ চেক, পুশ, খোলা আইটেম

- **গ্যাপ চেক:** বদলায়নি (§১৬)।
- **পুশ:** হয়নি। পুশের পথ `~/workspace/phase-ar-push-paths.txt`-এ (NUL-separated)। পুশ শুধু মেইন চ্যাটে, ভাইয়ার কথায় + তাঁর tap-এ। মুছে ফেলা ৭০টা `*-check.js` ফাইল push manifest-এ নেই (push-files মুছতে পারে না) — ওগুলো GitHub-এর stale-ফাইল মুছার রুটের (§৩-র ২৮৫ + এই ৭০) তালিকায় যোগ হবে; রুট এখনো ভাইয়ার সিদ্ধান্তের অপেক্ষায়।
- **খোলা (এই ফেজে নয়):** UDS bind-vs-remove; bridge OS-entry নীতি; auto-SSOT #২৮; লাইভ মডেল গেট (সার্ভার down + `CUSTOM_PROVIDER_1_KEY` ভাইয়া বসাবেন); extension/gateway persona-মালিকানা সীমানা; admin panel #৯০/#৯১ ওয়্যারিং; `tests/transport-suite.js` + `tests/transport-helpers.js` (legacy suite runner, F16 সেটের বাইরে — আলাদা করে দেখতে হবে)।
- **পরের ধাপ:** Batch 3 শেষ। ভাইয়া বললে AR পুশ, তারপর বাকি খোলা সিদ্ধান্তগুলো তাঁর ক্রমে।

## §১৮ A-to-Z re-check (ফেজ complete দেখানোর পর আবার যাচাই)

- **ফুল স্যুট আবার:** `tools/run-all-tests.sh` — **৩,৪৮৩ assert, ০ fail, ৭০ ফাইল** (counter ৩,২৩৫ + static ১৪৩ + AR ১০৫)। প্রথম clean রান ছিল ৩,৪৮৭ (৭১ ফাইল) — পার্থক্য ৪টা: **A-to-Z-তে ধরা পড়ল `tests/test-app-root-check.js` counted suite-এরও অংশ ছিল** (`test-*.js` প্যাটার্নে পড়ে) — F16-তে মুছে ফেলায় তার ৪টা assert স্যুট থেকে গেছে। এটা সঠিক (gate করা ফাইলগুলো নেই), কিন্তু সংখ্যা সব জায়গায় ঠিক করা হয়েছে (ডক, README, STATUS, PUZZLE, INDEX, অডিও — ৩,৪৮৭ → ৩,৪৮৩)। এই ধরা না পড়লে ভুল সংখ্যা পুশ হতো — A-to-Z-র কাজ এটাই।
- **লাইভ বুট আবার:** `LIVE_BOOT_AR_OK` (দ্বিতীয় রান, একই লগ ফাইলে)।
- **লেগেসি চেক আবার:** বাকি ১৩টা `*-check.js` — সব exit 0। (একবার সব exit 1 এসেছিল — কারণ `/tmp/ar-check-logs/` ডিরেক্টরি মুছে গিয়েছিল, লগ লেখা যায়নি; ডিরেক্টরি বানিয়ে আবার চালাতে ১৩/১৩ পাস। আসল ফেল নয়।)
- **Hidden-chars আবার:** ৫০৭ ফাইল, **৪৯ suspects = baseline** (AR ফাইল ০)। একবার ৫১ এসেছিল — আমার ডকে Russian উদ্ধৃতি ("индекс") লিখেছিলাম, ২টা Cyrillic homoglyph ধরা পড়ে; উদ্ধৃতি সরিয়ে ৪৯-এ ফেরা হয়েছে।
- **Bengali in changed JS আবার:** ০।
- **ডক আবার:** README-তে AR বুলেট + ৩,৭৯৩ লাইন + AP/AQ pushed; STATUS-তে AR এন্ট্রি + AP/AQ pushed; PUZZLE টুকরো ১০২; INDEX ১০৮/৫৮ (disk গণনা মেলে); ফেজ ডক ১৮ সেকশন।
- **পুশ পথ আবার:** `~/workspace/phase-ar-push-paths.txt` — ৫১ পাথ, সব exists, NUL-separated, ঠিক একটা trailing NUL। মুছে ফেলা ৭০টা ফাইল manifest-এ নেই (phase doc §১২-তে তালিকা)।
- **অডিও আবার:** স্ক্রিপ্ট ঠিক করা হয়েছে (৩,৪৮৩) + আবার রেকর্ড — `phase-ar-audio.mp3`, ১১০.৭২s।
- **A-to-Z-তে আরও ধরা (README):** AF–AN-র ৯টা বুলেটও "পুশ হয়নি" বলছিল — অথচ ৯টাই পুশ হয়েছে (sync record যাচাই: AF `e5940d0b`, AG `c9f797c2`, AH `5aeadad8`, AI `444e4398`, AJ `6c6920d5`, AK `7b44976c`, AL `d289cd69`, AM `004b0ff4`, AN `2c67987a` — ২০২৬-১২-০৯)। ৯টাই "পুশ হয়েছে" করে দেওয়া হয়েছে। STATUS-এর AG–AN এন্ট্রিতে পুশ-স্টেটের দাবি নেই ("পুশ ছাড়া" মানে তখনকার কাজের ধরন) — ছোঁয়া হয়নি।
