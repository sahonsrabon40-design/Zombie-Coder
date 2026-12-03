# ফেজ T — Admin Mutations (config + mcp-remote add/remove)

**তারিখ:** ২০২৬-১২-০৩
**কাজ:** P1 গ্যাপ #৮ (config mutation), #১১৬ (`POST /api/mcp-remote/add`), #১১৭ (`POST /api/mcp-remote/remove`)। তিনটাই admin-only মিউটেশন — এতদিন GET ছিল, বদলানোর পথ ছিল না। #১৩২ (`POST /api/connect`) ইচ্ছে করে করা হয়নি — আগে অথ ডিজাইন লাগবে (পুরনো হ্যান্ডলার অথ ছাড়া ফাইল অ্যাক্সেস দিত; অথ ছাড়া ফেরালে সেটা P0 হতো)।

## #৮ — Runtime Config Mutation

**স্টোর** — settings টেবিল, key `runtime_config`, একটাই JSON অবজেক্ট। নতুন মডিউল নয় — `modules/config.js`-ই বাড়ানো হয়েছে (একই জায়গায় থাকল, single source of truth একটাই)।

**Allowlist** — `MUTABLE_RUNTIME_KEYS` (নাম দেওয়া কনস্ট্যান্ট, কোডে একটাই জায়গা)। ৬টা key, সব int, সবার আসল consumer আছে:

| key | ডিফল্ট | রেঞ্জ | কোথায় পড়া হয় |
|---|---|---|---|
| `context_budget_total` | 6000 | 1000–20000 | `buildSystemPrompt()` → `injectContext()` |
| `context_budget_ssot` | 2500 | 0–10000 | একই |
| `context_budget_syllabus` | 2500 | 0–10000 | একই |
| `context_budget_memory` | 1000 | 0–5000 | একই |
| `agent_memory_max_entries` | 10 | 1–50 | `saveAgentTurn()` → `saveAgentMemory()` |
| `web_search_max_results` | 5 | 1–10 | `POST /api/input`-এর `webSearch` delegate |

Secret, API key, পোর্ট, bind host, প্রোভাইডার credential — কোনোটাই allowlist-এ নেই; ওগুলো ENV-only, API দিয়ে বদলানো যায় না। `PORT` বা `CUSTOM_PROVIDER_1_KEY` পাঠালে ৪০০।

**ফাংশন** — `readRuntimeConfig(db)` (টেবিল/row নেই, JSON ভাঙা → `{}` + warning, কখনো crash নয়), `getRuntimeConfig(db)` (ডিফল্ট + stored; ভুল টাইপের stored মান ডিফল্টে ফিরে যায় + warning), `getRuntimeValue(db, key)` (allowlist-এর বাইরের key-তে `ConfigError` `ZC_CONFIG_INVALID` throw করে), `setRuntimeConfigValue(db, key, value)` (allowlist + secret-like key reject + int/range যাচাই; `INSERT...ON CONFLICT` দিয়ে লেখে; ফেরত দেয় `{key, value, config}`)। টেবিল না থাকলে `setRuntimeConfigValue` টেবিল বানিয়ে নেয়।

**রুট** — `GET /api/config` (আগের মতো, admin): allowlist-এর key চাইলে এখন `source: "runtime"` + runtime মান ফেরত দেয়; key ছাড়া লিস্টে redacted-মার্জ করা `runtime` অবজেক্টও আসে। `POST /api/config` (admin-only): ২০০ `{ok, key, value, source: "db"}` — GET-এর single-key আকৃতির সাথে মিলিয়ে; ভুল key/মান → ৪০০ `code: "ZC_CONFIG_INVALID"`; non-admin → ৪০৩; key ছাড়া → ৪০১। Secret কখনো ফেরত দেওয়া হয় না (redact আগের মতোই)।

**আসল পড়া (live effect, শুধু দাবি নয়)** — `buildSystemPrompt()` প্রতিটা চ্যাটে runtime বাজেট পড়ে (try/catch → ফেল করলে ডিফল্ট); `saveAgentTurn()` মেমরি cap পাস করে; `/api/input`-এর সার্চ delegate cap পাস করে। e2e-তে প্রমাণ: বাজেট ১০০০-এ নামালে SSOT-র tail হারায় + `...[context cut]` আসে; মেমরি cap ২-এ নামালে শেষ ২টা turn-ই থাকে (TURN-ONE হারায়, TURN-TWO/TURN-THREE থাকে); সার্চ cap ১-এ ১টা ফলাফল, ৫-এ ২টা। `resolveSetting` এখনো শুধু GET /api/config-ই ডাকে — settings-এর আর কোনো live consumer কোডবেজে নেই।

## #১১৬/#১১৭ — Remote MCP Add / Remove

**নতুন ফাংশন** `external-mcp/external-mcp.js`-এ (নতুন মডিউল নয় — যেখানে load/call/status ছিল, মিউটেশনও সেখানেই):

- **`validateRemoteUrl(url, opts)` — SSRF গার্ড, fail-closed।** http(s) ছাড়া scheme নয় (ftp → `invalid-url-scheme`); URL-এ credential নয়; `localhost` নয়; literal private/loopback/link-local IP নয় (v4: 10/8, 172.16/12, 192.168/16, 127/8, 0/8, 169.254/16; v6: `::1`, `::`, fe80::/10, fc00::/7, `::ffff:`-ম্যাপ করা v4 — `URL.hostname` IPv6-এ ব্র্যাকেটসহ দেয় (`[::1]`), সেটা strip করে চেক করা হয়); hostname DNS lookup-এ (৩s timeout, টেস্টে injectable) শুধু private ঠিকানায় মিললে reject; resolve না হলে reject। `opts.allowPrivate` (ডিফল্ট false) শুধু private চেক বাদ দেয়, scheme চেক কখনো নয় — টেস্ট/local dev-এর জন্য; api.js-এ `MCP_ALLOW_PRIVATE_URLS=1` দিয়ে চলে, ইন্টারনেট-মুখী সার্ভারে কখনো সেট করা যাবে না।
- **`addRemoteServer({name, url}, opts)`** — নাম slug হতে হবে (`/^[a-z0-9][a-z0-9_-]{0,63}$/`), URL গার্ডে পাস করতে হবে, ডুপ্লিকেট নাম → `remote-already-exists`। লেখা হয় folder `servers.json`-এ (atomic: temp ফাইল + rename; `_comment`-এর মতো অন্য top-level key বেঁচে থাকে), তারপর `loadAll()` + `getStatus()` ফেরত।
- **`removeRemoteServer(name)`** — শুধু folder-ম্যানেজড remote এন্ট্রি মোছে; stdio এন্ট্রি বা ENV-সিড remote → ৪০৪ `remote-not-found`। মোছার আগে `manager.removeServer(name)` ডাকা হয় (মিরর ফাইল + লাইভ কানেকশন দুটোই যায়), তারপর `loadAll()` + `getStatus()` ফেরত।

**পারসিস্টেন্সের সিদ্ধান্ত** — সোর্স ফাইল থেকেই লোড হয় বলে সেখানেই লেখা হয়: folder `servers.json` (`EXTERNAL_MCP_CONFIG` env দিয়ে পাথ বদলানো যায়; ডিফল্ট `external-mcp/servers.json`)। ENV সোর্স (`EXTERNAL_MCP_URLS`, `MCP_ADD_N`) read-only seed — API দিয়ে মোছা যায় না, ডকুমেন্টেড। ম্যানেজারের নিজের মিরর ফাইল (`external-mcp/data/mcp-clients.json`, `MCP_CLIENTS_FILE` env) সরাসরি লেখা হয় না — `connectServer`/`removeServer`-এর `_saveConfig`-ই সেটা সামলায়। লাইভ `servers.json` আগে ছিল না (শুধু `servers.example.json` ছিল) — প্রথম add-এ বানানো হয়।

**রুট** — `POST /api/mcp-remote/add` (admin-only): ২০০ `{ok, servers: getStatus()}`; ভুল নাম/URL/ডুপ্লিকেট → ৪০০ (ফিক্সড কোড: `invalid-name`, `invalid-url`, `invalid-url-scheme`, `private-url-rejected`, `unresolvable-host`, `remote-already-exists`)। `POST /api/mcp-remote/remove` (admin-only): ২০০ `{ok, servers}`; নেই → ৪০৪ `remote-not-found`; ভুল নাম → ৪০০। দুটোতেই non-admin → ৪০৩, key ছাড়া → ৪০১। রুটের তালিকায় (`GET /`) তিনটে নতুন রুট যোগ হয়েছে।

## api.js-এ ওয়্যারিং

- `modules/config.js` থেকে `getRuntimeConfig, getRuntimeValue, setRuntimeConfigValue, MUTABLE_RUNTIME_KEYS` import; `buildSystemPrompt` runtime বাজেট পড়ে `injectContext`-এ পাস করে; `saveAgentTurn` `maxEntries` পাস করে; `/api/input`-এর webSearch delegate `maxResults` পাস করে।
- `modules/context-pack/context-pack.js` (additive, backward-compatible): `injectContext(spec)` এখন `ssotBudget`/`syllabusBudget`/`memoryBudget` নেয় (প্রতিটার ডিফল্ট আগের কনস্ট্যান্ট); `saveAgentMemory(agentId, sessionId, entry, opts)` এখন `opts.maxEntries` নেয় (ডিফল্ট ১০, সর্বোচ্চ ৫০-এ clamp)।
- `api.js` ১,৯৯৭ → ২,০৮১ লাইন।

## টেস্টে ধরা পড়া কোডের ভুল (৩টা)

1. **`getStatus()`-এ `tools: undefined`** — `listServers()` tools-কে COUNT হিসেবে ফেরত দেয় (সংখ্যা), কিন্তু `getStatus()` করত `(s.tools || []).length` — সংখ্যার `.length` undefined। আগে কেউ ধরেনি, কারণ status-এ tools-এর সংখ্যা কেউ assert করেনি। ঠিক: সংখ্যা হলে সংখ্যাই, না হলে array-র length। (ফেজ T-র e2e টেস্ট ধরেছে।)
2. **`isPrivateIp()`-এ IPv6 ব্র্যাকেট** — `URL.hostname` `[::1]` দেয়, `::1`-এর সাথে মিলত না, ফলে loopback পাস হয়ে যেত। ঠিক: ব্র্যাকেট strip করে চেক। (ইউনিট টেস্ট ধরেছে।)
3. **Literal public IP-তে অকারণ DNS lookup** — `8.8.8.8`-এর মতো literal IP-ও DNS-এ যেত, ফেল করলে `unresolvable-host` হতো। ঠিক: literal IP হলে DNS বাদ (`isLiteralIp` যোগ)। (ইউনিট টেস্ট ধরেছে।)

টেস্টের নিজের ভুলও ছিল (ডকে সৎভাবে লেখা): `.zombie/` ডিরেক্টরি না বানিয়ে SSOT লেখা (ফেজ R-র টেস্টে `mkdirSync` ছিল, আমারটায় বাদ গিয়েছিল — প্রথম রানে `ENOENT`); `/v1/chat/completions`-এ `{input}` পাঠানো (আসলে `{messages, stream: false}` লাগে — ফেজ R-র আকৃতি); বাজেট ১০০ সেট করা (allowlist-এর মিনিমাম ১০০০, তাই ৪০০ হয়েছিল — টেস্ট ঠিক, কোড নয়; SSOT লম্বা করে ১০০০-এ কাটা প্রমাণ করা হয়েছে)। আর একটা ফাঁদ: মাঝপথে error হলে গেটওয়ে সার্ভার খোলা থাকায় প্রসেস ঝুলে থাকত — টেস্টের error catch-এ এখন `process.exit(1)` আছে।

## টেস্ট

- নতুন `modules/config/test-config.js` — **৩০/৩০** (in-memory DB: ডিফল্ট, set/read-back, একটাই JSON row-তে পারসিস্ট, unknown/secret/`PORT`/blob-key reject, string/float/out-of-range reject, corrupt blob + ভুল টাইপ → ডিফল্টে ফেরা, টেবিল না থাকলে ডিফল্ট, `resolveSetting` regression)।
- নতুন `external-mcp/test-external-mcp.js` — **৩৩/৩৩** (temp ফাইল, injected DNS stub: public/private/mixed/failing; ক্যানড MCP সার্ভার (loopback, `allowPrivate`) — add/remove পুরো ফ্লো, ডুপ্লিকেট/খারাপ নাম/ftp/loopback-বিনা-ফ্ল্যাগ reject, stdio এন্ট্রি মোছা যায় না, ফাইলের ভেতর যাচাই; আসল ইন্টারনেট ছোঁয়া হয় না)।
- নতুন `tests/test-phase-t.js` — **৫০/৫০** (ক্যানড প্রোভাইডার + ক্যানড সার্চ + ক্যানড MCP দিয়ে end-to-end — গেটওয়ে ৫১৩৫, প্রোভাইডার ৫১৩৬, সার্চ ৫১৩৭, MCP ৫১৩৮): config read/set/validation ৪০০/৪০৩/৪০১/৪০৪; বাজেট ১০০০-এ context কাটা + tail হারানো; মেমরি cap ২-এ শেষ ২ turn; সার্চ cap ১ → ১ ফলাফল, ৫ → ২ ফলাফল; MCP add (connected, tools ১, servers.json-এ এন্ট্রি) → ডুপ্লিকেট/খারাপ নাম/ftp ৪০০ → user ৪০৩ → remove → আবার remove ৪০৪। loopback-বিনা-ফ্ল্যাগ reject শুধু ইউনিট টেস্টে (e2e গেটওয়ে ফ্ল্যাগ অন করে চলে — এই ভাগটা ডকুমেন্টেড)।
- মোট: **১,৫৭৬ টেস্ট, ০ fail** (৩২টা ফাইল, test-app-root-check ৪/৪ সহ)। ফেজ T-তে নতুন ১১৩ (৩০ + ৩৩ + ৫০)। মোটটা আগের ১,৩২৪ থেকে ২৫২ বেড়েছে — এর ১৩৫টা ফেজ B-র ৫টা স্যুটের assert (`provider/models/test-*.js`), যেগুলো শুধু "all pass" ছাপে বলে আগের মোটে কখনো গোনা হয়নি (এই ধাপে grep-এ গুনে প্রথমবার যোগ করা হলো); বাকি ৬টা provider-health (২৬ → ২৯) আর mission-router (৪৯ → ৫২) — ওদের কাউন্ট আগের ফেজে বেড়েছিল, চলমান মোটে ধরা হয়নি। পুরনো মোটের সাথে ২-এর পার্থক্য রয়ে গেছে (পুনর্গণনায় ১,৩২২ বনাম রিপোর্ট করা ১,৩২৪) — UNVERIFIED, কারণ রানবুক git রিপো নয়, ইতিহাস মেলানো যায় না।
- লাইভ বুট ok (PORT ৫০৫০, fresh temp DATA_DIR, gemma4 endpoint — health ok, servedModels ৩, agents ৯; তিনটে নতুন রুট auth ছাড়া ৪০১)। `CUSTOM_PROVIDER_1_KEY` সেট করা হয়নি। বুট লগ (একবারের admin key সহ) + টেস্টের DB মুছে ফেলা হয়েছে। হিডেন চর ৪৯ (বেসলাইন — ফেজ T-র ফাইলে ০)। কোডে বাংলা ০।

## গ্যাপ চেক

- #৮, #১১৬, #১১৭ → COVERED-NEW। COVERED-NEW ২৬ → ২৯, GAP ২৪ → ২১ (P0: ০, P1: ৫ → ২, P2: ১৯)। P1 বাকি ২টা: #৭১ WebSocket, #১৩২ `POST /api/connect`।
- পাজল নোট এখন ৭৭ টুকরো।

## ইচ্ছে করে করা হয়নি / বাকি

- **#১৩২ `POST /api/connect` — পরের ডিজাইন সিদ্ধান্ত।** পুরনো হ্যান্ডলার অথ ছাড়া ফাইল অ্যাক্সেস দিত (handshake/read_file/write_file)। অথ ডিজাইন ছাড়া ফেরানো যাবে না — কোন রুটে কোন role, কোন পাথের সীমানা, সেটা আগে ঠিক করতে হবে। ফেজ T-তে ছোঁয়া হয়নি।
- `/api/input` পথে context pack ইনজেক্ট এখনো হয় না (ফেজ R-র follow-up)। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)। আসল DuckDuckGo-র বিরুদ্ধে লাইভ সার্চ প্রমাণ বাকি (UNVERIFIED)। #৯৪ session-log রুট (P2), #৭১ WebSocket (P1)।
- `getStatus()`-এর stdio শাখায় `tools` এখনো array-র length (`entry.tools.length`) — HTTP শাখার মতো number নয়; দুই শাখার আকৃতি এক নয়, তবে দুটোই সংখ্যা ফেরত দেয় (পাজল টুকরো ৭৭ দেখুন)।
