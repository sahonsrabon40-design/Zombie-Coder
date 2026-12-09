# ফেজ AM — GET /api/config/mcp (#১১২)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #১১২ `GET /api/config/mcp` → COVERED-NEW (COVERED-NEW ৪৭ → ৪৮, GAP ২ → ১, DROPPED ১; যোগফল ৪৮+৩৭+২৭+১৮+১+১ = ১৩২)
- টেস্ট: ইউনিট ১৪ নতুন (`external-mcp/test-external-mcp.js` ৩৩ → ৪৭) + ১ নতুন (`modules/auto-setup/test-auto-setup.js` ৮৭ → ৮৮) + e2e ৫১/৫১; ফুল স্যুট ৩,০৯৫ assert, ০ fail (৬৫টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AM_OK`
- লগ: `~/workspace/your_files/phase-am-test-log.txt` (পুরো স্যুট — SUM ২,৯৫৯ + ১৩৬ static = ৩,০৯৫, ০ fail) + `~/workspace/your_files/phase-am-boot-log.txt` (`LIVE_BOOT_AM_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AM-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ৩,৩২৩ → ৩,৩৮৯ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/config/mcp` ছিল
(`zombiebd-copy/api.js:14103` — "MCP config for remote clients")।
**অথ ছিল না** — মন্তব্যে লেখা ছিল "Remote editors (VS Code,
JetBrains, Cursor) can use this." ফেরত দিত:

- `name` (DOMAIN_CFG.name নইলে "Mission Barisal Gateway")
- `transport` — `{type: "http", url: "<publicUrl>/mcp",
  connect: "<publicUrl>/api/connect"}`
- `endpoints` — `{http: publicUrl, connect, ws: "<ws|wss>://<host>"}`
- `tools` — `Object.keys(MCP_TOOLS)` (সব টুলের নাম)
- `timeout: 300000`

`publicUrl` ছিল `DOMAIN_CFG.appUrl` নইলে
`http://localhost:${PORT}`; `ws` প্রোটোকল `protocol` থেকে
(https হলে wss)। গ্যাপ row-র ভাষায়: "MCP কানেকশন-কনফিগ
এন্ডপয়েন্ট (public URL + কনফিগ বিল্ডার) নেই" — এখানে "public
URL" বলতে রুটের body-তে থাকা গেটওয়ের public URL বোঝায়,
রুট public হওয়া বোঝায় না (নিচে admin-only সিদ্ধান্ত দেখুন)।

## কী বানানো হয়েছে

**`getStatus()` স্ক্রাব — `external-mcp/external-mcp.js` (আসল
ফিক্স, উৎসেই):** `getStatus()` public রুট (`/api/mcp-remote`,
`/api/mcp-external`) আর admin রুট (`/api/admin/mcp-connections`)
দুটোতেই যায় — তাই row-তে সিক্রেট বা সার্ভার-সাইড পাথ থাকা
চলবে না। এতদিন দুটো লিক ছিল:

- stdio row-তে `url: "stdio:" + entry.script` — **absolute
  script পাথ** public রুটে বেরিয়ে যেত। এখন `url: "stdio"`।
- `loadFromFolder()` servers.json-এর remote URL যাচাই করে না
  (`addRemoteServer`-এর `validateRemoteUrl` credentials-সহ URL
  ফেরায়, ফাইল লোডার কখনো করেনি) — তাই row-র URL-এ userinfo
  থাকতে পারত। এখন `scrubRemoteUrl()` userinfo ছেঁটে ফেলে
  (পার্স না হলে যেমন আছে তেমনই থাকে — নির্ভরযোগ্যভাবে ছাঁটা
  যায় না বলে)।
- stdio error-এ script পাথ থাকলে `scrubStdioError()` সার্ভারের
  নাম বসায়। বাস্তবে আজকের stdio ক্লায়েন্টের error-এ পাথ আসে
  না (`"server exited (code 1)"` / `"stdio server is not
  running"`) — স্ক্রাবটা ভবিষ্যতের ক্লায়েন্ট-বদলের বিরুদ্ধে
  প্রতিরক্ষা; টেস্টে error-এ পাথ নেই সেটাই প্রমাণিত হয়।
- token আর stdio `env` আগেও row-তে আসত না — সেটা এখন
  টেস্টে প্রমাণিত (ফাইলে token থাকলেও row-তে `token` ফিল্ড
  নেই, body-তে token স্ট্রিং নেই)।

একই ফিক্স `/api/mcp-remote` + `/api/mcp-external` + admin
`mcp-connections`-এর getStatus অংশেও কাজ করে — তিন রুটের
লিক এক জায়গায় ঠিক, রুটে রুটে কপি নয়।

**`MCP_TIMEOUT_MS` export — `modules/auto-setup/auto-setup.js`:**
৩০০০০০ লিটারালটা এতদিন শুধু auto-setup-এর ভেতরে ছিল (ওই
মানই `.missionbarisal/mcp-config.json`-এ লেখা হয়)। রুট
একই মান ফেরায় — তাই কনস্ট্যান্ট export করা হয়েছে, api.js-এ
দ্বিতীয় লিটারাল লেখা হয়নি। একটাই উৎস।

**রুট — thin `api.js`** (`GET /api/config/origin`-এর ঠিক পরে —
কনফিগ পরিবার এক জায়গায়):

- **admin-only** (`requireAdmin()`; হ্যান্ডলারের গেটে চাবি
  ছাড়া ৪০১, non-admin ৪০৩ `admin-role-required`)। পুরনো রুট
  public ছিল, কিন্তু তার body-তে **লাইভ সার্ভার তালিকা ছিল
  না** — শুধু public URL + টুলের নাম। নতুন body-তে লাইভ
  সার্ভার তালিকা আছে (remote peer URL, কানেকশন স্ট্যাটাস,
  error) — সেটা অপারেটর কনফিগ, `/api/config/origin`-এর
  allowlist-এর একই শ্রেণি, তাই ফেজ AL-র সিদ্ধান্তই এখানেও:
  নতুন করে public করা হয়নি। public কানেকশন-তথ্য এমনিতেই
  `GET /` + `/api/version` + `/api/tools/manifest`-এ আছে;
  public ভ্যারিয়েন্ট চাইলে ভাইয়ার সিদ্ধান্ত লাগবে (নিচে
  UNVERIFIED দেখুন)।
- **উত্তর লাইভ স্টেট থেকে, রুট নিজের কপি রাখে না:**
  `{ok, generated_at, name, transport, endpoints, tools,
  timeout, servers, source_keys, read_only}` —
  `name: "ZombieCoder"` (origin রুটের মতোই; পুরনো
  "Mission Barisal Gateway" নয় — আমাদের identity),
  transport/endpoints পুরনো আকৃতি হুবহু (url = CORS
  `describe()`-এর `app_origin` নইলে
  `http://localhost:<PORT>` — পুরনো fallback হুবহু; ws
  https-এ wss, http-এ ws; `app_origin` origin আকারে আসে,
  trailing slash থাকে না বলে `/mcp` জোড়া নিরাপদ);
  `tools` manifest-এর নাম — একই এক্সপ্রেশন
  (`BUILTIN_TOOLS` + `externalMcp.getAllTools()`-এর
  fullName), তাই লাইভে BUILTIN ২টা (get_time, calculate) +
  connected external টুল — পুরনো ১৫টা নয় (ওই ১৫টার
  বেশিরভাগ thin গেটওয়েতে MCP টুল হিসেবে নেই — auto-setup-র
  `DEFAULT_TOOLS` মন্তব্যেও একই কথা);
  `timeout: MCP_TIMEOUT_MS` (৩০০০০০);
  `servers: externalMcp.getStatus()` (লাইভ, স্ক্রাবড);
  `source_keys: ["EXTERNAL_MCP_CONFIG",
  "EXTERNAL_MCP_URLS"]` মানের উৎস বলে; `read_only: true`।
- **fail-closed:** CORS মডিউল বুট না হলে ৫০৩
  (`cors-unavailable`), কখনো বানানো কনফিগ নয়।
- **read-only, সত্যিই:** এই পাথে POST হ্যান্ডলার নেই —
  হ্যান্ডলারের শেষের ৪০৪-এ পড়ে। সার্ভার তালিকা বুটে
  `loadAll()`-এ পড়া হয় — বদলাতে হলে servers.json /
  env বদলে restart, বা `POST /api/mcp-remote/sync`; গ্যাপ
  row-তে মিউটেশন চাওয়া হয়নি, তাই বানানো হয়নি।
- **ইচ্ছে করে আনা হয়নি:** `.missionbarisal/mcp-config.json`
  — absolute UDS socket পাথ আছে, আর MCP-over-UDS লাইভ
  ট্রান্সপোর্ট নয় (ফেজ AE: -32601
  `mcp-over-uds-not-enabled`)। `state.mcp`-র
  (chat-পথের ক্লায়েন্ট ম্যানেজার) আলাদা রেজিস্ট্রি আনা
  হয়নি — ওই ভিউ `/api/mcp-clients` আর
  `/api/admin/mcp-connections`-এ আছেই, কপি নয়।
- **`GET /`-এ রুট তালিকাভুক্ত** (`GET /api/config/mcp
  (admin only)`)।
- **নতুন SSOT key নেই** — `EXTERNAL_MCP_CONFIG` /
  `EXTERNAL_MCP_URLS` আগেই আছে।

**বুট ফিক্স — `api.js` (এই ফেজে ধরা পড়া আসল অসঙ্গতি):**
বুটের `mcpConfigured` চেক শুধু `EXTERNAL_MCP_URLS` আর
`APP_ROOT/external-mcp/servers.json` দেখত — `EXTERNAL_MCP_CONFIG`
দেখত না। অথচ মডিউল ওই ভ্যারিয়েবল থেকেই ফাইল পড়ে (ফেজ T থেকে)।
ফলে শুধু `EXTERNAL_MCP_CONFIG` সেট করা ডিপ্লয়মেন্টে বুটে
`loadAll()` চলতই না — সার্ভার তালিকা খালি থাকত যতক্ষণ না কেউ
`POST /api/mcp-remote/sync` করে। লাইভ বুটে ধরা পড়েছে
(`[BOOT] mcp ok — none configured`, servers `[]`) — চেকে
`!!process.env.EXTERNAL_MCP_CONFIG` যোগ করা হয়েছে, মন্তব্যসহ।
লাইভ বুটেই প্রমাণ: শুধু `EXTERNAL_MCP_CONFIG` সেট করে
`[BOOT] mcp ok — 2 servers`।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `external-mcp/test-external-mcp.js` (৩৩ → ৪৭, +১৪
নতুন):** নতুন servers.json (stdio এন্ট্রি — নেই এমন script;
remote এন্ট্রি — userinfo-সহ URL + token) + `loadAll()`-এর পর
`getStatus()` — stdio row `url === "stdio"`, status error,
error স্ট্রিংয়ে script পাথ নেই, tmp পাথ নেই; remote row
connected, tools ১, URL থেকে userinfo ছাঁটা, `token` ফিল্ড
নেই; কোনো row-তে token/script পাথ নেই; `getStatus()` fresh
row ফেরে (ফেরত row বদলালে মডিউলের স্টেট অপরিবর্তিত থাকে —
cors `describe()`-এর কপি-প্রমাণের মতো)।

**ইউনিট — `modules/auto-setup/test-auto-setup.js` (৮৭ → ৮৮,
+১ নতুন):** `MCP_TIMEOUT_MS === 300000` export প্রমাণ।

**e2e — `tests/test-phase-am.js` (৫১/৫১, PORT ৫০৫০, fresh
DATA_DIR, ক্যানড প্রোভাইডার + ক্যানড MCP সার্ভার একই পোর্টে):**
servers.json-এ stdio (নেই এমন script) + remote (token-সহ,
ক্যানড MCP-তে connected, ১ টুল) + `EXTERNAL_MCP_URLS`-এ মৃত
URL; চাবি ছাড়া ৪০১, ভুল চাবি ৪০১, non-admin ৪০৩
`admin-role-required`; অ্যাডমিনে ২০০ — `ok`, `generated_at`,
name, transport/endpoints (APP_URL https বলে ws `wss://`),
timeout ৩০০০০০, `source_keys`, `read_only: true`; tools
`/api/tools/manifest`-এর নামের সাথে হুবহু (remote টুল
`phase-am-remote__phase_am_tool` সহ); servers
`getStatus()`-এর সাথে হুবহু (৩ row — stdio error, remote
connected, env-URL error) আর `/api/mcp-remote`-র servers-এর
সাথেও হুবহু (একটাই উৎস); POST `/api/config/mcp` ৪০৪
`not-found`, তারপরও সার্ভার তালিকা অপরিবর্তিত; body-তে TMP /
DATA_DIR / stdio script পাথ নেই, token নেই, আসল মডেল নাম
নেই, `key` ফিল্ড নেই; `GET /`-এ রুট তালিকাভুক্ত।

**টেস্টে ধরা পড়া আসল ভুল ২টা:** (১) বুটের
`mcpConfigured` চেক `EXTERNAL_MCP_CONFIG` দেখত না —
লাইভ বুটে ধরা পড়ে ঠিক (উপরে)। (২) `getStatus()`-এর stdio
absolute-পাথ লিক — ইউনিট/ e2e-তে ধরা পড়ে উৎসেই ঠিক
(রুটে রুটে নয়)। e2e প্রথম রানেই ৫১/৫১ — রুটের নিজের ভুল ০টা।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৬৫টা ফাইল, SUM
২,৯৫৯ + ৫টা counter-ছাড়া ফাইলের ১৩৬ static = **৩,০৯৫
assert, ০ fail** (আগের ৩,০২৯ + ইউনিট ১৫ + e2e ৫১)।

**লাইভ বুট:** health ২০০ (servedModels ১, agents ৯), চাবি
ছাড়া `/api/config/mcp` ৪০১, অ্যাডমিনে ২০০ — APP_URL না
থাকায় url `http://localhost:5050/mcp`, ws
`ws://localhost:5050` (fallback প্রমাণিত), servers ২ row
(মৃত remote + stdio error, url `"stdio"`, token নেই, tmp
পাথ নেই), আসল মডেল নাম নেই — `LIVE_BOOT_AM_OK`।

## করা হয়নি / UNVERIFIED

- UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা (২০২৬-১২-০৫ থেকে);
  এই ফেজ সিদ্ধান্ত নেয়নি।
- আসল ব্রাউজার থেকে রুট চেক হয়নি।
- পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো
  যায়নি (`ADMIN_TOKEN` + লাইভ Ollama লাগে)।
- `/api/admin/stats` এখনো raw `request_log` ফেরত দেয় (আসল
  মডেল নাম সহ — ফেজ Y ডকের অ্যাডমিন-ব্যতিক্রম অনুযায়ী, এই
  ফেজ সিদ্ধান্ত নেয়নি)।
- পুরনো রুটের public connection-info আকৃতি (public URL +
  endpoints + tools) public রুট হিসেবে ফেরানো হয়নি —
  allowlist-ছাড়া ওই তথ্য `GET /` + `/api/version` +
  `/api/tools/manifest`-এ আছেই, আর লাইভ সার্ভার তালিকাসহ
  public রুট চাইলে ভাইয়ার সিদ্ধান্ত লাগবে (সার্ভার তালিকা
  public করা নতুন exposure হতো)।
- ৫০৩ শাখা (`cors-unavailable`) e2e-তে প্রমাণ হয়নি — CORS
  মডিউল বুটে সবসময় থাকে; শাখাটা fail-closed গার্ড হিসেবে
  আছে (ফেজ AL-র মতোই)।
- সার্ভার তালিকা বুট-সময়ের স্ন্যাপশট — রানটাইমে servers.json
  বদলালে `POST /api/mcp-remote/sync` না করা পর্যন্ত রুট
  পুরনো তালিকাই দেখাবে; রানটাইম add/remove আছে
  (`/api/mcp-remote/add` + `/remove`, ফেজ T) — ওই পথে বদল
  সাথে সাথে `getStatus()`-এ আসে।
- `MCPClientManager`-এর `_saveConfig()` token-সহ
  `mcp-clients.json`-এ লেখে (আগের আচরণ — ফেজ T-র
  `MCP_CLIENTS_FILE`; এই ফেজ বদলায়নি, শুধু লক্ষ করা হয়েছে)।
- GAP LIST শিরোনামের stale সংখ্যা "(মোট ৯টি)" → "(মোট ১টি)"
  ঠিক করা হয়েছে (ফেজ AE-র পর GAP ৯ ছিল, তারপর থেকে
  আপডেট হয়নি)।
