# লাইন-বাই-লাইন রিভিউ — কোড বনাম দাবি (2026-12-09)

দুইজন বিশ্লেষক, দুই এলাকা, আলাদা আলাদা পড়া — টেস্ট পাশের উপরে ভরসা না করে, কোড লাইন ধরে পড়ে, ফেজ ডকের দাবির সাথে মিলিয়ে। একই এজেন্ট কোডও লিখেছে, টেস্টও লিখেছে — তাই পাশ করা টেস্ট ভুল লুকাতে পারে; এই রিভিউ সেই চোখে পড়া হয়েছে। কোড বদলানো হয়নি — শুধু পড়া হয়েছে।

- **অংশ A — api.js + lib/ + provider/**: Reviewer A — 30 ভুল (বড় 13, ছোট 17), 15 ঠিক আছে, 5 UNVERIFIED। অডিও: review-api-audio.mp3 (77.84s)।
- **অংশ B — modules/ + transport/**: Reviewer B — 47 ভুল (বড় 16, ছোট 31), ঠিক আছে একাধিক এলাকা, 7 UNVERIFIED। অডিও: review-modules-audio.mp3 (126.3s)।
- দুই অংশে কিছু ফাইন্ডিং ওভারল্যাপ করে (যেমন /api/admin/stats-এ আসল মডেল নাম, UDS_OPENAI dead key) — দুই চোখে একই জিনিস ধরা পড়েছে বলে দুটোই রাখা হয়েছে, মুছে ফেলা হয়নি।
- ভার্ডিক্ট: ঠিক আছে / ভুল / UNVERIFIED + কারণ — প্রতিটা ফাইন্ডিংয়ে file:line প্রমাণ আছে।

---

# অংশ A — api.js + lib/ + provider/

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


---

# অংশ B — modules/ + transport/

# লাইন-বাই-লাইন রিভিউ — মডিউল ও ট্রান্সপোর্ট (Reviewer B)

> **পরিধি:** `modules/` ও `transport/` — ফেজগুলো যে ফাইলগুলো ছুঁয়েছে, লাইন ধরে পড়া। `api.js` ও `start.js` শুধু wiring যাচাইয়ের জন্য পড়া হয়েছে (কোড বদলানো হয়নি, টেস্ট স্যুট প্রমাণ হিসেবে চালানো হয়নি, কিছু পুশ করা হয়নি)।
> **পদ্ধতি:** ডক যা দাবি করে, কোড আসলে তা করে কিনা — লাইন নম্বর ধরে মেলানো। টেস্ট পাসকে বিশ্বাস করা হয়নি।
> **তারিখ:** 2026-12-09। মডেল সার্ভার ডাউন (Cloudflare 1033) — কোনো লাইভ চেক হয়নি।
> **সারসংক্ষেপ:** ৩৩টি এলাকা পড়া হয়েছে। **ভুল: ১৬টি বড় + ৩১টি ছোট** (১১টি F-নম্বরযুক্ত + ২০টি সেকশন-নোট), **UNVERIFIED: ৭টি**, বাকি এলাকা **ঠিক আছে**।

---

## ১. CORS গেট — `modules/cors/cors.js` + `api.js:1580-1620`

**ভার্ডিক্ট: ঠিক আছে** (একটি ছোট নোট সহ)।

- Allowlist-ই একমাত্র সত্য: `isOriginAllowed` (`cors.js:82-116`) — Origin না থাকলে পাস (native client), ভুল ফরম্যাট/নন-http(s) হলে refuse, `*` কখনো honored হয় না (`parseAllowedOrigins`, `cors.js:47-75`)। Loopback self-origin-এ Origin ও Host দুটোই loopback literal এবং একই host:port হতে হয় — DNS-rebinding প্রতিরোধ ঠিকমতো আছে।
- HTTP-তে প্রতিটি রুটের আগে গেট চলে (`api.js:1593-1614`) — JSON, SSE, 401 সব একই হেডার পায়। Refused origin কোনো `Access-Control-Allow-Origin` পায় না, শুধু WARN লগ।
- WS upgrade-এ একই allowlist: `transport/transport-adapter.js:125-145` — refused হলে 403 + destroy, অনুমোদিত হলেও তারপর auth-first।
- `describe()` কপি ফেরত দেয় (`cors.js:154-166`) — কলার গেটের লিস্ট mutate করতে পারে না। তবে `createCors`-এর রিটার্ন অবজেক্টে `allowed: parsed.allowed` সরাসরি লাইভ অ্যারে (`cors.js:170`) — ভেতরের ব্যবহারে ঠিক আছে, বাইরে গেলে ঝুঁকি হতো; বর্তমানে বাইরে যায় না।
- ছোট নোট: refused origin-এর প্রতিটি রিকোয়েস্টে `logRefused` WARN লেখে (`api.js:1605`) — ইচ্ছাকৃতভাবে ভুল Origin পাঠিয়ে লগ ভরানো যায় (log-spam ভেক্টর)।

---

## ২. পুশার (SSE) — `modules/pusher/pusher.js` + `api.js:2229-2248, 3313-3340`

**ভার্ডিক্ট: ঠিক আছে** (একটি ছোট নোট সহ)।

- Sanitize বাধ্যতামূলক: `createPusher` sanitize ছাড়া throw করে (`pusher.js:52`)। `api.js:3331-3335` আসলেই `sanitizeAnswer` পাস করে। প্রতিটি push `triggerPusherEvent`-এ পুরো JSON sanitize করে (`pusher.js:166-171`) — মিশনের `pushLog/pushAgentStatus/pushOutput/pushDone` চার পথই এর ভেতর দিয়ে যায়।
- ক্যাপ সত্যিই enforce হয়: `maxSubscribers` ছাড়ালে `too-many-subscribers` (`pusher.js:115`), `maxQueue` ছাড়ালে drop + destroy + গণনা (`pusher.js:121-126, 180-196`)।
- Cleanup: `res.once("close", ...)`-এ remove (`pusher.js:139`), keepalive unref'd ও close-এ clear হয়।
- ছোট নোট: keepalive-র `res.write(": ping\n\n")` ফেল করলে `remove(sub)` হয় কিন্তু সকেট destroy হয় না (`pusher.js:128-134`) — ক্লায়েন্ট কিছু না পেয়ে খোলা স্ট্রিমে ঝুলে থাকে।

---

## ৩. লক লগ — `modules/locks/locks.js` + `api.js:2396-2505`

**ভার্ডিক্ট: ভুল (আংশিক) — সিক্রেট ফিল্টার দাবির চেয়ে সরু।**

- **F-08 (ভুল):** `cleanDetails` (`locks.js:74-90`) শুধু `details`-এর **কী-নাম** দেখে (`key|token|secret|password|auth|bearer|credential`)। (ক) সিক্রেট **ভ্যালু** — যেমন `details: {note: "api key sk-..."}` — পাস করে যায়। (খ) `error` ও `input_preview` ফ্রি-টেক্সট ফিল্ডে ফিল্টার একদমই নেই — write-এও না, `sanitizeEntry` read-ফিল্টারেও না (`locks.js:336-341`, শুধু details আবার ফিল্টার করে)। রুট (`api.js:2440-2455`) ওই ফিল্ডে শুধু মডেল-নাম mask করে, সিক্রেট নয়। রুট admin-only বলে ঝুঁকি কম, কিন্তু "read AND write দুই জায়গায় সিক্রেট ফিল্টার" দাবিটি পুরো সত্য নয়।
- ঠিক আছে: তারিখ যাচাই (`DATE_RE`, `locks.js:145`), duplicate-pending প্রত্যাখ্যান (`locks.js:196-201` — শুধু "আজকের" pending দেখে, ডক তাই বলে), 2000/দিন ক্যাপ ও 30-দিন retention, তিন রুট শেপেই `sanitizeEntry` + মডেল-alias masking (`api.js:2436-2463`)।
- ছোট নোট: `getLockStats`-এর `avgDuration` গড়ে শূন্য-duration এন্ট্রিও ভাগফলে ধরে (`locks.js:262-268`) — গড় সামান্য ভুল।

---

## ৪. ট্রান্সপোর্ট অ্যাডাপ্টার — `transport/transport-adapter.js` + `api.js:3293-3310`

**ভার্ডিক্ট: ঠিক আছে।**

- UDS সত্যিই ডিফল্ট-অফ: `parseUdsEnabled` শুধু `1/true/yes/on` মানে (`transport-adapter.js:63-67`), `lib/env.js:38` ডিফল্ট `"0"`। চালু থাকলে bind ফেল করলে বুট ফেল করে এবং TCP সার্ভার আবার বন্ধ করে (`transport-adapter.js:212-232`) — নীরবে চলা নয়।
- Auth সব ট্রান্সপোর্টে: একটাই `httpHandler` TCP ও UDS দুটোতেই (`transport-adapter.js:20-24`)। WS upgrade-এ CORS গেট + তারপর auth-first (`transport-adapter.js:125-145`)।
- `describePublic()` পাথ ফেলে দেয় (`transport-adapter.js:289-308`); `/api/transports` রুট সেটাই ব্যবহার করে (`api.js:2278`)। `describe()`-এর absolute UDS পাথ কোথাও expose হয় না (কোনো `transport.describe(` কলার নেই — grep যাচাই)।
- ছোট নোট: `close()` লাইভ সকেট destroy করে না — `server.close()` আটকে থাকতে পারে।

---

## ৫. WebSocket — `transport/websocket.js` + `api.js:1063-1135, 3430-3435`

**ভার্ডিক্ট: ঠিক আছে।**

- Auth-first upgrade (`websocket.js:298-312`), কোনো in-band auth নেই (`websocket.js:431-435` — `auth-at-upgrade-only`)।
- ফ্রেম পার্সার: unmasked ফ্রেম, binary, 1 MiB-এর বেশি মেসেজ, fragmented control ফ্রেম — সব 1002/1003/1007/1009-এ বন্ধ (`websocket.js:130-240`)। Phase AE-র socket-leak ফিক্স আছে (`socket.on("end", destroy)`, `websocket.js:481-486`)।
- Phase Q চেক দুই ব্রাঞ্চেই আছে: builtin (`api.js:1078`) ও external MCP (`api.js:1087`)।
- `response_done`-এ `model` alias-ই যায় (`api.js:1132` — `streamWsChat` alias ফেরত দেয়)।
- ছোট নোট: `Sec-WebSocket-Key` শুধু আছে কিনা দেখা হয়, base64 16-byte যাচাই হয় না (`websocket.js:313-325`)।

---

## ৬. UDS গেটওয়ে — `transport/uds-gateway.js`

**ভার্ডিক্ট: ঠিক আছে** (একটি ছোট ভুল সহ)।

- প্রোটোকল sniffing (প্রথম বাইটে HTTP vs NDJSON-RPC), HTTP হলে একই handler-এ handover (`uds-gateway.js:148-163`)। Stale সকেট ফাইল `canConnect` দিয়ে যাচাই করে সরায়, না পারলে পরের পাথে fallback (`uds-gateway.js:83-100`)। Close-এ ino মিলিয়ে unlink করে।
- **F-18 (ভুল — ছোট):** MCP লাইনে কোনো দৈর্ঘ্য-সীমা নেই — `lineBuffer += chunk` (`uds-gateway.js:136-141`) newline না আসা পর্যন্ত বাড়তেই থাকে। WS-এ 1 MiB ক্যাপ আছে, UDS-এ নেই। UDS local-only ও opt-in বলে ঝুঁকি কম, তবু ক্যাপটি অনুপস্থিত।
- ঠিক আছে: MCP-over-UDS লাইনে `-32601 mcp-over-uds-not-enabled` স্পষ্ট প্রত্যাখ্যান (অ্যাডাপ্টারের ডিফল্ট), নীরব নয়।

---

## ৭. CDP পাইপ — `transport/cdp-pipe.js`

**ভার্ডিক্ট: ভুল (ছোট কিন্তু একাধিক)।**

- **F-21a:** Chrome `--no-sandbox` ফ্ল্যাগে চলে (`cdp-pipe.js:170`) — স্যান্ডবক্স ছাড়া ব্রাউজার। কন্টেইনারে দরকার হতে পারে, কিন্তু ব্যবহারকারীর নিজের নিরাপত্তা-ফ্রেমিং ("স্যান্ডবক্স ছেড়ে বেরোনোটাই লঙ্ঘন") অনুযায়ী এটি নথিভুক্ত সিদ্ধান্ত হওয়া উচিত — কোডে কোনো মন্তব্য নেই কেন।
- **F-21b:** প্রতিটি `start()` `TMP_ROOT/cdp-pipe-profile-<Date.now()>` বানায় (`cdp-pipe.js:163-164`) এবং কখনো মোছে না; স্ক্রিনশট `SHOT_DIR/cdp-shots`-এ জমে, কোনো retention নেই। ডিস্ক ধীরে ধীরে ভরে।
- **F-21c:** `_onData`-র `this.buf` (`cdp-pipe.js:224-226`) `\0` না এলে সীমাহীন বাড়ে।
- ঠিক আছে: URL allowlist (`http/https/file/about`, `cdp-pipe.js:512`), `file:` শুধু privileged `browse_cdp` টুল দিয়ে পৌঁছায়; `eval` অ্যাকশন ইচ্ছাকৃত।

---

## ৮. Usage tracking — `modules/usage-tracking/usage-tracking.js`

**ভার্ডিক্ট: ঠিক আছে** (দুটি ছোট নোট সহ)।

- টেবিল upsert, `last_ok_at/last_fail_at` শুধু non-zero-তে বদলায় (`usage-tracking.js:62-89`) — ঠিক।
- `isToolEnabled` — override না থাকলে enabled (`usage-tracking.js:268-272`); chat/WS/mission তিন পথেই চেক হয়।
- ছোট নোট: `getUsageStats`-এর `totals.errors` একই ব্যর্থ কল দুবার গোনে — provider errors + model errors যোগ করে (`usage-tracking.js:243-248`)।
- ছোট নোট: `request_log`/`session_log`-এ retention নেই — দেখুন §৩৩ (F-16)। `/api/admin/stats` কাঁচা real model name ফেরত দেয় (`api.js:1825`) — admin-only, Phase AI ডকে আগেই flagged, এখানে নতুন নয়।

---

## ৯. Session search — `modules/session-search/session-search.js`

**ভার্ডিক্ট: ঠিক আছে।**

- Pure matcher; scoping/stripping/masking কলারের দায়িত্ব বলে ডকে লেখা — রুট আসলেই তাই করে (`api.js:2097-2110`): `MAX_QUERY_LENGTH` (200) ছাড়ালে 400, limit bound, stripped সেশনেই ম্যাচ। Real model name দিয়ে খুঁজলে কিছু পাওয়া যায় না — by design।

---

## ১০. SSOT status — `modules/ssot-status/ssot-status.js`

**ভার্ডিক্ট: ঠিক আছে।**

- সৎ রিপোর্ট: `auto_generate: false`, `missing: [scanProject, buildTree, generateSSOT, refreshSSOT]` (`ssot-status.js:17-18`)। grep যাচাই: এই চার নাম রিপোতে আর কোথাও (ডক/কমেন্ট ছাড়া) নেই — #28 সত্যিই missing। পাথ leak নেই (slug + relative নাম)।

---

## ১১. Context pack — `modules/context-pack/context-pack.js`

**ভার্ডিক্ট: ভুল (বড়) — বাজেট 0 মানে আনলিমিটেড।**

- **F-02 (ভুল):** `trimText` (`context-pack.js:20-25`): `if (!s || !Number.isFinite(budget) || budget <= 0) return s;` — বাজেট 0 হলে পুরো টেক্সট ফেরত দেয়। আর `modules/config.js:144-146` (`MUTABLE_RUNTIME_KEYS`) `context_budget_ssot/syllabus/memory`-তে `min: 0` অনুমোদন করে। অর্থাৎ admin `context_budget_ssot=0` সেট করলে ("এই লেয়ার বন্ধ করো") উল্টো পুরো SSOT ফাইল untrimmed ঢুকে যায় — ক্যাপটি বন্ধ হয় না, উল্টো নিষ্ক্রিয় হয়। `injectContext`-এ 0 গ্রহণ করা হয় (`context-pack.js:127-129`) বলে এটা লাইভে ঘটতে পারে।
- ঠিক আছে: মোট বাজেটে শেষে কাটা (live-proven 1000), agent memory 50 এন্ট্রি ক্যাপ, ক্লায়েন্ট heartbeat।
- ছোট নোট: `saveAgentMemory`-তে `row ? now : now` (`context-pack.js:103`) — দুই শাখাই এক, dead expression।
- ছোট নোট (perf): প্রতিটি heartbeat-এ `clients.json` sync write হয় (`context-pack.js:218-234`) — প্রতি chat/WS রিকোয়েস্টে একটা ফাইল write।

---

## ১২. Web search — `modules/web-search/web-search.js`

**ভার্ডিক্ট: ঠিক আছে** (একটি ছোট ভুল সহ)।

- **F-19 (ভুল — ছোট):** টাইমআউট শুধু fetch-কে কভার করে — `clearTimeout(timer)` fetch ফেরার সাথে সাথেই হয় (`web-search.js:104`), `res.text()`-এর আগেই। ধীরে ধীরে drip করা বডি চিরকাল ঝুলতে পারে।
- ঠিক আছে: DuckDuckGo HTML পার্স, `uddg` রিডাইরেক্ট থেকে আসল URL, captcha ধরা, ভুল হলে সৎ `searchError` (কিছু বানানো হয় না), 10s টাইমআউট, 10 ফলাফল ক্যাপ।

---

## ১৩. User cache — `modules/user-cache/user-cache.js`

**ভার্ডিক্ট: ঠিক আছে** (একটি ছোট নোট সহ)।

- হ্যাশ করা পাথ (`sha256(userId)`, `sha256(userId + "\0" + key)`), TTL, corrupt ফাইল skip, atomic write (tmp + rename), oldest-first eviction। Consumer আছে — web-search রেজাল্ট ক্যাশ করে (`api.js:2988-2995`)।
- ছোট নোট: `prune()` প্রোডাকশনে কোথাও ডাকা হয় না (শুধু টেস্টে) — মেয়াদোত্তীর্ণ এন্ট্রি শুধু `get()` বা `set()`-এর eviction-এ সরে (দেখুন §৩৩)। `stats()` absolute `cacheDir` ফেরত দেয়, কিন্তু প্রোডাকশনে কোনো কলার নেই — expose হয় না।

---

## ১৪. Auto-setup — `modules/auto-setup/auto-setup.js` + `api.js:3137-3156`

**ভার্ডিক্ট: ভুল — জেনারেট করা কনফিগ এমন ট্রান্সপোর্টের প্রতিশ্রুতি দেয় যা বন্ধ।**

- **F-10 (ভুল):** `defaults()` (`auto-setup.js:327-335`) লেখে `transport: {type: "uds", socket: udsPath}` এবং `endpoints.uds/ws/http` — প্রতিটি বুটে `.missionbarisal/mcp-config.json`-এ। অথচ `TRANSPORT_UDS_ENABLED` ডিফল্ট `"0"` (`lib/env.js:38`) — UDS বন্ধ। এডিটর এই কনফিগ মেনে UDS-এ কানেক্ট করতে গিয়ে ব্যর্থ হবে, যতক্ষণ অপারেটর UDS চালু না করে। bind-vs-remove সিদ্ধান্ত (2026-12-05 থেকে খোলা) এখনো হয়নি, অথচ কনফিগ bind ধরে নিয়ে লিখছে। `udsPath` এখানে শুধু candidate পাথ (`api.js:3143` — `paths.udsPaths[0]`), bound পাথ নয়।
- ঠিক আছে: merge-এ ব্যবহারকারীর কী জেতে, owned পাথ (origin/socket/identity/tools) refresh হয়, corrupt ফাইল ছোঁয়া হয় না, symlink escape প্রত্যাখ্যান, idempotent (একই বিষয়বস্তু আবার লেখা হয় না)।
- ছোট নোট: ব্যবহারকারী `transport` স্ট্রিং বানিয়ে ফেললে owned-path refresh নীরবে skip হয় (`writePath` false ফেরত, `auto-setup.js:471-474`)।

---

## ১৫. Agent call — `modules/agent-call/agent-call.js` + `api.js:831-860`

**ভার্ডিক্ট: ঠিক আছে** (মিশন-পাথের masking ফাঁক দেখুন F-01)।

- পার্সার deterministic ও fail-closed: unclosed/empty/escaped/nested মার্কার skip + reason (`agent-call.js:104-172`), agent id charset `[A-Za-z0-9_-]` (হাইফেনযুক্ত id ঠিক ধরে), self-call প্রত্যাখ্যান, `maxCallsPerTurn` + `maxDepth` দুই ক্যাপ।
- ঠিক আছে: ব্যর্থ কল রিট্রাই হয় না, সেম কাউন্টার বাজেট শেয়ার করে, টুল থাকলে আসল tool-loop দিয়ে চলে।

---

## ১৬. Emoji strip — `modules/emoji-strip/emoji-strip.js`

**ভার্ডিক্ট: ঠিক আছে।**

- পুরনো regex-এর CJK/Hangul মুছে ফেলার বাগ সত্যিই সারানো — U+24C2-U+1F251 রেঞ্জ নেই, শুধু U+24C2 একক সদস্য (`emoji-strip.js:33-34`)। Boundary ডকমতো: শুধু diagnostic স্ট্রিং-এ চলে, মডেল উত্তর/ইনপুট/ফাইলে নয়।

---

## ১৭. Git runtime — `modules/git-runtime/git-runtime.js` + `api.js:2826-2860`

**ভার্ডিক্ট: ঠিক আছে** (দুটি ছোট নোট সহ)।

- SSRF গার্ড প্রতি redirect hop-এ আবার চলে (`git-runtime.js:166-190`), ক্যাপ env SSOT থেকে, বুটে ডাউনলোড হয় না (admin-triggered `POST /api/admin/git-sync` শুধু), রুটে URL override নেওয়া হয় না — শুধু selection।
- ঠিক আছে: `personas-remote-unsupported` সৎভাবে লেখে, `sync()` সব ডাউনলোড আগে করে তারপর apply করে।
- ছোট নোট: `writeFileAtomic`-এ write ফেল করলে `.tmp-<pid>` ফাইল পড়ে থাকে (`git-runtime.js:198-203`)। একই sanitized নামের দুটি skill ব্লক নীরবে একে অপরকে overwrite করে (`splitSkillBlocks`, `git-runtime.js:119-132`)।

---

## ১৮. Tool loop — `modules/tool-loop/tool-loop.js`

**ভার্ডিক্ট: ঠিক আছে।**

- `parseAgentCall` dispatcher wrapper ও direct call দুই শেপই ধরে; `dispatch_tool`-এর ভেতরে `dispatch_tool` প্রত্যাখ্যান (recursion নয়)। `safeCalculate` eval ছাড়া, শূন্য দিয়ে ভাগ error। লুপ 5 iteration-এ বাঁধা, provider ফেল করলে থামে।
- ছোট নোট: `checkType` অজানা type নামে `true` ফেরত দেয় (`tool-dispatcher.js` §৩১-এও) — ভুল স্কিমা মানে যাচাই নেই।

---

## ১৯. Mission — `modules/mission/mission-router.js`, `mission-executor.js` + `api.js:1184-1305`

**ভার্ডিক্ট: ভুল (দুটি বড়) + বাকি ঠিক আছে।**

- **F-01 (ভুল — বড়): মিশনের ফাইনাল উত্তরে masking ফাঁক।** `api.js:1260`-এ `combined.answer` sanitize করে `finalRaw` বানানো হয়, তারপর `resolveAgentCallsIn` ডেলিগেটেড এজেন্টের কাঁচা উত্তর splice করে, আর `final` সেই অবস্থাতেই HTTP রেসপন্সে যায় (`api.js:1290-1305`) — পরে আর sanitize হয় না। Chat পাথ resolution-এর পরে sanitize করে (`api.js:967`), WS-ও (`api.js:1132`) — শুধু মিশন পাথ করে না। ডেলিগেটেড উত্তরে real model name থাকলে `/v1/mission` রেসপন্সে leak করে। (SSE পুশ পাথে pusher sanitize করে বলে সেখানে ধরা পড়ে; HTTP পাথে নয়। `finalIssues: verifyCodeClaims(final, realNames)` leak-টি রিপোর্ট করে, কিন্তু রেসপন্স তবু leak নিয়েই যায়।)
- **F-03b (ভুল — বড়): ডাবল মিশন ইমপ্লিমেন্টেশন।** `mission-executor.js`-এর `executeMission/executeSingle/dispatchMessage` প্রোডাকশনে কোথাও ডাকা হয় না — `api.js` শুধু `MAX_DEBATE_ROUNDS/MAX_CHALLENGE_ROUNDS` import করে (`api.js:89-95`)। লাইভ মিশন `api.js:1184-1305`-এ আলাদা করে আবার লেখা (phase1/2/3 প্রায় হুবহু)। একটিতে ফিক্স করলে অন্যটিতে পৌঁছায় না — এটাই puzzle piece 1-এর ডুপ্লিকেশন, এখনো জীবিত।
- ঠিক আছে: বাজেট চেক প্রথম কলের আগে, combiner সবসময় সেটে, 5N+2 সিলিং বনাম 3N+1 আসল খরচ, `verifySingle` 0.6 threshold, `verifyCodeClaims` realNames-সহ লাইভ পাথে চলে (`api.js:1214`)।
- ছোট নোট: executor-এর নিজের চেকে `verifyCodeClaims(answer)` realNames ছাড়া ডাকা হয় (`mission-executor.js:118, 200`) — gemma/qwen/nemotron leak চেক সেখানে skip হয়।
- ছোট নোট: `detectContradictions`-এ "will"/"won't" জোড়া কখনো ফায়ার করে না — একক শব্দে `"won't"` রেগেক্স `/(wont|will not)/`-এ মেলে না (`mission-router.js:236-244`)। আর yes/no দীর্ঘ উত্তরে প্রায়ই একসাথে থাকে — false positive।

---

## ২০. Web interpreter + working dir — `modules/web/*`

**ভার্ডিক্ট: ঠিক আছে** (একটি ছোট ভুল সহ)।

- Boundary শক্ত: slug যাচাই, realpath walk, symlink প্রজেক্ট ডিরেক্টরি প্রত্যাখ্যান, dangling final-component লিংকে write প্রত্যাখ্যান (`working-dir.js:193-240`)। `listFiles`/`readFile`-ও `resolvePath` দিয়ে যায় বলে symlink-ডিরেক্টরি escape ধরা পড়ে।
- **F-20 (ভুল — ছোট):** `readFile`-এ কোনো সাইজ ক্যাপ নেই (`working-dir.js:222-228`); রুট (`api.js:1482-1487`) পুরো ফাইল পড়ে তারপর 413 দেয় — ক্যাপ কার্যকর হয়, কিন্তু মেমরি স্পাইকের পরে। Compiler-ও একইভাবে পুরো ফাইল পড়ে তারপর 16 MB চেক করে (`compiler.js:141-160`)।
- ছোট নোট: web-search error মেসেজ 300 অক্ষর পর্যন্ত ক্লায়েন্টে যেতে পারে (`web-interpreter.js:216-220`) — ভেতরের fetch error-এর বিবরণ leak হতে পারে।

---

## ২১. Auth — `modules/auth/auth.js` + `api.js:1749-1796`

**ভার্ডিক্ট: ভুল — শেষ admin মুছে ফেলা যায়।**

- **F-07 (ভুল):** `deleteUser`/`updateUser` (`auth.js:176-196`) ও রুট (`api.js:1767-1790`)-এ কোনো last-admin গার্ড নেই। একজন admin একমাত্র admin-কে DELETE করতে পারে, বা PUT-এ `role: "user"` / `enabled: false` করতে পারে (নিজেকেও) — তারপর আর কোনো admin থাকে না, শুধু সরাসরি DB এডিটে উদ্ধার।
- ঠিক আছে: কী শুধু SHA-256 হ্যাশে থাকে, সেশন 24h expiry + revoke, Bearer টোকেন `x-api-key`-এর উপর প্রাধান্য পায়, disabled ইউজার ব্লক হয়।
- ছোট নোট: মেয়াদোত্তীর্ণ সেশন কখনো মোছা হয় না (দেখুন §৩৩)।

---

## ২২. Config — `modules/config.js`

**ভার্ডিক্ট: ঠিক আছে** (F-02-এর অর্ধেক এখানে)।

- Lookup order DB → env → loud error; `resolveInt/Port/Bool` রেঞ্জসহ; runtime config খারাপ মান warn করে ডিফল্টে ফেরে; secret-সদৃশ কী API দিয়ে বদলানো যায় না।
- **F-02-এর অংশ:** `context_budget_ssot/syllabus/memory`-তে `min: 0` অনুমোদিত (`config.js:144-146`) — আর context-pack 0-কে আনলিমিটেড ধরে। দুই মডিউল একসাথে ভুলটি তৈরি করে।

---

## ২৩. Syllabus — `modules/syllabus.js`

**ভার্ডিক্ট: ভুল (ছোট কিন্তু একাধিক)।**

- **F-11 (ভুল):** `buildBootstrapTemplate` (`syllabus.js:134-140, 189-196`)-এ "Agent Roles" সেকশনে ছয় এজেন্টের নাম/ডাকনাম (code-guru (Monu), bug-hunter (Jewel)…) ও "Owner: Sahon Srabon" hardcode করা — অথচ উপরের টেবিল `agents` আর্গুমেন্ট থেকে জেনারেট হয়। পারসোনা বদলালে টেমপ্লেট মিথ্যা বলে। no-hardcoding নিয়মের লঙ্ঘন।
- **F-32 (ভুল — ছোট):** একই টেমপ্লেটে লেখা "Transport priority: UDS → HTTP → WS" — বাস্তব ডিফল্ট UDS-অফের উল্টো। প্রতিটি প্রজেক্টে seed হওয়া ডক মিথ্যা দাবি করে।
- **F-24 (ভুল — ছোট):** `ensureSyllabus` বিদ্যমান syllabus 50 অক্ষরের কম হলে পুরো টেমপ্লেট দিয়ে overwrite করে (`syllabus.js:240-244`) — ছোট কাস্টম syllabus নষ্ট হতে পারে। `appendSyllabusEntry` read-modify-write-এ কোনো লক নেই — concurrent append-এ শেষ লেখক জেতে।
- ঠিক আছে: duplicate-safe append (key/probe/fingerprint তিন চেক), 16 MB read ceiling।

---

## ২৪. Workspace — `modules/workspace.js`

**ভার্ডিক্ট: ঠিক আছে** (দুটি ছোট নোট সহ)।

- Resolution order ডকমতো (MCP roots → workspace id → header → env → cwd)। `.zombie/` (server-owned) বনাম `.zombiecoder/` (plugin-owned, read-only) আলাদা রাখা হয়েছে। `/api/ssot` রুট fingerprint-এর absolute `dir` slug দিয়ে বদলে দেয় (`api.js:2174-2176`) — পাথ বাইরে যায় না।
- ছোট নোট: `_textCache` Map-এ কোনো eviction/ক্যাপ নেই (`workspace.js:242-243`) — প্রতিটি আলাদা পাথের পুরো টেক্সট (4 MB পর্যন্ত) চিরকাল মেমরিতে থাকে। `clearCache` আছে কিন্তু প্রোডাকশনে কেউ ডাকে না।
- ছোট নোট: `resolveWorkspace` symlink-করা ডিরেক্টরি মেনে নেয় (`asExistingDir` stat অনুসরণ করে) — নথিভুক্ত নয়।

---

## ২৫. Project memory — `modules/project-memory.js`

**ভার্ডিক্ট: ভুল — purge এমন ফাইল মোছে যা import হয়নি।**

- **F-09 (ভুল):** `migrateFromFiles` (`project-memory.js:340-420`)-এ parse করা যায়নি এমন `ctx_*.json` `skipped` হিসেবে গোনা হয়, তারপর `purgeLegacyFiles` সব `ctx_*.json` + `_index.json` + `memory.json` মুছে দেয়। Import marker purge-এর ঠিক আগে লেখা হয় বলে "marker না থাকলে মোছা হবে না" গার্ডটি এই ফ্লোতে অর্থহীন — corrupt আর্কাইভ চিরতরে হারায়।
- ঠিক আছে: WAL + busy_timeout, `INSERT OR IGNORE`, state ক্যাপ 20, `/api/memory` রুট ইচ্ছাকৃতভাবে `readState` শুধু দেয় — GET-এ migration (ও ডিলিট) ট্রিগার হয় না (`api.js:2188-2190`)।
- ছোট নোট: `archive()`-এ একই দিনে concurrent archive হলে seq সংঘর্ষ → `INSERT OR IGNORE` নীরবে row ফেলে, তবু state কাউন্ট বাড়ে (`project-memory.js:440-450`)। `search()`-এ LIKE wildcard (`%`, `_`) escape করা হয় না (`project-memory.js:501-507`) — `%` দিলে সব মেলে। Legacy import-এ metadata `"{}"` দেওয়া হয় — নতুন আর্কাইভের system identity থাকে, import-কৃতগুলোর থাকে না।

---

## ২৬. Client trust — `modules/client-trust/client-trust.js`

**ভার্ডিক্ট: ভুল — হেডার কন্ট্রাক্ট সংজ্ঞায়িত, কিন্তু সার্ভার পাঠায় না।**

- **F-05 (ভুল):** `buildTrustHeaders` `api.js`/`start.js`-এ কোথাও ডাকা হয় না। সার্ভার কোনো রেসপন্সে `x-zombiecoder-version`, `x-zombiecoder-server`, `x-content-type-options`, `strict-transport-security` পাঠায় না। Phase H-র "আমাদের সার্ভার যা পাঠায়" — ডকে আছে, wire-এ নেই। শুধু `hasLeak` ব্যবহৃত হয় (`api.js:82`)।
- **F-06 (ভুল):** `sendJson` (`api.js:1553-1566`)-এ leak চেক শুধু `console.warn` করে — leak-ধরা বডি তবু ক্লায়েন্টে পাঠানো হয়। প্রতিরোধ নয়, শুধু লগ।
- ঠিক আছে মডিউল হিসেবে: closed capability vocabulary, HSTS max-age যাচাই, cert expiry fail/warn সীমা, wildcard ডোমেইন ম্যাচ এক লেবেলেই।

---

## ২৭. Compiler — `modules/compiler/compiler.js`

**ভার্ডিক্ট: ভুল — প্রোডাকশনে চলে না (F-03-এর অংশ)।**

- মডিউল হিসেবে ঠিক: read → size (16 MB hard, 8 MB warn) → extension অনুযায়ী একটাই চেক; অজানা টাইপ fail, কখনো pass নয়; ESM `ESM_NOT_VERIFIED` বলে, মিথ্যা syntax error নয়; skill validator না থাকলে fail-closed।
- **কিন্তু:** `createCompiler` `api.js`/`start.js`-এ কোথাও require করা হয় না — শুধু টেস্টে। লাইভ `/api/connect` write_file কখনো compile করে না। "write → compile → report" ফ্লোটি লাইভ গেটওয়েতে চলে না।
- ছোট নোট: `verify.js`-এর "compiler-evidence" চেক মডেলের আউটপুট টেক্সটে `BUILD_OK`/`node --check` খোঁজে (`modules/verify.js:66-72`) — মডেলের দাবিকে প্রমাণ ধরে, আসল compile নয়।

---

## ২৮. Planning — `modules/planning/planning.js`

**ভার্ডিক্ট: ভুল — প্রোডাকশনে চলে না (F-03-এর অংশ); মডিউল হিসেবে ঠিক।**

- `createPlanner`/`planGate`/`guardedExecute`-এর প্রোডাকশন কলার নেই — শুধু টেস্টে। লাইভ মিশন কখনো planGate ডাকে না — "কোনো প্ল্যান ছাড়া কাজ শুরু হয় না" দাবিটি লাইভে কার্যকর নয়।
- মডিউল হিসেবে ঠিক: Kahn ordering (cycle ধরা পড়ে), বাজেট সিলিং `min(5N+2, maxCalls)`, derived plan 3N+1, `planGate` valid+reasons+subtasks তিনটাই দেখে।
- ছোট নোট: `planGate` `valid` ফ্ল্যাগকে বিশ্বাস করে — হাতে বানানো `{valid:true, reasons:[], subtasks:[...]}` গেট পেরিয়ে যায়, কাঠামো আবার যাচাই হয় না। বাজেট ধ্রুবক router-এর সাথে ডুপ্লিকেট (ডকে puzzle note হিসেবে স্বীকৃত)।

---

## ২৯. Build — `modules/build/build.js`

**ভার্ডিক্ট: ভুল — প্রোডাকশনে চলে না (F-03-এর অংশ); মডিউল হিসেবে ঠিক।**

- `createBuilder`-এর প্রোডাকশন কলার নেই — শুধু টেস্টে। লাইভে কোনো "একটি subtask → verify → পরেরটি" বিল্ড চলে না।
- মডিউল হিসেবে ঠিক: গেট আগে, ফেল করা subtask-এ থামে, ফাইল না লিখলে fail-closed, ক্রম serial।

---

## ৩০. Integrations — `modules/integrations.js`

**ভার্ডিক্ট: ভুল — মৃত মডিউল; ডকস্ট্রিং-এর দাবি মিথ্যা।**

- **F-12 (ভুল):** ডকস্ট্রিং বলে `probe()` "`/api/integrations` দ্বারা ব্যবহৃত" — `api.js`-এ এমন রুট নেই, আর মডিউলটি প্রোডাকশনে কোথাও require করা হয় না। `readEnv()` `modules/.env` পড়ে (`integrations.js:71`) — ওই ফাইল থাকে না (আসল `.env` রুটে, `lib/env.js` লোড করে) — dead fallback।
- ছোট নোট: `request()` রেসপন্স বডি সীমাহীন জমায় (`integrations.js:180-185`)। Placeholder চেক (`YOUR_`, `CHANGEME`) ঠিক আছে।

---

## ৩১. Tool dispatcher + sanitizer — `modules/tool-dispatcher/*`

**ভার্ডিক্ট: ভুল — sanitizer প্রোডাকশনে চলে না (F-04); dispatcher ঠিক আছে।**

- **F-04 (ভুল):** `extractToolCalls` (`tool-sanitizer.js`) প্রোডাকশনে কোথাও ডাকা হয় না — শুধু টেস্ট ফাইলে। ```tool_call / [[FL]] / <invoke> ডায়ালেক্টের কোনো লাইভ consumer নেই। "টুল স্যানিটাইজার শক্ত করা হয়েছে" — মডিউল হিসেবে সত্য (allowlist বাধ্যতামূলক, bare-JSON ডিফল্ট-অফ, path-escape হলে পুরো extraction ফেল), কিন্তু লাইভে মডেল-টেক্সট থেকে টুল কল বের করার পথটাই নেই — শুধু native `tool_calls` আর `[CALL:]` মার্কার চলে।
- Dispatcher ঠিক আছে: একটাই dispatcher টুল, privileged টুল admin-গেটেড, path-escape চেক (`tool-dispatcher.js:169-176`), disabled টুল allowlist ও dispatch দুই জায়গায় ব্লক।
- ছোট নোট: `rm` denylist প্যাটার্ন শুধু bare `/` ধরে — `rm -rf /tmp` মেলে না (`tool-dispatcher.js:38`)। Privileged টুল admin-গেটেড বলে ঝুঁকি কম।

---

## ৩২. Paths — `modules/paths/` (নেই) + `lib/paths/`, `lib/env.js`

**ভার্ডিক্ট: ঠিক আছে (scope নোট)।**

- টাস্কে বলা `modules/paths/` ডিরেক্টরি রিপোতে **নেই**। Phase I-র পাথ লজিক `lib/paths/` ও `lib/env.js`-এর `resolveRuntimePaths`-এ থাকে (`api.js:3089`, `start.js:23`)। UDS পাথ appRoot-ভিত্তিক resolver দিয়ে আসে — `start.js:845` ও `api.js:3093` দুটোই একই resolver ব্যবহার করে (Phase AE-র `process.cwd()` বাগের ফিক্স বহাল)।

---

## ৩৩. Retention / unbounded growth — `modules/data-prune.js`, `modules/retention.js`, `lib/*`

**ভার্ডিক্ট: ভুল — কয়েকটি টেবিল/ক্যাশে retention নেই (F-16)।**

- **F-16 (ভুল):** কোথাও DELETE/prune নেই: `sessions` (মেয়াদোত্তীর্ণ সেশনও চিরকাল), `request_log` (প্রতি রিকোয়েস্টে এক row), `session_log` (প্রতি touch-এ এক row), `agent_memory` (row কখনো মোছা হয় না — এন্ট্রি 50-এ ক্যাপড, row নয়)। `retention.js` শুধু লগ ফাইল/ব্যাকআপ prune করে, `data-prune.js` শুধু health/corrupt ফাইল। `userCache.prune()` প্রোডাকশনে ডাকা হয় না। `workspace.js`-এর `_textCache`-এও eviction নেই (§২৪)।
- বিপরীতে লক লগের ক্যাপ (2000/দিন, 30 দিন) সত্যিই আছে — তাই "সবকিছু bounded" দাবিটি এই টেবিলগুলোর ক্ষেত্রে খাটে না।

---

## ৩৪. Transport-এর বাকি ফাইল — `transport/grpc.js`, `stdio-openai.js`, `protobuf.js`

**ভার্ডিক্ট: ভুল (ছোট) — বিজ্ঞাপিত, কিন্তু বাঁধা হয়নি (F-13)।**

- **F-13 (ভুল):** `transport/grpc.js` কোথাও require করা হয় না; কোনো gRPC listener বাঁধা হয় না। তবু বুট লগে `"grpc=5052"` ছাপা হয় (`start.js:1432`) — এমন পোর্ট যা কিছু শোনে না। `stdio-openai.js`/`protobuf.js`-এরও প্রোডাকশন কলার পাওয়া যায়নি।

---

## ৩৫. ছোট ছোট আরও যা পাওয়া গেছে (ভুল — ছোট)

- **F-14:** `.env.example:192`-এ `R2T_ENABLED=false` এখনো আছে — R2T drop সিদ্ধান্তে (2026-12-06) মোছার কথা ছিল; কোনো কোড পড়ে না। `UDS_OPENAI: "1"` (`lib/env.js:42`)-ও dead key — PHASE-AE ডকে known-unfixed হিসেবে লেখা আছে, এখনো আছে।
- **F-15:** `/api/connect` read_file-এ `hasLeak(content)` চলে (`api.js:1488-1490`) — হেডার/error-বডির regex সাধারণ ফাইল কন্টেন্টে চালানো হয়েছে; `/usr/bin/env` বা `/var/log` লেখা বৈধ ফাইল 403 `content-refused` পায়।
- **F-22:** `context-pack.js:103` — `row ? now : now`, dead expression (ক্ষতিকর নয়)।
- **F-25:** `usage-tracking.js:243-248` — `totals.errors` ডাবল-কাউন্ট (ব্যাখ্যা §৮)।
- **F-60 (নোট):** `start.js:1381` থেকে ডাকা `storeRuntimeConfig` প্রতি বুটে `data/startup-config.json` লেখে — real model name ও provider URL প্লেইনটেক্সটে ডিস্কে থাকে (`start.js:666-676`)। ক্লায়েন্টে যায় না (server-local ফাইল), তবু alias-only নিয়মের চেতনার বাইরে একটি প্লেইনটেক্সট রেকর্ড।

---

## UNVERIFIED — যাচাই করা যায়নি (কারণসহ)

| # | বিষয় | কারণ |
|---|------|------|
| U-1 | আসল ব্রাউজার preflight / WS upgrade আচরণ | সাবএজেন্টের লাইভ ব্রাউজার নেই; কোড পড়ে যাচাই হয়েছে, রানটাইমে নয়। মডেল সার্ভারও ডাউন। |
| U-2 | লাইভ DuckDuckGo সার্চ | মডিউল কোড পড়া হয়েছে; লাইভ fetch করা হয়নি (এবং এই রিভিউয়ের কাজ নয়)। |
| U-3 | `userCache.stats()`-এর absolute `cacheDir` ক্লায়েন্টে যায় কিনা | প্রোডাকশনে কোনো কলার পাওয়া যায়নি — কোড অনুযায়ী expose হয় না, রানটাইমে দেখা হয়নি। |
| U-4 | বুট লগের `grpc=5052` লাইন অপারেটরকে বিভ্রান্ত করে কিনা | কোডে listener নেই (grep); আসল বুট চালিয়ে দেখা হয়নি (read-only রিভিউ)। |
| U-5 | আসল বুটে `startup-config.json` / `config.json`-এর বিষয়বস্তু | সার্ভার চালানো হয়নি। |
| U-6 | কোনো এডিটর আসলেই জেনারেট করা `.missionbarisal/mcp-config.json` (UDS) অনুসরণ করে কিনা | ক্লায়েন্ট আচরণ — কোড থেকে যাচাই অসম্ভব। |
| U-7 | `UDS_OPENAI` dead key মোছা নিরাপদ কিনা | PHASE-AE ডকে লেখা env-loader চেক key-তালিকা pin করতে পারে; চেক চালানো হয়নি (টেস্ট প্রমাণ হিসেবে চালানো নিষেধ)। |

---

## গণনা

| এলাকা | সংখ্যা |
|---|---|
| পড়া এলাকা (মডিউল/ট্রান্সপোর্ট/সাপোর্ট) | ৩৩ |
| **ভুল — বড়** | **১৬** (F-01, F-02, F-03, F-04, F-05, F-06, F-07, F-08, F-09, F-10, F-11, F-12, F-13, F-14, F-15, F-16) |
| **ভুল — ছোট** | **৩১** (১১টি F-নম্বরযুক্ত: F-17, F-18, F-19, F-20, F-21, F-22, F-24, F-25, F-32, F-34, F-60; + ২০টি ছোট নোট বিভিন্ন সেকশনে) |
| **UNVERIFIED** | **৭** |
| **ঠিক আছে** | CORS গেট, পুশার ক্যাপ/স্যানিটাইজ, ট্রান্সপোর্ট অথ, WS ফ্রেমিং, UDS ডিফল্ট-অফ, session-search, SSOT-সততা, emoji-strip, git-runtime SSRF, tool-loop, mission বাজেট-গণিত, working-dir boundary, config lookup, syllabus dedup, workspace পাথ-মাস্কিং |

## সবচেয়ে গুরুত্বপূর্ণ তিনটি

1. **F-01 — মিশন ফাইনাল উত্তরে masking ফাঁক** (`api.js:1260` বনাম `:1290`): ডেলিগেটেড এজেন্টের উত্তর sanitize ছাড়া `/v1/mission` রেসপন্সে যায়। ফিক্স এক লাইন: `final = sanitizeAnswer(resolvedFinal.text)`।
2. **F-03 — Compiler/Planner/Builder/Sanitizer/Executor/Integrations/gRPC প্রোডাকশনে চলে না:** ফেজ ডকগুলো "implemented" বলে, কোড লাইব্রেরি হিসেবে ঠিক, কিন্তু লাইভ গেটওয়েতে ডাকা হয় না। এগুলো হয় wire করতে হবে, নয় ডকে "reference-only" বলে সৎভাবে লিখতে হবে।
3. **F-02 — বাজেট 0 = আনলিমিটেড:** `trimText` + `min: 0` একসাথে admin-এর "বন্ধ করো" সেটিংকে উল্টে দেয়। ফিক্স: `trimText`-এ budget 0 হলে `""` ফেরত দেওয়া।
