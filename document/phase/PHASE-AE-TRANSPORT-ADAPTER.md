# ফেজ AE — TransportAdapter (P2 গ্যাপ #৬৮)

**তারিখ:** ২০২৬-১২-০৯ (ম্যানুয়াল, ভাইয়ার সরাসরি নির্দেশে — "পরবর্তী ধাপ শুরু কর")
**উদ্দেশ্য:** গেটওয়ে যে পাঁচটা নামে কথা বলে (uds/tcp/ws/sse/http) — সেগুলোকে একটা অ্যাডাপ্টারের পেছনে আনা: একটাই হ্যান্ডলার, একটাই origin গেট, প্রতিটা ট্রান্সপোর্টে auth-first, আর একটাই জায়গা থেকে UDS পাথ।

## পুরনো কোডে কী ছিল

- `TransportAdapter` ক্লাস (`zombiebd-copy/api.js:17964`) — `decode`/`send`/`stream`/`close`, টাইপ `uds`/`tcp`/`ws`/`sse`/`http`, আর `static connections` ম্যাপে লাইভ কানেকশন। ডাকা হতো ৫ জায়গা থেকে: HTTP হ্যান্ডলারে ৩ বার (১৬৩৭২/১৬৪৭৬/১৬৮২৮), WS মেসেজে (১৭২৭৭), UDS মেসেজে (১৭৬৩২)। `tcp` টাইপ কখনো construct হয়নি — শুধু Windows-এ UDS-র loopback-TCP fallback-এ নামটা ব্যবহৃত হতো।
- UDS সার্ভার: একটাই সকেটে MCP (NDJSON JSON-RPC) + OpenAI HTTP — প্রথম বাইট দেখে প্রোটোকল ঠিক হতো (`transport/uds-gateway.js`-এ সেই লজিক আগেই কপি করা ছিল, কিন্তু কোথাও ওয়্যার হয়নি)।
- WS হ্যান্ডলার শুধু Origin দিয়ে গেট করত, অথ ছাড়াই চ্যাট+টুল চলত (ফেজ U-তে সেটা বাদ দিয়ে auth-first করা হয়েছে)।

## নতুন মডিউল — `transport/transport-adapter.js` (`createTransportAdapter`)

পাঁচটা নাম, তিনটে listener — ডকুমেন্টে লুকানো নয়, কোডেই লেখা:

| নাম | আসল রূপ | কোথায় |
|---|---|---|
| tcp | HTTP সার্ভারের TCP listener (`PORT`/`BIND_HOST`, env only) | `listen()` |
| ws | ওই TCP সার্ভারেই upgrade (`/`, `/ws`) | `handleUpgrade()` |
| uds | Unix-domain সকেট, opt-in, ডিফল্ট off | `listenUds()` |
| http | রিকোয়েস্ট/রেসপন্সের আকার — listener নয় | একটাই `httpHandler` |
| sse | স্ট্রিমিং রেসপন্সের আকার (`POST /v1/chat/completions` `stream:true`) — listener নয়, আলাদা পোর্ট নেই | `handleChatStream` |

**শেয়ার্ড নিয়ম (প্রতিটা ট্রান্সপোর্টে একই):**
- **একটাই হ্যান্ডলার:** `attach()`-এ দেওয়া `httpHandler` (thin `api.js`-র `createHttpHandler()`) — TCP আর UDS দুজনেই সেটাই চালায়। রুটের দ্বিতীয় কপি নেই; হ্যান্ডলারের নিজের auth গেট (ফেজ M) প্রতিটা ট্রান্সপোর্টে চলে। কোনো ট্রান্সপোর্ট auth বাইপাস করতে পারে না।
- **একটাই origin গেট:** WS upgrade-এ `handleUpgrade()` ফেজ AD-র CORS allowlist (`getCorsOrigin`) চালায়। Origin থাকলে আর allowlist-এ না থাকলে ৪০৩ + destroy, সার্ভার-সাইড WARN (`ORIGIN_GATE_DENIED`, endpoint `ws-upgrade`)। Origin না থাকলে (native client) পাস — HTTP-র নিয়মের মতোই। গেটের পরেও WS হ্যান্ডলার auth-first চালায়: allowed origin + চাবি ছাড়া ৪০১।
- **UDS opt-in only:** `TRANSPORT_UDS_ENABLED` (lib/env.js DEFAULTS + `.env.example` §৯, ডিফল্ট `"0"`)। off থাকলে কোনো সকেট ফাইলই তৈরি হয় না — আজকের আচরণ অপরিবর্তিত। on থাকলে bind ফেল করলে বুট ফেল করে (নীরবে সকেট ছাড়া চলা নয়) — তবে TCP listener-টা বন্ধ করে দিয়ে, যাতে ফেল করা বুট কিছু listening রেখে না যায়।
- **UDS-এও একই HTTP:** UDS সকেটে `createUdsGateway` (আগের মডিউল, এখন প্রথমবার ওয়্যার) একই হ্যান্ডলার চালায় — একই রুট, একই ৪০১। NDJSON JSON-RPC লাইন এখনো সার্ভ করা হয় না: ডিফল্ট `onMcpMessage` প্রতিটা লাইনে JSON-RPC `-32601 "mcp-over-uds-not-enabled"` ফেরায় (স্পষ্ট refusal, নীরব নয়)। পরের ফেজ চাইলে আসল dispatcher `onMcpMessage` অপশন দিয়ে inject করতে পারে।
- **কানেকশন রেজিস্ট্রি:** একটাই Map — সকেট → `{id, type, createdAt, remote}`। টাইপ = যে listener সকেটটা নিয়েছে (tcp/ws/uds); WS upgrade `tcp` → `ws`-এ upsert করে। বন্ধ হলে `"close"`-এ এন্ট্রি মুছে যায়। `listConnections()` / `connectionCount()` / `describe()` — ভবিষ্যতের `GET /api/transports` (#৭৯, এই ফেজে রুট বানানো হয়নি) এই আকারটাই পড়বে।
- **`describe()`:** `listeners` (tcp/ws/uds — listening/boundPath/paths) + `modes` (http: single handler; sse: http-response) + `connections` সংখ্যা। বুট লগে এক লাইন: `transports: tcp + ws + uds off` (বা on হলে candidate সংখ্যাসহ)।

## ইচ্ছে করে কপি করা হয়নি — পুরনো ক্লাসের `send`/`stream` ফ্রেমিং

পুরনো `TransportAdapter`-এর আসল কাজ ছিল প্রতিটা রিপ্লাই ফ্রেম করা (টাইপ অনুযায়ী `write`/`data:`/`writeHead`)। এই কোডবেসে সেই ফ্রেমিং আগেই তিন জায়গায় আছে — `sendJson` (HTTP), SSE writer (`handleChatStream`), `encodeTextFrame` (`transport/websocket.js`)। দ্বিতীয় কপি লিখলে কেউ ডাকত না — dead code হতো। তাই অ্যাডাপ্টার binding + গেট + ইনভেন্টরি করে; ফ্রেমিং যেখানে আছে সেখানেই থাকে। `close()` listener বন্ধ করে; পার-সকেট close সকেটের নিজের `"close"` ইভেন্ট। এই সিদ্ধান্তটা ফেজ AD-র ৫টা deviation-এর মতোই — কারণসহ রেকর্ড করা, লুকানো নয়।

## WS origin গেট — ফেজ AD ডকের একটা দাবির সংশোধন

ফেজ AD ডকে লেখা ছিল "WebSocket-এ CORS লাগে না"। সেটা অর্ধেক সত্যি: CORS হেডার WS-এ লাগে না, ঠিক — কিন্তু WS-এ ব্রাউজার-সাইড enforcement-ও নেই। HTTP-তে refused origin-ও রেসপন্স পায় (হেডার ছাড়া) আর ব্রাউজার পড়তে দেয় না; WS-এ সার্ভার upgrade মেনে নিলে পেজ ফ্রেম পড়তে পারে। তাই WS-এ origin গেট সার্ভারকেই করতে হয় — refused হলে upgrade-ই ৪০৩। এটা HTTP-র চেয়ে কঠোর শোনালেও একই গেটেরই প্রয়োগ: যেখানে ব্রাউজার enforce করতে পারে না, সেখানে সার্ভার করে। Auth এর পরেও আলাদাভাবে লাগে (allowed origin + চাবি ছাড়া ৪০১)।

## UDS ডিফল্ট — তিন জায়গা, এক সত্য

| জায়গা | আগে | এখন |
|---|---|---|
| `lib/env.js` (SSOT resolver) | `collectUdsPaths(env, appRoot)` — checkout root | অপরিবর্তিত — এটাই SSOT |
| `api.js` বুট "setup" ধাপ | `collectUdsPaths(process.env, paths.appRoot)` | অপরিবর্তিত, তবে এখন "paths" ধাপে একবার গোনা `paths.udsPaths` থেকে নেয় (দ্বিতীয়বার গোনা নয়) |
| `start.js` `getDefaultConfig()` | `collectUdsPaths(process.env, process.cwd())` — shell-এর cwd | **`collectUdsPaths(process.env, __dirname)`** — checkout root; fallback-ও tmpDir থেকে ক্যাননিকাল ডিফল্টে (`path.join(__dirname, DEFAULTS.UDS)`) |

**বাগের প্রমাণ (ফিক্সের আগে):** `/tmp` থেকে `node start.js --config-all -c` চালালে `config.json`-এ লেখা হতো `udsPath: /tmp/zombiecoder/mcp.sock` — `start.js:46`-এর নিজের মন্তব্যের ("UDS socket under the checkout even when start.js is invoked from /tmp") উল্টো। **ফিক্সের পর:** একই কমান্ডে `udsPath: /home/hatch/workspace/zombie-coder-runbook/data/run/mcp.sock`। e2e-তে দুটো শাখাই প্রমাণ: relative `UDS_1` + সব UDS key মুছে ফেলা (fallback) — দুটোই checkout-এর ভেতরে।

**রেকর্ড (ঠিক করা হয়নি):** `UDS_OPENAI: "1"` — lib/env.js DEFAULTS-এ আছে, কিন্তু রিপোতে কোথাও পড়া হয় না (dead key)। মুছে ফেলা হয়নি — env-loader চেকগুলো DEFAULTS-এর key-তালিকা pin করতে পারে; মোছা যাচাই ছাড়া করলে ভাঙতে পারে। আলাদা রক্ষণাবেক্ষণের কাজ হিসেবে রয়ে গেল।

## আসল ভুল ধরা পড়েছে — WS সকেট leak (অ্যাডাপ্টারের রেজিস্ট্রি ধরেছে)

e2e-র রেজিস্ট্রি চেক দুটো ফেল করল, আর টেস্ট `adapter.close()`-এ আটকে গেল (১২০ সেকেন্ডেও শেষ হয়নি)। কারণটা অ্যাডাপ্টারে নয়, `transport/websocket.js`-এ: **101 upgrade-এর পর ক্লায়েন্ট সকেট বন্ধ করলেও সার্ভার-সাইড সকেট কখনো বন্ধ হতো না** — Node "end" দেয়, "close" দেয় না (upgraded সকেট HTTP সার্ভার থেকে detached হয়ে যায়)। `server.getConnections()` চিরকাল ১ দেখাত, `server.close()` চিরকাল অপেক্ষা করত। minimal 101-only হ্যান্ডলার দিয়েও reproduce হয় (অ্যাডাপ্টার ছাড়াই) — তাই এটা ফেজ U-র পুরনো আচরণ, অ্যাডাপ্টারের নয়।

**ফিক্স (`transport/websocket.js`, এক জায়গা):** 101-এর পর `socket.on("end", () => socket.destroy())` — "end" পেলেই destroy, যাতে "close" সত্যিই আসে। প্রমাণ: leak repro-তে 101-র পর রেজিস্ট্রি ১ → ০, `adapter.close()` TIMEOUT (৮s) → ১ms। রিগ্রেশন: `transport/test-websocket.js` ৪৫/৪৫, `tests/test-phase-u.js` ৪৩/৪৩।

## api.js ওয়্যারিং

- `createServer()` ভেঙে `createHttpHandler()` + পাতলা `createServer()` wrapper (বাইরের caller-রা `createServer()` আগের মতোই ব্যবহার করতে পারে; `createHttpHandler` export-ও হয়েছে)।
- বুট "paths" ধাপে `paths.udsPaths` একবার গোনা হয়; "setup" ধাপ আর `collectUdsPaths` ডাকে না।
- নতুন বুট ধাপ `"transport"` ("cors"-এর পর): `state.transport = createTransportAdapter({ cors: state.cors, udsPaths: paths.udsPaths, udsEnabled })` — ফ্ল্যাগ `resolveSetting("TRANSPORT_UDS_ENABLED", {db, allowEmpty})` থেকে, না থাকলে env/DEFAULTS। বুট লগ: `transports: tcp + ws + uds off` (বা on)।
- `main()`: `createHttpHandler()` → `http.createServer(handler)` → `state.transport.attach(server, { httpHandler, wsUpgradeHandler })` → `await state.transport.listen(server, {host, port})`। listen লগে এখন UDS-ও আছে (`http://127.0.0.1:5050 + uds <path>` / `(uds off)`)।

## খোলা সিদ্ধান্ত (সিদ্ধান্ত নেওয়া হয়নি)

**UDS bind করব, নাকি mcp-config থেকে UDS সরিয়ে দেব** — ২০২৬-১২-০৫ থেকে ভাইয়ার কাছে ঝুলে আছে। অ্যাডাপ্টার শুধু config-এ UDS চালু করার রাস্তা বানিয়েছে (ডিফল্ট off); mcp-config এখনো UDS advertise করে, সকেট এখনো ডিফল্টে বাঁধা হয় না। সিদ্ধান্ত ভাইয়ার — অ্যাডাপ্টার নীরবে কোনোদিকেই যায়নি।

## টেস্ট

- ইউনিট `transport/test-transport-adapter.js`: **৬৭/৬৭** (parseUdsEnabled truth table, constructor/attach/listen validation, WS origin গেটের ৪ কেস, TCP রেজিস্ট্রি, UDS off-এ সকেট ফাইল নেই, UDS on-এ একই রুট + একই auth + MCP লাইনে -32601, paths ছাড়া on হলে throw, start.js pin)।
- e2e `tests/test-phase-ae.js`: **৩৭/৩৭** (PORT ৫০৫০, fresh DATA_DIR, ক্যানড প্রোভাইডার, `TRANSPORT_UDS_ENABLED=1` — HTTP/WS/SSE/UDS চার পথেই ৪০১-প্রমাণ, WS origin গেট ৪০৩, UDS-এ একই রুট/অথ, রেজিস্ট্রি, start.js `--config-all` দুই শাখা)।
- লাইভ বুট `tools/live-boot-check-ae.js`: **`LIVE_BOOT_AE_OK`** (ডিফল্টে uds off, সকেট ফাইল নেই, WS upgrade অথ ছাড়া ৪০১)।
- **ফুল স্যুট: ২,৪৮২ কাউন্টার + ১৩৬ static = মোট ২,৬১৮ assert, ০ fail, ৫৫টা ফাইল** (আগে ২,৫১৪ → +১০৪: ইউনিট ৬৭ + e2e ৩৭)।
- চেক: hidden-chars **৪৯ (বেসলাইন, অপরিবর্তিত); ফেজ AE-র ফাইলে ০**; কোডে বাংলা **০** (বদলানো ৮টা JS ফাইলে); `node --check` সব পাস।
- লগ: `~/workspace/your_files/phase-ae-test-log.txt` (ফুল স্যুটের সম্পূর্ণ আউটপুট) + `~/workspace/your_files/phase-ae-boot-log.txt` (`LIVE_BOOT_AE_OK`)।
- অডিও: `~/workspace/your_files/phase-ae-audio.mp3` + স্ক্রিপ্ট (পুশের দাবি নেই)।

## করা হয়নি / UNVERIFIED

- `GET /api/transports` (#৭৯, P2) বানানো হয়নি — অ্যাডাপ্টারের `describe()`/`listConnections()` ডেটা দেয়, রুট বাকি।
- MCP-over-UDS dispatcher বানানো হয়নি — লাইনে শুধু স্পষ্ট refusal (-32601); `onMcpMessage` inject করার রাস্তা খোলা আছে।
- WS over UDS আউট অফ স্কোপ (ফেজ U-র মতোই)।
- `GET /api/config/origin` (#১১১, P2) বানানো হয়নি — UDS ফ্ল্যাগ শুধু env থেকে, রানটাইমে বদলানো যায় না।
- আসল ব্রাউজারের WS upgrade preflight দেখা হয়নি (raw socket দিয়ে টেস্ট)।
- `UDS_OPENAI` dead key (উপরে) + `tests/env-loader-check.js` ২৭/২৯ ফেল — আগের মতোই, এই ফেজের সাথে সম্পর্ক নেই।
- লাইভ মডেল সার্ভার ডাউন (Cloudflare 1033, ২০২৬-১২-০৭ থেকে) — ক্যানড প্রোভাইডার দিয়ে যাচাই হয়েছে, লাইভ key দিয়ে নয়।

## গ্যাপ আপডেট

#৬৮ → COVERED-NEW। COVERED-NEW ৩৯ → **৪০**, GAP ১০ → **৯** (P0: ০, P1: ০, P2: ১০ → ৯), DROPPED ১ — যোগফল ৪০+৩৭+২৭+১৮+৯+১ = **১৩২** ✓। পরের ধাপ (গ্যাপ ক্রমে): **#৭২ Pusher/SSE push (P2)** — তবে নির্দেশ ছাড়া শুরু করা হয়নি।
