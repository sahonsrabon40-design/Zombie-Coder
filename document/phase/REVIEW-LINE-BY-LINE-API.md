# লাইন-বাই-লাইন রিভিউ — api.js + lib/ + provider/ (Reviewer A)

- **তারিখ:** 2026-12-09
- **পরিসর:** `api.js` (৩,৪৫২ লাইন, পুরোটা পড়া), `lib/` (env, size-budget, session-registry, domain-config, net, secret-store, system-info, foundation, বাকিগুলোর dead-code স্ক্যান), `provider/` (index, defaults, custom, transport, validator, capabilities, tools, models/*, provider-health, provider-admin)
- **পদ্ধতি:** শুধু grep/read। টেস্ট চালানো হয়নি, কোড বদলানো হয়নি, লাইভ চেক হয়নি (মডেল সার্ভার ডাউন — Cloudflare 1033)। ডকের দাবি কোডের লাইনের সাথে মিলিয়ে দেখা হয়েছে, ডকের কথা বিশ্বাস করা হয়নি।
- **সারাংশ:** মোট **৩০টি ভুল** (তার মধ্যে ১৩টি বড়), **১৫টি দাবি ঠিক আছে** বলে যাচাই হয়েছে, **৫টি UNVERIFIED**। সবচেয়ে বড় তিনটি: (১) mission-এর debate/challenge রাউন্ডের উত্তর ফেলে দেওয়া হয় — ৮টা পর্যন্ত কল পুড়ে যায়, ফলে কিছুই বদলায় না; (২) `/api/sessions/{id}` আর `ensureSessionForDir`-এ ownership check নেই, অথচ `/api/sessions/search`-এ আছে; (৩) `provider/tools.js`-এর capability gate-টা dead code — api.js তাকে কোনোদিন ডাকে না।

---

## ১. api.js — রাউট, হ্যান্ডলার, বুট, অথ গেট, মাস্কিং

### F01 — ভুল: mission-এর debate/challenge রাউন্ডের উত্তর ফেলে দেওয়া হয়
- **প্রমাণ:** `api.js:1200` (কমেন্ট: "each selected agent answers once (parallel in the live server)") — কোড আসলে sequential `await` লুপ, parallel নয়। `api.js:1221-1233` (debate) ও `api.js:1235-1250` (challenge): `called` এর `answer` কোথাও রাখা হয় না, `context` আপডেট হয় না — প্রতি রাউন্ডে একই `text` + একই phase-1 `context` পাঠানো হয়। combiner (`api.js:1255+`) শুধু phase-1 `context` দেখে।
- **প্রভাব:** ৪ এজেন্টের mission-এ debate ৪ কল + challenge ৪ কল = ৮টা কল পুড়ে যায়, `phase2.debateRounds/challengeRounds` বাড়ে, কিন্তু `final`-এ কিছুই বদলায় না। বাজেট ২২-এর মধ্যে ৮ নষ্ট।
- **ডক বনাম কোড:** Phase D / VERIFY-E2E "debate, then challenge" বলে — কোডে debate/challenge চলে ঠিকই, কিন্তু তার ফলাফল ব্যবহার হয় না।

### F02 — ভুল: `/v1/models` disabled provider-এর মডেলও লিস্ট করে
- **প্রমাণ:** `api.js:1702` — `SELECT provider, name, api_model FROM models WHERE enabled = 1` — provider টেবিলের সাথে কোনো JOIN নেই। অথচ `api.js:263-275` (`refreshServed`) `JOIN providers ... WHERE m.enabled = 1 AND p.enabled = 1` করে।
- **প্রভাব:** provider disable করলে `/v1/models`-এ মডেলটা থেকেই যায়, কিন্তু `resolveAgentModel` (`api.js:530-552`) `model-not-in-db` দেয়। দুই জায়গায় দুই সত্য। `/api/normalize-list` (`servedAliases()`) সঠিক, `/v1/models` ভুল।

### F03 — ভুল: `GET /api/sessions/{id}`-এ কোনো ownership check নেই
- **প্রমাণ:** `api.js:2146-2156` — `readSessions().find(s => s.id === ...)` করে সরাসরি `stripSession(found)` ফেরত দেয়; `client_id === user.id` চেক নেই, `requireAdmin()`-ও নেই।
- **বিপরীত দাবি:** `/api/sessions/search` (`api.js:2076-2145`) non-admin-কে শুধু নিজের session দেখায় — একই ডেটার দুই রাউটে দুই নিয়ম। session id UUID হলেও, স্কোপিং-এর দাবি ভাঙা।

### F04 — ভুল: `ensureSessionForDir` অন্যের session rebind করতে পারে
- **প্রমাণ:** `lib/session-registry.js:228-258` — `body.sessionId` দিয়ে পাওয়া session-এর `working_dir` বদলে দেয় ও expiry বাড়ায়, `client_id` মেলানো হয় না। `api.js:2856+` (`POST /api/set-working-dir`) `body.sessionId` সরাসরি পাস করে।
- **বিপরীত দাবি:** `/api/connect`-এর `connectLookupSession` (`api.js:1416-1429`) principal-এর ক্ষেত্রে `client_id` মেলায়। একই session id নিয়ে দুই পথে দুই নিয়ম।

### F05 — ভুল: `/api/admin/stats` আসল মডেল নাম raw ফেরত দেয়
- **প্রমাণ:** `api.js:1823-1826` — `sendJson(res, 200, { ok: true, ...state.usage.getUsageStats() })`। `modules/usage-tracking/usage-tracking.js:216-223` — `SELECT *` থেকে `models` (model_stats, key = আসল নাম) ও `recentRequests` (`request_log.model` = আসল নাম, `recordModelCall` `api.js:368-394` আসল `resolved.model` লেখে)।
- **বিপরীত দাবি:** `/api/admin/session-log` (`api.js:2370-2385`) একই `request_log` রো-র model-কে alias-এ বদলায়। দুই admin রাউটে দুই নিয়ম। (admin-only বলে বাইরে যায় না, কিন্তু মাস্কিং-এর দাবি ভাঙা।)

### F06 — ভুল: `/api/mcp-clients` যেকোনো authed user-কে raw MCP সার্ভার URL + error দেয়
- **প্রমাণ:** `api.js:2195-2201` — কোনো `requireAdmin()` নেই, `state.mcp.listServers()` সরাসরি ফেরত দেয়। `external-mcp/mcp-client.js:472-482` — `listServers()` `{name, url, transport, status, tools, lastSeen, error}` raw ফেরত দেয় (URL scrub করা হয় না, error text-ও না)।
- **বিপরীত দাবি:** `/api/config/mcp` (`api.js:2672+`) এই একই শ্রেণির ডেটা (সার্ভার URL/স্ট্যাটাস) admin-only করে, `externalMcp.getStatus()` scrub করে (`external-mcp/external-mcp.js:300-335`: userinfo ছাড়া, stdio → `"stdio"`, token নেই)। scrub করা আর না-করা দুই রূপ পাশাপাশি চলে।

### F07 — ভুল: chat পথে ক্লায়েন্টের message history ফেলে দেওয়া হয়
- **প্রমাণ:** `api.js:894` — `loop.run([{ role: "user", content: input }], ...)` — `body.messages` থেকে শুধু `lastUserInput` নেওয়া হয়। multi-turn history মডেলের কাছে যায় না।
- **ডক বনাম কোড:** `lib/env.js:70` `MAX_HISTORY: 10`, `MAX_HISTORY_CHARS: 6000` — এই পথে কেউ পড়ে না। শুধু `modules/web/web-interpreter.js:26-27` আর `modules/chat-interpreter.js:20`-এর নিজস্ব local কপি আছে।

### F08 — ভুল: `trimMessages` / `SESSION_MAX_BYTES` (2MB) কেউ ডাকে না
- **প্রমাণ:** `lib/size-budget.js`-এ `trimMessages` ও `lib/env.js`-এ `SESSION_MAX_BYTES: 2097152` আছে, কিন্তু `api.js`/`provider/`/`modules/`/`transport/`-এ `trimMessages` বা `SESSION_MAX_BYTES`-এর কোনো caller নেই (grep শূন্য)।
- **প্রভাব:** এক provider কলে পাঠানো মেসেজের কোনো byte cap কার্যকর নয়; শুধু `MAX_BODY_SIZE` (10MB, `api.js:1529-1551` `readBody`) বাধা দেয়।

### F09 — ভুল: provider disable করলে তার মডেলগুলো পরের বুটে DB থেকে মুছে যায়
- **প্রমাণ:** `provider/models/models-seed.js:86` — `if (p.enabled === false) continue;` (seed লুপ থেকে বাদ), তারপর `models-seed.js:100-104` — `DELETE FROM models WHERE updated_at < ? AND pinned = 0`। disabled provider-এর মডেলের `updated_at` পুরনো থাকে → delete হয় (pinned ছাড়া)।
- **আরেক অসঙ্গতি:** `provider/models/boot-wiring.js:89-97` `servedModels()` env-লিস্ট থেকে বানায় — per-model `enabled = 0` রো-ও `state.served`-এ ঢোকে, কিন্তু `resolveAgentModel` (`api.js:530-552`) DB-তে `enabled = 1` চেক করে `model-not-in-db` দেয়। served-লিস্ট আর DB গেট একমত নয়।

### F10 — ভুল: `/api/input` chat পথে persona, context pack, tools — তিনটিই বাদ যায়
- **প্রমাণ:** `api.js:1147` ও `api.js:1169` — `webChatReply`/`streamWebTokens` `callModel(..., { systemPrompt: null, ... })` ডাকে; `buildSystemPrompt` (`api.js:489-512`) `systemPrompt === null` হলে persona + context pack কিছুই যোগ করে না। `modules/web/web-interpreter.js:192-197` — system prompt আসে ক্লায়েন্টের `body.system` থেকে (না থাকলে default)। `webChatReply` (`api.js:1142-1155`) `{ messages }` ছাড়া আর কিছু destruct করে না — interpreter-এর `tools` প্যারামিটার ফেলে দেওয়া হয়। `web-interpreter.js:35` `WEB_CHAT_TOOLS = ["web_search"]` — অথচ `modules/tool-dispatcher/tool-dispatcher.js`-এ `WEB_CHAT_TOOLS = web_search/get_time/calculate`।
- **প্রভাব:** `/v1/chat/completions` persona + SSOT/syllabus/memory পায়, `/api/input` (ওয়েব UI-এর মূল রাউট) পায় না — একই গেটওয়ের দুই chat মুখে দুই আচরণ।

### F11 — ভুল: `handleChatStream` ইনপুট যাচাইয়ের আগেই HTTP 200 পাঠায়
- **প্রমাণ:** `api.js:997-1008` — `res.writeHead(200, ...)` প্রথমে, তারপর `runChatLoop`। `runChatLoop` 400 ফেরত দিলে (`messages` অ্যারে নয় / user মেসেজ নেই, `api.js:867-880`) ক্লায়েন্ট পায় 200 + `event: error` — JSON পথে (`handleChat`) একই ইনপুটে 400।
- **প্রভাব:** stream ক্লায়েন্ট status code দিয়ে ভুল ধরতে পারে না।

### F12 — ভুল: `provider/tools.js` `prepare()`/`allowsTools()` dead code, আর তার কমেন্ট মিথ্যা
- **প্রমাণ:** `provider/tools.js:138-145` — কমেন্ট: "prepare() - the function api.js calls right before every model call"। বাস্তবে `api.js`-এ `prepare`/`allowsTools`-এর কোনো কল নেই; `provider/`/`modules/`-এও নেই। একমাত্র কল `provider/index.js:87` `setDatabase`। ফলে `lib/tool-budget.js` `capTools` (`provider/tools.js:143`) লাইভ পথে কোনোদিন চলে না।

### F13 — ভুল: capability default নিয়ে দুই মডিউল দুই কথা বলে
- **প্রমাণ:** `provider/index.js:100-104` (`supports`) ও `provider/tools.js:115-125` (`allowsTools`) — DB-তে রো নেই বা `supports_tools IS NULL` হলে `true` (allow)। `provider/models/model-registry.js:27-44` (`supportsCapability`) — NULL/অনুপস্থিত হলে `false` (deny)। `capabilitiesFor` দুই জায়গায় দুই রকম (`provider/index.js` বনাম `model-registry.js`)।
- **আপাতত ঢাকা আছে কারণ:** `api.js:554-610` `callProviderOnce` `capabilities: { tools: true }` জোর করে পাঠায়, আর `provider/index.js` `chatImpl`-এ `cap.tools != null` হলে সেটাই মানে — DB-র `supports_tools` কলাম chat পথে সাজানো মাত্র। `api.js`-এর কমেন্টে এটা follow-up হিসেবে লেখা আছে (Phase L), কিন্তু দুই `supports*` ফাংশনের বিরোধ লেখা নেই।

### F14 — ভুল: loopback-এর সংজ্ঞা তিন জায়গায় তিন রকম
- **প্রমাণ:** `lib/net.js:16-30` ও `provider/models/provider-mirror.js:18-33` — একই ৫টি হোস্ট। `lib/domain-config.js:40-47` — আলাদা সেট: `::ffff:127.0.0.1` ও `0.0.0.0` আছে, `0:0:0:0:0:0:0:1` নেই।
- **বিপরীত দাবি:** `lib/net.js`-এর হেডার বলে "one loopback definition for every caller... The copies had drifted" — drift এখনো আছে, শুধু জায়গা বদলেছে। `domain-config.js:137` `0.0.0.0`-কে loopback ধরে origin যোগ করে।

### F15 — ভুল: lib/-এ dead মডিউলের স্তূপ
- **প্রমাণ (কোনো caller নেই):** `lib/admin-routes.js` (১৮১ লাইন — `api.js:1885`-এ নিজেই "dead code" লেখা), `lib/admin-auth.js` / `lib/admin-panel.js` / `lib/admin-session.js` (api.js-এ `require` নেই), `lib/model-choice.js:14-24` `chooseUsableModel` (কেউ ডাকে না; আবার `list[0]` fallback দেয় — `provider/models/model-mask.js`-এর "No fallback, no list[0]" নিয়মের উল্টো), `lib/mission-privilege.js` `decide()` (কেউ ডাকে না), `lib/session-verify.js` (কেউ ডাকে না), `lib/fs-scope.js` (কেউ ডাকে না), `lib/bridge-upstreams.js` (কেউ ডাকে না), `lib/note-store.js` (শুধু `initNoteStore()` বুটে ডাকা হয়, `api.js:3228`; `getNote`/`setNote`/`listNotes`-এর কোনো caller নেই)।

### F16 — UNVERIFIED (গুরুতর সন্দেহ): দুটি টেস্ট ফাইল api.js-এ নেই এমন স্ট্রিং দাবি করে
- **প্রমাণ:** `tests/admin-auth-hardening-check.js:56-64` দাবি করে `api.js`-এ `require("./lib/admin-auth.js")`, `adminAuth.allowUnauthenticated(process.env)`, `adminAuth.constantTimeEqual(got, want)` আছে। `tests/admin-panel-self-contained-check.js:192-200` দাবি করে `require("./lib/admin-panel.js")`, `loadAdminPanel`, `loadAdminPage`, `adminPageFile`, `renderAdminPanel(options)` আছে। `api.js`-এ `"admin-auth"` ও `"admin-panel"`-এর hit **০** (`grep -c` = 0)।
- **যাচাই করা যায়নি কেন:** `tests/`-এ ১২৩টি ফাইল, `package.json`-এ কোনো suite runner নেই যে ৬৭ ফাইলের স্যুটটি গোনে — "৩,২০০ assert, ০ fail (৬৭ ফাইল)" দাবিটি রিপো থেকে পুনরায় গোনা যায় না। এই দুটি ফাইল স্যুটের ভেতরে থাকলে "০ fail" দাবিটি ভুল; বাইরে থাকলে দাবিটি ঠিক, কিন্তু তাহলে টেস্ট-স্যুটের সংজ্ঞা কোথাও লেখা নেই।

### F17 — ভুল: context বাজেট ৬০০০ = ২৫০০+২৫০০+১০০০ — অর্ধেক সত্য
- **প্রমাণ:** `modules/context-pack/context-pack.js:122-165` `injectContext` pack text-কে `budget` (default ৬০০০)-এ কাটে — এটা ঠিক। কিন্তু `api.js:489-512` `buildSystemPrompt` persona-র **পরে** pack জোড়ে (`persona + "\n\n" + pack.text`) — ফলে system prompt persona-র দৈর্ঘ্য (কয়েকশো অক্ষর) বেশি হয়, ৬০০০ ছাড়িয়ে যায়। আবার layer header (`"SSOT (single source of truth):\n" + ... + "\n--- END SSOT ---"` ইত্যাদি, ~১৭০ অক্ষর) pack-এর ভেতরেই গোনা হয় — তিন layer পূর্ণ থাকলে header-সহ ৬০০০ ছাড়ায়, অর্থাৎ default-এই `truncated: true` হয় আর memory layer-এর লেজ কাটা যায়। project ছাড়া chat-এ কোনো বাজেটই নেই (pack inject হয় না)।
- **সঠিক অংশ:** runtime knob (`modules/config.js:152-155`: total ৬০০০, ssot ২৫০০, syllabus ২৫০০, memory ১০০০) ও `injectContext`-এর কাটা যাচাই হয়েছে।

### F18 — ভুল: `UDS_OPENAI` dead key এখনো `DEFAULTS`-এ আছে
- **প্রমাণ:** `lib/env.js:42` `UDS_OPENAI: "1"`। পাঠক শুধু `start.js:643`-এর env passthrough তালিকা — কোনো মডিউল `UDS_OPENAI` পড়ে না। R2T drop-এর সাথে সরানোর কথা ছিল (মেমোরি অনুযায়ী); `R2T_ENABLED` আর কোথাও নেই (সরানো হয়েছে), `UDS_OPENAI` রয়ে গেছে।

### F19 — ভুল: keyless সেশনে authed handshake-এর দাগ
- **প্রমাণ:** `api.js:1396-1414` `connectHandshake` — principal থাকলেও `keyless = state.connectRequireApiKey === false` হলে session-এর metadata-তে `keyless: true` লেখা হয়। `connectLookupSession` (`api.js:1416-1429`) principal ছাড়া যেকোনো `metadata.keyless === true` session মানে — `client_id` মেলায় না।
- **প্রভাব:** `CONNECT_REQUIRE_API_KEY=false` থাকলে admin-এর handshake করা session-ও anonymous read-এর কাজে লাগে (read-only, তবু সীমানা ঝাপসা)।

### F20 — ভুল (ছোট): ভুল Bearer + সঠিক x-api-key দিলে 401, key চেষ্টাই হয় না
- **প্রমাণ:** `modules/auth/auth.js:173-198` — `readAuth` Bearer থাকলে শুধু token ফেরত দেয়; `authenticate` token যাচাইয়ে ফেল করলে api-key-তে পড়ে না।
- **ডক:** `document/phase/PHASE-M-AUTH.md:37` "দুটো থাকলে Bearer জেতে" — কোডের সাথে মেলে, কিন্তু fail-closed পছন্দটি ডকে লেখা নেই।

### F21 — ভুল (ছোট): `/api/verify-session` টোকেন query string-এ নেয়
- **প্রমাণ:** `api.js:2764-2769` — `url.searchParams.get("token")`। টোকেন URL-এ গেলে লগ/proxy-তে লেখার ঝুঁকি থাকে।

### F22 — ভুল (ছোট): `api.js` হেডার কমেন্টের দুটি দাবি কোডের সাথে মেলে না
- **প্রমাণ:** `api.js:13-14` — mission "parallel calls" বলে, কোড sequential (`api.js:1200-1219`)। `api.js:30-35` — "/health and / are public; every other route needs a Bearer token or an x-api-key" — `POST /api/auth/verify` public আর `/api/connect`-এর নিজস্ব auth/keyless পথ বাদ পড়েছে (হ্যান্ডলারের ভেতরের কমেন্টে ঠিক লেখা আছে, হেডারে নেই)।

### F23 — ভুল: expired session `readSessions` পথে এখনো কাজ করে
- **প্রমাণ:** `lib/session-registry.js:44-50` `readSessions()` expiry ফিল্টার করে না। `api.js:2062-2075` (`GET /api/sessions`) expired session-ও লিস্ট করে; `resolveContextCtx` (`api.js:441-470`) expired session-এর `working_dir` দিয়ে context বাঁধে। অথচ `getSession` (`lib/session-registry.js:260-271`) expiry + `status === "active"` চেক করে। একই স্টোরে দুই নিয়ম।

### F24 — ভুল (ছোট): session reuse-এ expiry বাড়ে শুধু মেমরিতে
- **প্রমাণ:** `lib/session-registry.js:129-151` — reuse পথে `existing.expires_at` বাড়ানো হয় ও metadata merge করা হয়, কিন্তু `writeSessions()` ডাকা হয় না — restart-এ হারিয়ে যায়।

### F25 — ভুল (ছোট): `cleanExpired` প্রতি `getSession` miss-এ UUID ডিরেক্টরি মোছে
- **প্রমাণ:** `lib/session-registry.js:96-125` — `dataDir`-এর ৭ দিনের পুরনো UUID-নামা ডিরেক্টরি `fs.rmSync(recursive)` করে; `getSession` (`:260-271`) miss হলেই `cleanExpired()` চলে — প্রতিটি connect action / set-working-dir কলে পুরো `dataDir` readdir + stat হয়। destructive side effect + perf খরচ।

### F26 — ভুল (ছোট): `/api/connect` write_file-এ leak চেক নেই, read_file-এ আছে
- **প্রমাণ:** `api.js:1488` — `read_file`-এ `hasLeak(content)` চেক করে 403 দেয়; `write_file` শাখায় সেই চেক নেই। `list_directory` (`api.js:1470+`) `connectFileRefused` চেকও পায় না (শুধু read/write পায়) — `.env` ফাইলের নামের উপস্থিতি listing-এ দেখা যায়।

### F27 — ভুল (ছোট): `api.js` একা চালালে `.env` cwd-নির্ভর
- **প্রমাণ:** `api.js:3075-3083` `loadProcessEnv()` আর্গুমেন্ট ছাড়া ডাকে; `lib/env.js` `loadProcessEnv` root default `process.cwd()`। ভুল cwd থেকে `node api.js` চালালে `.env` নীরবে মিস হয়। `start.js:477` `loadProcessEnv({ root: __dirname })` দিয়ে ডাকে বলে আসল entry পথে ঢাকা আছে — `api.js` standalone-এ নয়।

### F28 — ভুল (ছোট): anti-dote রাউট mission-কে usage/context ছাড়া ডাকে
- **প্রমাণ:** `api.js:2892-2908` — `handleMission({ input: text, budget })` — `usageCtx`/`contextCtx` পাস হয় না। ফলে ওই mission কলগুলোর request-log হয় না (`recordModelCall` ctx ছাড়া, `api.js:368-394`) আর context pack inject হয় না।

### F29 — ভুল (ছোট): বুটে প্রতি বার DB priority 1..N লিখে বদলে দেওয়া হয়
- **প্রমাণ:** `provider/models/boot-wiring.js:60-84` `normalizePriorities` — provider-দের priority sort করে 1,2,3… বসায় আর `models`/`providers` টেবিলে UPDATE করে। admin-এর হাতে সাজানো priority gap/order প্রতি বুটে মুছে যায়।

### F30 — ভুল (ছোট): WS MCP টুল dispatcher + privilege চেকের বাইরে
- **প্রমাণ:** `api.js:1063-1098` `executeWsMcpTool` — external MCP টুল `state.mcp.callExternalTool` দিয়ে সরাসরি চলে; `tool-dispatcher`-এর `PRIVILEGED_TOOLS` চেক, working-dir containment, dispatcher schema — কিছুই প্রযোজ্য নয়। শুধু `isToolEnabled` চেক আছে। chat/mission পথে "মডেল শুধু এক dispatcher টুল দেখে" — WS পথে এই দাবি খাটে না।

---

## ২. ঠিক আছে বলে যাচাই হয়েছে (file:line প্রমাণসহ)

1. **Auth গেট:** `api.js:1619-1630` — public শুধু `GET /health`, `GET /`, `POST /api/auth/verify`; `/api/connect` নিজে auth করে; বাকি সব `state.auth.authenticate` ছাড়া 401। `requireAdmin()` (`api.js:1631-1637`) সব `/api/admin/*`, `/api/system`, `/api/domain`, `/api/transports`, `/api/pusher-config`, `/api/admin/session-log`, `/api/locks`, `/api/config*`, `/api/admin/ssot-status`-এ আছে।
2. **মাস্কিং (chat/mission/stream):** `sanitizeAnswer` (`api.js:355-366`) + `stripRealNames` (`provider/models/model-mask.js`) — stream holdback `HOLD = 80` (`api.js:683-700`) সবচেয়ে লম্বা আসল নামের (৪৫ অক্ষর, `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`) চেয়ে বড়। `/v1/models` alias-only (`api.js:1696-1714`), `stripAgent` (`api.js:289-307`), `stripSession` (`api.js:316-328`, IP/metadata নেই), session-log/session-search/locks-এ alias masking আছে।
3. **Dispatcher:** chat/mission-এ মডেল একটাই `dispatch_tool` দেখে (`api.js:883-894`, `1265-1276`); `BUILTIN_TOOLS` শুধু `get_time`/`calculate` (`modules/tool-loop/tool-loop.js:162-170` — এই ফাইল Reviewer A-র এলাকার বাইরে, শুধু এই দাবিটুকু যাচাই করা হয়েছে); `privilegedAllowed` কোথাও `true` পাস হয় না; mission-এর সব phase কলে `tools === undefined` (`api.js:1184-1280`)।
4. **Secret-store:** key 0600 ফাইলে (`lib/secret-store.js:44-80`), AES-256-GCM; `listProviders` শুধু `hasKey` দেয় (`provider/provider-admin/provider-admin.js:521-531`, `rowToProvider`); decrypt ফেল করলে `""` ফেরে → provider কল fail-closed।
5. **Scrub করা স্ট্যাটাস:** `externalMcp.getStatus()` userinfo/token/script পথ ছাড়া (`external-mcp/external-mcp.js:277-335`); `compactSystemInfo` (`lib/system-info.js:119-145`) cwd/root/network/IP ছাড়া।
6. **Connect precedence:** key → keyless → 401 (`api.js:1442-1527`); `connectFileRefused` (`.env`/`.key`/`.pem`, `api.js:1327-1336`); working-dir containment (`modules/web/working-dir` দিয়ে, `api.js:1470+`); `connect` rate-limit ledger (`api.js:1453-1460`)।
7. **Boot fail-closed:** `bootStep` ফেল করলে প্রসেস থামে (`api.js:181-194`); `PORT` যাচাই (`api.js:3370+` finite > 0); `BIND_HOST` default `127.0.0.1` (`lib/env.js`); seed-এ persona `modelReal` vs agent `model` না মিললে boot ফেল করে (`lib/foundation/bootstrap-seed.js:78`)।
8. **Single-seed file-wins:** `bootstrap-seed.js:52-65` upsert প্রতি বুটে file/persona থেকে লেখে — ডক করা behavior change-এর সাথে মেলে।
9. **CORS:** allowlist, `*` refuse, reflect নেই (`api.js:1595-1617`); preflight auth-এর আগে — ডিজাইন অনুযায়ী, ডকে লেখা।
10. **OpenAI-compat partial (ডকের দাবি মেলে):** `api.js`-এ `body.model`/`body.temperature`/`body.top_p`/`body.max_tokens` কোথাও পড়া হয় না (grep শূন্য); JSON chat reply-তে `usage`/`created` নেই (`api.js:950-996`); error shape `{error: "provider-failed"}`।
11. **`/api/admin/agents-status`:** full row (persona + আসল model) admin-only — ডক করা boundary (`api.js:2043-2053`)।
12. **`configForId` DB fallback:** অজানা id-তে `{baseUrl: ""}` ফেরত দেয় (`provider/index.js:190-196`) — fail-closed; socket-only provider-এ `"http://localhost"` placeholder ডক করা নিয়ম।
13. **500 কখনো `e.message` পাঠায় না:** `api.js:3050-3064` outer catch fixed `internal-error` দেয়; `sendJson` ≥400-এ leak warn করে (`api.js:1553-1565`)।
14. **`/api/sessions/search`:** per-user scoping, limit 400 (clamp নয়), alias mapping — `api.js:2076-2145` ঠিক আছে।
15. **Identity headers:** `X-Powered-By`/`X-System-Identity` `api.js`-এ কোথাও set হয় না (শুধু `Vary`/CORS header আছে) — "attach করা হয়নি" দাবি মেলে; `identity.json`-এ শুধু `system_identity` key আছে বলে `/identity`-র non-admin strip কার্যত moot।

---

## ৩. UNVERIFIED (যাচাই করা যায়নি — কারণসহ)

1. **লাইভ আচরণ:** মডেল সার্ভার ডাউন (Cloudflare 1033, 2026-12-07 থেকে) — real-browser preflight, live DuckDuckGo, পূর্ণ live model answer, WS upgrade live — কিছুই যাচাই করা যায়নি।
2. **`provider-health` ভেতরের লজিক:** `findNextProvider`/`markFailure`/cooldown-এর body পুরো পড়া হয়নি — শুধু interface ও public/full report-এর পার্থক্য (`lastError` public-এ নেই) যাচাই হয়েছে।
3. **Transport/pusher/cors মডিউলের ভেতর:** এলাকার বাইরে — `api.js`-এর wiring (shared `httpHandler`, CORS গেট, pusher `sanitizeAnswer`) যাচাই হয়েছে, মডিউলগুলোর ভেতর নয়।
4. **৬৭-ফাইল স্যুটের সংজ্ঞা:** কোনো runner নেই (F16 দেখুন) — "৩,২০০ assert, ০ fail" পুনরায় গোনা যায়নি।
5. **Project ownership:** `/api/syllabus`, `/api/ssot`, `/api/memory` যেকোনো authed user যেকোনো project slug দিয়ে পড়তে পারে — single-operator ধরে নেওয়া হয়েছে কিনা, ডকে লেখা নেই।

---

## ৪. নোট (ভুল নয়, কিন্তু জানা দরকার)

- `verifySingle` heuristic: `goal_achieved` = দৈর্ঘ্য ১০..১০০০০০ অক্ষর (`modules/mission/mission-router.js:279-345`) — ৫ অক্ষরের সঠিক উত্তর verification-এ ফেল করে। ডিজাইন অনুযায়ী deterministic, কিন্তু "verification" শব্দের ওজন বহন করে না।
- `hasLeak` pattern (`modules/client-trust/client-trust.js:92-99`) `/data/`, `/workspace`, `::1`, non-127 IP, `localhost` ধরে না; আর শুধু ≥400 response-এ চলে।
- `secret-store.js:71-80` `ADMIN_TOKEN` fallback — `ADMIN_TOKEN` বদলালে পুরনো key decrypt হয় না (`""` ফেরে)।
- `bootstrap-seed.js:9-13` module-level default পথ ভুল (`agent/meta`, `foundation/db-schema.sql`) — শুধু `api.js` explicit পথ পাস করে বলে চলে।
- `start.js` একমাত্র entry — `dist/` rebuild করে `dist/api.js` চালায়; এই checkout-এ `dist/` নেই, তাই রিভিউ করা `api.js` source-টাই সত্য, live চলে built কপি।
- `lib/config.js` বলে কিছু নেই — runtime config `modules/config.js`-এ থাকে (`context_budget_*` সেখানেই), task-এর এলাকার তালিকায় ভুল ছিল।

---

## ৫. সংখ্যা

| বিষয় | সংখ্যা |
|---|---|
| পড়া লাইন (api.js পুরো + lib/provider মূল অংশ) | ~১২,০০০+ |
| ভুল (ভুল) | ৩০ (বড় ১৩, ছোট ১৭) |
| ঠিক আছে | ১৫টি দাবি |
| UNVERIFIED | ৫টি |
| সবচেয়ে জরুরি ফিক্স | F01 (mission debate), F03+F04 (session ownership), F12+F13 (tool gate), F02 (v1/models), F05+F06 (admin/তথ্য-লিক অসঙ্গতি) |
