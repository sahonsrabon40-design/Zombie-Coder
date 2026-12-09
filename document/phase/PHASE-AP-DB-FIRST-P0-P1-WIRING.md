# ফেজ AP — DB-first P0 + P1 wiring (অডিট D-01–D-06, D-10, D-21, D-27, D-28)

- **তারিখ:** ২০২৬-১২-০৯
- **উৎস:** ভাইয়ার নিজের রিমোট অডিট (২০২৬-১২-০৯ ২১:৩৭, `/home/sahon/Videos/api/Zombie-Coder`-এ merge + defect ledger D-01..D-28) + ভাইয়ার সিদ্ধান্ত (২০২৬-১২-০৯ ২১:৪৭, "DB-first নিয়মে P0 + P1 wiring শুরু করো")।
- **কাজ:** অডিটের P0 (D-05, D-06) + P1 wiring (D-01–D-04) + ছোট টান (D-10, D-21, D-27, D-28)।
- **পুশ হয়নি।** পুশের পথ `~/workspace/phase-ap-push-paths.txt`-এ। পুশ শুধু মেইন চ্যাট থেকে, ভাইয়ার কথায় + তার নিজের allow ট্যাপে।

## ১. DB-first নিয়ম — ২০২৬-১১-৩০-এর "file wins" নিয়ম বদলে গেল

ভাইয়ার সিদ্ধান্ত (২০২৬-১২-০৯ ২১:৪৭): **DB-ই runtime-এর সত্য; ফাইল শুধু seed।** বুট শুধু corruption সারাবে (persona==expertise), কখনো অ্যাডমিনের model/priority/persona ছোঁবে না। অ্যাডমিনের লেখা DB-তে যায়।

এটা ২০২৬-১১-৩০-এর "file wins" সিদ্ধান্তকে **উল্টে দেয়** — তখন বলা হয়েছিল বুটে ফাইল জিতবে, অ্যাডমিনের DB এডিট overwrite হবে, অ্যাডমিন CRUD ফাইলে লিখবে। সেই নিয়মে অডিটের D-01–D-04-এর ফিক্স সম্ভব নয় — চ্যাট DB পড়লে আর ফাইল জিতলে দুটো সত্য হয়। তাই নতুন নিয়ম:

- চ্যাট/মিশন persona + model পড়ে DB থেকে (`modules/agents.js` `resolveAgent` — DB row থাকলে সেখান থেকে, না থাকলে `agent/*.js` ফাইল)।
- বুটের seed শুধু **নেই এমন row ঢোকায়**, থাকা row কখনো আপডেট করে না (`lib/foundation/bootstrap-seed.js`)।
- বুটের repair (`syncAgentPersonas`) শুধু persona সারায় — খালি হলে বা persona==expertise হলে — model/priority ছোঁয় না।
- অ্যাডমিন POST DB-তে লেখে (`lib/admin-routes.js`); ফাইলে লেখে না।

## ২. D-05 — শেষ admin গার্ড (P0)

- **ফাইন্ডিং:** শেষ admin-কে DELETE বা `role:"user"`/disable করা যেত; গার্ড ছিল না — একটা DELETE মানেই লকআউট, ফেরার পথ নেই।
- **প্রমাণ:** `modules/auth/auth.js` `deleteUser` কোনো চেক ছাড়াই row মুছত; রুট `api.js:1776`।
- **ফিক্স:** গার্ড মিউটেশনের পাশেই, `modules/auth/auth.js`-এ — `countEnabledAdmins()` + `isLastEnabledAdmin(id)`; `deleteUser`/`updateUser` শেষ enabled admin-কে ছুঁলে `{ok:false, reason:"last-admin"}` ফেরায়। রুট শুধু reason → status মেলায়: last-admin 409, bad-role 400, missing 404 (`api.js:1864-1882`)। গার্ড মডিউলে থাকায় কোনো রুট ভুলতে পারে না।
- **প্রুফ:** `modules/auth/test-auth.js` ৪২/৪২ — শেষ admin-কে demote/disable/delete তিনটেই `last-admin` refuse; দ্বিতীয় admin থাকলে demote + delete হয়, আর delete-এ সেশন revoke হয়। HTTP-তেও প্রমাণ (`tests/test-phase-ap.js`): শেষ admin DELETE 409, demote 409, bad role 400, missing 404, non-last admin DELETE 200।

## ৩. D-06 — sendJson fail-closed (P0)

- **ফাইন্ডিং:** leak ধরা পড়লে `sendJson` শুধু `console.warn` করত, লিক করা বডি তবু ক্লায়েন্টে যেত — প্রতিরোধ নয়, শুধু লগ।
- **প্রমাণ:** `api.js:1565` (আগের কোড)।
- **ফিক্স:** scrub-first, তারপর fail-closed (`api.js:1602-1630`)। error বডিতে leak থাকলে `scrubLeak` লিক করা অংশ `[redacted]` করে দেয় — status আর আকৃতি একই থাকে। scrub-এর পরেও leak থাকলে বডি বদলে generic 500 `{error:"internal-error"}`। `scrubLeak` (`modules/client-trust/client-trust.js:114`) প্রতিটা `LEAK_PATTERNS` মিল `[redacted]` করে।
- **ভুল থেকে শেখা:** প্রথম সংস্করণে লিক করা বডি সরাসরি 500 করে দেওয়া হয়েছিল — তাতে আসল চুক্তি ভাঙে (মরা provider এন্ডপয়েন্টকে 502 দিতেই হয়, `tests/test-phase-y.js` ফেল করে — §১১ দেখুন)। scrub-first-ই সংশোধন, দুর্বল করা নয়।
- **প্রুফ:** `tests/test-phase-ap.js` — লিক করা 400-র status থাকে, পাথ scrub হয় (`/home/sahon` নেই, `[redacted]` আছে), পরিষ্কার 400 অপরিবর্তিত, মরা এন্ডপয়েন্ট এখনো 502 কিন্তু `127.0.0.1` ছাড়া। ইউনিট: `modules/client-trust/test-client-trust.js` ১৪১ → ১৪৬ (+৫ scrubLeak)।

## ৪. D-01 + D-02 — চ্যাটে DB-first persona + model (P1)

- **ফাইন্ডিং:** চ্যাট DB persona পড়ত না। `buildSystemPrompt` → `loadAgentPrompt` আগে `agent/<id>.js` ফাইলের persona দিত, DB row পড়ত না। `resolveAgentModel` `state.personas[agentId].modelReal` (JSON ফাইল) পড়ত। ফল: অ্যাডমিন persona/model বদলালেও চ্যাটে প্রভাব পড়ত না — ভাইয়ার আগের অভিযোগের মূল কারণ।
- **প্রমাণ:** `api.js:423-429`, `api.js:489-491`, `api.js:530-536` (অডিটের লাইন)।
- **ফিক্স:** `loadAgentPrompt` এখন `resolveAgent(agentId, {db: state.db})` ডাকে (`api.js:457`) — DB row থাকলে persona সেখান থেকে, না থাকলে ফাইল। `resolveAgentModel` একই `resolveAgent` ডাকে (`api.js:563`) — DB model, না থাকলে ফাইল, তারপর `ZC_MODEL` env, না পেলে fail (অন্য মডেলে চুপচাপ fallback নেই)। Disabled agent `ZC_AGENT_DISABLED` throw করে → `agent-disabled` refuse, provider কলের আগেই। `resolveAgent` (`modules/agents.js`) নিজে DB-first — DB row থাকলে `persona_source: "db"`, না থাকলে ফাইল।
- **প্রুফ (end-to-end, ক্যানড প্রোভাইডার):** `tests/test-phase-ap.js` — baseline চ্যাটে ফাইলের persona ("You are Code Guru") + ফাইলের মডেল; admin POST persona → DB row-তে মার্কার, পরের চ্যাটে DB persona আসে, ফাইলের persona আর আসে না; admin POST model → পরের চ্যাটে DB মডেল; model POST-এর পরেও DB persona বাঁচে; restore-এ ফাইলের মডেল ফেরে; disable → 503 `agent-disabled`, re-enable-এ আবার চ্যাট; DB row মুছে দিলে চ্যাট ফাইলের persona-তে ফেরে (fallback প্রমাণ)।

## ৫. D-03 — বুটে repair (P1)

- **ফাইন্ডিং:** `syncAgentPersonas` (persona==expertise corruption সারায়) এর কোনো runtime caller ছিল না — শুধু টেস্টে ডাকা হতো।
- **প্রমাণ:** `modules/agents.js:65`; `grep -rn syncAgentPersonas` → টেস্ট ছাড়া শূন্য।
- **ফিক্স:** বুটের `agents-repair` ধাপে ডাকা হয় (`api.js:3387`) — `syncAgentPersonas(state.db, loadAgentFiles(), ...)`। শুধু persona সারায়: খালি হলে বা persona==expertise হলে ফাইলের persona লেখে (`UPDATE agents SET persona = ?` — model/priority-র কলাম আপডেটে নেই)। repair ব্যর্থ হলে বুট ভাঙে না, row যেমন আছে তেমন থাকে, লগে বলে।
- **প্রুফ:** `tests/test-phase-ap.js` — seed মুছে যাওয়া row আবার ফাইল থেকে ঢোকায়; seed rerun অ্যাডমিনের persona/model/priority তিনটেই রাখে; corruption stage করলে (persona = expertise) repair ফাইলের persona ফেরায়, model/priority ছোঁয় না; পরিষ্কার row kept হয়, rewrite হয় না।

## ৬. D-04 — অ্যাডমিন রুট মাউন্ট (P1)

- **ফাইন্ডিং:** `/api/admin/agents` POST মাউন্টই হয়নি। `api.js` `lib/admin-routes.js` require করত না; লাইভে ছিল শুধু `GET /api/admin/agents-status`।
- **প্রমাণ:** `api.js:1905` ("dead code" কমেন্ট), `api.js:2063`।
- **ফিক্স:** `require("./lib/admin-routes")` (`api.js:146`) + `isRoutingRoute`/`handle` দিয়ে মাউন্ট (`api.js:1718-1735`)। `lib/admin-routes.js`-এ GET-এর SELECT-এ `persona` আছে; POST DB-তে লেখে (UPSERT — `persona = excluded.persona`); persona শুধু **তৈরির সময়** required — আপডেটে (model ম্যাপিং, enable/disable) না দিলে stored persona থাকে (`a.persona || existing?.persona || "Agent"`)। expertise-শুধু আপডেট persona ছোঁয় না।
- **প্রুফ:** `tests/test-phase-ap.js` — GET 200 + persona ফিল্ড আছে ("Code Guru" ধরে) + ৯ এজেন্ট; non-admin 403, চাবি ছাড়া 401; id ছাড়া POST 400; POST দিয়ে নতুন DB-only এজেন্ট তৈরি + DELETE-তে row মোছে।

## ৭. D-10 — mcp-connections strip (P1-এর ছোট টান)

- **ফাইন্ডিং:** `GET /api/admin/mcp-connections` admin-only হলেও কাঁচা `listServers()` দিত — URL-এ ক্রেডেনশিয়াল থাকতে পারে (A-6-এর একই শ্রেণি; AO ডক নিজেই admit করেছিল)।
- **ফিক্স:** রুট এখন `state.mcp.listServers().map(stripMcpServer)` দেয় (`api.js:2655-2662`)। `stripMcpServer` (`api.js:311`) শুধু name/transport/status/tools/lastSeen রাখে + URL থাকলে `scrubRemoteUrl` দিয়ে userinfo ছাঁটে; `error` ফিল্ড আসেই না — অ্যাডমিনের কাছেও না।
- **প্রুফ:** `tests/test-phase-ap.js` — ভুয়া সার্ভার (`https://ap-user:AP-SECRET-TOKEN@example.invalid/mcp`, error টেক্সট সহ) বসিয়ে: অ্যাডমিন 200 পায়, URL-এ userinfo নেই, error ফিল্ড নেই, body-তে কোথাও টোকেন/`ap-user@`/internal error টেক্সট নেই; non-admin 403, চাবি ছাড়া 401।

## ৮. D-21 — trimText বাজেট ০ মানে "" (ছোট টান)

- **ফাইন্ডিং:** `context_budget_*`-এ `min: 0` অনুমোদিত, আর `trimText` বাজেট `<= 0` হলে পুরো টেক্সট ফেরত দিত — "লেয়ার বন্ধ করো" মানে আসলে ক্যাপ বন্ধ, পুরো ফাইল ঢুকত।
- **প্রমাণ:** `modules/config.js:153-155`, `modules/context-pack/context-pack.js:27-31`।
- **ফিক্স:** `trimText` এখন `budget <= 0` (বা unusable) হলে `""` ফেরায় (`modules/context-pack/context-pack.js:27-30`)। কোনো caller বাজেট ০-কে "পুরো টেক্সট" হিসেবে নির্ভর করত না — লেয়ারগুলো upstream-এ ডিফল্ট বাজেট পায়।
- **প্রুফ:** `tests/test-phase-ap.js` — `ssotBudget 0` দিলে SSOT লেয়ার বাদ যায় (মার্কার নেই, `layers.ssot.included === false`); ২৫০০ দিলে লেয়ার থাকে।

## ৯. D-27 — startup-config.json-এ alias (ছোট টান)

- **ফাইন্ডিং:** `data/startup-config.json`-এ real model name + provider URL প্লেইনটেক্সটে ডিস্কে লেখা হতো।
- **প্রমাণ:** `start.js:679,1320`।
- **ফিক্স:** `loadModelAliases()` (`start.js:621`) — persona JSON থেকে modelReal → modelId ম্যাপ; `aliasModels()` alias না থাকা মডেল বাদ দেয়, কাঁচা লেখে না। `_MODELS` env মান alias হয়ে লেখে; `KEY`/`SECRET` মান `***REDACTED***`; provider URL `scrubRemoteUrl` দিয়ে userinfo ছাঁটে (একটাই সংজ্ঞা — `external-mcp/external-mcp.js` থেকে export, `api.js`-এর `stripMcpServer`-ও একইটা ব্যবহার করে)। দুটো লেখার জায়গাতেই একই নিয়ম: `storeRuntimeConfig` + `storeModels`।
- **প্রুফ (আসল বুট, ফাইল পড়ে):** `tests/test-phase-ap.js` `start.js --start-all -s` চালায় — env-এ আসল মডেল নাম + `https://ap-user:AP-SECRET-TOKEN@127.0.0.1:9/v1` URL দিয়ে — তারপর লেখা `startup-config.json` পড়ে: parse হয়, আসল মডেল নাম শূন্য, ক্রেডেনশিয়াল শূন্য, provider models শুধু alias, URL-এ `@` নেই, edge ব্লক অপরিবর্তিত।
- **নোট:** `storeModels()`-এর কোনো caller নেই (grep-এ শুধু সংজ্ঞা) — মরা ফাংশন, আগের অবস্থা। লাইভ পথ `storeRuntimeConfig`, সেটাই টেস্টে প্রমাণিত। মরা ফাংশন সরানো Batch 3 (wire-or-doc)-এর কাজ, এই ফেজের নয়।

## ১০. D-28 — AO ডকের drift ঠিক (ছোট টান)

- **ফাইন্ডিং:** `PHASE-AO-...md:118` বলত "পুশ হয়নি", অথচ AO কমিট `adc54ef3` রিমোটে ছিল।
- **ফিক্স:** ডকের §১৩ এখন "**পুশ হয়েছে** — কমিট `adc54ef3`, ২০২৬-১২-০৯ ২১:২২"। README-র AO বুলেটও "পুশ হয়েছে (কমিট adc54ef3)"। STATUS.md-র AO এন্ট্রির "পুশ হয়নি" লাইনও এই ফেজে ঠিক করা হলো।
- **প্রুফ:** `tests/test-phase-ap.js` — README-র AO বুলেটে "পুশ হয়েছে" আছে, "পুশ হয়নি" নেই।

## ১১. স্যুটের ৪টা ফেল — কারণ + সিদ্ধান্ত

প্রথম AP worker কোড + টেস্ট শেষ করে ফাইনাল রিপোর্ট ছাড়াই থেমে যায়। তার লেখা লগে ফুল স্যুট ৩,১৮৩ passed + ৪ failed ছিল — `modules/auth/test-auth.js` (৩টা) + `tests/test-phase-y.js` (১টা)। দুটো ফেলের কারণ আলাদা:

### (a) test-auth.js — ৩টা ফেল: টেস্ট পুরনো আচরণ pin করত (ইচ্ছাকৃত পরিবর্তন)

- **ফেল:** `update user`, `delete user`, `delete revokes sessions`।
- **কারণ:** পুরনো টেস্টে bob-ই একমাত্র admin ছিল; D-05 গার্ড আসার পর bob-কে demote/delete করলে guard refuse করে — টেস্টের আশা (update/delete সফল) নতুন নিয়মের বিরুদ্ধে গেল।
- **সিদ্ধান্ত (a):** টেস্ট আপডেট করা হয়েছে, দুর্বল করা হয়নি। guard-এর প্রমাণ যোগ হয়েছে (শেষ admin-কে demote/disable/delete — তিনটেই `last-admin` refuse), আর update/delete-র প্রমাণ দ্বিতীয় admin (carol) তৈরি করে তারপর চালানো হয় — একই security property (delete-এ সেশন revoke হয়) এখনো প্রমাণিত। `modules/auth/test-auth.js` ৩৮ → ৪২।
- **প্রমাণ:** ফাইল একা চালালে ৪২/৪২; ফুল স্যুটেও ৪২/৪২।

### (b) test-phase-y.js — ১টা ফেল: কোডের প্রথম সংস্করণে আসল regression

- **ফেল:** `test against a dead endpoint is 502`। লগে `[LEAK] error response matches /127\.0\.0\.1/` দেখা যায়।
- **কারণ:** D-06-এর প্রথম সংস্করণে লিক করা বডি সরাসরি 500 করে দেওয়া হয়েছিল। মরা এন্ডপয়েন্টের উত্তরে `connect ECONNREFUSED 127.0.0.1:9` থাকে — leak ধরা পড়ে, status 502 → 500 হয়ে যায়। টেস্ট ঠিক ছিল, কোড ভুল ছিল।
- **সিদ্ধান্ত (b):** কোড ঠিক করা হয়েছে, টেস্ট ছোঁয়া হয়নি। scrub-first (`api.js:1602-1630`) — লিক করা অংশ `[redacted]` হয়, status 502 থাকে; শুধু scrub-এর পরেও leak থাকলে 500। `tests/test-phase-y.js` একটাও লাইন বদলায়নি।
- **প্রমাণ:** ফাইল একা চালালে ৪৭/৪৭; ফুল স্যুটেও ৪৭/৪৭।

## ১২. টেস্ট + লগ + চেক

- **প্রুফ টেস্ট:** `tests/test-phase-ap.js` **৮৪/৮৪** (PORT ৫০৫০, fresh DATA_DIR, ক্যানড প্রোভাইডার — D-05 HTTP ম্যাট্রিক্স, D-06 scrub, D-01/D-02 admin→DB→চ্যাট end-to-end, D-03 seed/repair, D-04 মাউন্ট, D-10 strip, D-21 বাজেট ০, D-27 আসল বুট + ফাইল পড়া, D-28 README)।
- **ইউনিট:** `modules/auth/test-auth.js` ৩৮ → ৪২ (+৪ guard), `modules/client-trust/test-client-trust.js` ১৪১ → ১৪৬ (+৫ scrubLeak)।
- **ফুল স্যুট:** **৩,৩৩৩ assert, ০ fail, ৬৯টা ফাইল** (আগের ৩,২৪০ + ৮৪ + ৪ + ৫; SUM ৩,১৯৭ + ১৩৬ static)।
- **লাইভ বুট:** `LIVE_BOOT_AP_OK` (`tools/live-boot-check-ap.js` — health 200, agents-repair ধাপ চলেছে, admin/agents 401/403/200 + persona দেখা গেছে, mcp-connections অথ ছাড়া 401, `/v1/models` alias-only)।
- **লগ:** `~/workspace/your_files/phase-ap-test-log.txt` (পুরো স্যুট) + `~/workspace/your_files/phase-ap-boot-log.txt` (`LIVE_BOOT_AP_OK`)।
- **হিডেন চর:** ৪৯ (বেসলাইন; ফেজ AP-র ফাইলে ০; `.verify/` মুছে চালানো)।
- **কোডে বাংলা:** প্রোডাকশন কোডে ০। `tests/test-phase-ap.js`-এ ৩৬টা বাংলা অক্ষর আছে — সবই D-28 assertion-এর quoted README টেক্সট ("ফেজ AO", "পুশ হয়েছে", "পুশ হয়নি") + দুটো কমেন্টে একই উদ্ধৃতি; identifier/logic-এ বাংলা নেই। README-র বাংলা বুলেট assert করতে হলে ওই স্ট্রিং থাকতেই হয়।
- **`node --check`:** বদলানো ১২টা ফাইল সব pass।
- **`api.js`:** ৩,৫০০ → **৩,৬১৮ লাইন**।
- **গ্যাপ চেক:** বদলায়নি — COVERED-NEW ৪৯, GAP ০, DROPPED ১ (অডিট ফাইন্ডিং গ্যাপ রো নয়; অ্যাডমিন প্যানেল #৯০/#৯১ এখনো wired নয় — D-04 API রুট মাউন্ট করেছে, প্যানেল UI নয়)।
- **পাজল নোট:** টুকরো ১০০।

## ১৩. পুশ

**পুশ হয়নি।** পুশের পথ `~/workspace/phase-ap-push-paths.txt`-এ। পুশ শুধু মেইন চ্যাট থেকে, ভাইয়ার কথায় + তার নিজের allow ট্যাপে।

## ১৪. UNVERIFIED / বাকি

- মডেল সার্ভার ২০২৬-১২-০৭ থেকে down (Cloudflare 1033) — লাইভ মডেল পথ বন্ধ, শুধু ক্যানড প্রোভাইডার। D-01/D-02-এর লাইভ-মডেল প্রমাণ এখনো বাকি (লাইভ গেট)।
- UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা (২০২৬-১২-০৫ থেকে)।
- আসল ব্রাউজার থেকে রুট চেক হয়নি।
- `storeModels()` (`start.js:1321`)-এর কোনো caller নেই — মরা ফাংশন; লাইভ পথ `storeRuntimeConfig` (§৯)।
- Batch 2 (mission waste: D-12–D-20) ও Batch 3 (wire-or-doc) শুরু হয়নি — ভাইয়ার নির্দেশের অপেক্ষায়।
- এই ফেজে যা করা হয়নি: `/api/input`-এর persona/context/tools (D-17), `/v1/models` JOIN (D-13), retention (D-09) — Batch 2/3-এর কাজ।
