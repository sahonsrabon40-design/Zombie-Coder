# ফেজ U — WebSocket (upgrade + message handling)

**তারিখ:** ২০২৬-১২-০৪
**কাজ:** P1 গ্যাপ #৭১ (WebSocket — upgrade + message handling)। thin api.js বা `transport/`-এ WebSocket কোড ছিল না (কোনো ws লাইব্রেরি নেই, `server.on('upgrade')` নেই)। #১৩২ (`POST /api/connect`) ইচ্ছে করে করা হয়নি — অথ ডিজাইন তৈরি (`document/DESIGN-CONNECT-AUTH.md`), কিন্তু ভাইয়ার অনুমোদন এখনো আসেনি; ডিজাইন ছাড়া ফেরালে পুরনো হ্যান্ডলারের মতো অথ-ছাড়া ফাইল অ্যাক্সেস হতো।

## পুরনো হ্যান্ডলারে কী ছিল (রেফারেন্স — পুনরাবৃত্তি নয়)

- `zombiebd-copy/api.js:17133-17349` — `handleWebSocketUpgrade()`: শুধু Origin গেট (native ক্লায়েন্ট Origin পাঠায় না, তাই গেট খালি ছিল)। অথ ছাড়াই `chat` আর `mcp` ফ্রেম চলত — `/api/connect`-এর "SECRET HANDSHAKE"-এর মতোই, একই শ্রেণির সমস্যা (অথ ছাড়া টুল + চ্যাট)। `get_working_dir` অথ ছাড়াই গ্লোবাল `mcpWorkingDir` ফেরত দিত। এই নকশা পুনরাবৃত্তি করা হয়নি।
- `tests/transport-helpers.js` — `wsMcp()` হেলপার: upgrade `GET /`, `{type:"mcp", id, tool, args}` পাঠায়, `{type:"mcp_result", id, content:[{text}]}` আশা করে; `tests/all-transports-check.js` চেক ১২ — `get_working_dir`-এর text খালি নয়।
- `tests/agent-transport-e2e.js` `callWs()` — `wss://localhost/ws`, `{type:"chat", ...}` পাঠায়, `response_done` আশা করে (`data.content`, `usage`, `verification`)।
- ফেজ U-র হ্যান্ডলার এই দুটো আকৃতিই মানে: mcp পথে `mcp_result`, chat পথে `response_done`। একই সকেটে দুই ক্লায়েন্টের দুই চুক্তি — wire format-ই চুক্তি, কোড নয়।

## নতুন মডিউল `transport/websocket.js`

নতুন মডিউল — আসলেই নতুন ফাংশনালিটি (কোড ছিলই না), তাই "no new modules" পুনর্গঠন-নিয়মের স্পষ্ট ব্যতিক্রম, কারণসহ। `transport/`-ই জায়গা — `transport/cdp-pipe.js`-এর মতো transport-স্তরের প্রোটোকল কোড এখানেই থাকে; `modules/` ফিচার মডিউলের জায়গা, wire প্রোটোকলের নয়।

**হ্যান্ডশেক** — `computeAcceptKey(key)` (SHA-1 + RFC 6455 GUID, `node:crypto`); `encodeFrame(opcode, payload)` (সার্ভার ফ্রেম: unmask, 126/127 length), `encodeTextFrame()`, `encodeCloseFrame(code, reason)`।

**ফ্রেম পার্সার** — `createFrameParser(onMessage, onClose)` (incremental, split-ফ্রেম ধরে): FIN/opcode/mask/length (১২৬/১২৭), fragmentation পুনর্জোড়া, ping → pong (০x8A, একই payload), pong উপেক্ষা, close echo। প্রোটোকল ভাঙলে কানেকশন বন্ধ: unmasked ক্লায়েন্ট ফ্রেম → ১০০২, binary → ১০০৩, invalid UTF-8 → ১০০৭, oversized → ১০০৯, reserved bits/অচেনা opcode/খণ্ডিত control/control >১২৫ বাইট/শুরু ছাড়া continuation/১-বাইট close body → ১০০২। **Max message ১ MiB** (`MAX_WS_MESSAGE_BYTES` — নাম দেওয়া কনস্ট্যান্ট); ঘোষিত length-এও fail-closed, জমা করা fragment-এও। WS শুধু TCP HTTP সার্ভারে — WS over UDS আউট অফ স্কোপ।

**আপগ্রেড** — `createWebSocketUpgradeHandler(deps)` (deps inject করে — wire protocol নেটওয়ার্ক ছাড়াই টেস্টযোগ্য)। পাথ `/` ও `/ws`। **অথ প্রথমে** — ফেজ M `state.auth.authenticate(req.headers)`; না থাকলে `401` + socket end, কখনো anonymous সেশন নয়। তারপর version 13, key, upgrade/connection হেডার যাচাই — না থাকলে ৪০০; অচেনা পাথ ৪০৪।

**Working dir পার-কানেকশন, কখনো গ্লোবাল নয়** (#১৩২-র শিক্ষা): upgrade query `?project=<slug>` → `resolveProjectDir`, না হলে অথ হওয়া ইউজারের সর্বশেষ registry সেশনের working_dir (ফেজ R `resolveContextCtx`-এর একই নিয়ম), না হলে null। `get_working_dir` শুধু basename ফেরত দেয়, absolute path কখনো নয়।

**মেসেজ প্রোটোকল** — JSON টেক্সট ফ্রেম, একটার পর একটা (promise queue — দুই চ্যাট স্ট্রিমের delta কখনো মেশে না):

| type | আচরণ |
|---|---|
| `mcp` | `{type:"mcp_result", id, content}` — `get_time`/`calculate` builtin (dispatcher + executor, ফেজ Q on/off স্টোর মানে → বন্ধ টুল `tool-disabled`); `get_working_dir` (basename, না থাকলে `no-working-dir`); বাইরের MCP টুল নাম/`fullName` ধরে (`state.mcp.callExternalTool`); বাকি সব `unknown-tool` — `read_file`/`write_file`/`terminal`/`exec`/`db_query`/`env_get` ওয়্যার হয়নি, fail-closed |
| `chat`/`question` | `delta` ফ্রেম + `{type:"response_done", data:{content}, agentId, model, verification}` — `runChatLoop` + `callModelStream` (SSE চ্যাটের একই রাউটিং/লুপ, ডুপ্লিকেট নয়); delta holdback-sanitized, শেষ উত্তর `sanitizeAnswer`, `saveAgentTurn`, `verifySingle` — ফ্রেমে alias মডেল, আসল নাম কখনো নয় |
| `ping` | `pong` |
| `auth` (in-band) | error `auth-at-upgrade-only` — অথ শুধু আপগ্রেডে, মেসেজে নয় |
| অচেনা type / খারাপ JSON | error ফ্রেম, কানেকশন খোলা থাকে |

**wsMcp হেলপার** (`tests/transport-helpers.js`) — ঐচ্ছিক ৪র্থ প্যারাম `extraHeaders` (backward-compatible) — key থাকা কলার `x-api-key` পাঠাতে পারে। Node 24-র global WebSocket ক্লায়েন্ট কাস্টম হেডার পাঠায় — probe-এ যাচাই করা হয়েছে।

## api.js-এ ওয়্যারিং

- `require("./transport/websocket")`; `main()`-এ `server.on("upgrade", ...)` (createServer()-এ নয় — createServer শুধু HTTP; main-ই সার্ভারের lifecycle); `resolveWsWorkingDir(user, slug)`, `executeWsMcpTool(workingDir, tool, args)`, `streamWsChat(msg, user, onDelta)`।
- `GET /`-এর endpoint লিস্টে `"WebSocket / and /ws (upgrade, auth required)"`।
- আপগ্রেড user-level (যেকোনো অথ হওয়া role), admin-only নয় — চ্যাট আর নিরাপদ টুল user-level, ফাইল-লেখা টুল এখানে ওয়্যারই হয়নি।
- `api.js` ২,০৮১ → ২,১৯০ লাইন।

## টেস্টে ধরা পড়া কোডের ভুল (৪টা)

1. **`deny()`-এ write + destroy race** — স্ট্যাটাস লাইন পৌঁছানোর আগেই সকেট মরত (write-র পর destroy করলে বাইট হারিয়ে যায়)। ঠিক: `socket.end(status-line)` — লিখে তারপর বন্ধ করে। (ইউনিট টেস্ট ধরেছে।)
2. **FakeSocket-এর `end()` ডেটা রেকর্ড করত না** — আসল সকেট `end(data)` লিখে তারপর বন্ধ করে; টেস্টের fake-ও তাই করতে হবে, নইলে টেস্ট মিথ্যা negative দেয়। (ইউনিট টেস্ট ধরেছে।)
3. **স্ট্যাটাস-লাইন চেক `indexOf(...) === 0`** — লাইন `"HTTP/1.1 401..."` দিয়ে শুরু হয়, কোড ৯ নম্বর অক্ষরে — `indexOf` ৯ ফেরত দেয়, ০ নয়। ঠিক: `startsWith("HTTP/1.1 401")`। (টেস্টের নিজের ভুল।)
4. **`rawFrames` নামের সংঘর্ষ** — একই ফাংশনে দুবার `const rawFrames` (SyntaxError); আর HTTP 101 হেডারের বাইট frame হিসেবে decode করা হচ্ছিল — হেডার বাদ দিয়ে decode করতে হয়। (টেস্টের নিজের ভুল — e2e ধরেছে।)

## টেস্ট

- নতুন `transport/test-websocket.js` — **৪৫/৪৫** (RFC accept key, frame round-trip 126/127, fragmentation, split frame, ping/pong/close, ১২টা protocol-violation কেস, upgrade deny 401/404/400 + fake socket-এ পুরো মেসেজ ফ্লো)।
- নতুন `tests/test-phase-u.js` — **৪৩/৪৩** (গেটওয়ে ৫১৪৫, ক্যানড প্রোভাইডার ৫১৪৬): অথ ছাড়া/ভুল key-তে upgrade → ৪০১, অচেনা পাথ → ৪০৪, version ছাড়া → ৪০০, admin + user key-তে open, anonymous কখনো open নয়; mcp `get_time`/`calculate`/`get_working_dir` (project → slug basename; dir নেই → `no-working-dir`; unknown/`read_file` → `unknown-tool`); chat ≥২ delta জোড়া লাগলে strip করা উত্তর, `response_done` (alias মডেল `code-arch`, verification অবজেক্ট, কোনো ফ্রেমে আসল নাম নেই); খালি মেসেজ → error; মেসেজ ping → pong; in-band auth reject; অচেনা type/খারাপ JSON → error, কানেকশন খোলা থাকে; raw RFC ping → pong frame; fragmented মেসেজ পুনর্জোড়া; unmasked ফ্রেম → close ১০০২; oversized header → close ১০০৯; admin-এ `calculate` বন্ধ/আবার চালু — WS-এও প্রযোজ্য (`tool-disabled`); `GET /`-এ WS লাইন; `/health` ok।
- মোট: **১,৬৬৫ টেস্ট, ০ fail** (৩৪টা ফাইল — test-app-root-check ৪/৪ সহ; পূর্ণ স্যুটের লগ `/tmp/phase-u-suite.log` — ৩৪টা OK, ০ FAIL)। ফেজ U-তে নতুন ৮৮ (৪৫ + ৪৩)। নামযুক্ত গণনা ১,৫২৯ + ফেজ B-র ৫টা স্যুটের ১৩৬ assert (সোর্স থেকে আবার গোনা — ধাপ ৫-এর ১৩৫ ছিল ১ কম; ১৩৬টাই আসল assertion কল, তাই ১৩৬-ই ঠিক)।
- লাইভ বুট ok (PORT ৫০৫০, fresh temp DATA_DIR, gemma4 endpoint — health ok, WS upgrade অথ ছাড়া ৪০১)। `CUSTOM_PROVIDER_1_KEY` সেট করা হয়নি। বুট লগ (একবারের admin key সহ) + temp DATA_DIR মুছে ফেলা হয়েছে। হিডেন চর ৪৯ (বেসলাইন — ফেজ U-র ফাইলে ০)। কোডে বাংলা ০।

## গ্যাপ চেক

- #৭১ → COVERED-NEW। COVERED-NEW ২৯ → ৩০, GAP ২১ → ২০ (P0: ০, P1: ২ → ১, P2: ১৯)। P1 বাকি ১টা: #১৩২ `POST /api/connect` (অথ ডিজাইন তৈরি, ভাইয়ার অনুমোদনের অপেক্ষায়)।
- পাজল নোট এখন ৭৮ টুকরো।

## ইচ্ছে করে করা হয়নি / বাকি

- **#১৩২ `POST /api/connect` — ডিজাইন সিদ্ধান্তের অপেক্ষায়।** ডিজাইন তৈরি (`document/DESIGN-CONNECT-AUTH.md` — অথ প্রতিটা অ্যাকশনে, সেশন ছাড়া অথ নয়, পার-সেশন working dir, file-only অ্যাকশন, সিক্রেট/absolute path/আসল নাম নয়)। ভাইয়া অনুমোদন দিলে তখন বানানো হবে।
- **WS over UDS — আউট অফ স্কোপ।** শুধু TCP HTTP সার্ভারে WS; UDS-তে WS লাগলে আলাদা ফেজ লাগবে।
- **`tests/all-transports-check.js`-এর চেক ১২ (ws) — অথ ছাড়া upgrade আশা করে; thin গেটওয়েতে এখন ৪০১ হবে।** চেকটা পুরনো স্ট্যাকের (Caddy/gRPC/bridge) জন্য; admin key ছাড়া ঠিক করা যাবে না — admin key একবারই ছাপা হয়, রেকর্ড করা হয় না, তাই অডিট `.env` থেকে আনতে পারে না। UNVERIFIED: অডিটকে dedicated key দেওয়া হবে কি না।
- `/api/input` পথে context pack ইনজেক্ট এখনো হয় না (ফেজ R-র follow-up)। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)। আসল DuckDuckGo-র বিরুদ্ধে লাইভ সার্চ প্রমাণ বাকি (UNVERIFIED)। #৯৪ session-log রুট (P2)।
- WS `chat`-এ মেসেজের `session_id` শুধু echo id — মেমরির key নয়; মেমরি `resolveContextCtx`-এর নিয়মে চলে (project/session)।
