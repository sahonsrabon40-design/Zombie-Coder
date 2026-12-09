# ফেজ AI — GET /api/admin/session-log (#৯৪)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #৯৪ `GET /api/admin/session-log` → COVERED-NEW (COVERED-NEW ৪৩ → ৪৪, GAP ৬ → ৫, DROPPED ১; যোগফল ৪৪+৩৭+২৭+১৮+৫+১ = ১৩২)
- টেস্ট: ইউনিট ১৯ নতুন + e2e ৩৬/৩৬; ফুল স্যুট ২,৮৩০ assert, ০ fail (৬০টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AI_OK`
- লগ: `~/workspace/your_files/phase-ai-test-log.txt` (পুরো স্যুট — SUM ২,৬৯৪ + ১৩৬ static = ২,৮৩০, ০ fail) + `~/workspace/your_files/phase-ai-boot-log.txt` (`LIVE_BOOT_AI_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AI-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ৩,০২১ → ৩,০৯২ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/admin/session-log` ছিল (`zombiebd-copy/api.js:13716` —
"SQLite session/request history")। অ্যাডমিন-গেটেড ছিল
(`adminRouteAuthorized` — চাবি ছাড়া ৪০১)। উত্তর দিত:

- `sessions` — `session_log` থেকে `ORDER BY last_seen DESC LIMIT 100`
  (পুরনো টেবিল: id, editor, agent, model, provider, status, requests,
  created_at, last_seen, user_agent — প্রতি সেশনে এক রো, `recordSessionTouch`
  প্রতিটা টাচে `requests + 1` আর `last_seen` আপডেট করত);
- `recent` — `request_log` থেকে `ORDER BY id DESC LIMIT 50`;
- `active` — লাইভ সেশন সংখ্যা (`cleanExpired().length`);
- `agent_calls` — `agent_stats`-এর `SUM(calls)` (রিস্টার্ট পেরিয়ে বাঁচে)।

Sessions পেজ এই রুট পড়ত।

**ইচ্ছে করে কপি করা হয়নি:** পুরনো `session_log` টেবিলের আকৃতিটাই আর
নেই — আমাদের টেবিল (ফেজ Q) শুধু `id, at, user_id, route` রাখে
(`recordSessionTouch(userId, route)` — chat/mission/ws-chat কলে)।
তাই নতুন উত্তরে নেই:

1. **`user_agent` নেই।** পুরনো টেবিল প্রতি সেশনে user agent
   জমাত; আমাদের টেবিলে ওই কলামই নেই — জমা না হলে ফেরানোর প্রশ্নই
   ওঠে না। stripSession-এর নিয়মও একই (IP/metadata বেরোয় না)।
2. **সেশন-রোতে `model`/`provider` নেই।** পুরনো টেবিলে ছিল; আমাদের
   টেবিলে নেই — সেশন-লগ শুধু কে, কখন, কোন রুট, সেটুকুই।
3. **`recent` রো-র `model` আসল নাম নয়, alias।** `request_log`-এ
   আসল মডেল নাম জমে (ফেজ Q-র `recordModelCall`) — পুরনো রুট সেটা
   হুবহু ফেরত দিত। নতুন রুট প্রতিটা রো-র model `modelAlias()` দিয়ে
   alias-এ বদলায়, আর alias না থাকলে ফিল্ডটাই বাদ দেয় (stripAgent-এর
   fail-closed নিয়ম)। `provider` থাকে — ওটা রাউটিং id, আর
   `/api/admin/stats` আর `/api/admin/providers` অ্যাডমিনকে ওটা
   এমনিতেই দেখায়।

## কী বানানো হয়েছে

**রিডার — `modules/usage-tracking/usage-tracking.js`:** তিনটা নতুন
ফাংশন (`createUsageTracker`-এর ভেতরে, টেবিল-লজিকের একটাই জায়গা —
রুটে raw SQL নেই, বানানো রো নেই):

- `listSessionLog(limit)` — `SELECT id, at, user_id, route FROM
  session_log ORDER BY id DESC LIMIT ?` (নতুনতম আগে);
- `listRecentRequests(limit)` — `request_log` থেকে একই ক্রমে
  (মাস্কিং রুটে, ট্র্যাকারে নয় — ট্র্যাকার raw জমা দেয়, রুট
  পাবলিক আকৃতি বানায়);
- `countAgentCalls()` — `SELECT COALESCE(SUM(calls), 0) FROM
  agent_stats` (খালি থাকলে ০, `null` নয়)।
- খারাপ limit (০, ঋণাত্মক, ভগ্নাংশ, স্ট্রিং) throw করে
  (`"invalid limit"`) — নীরবে clamp নয়; রুট আগেই ৪০০ দেয়, তাই
  throw মানে caller-এর ভুল।

**সীমা SSOT — `lib/env.js` + `lib/size-budget.js`:** পুরনো রুটের
স্থির ১০০/৫০ এখন নাম-দেওয়া সীমা — `SESSION_LOG_LIMIT: "100"`
(সেশন রো, আর `?limit=`-এর সর্বোচ্চও এটাই) আর
`SESSION_LOG_RECENT_LIMIT: "50"` (recent রো)। `size-budget.js`-এর
`KEYS`-এ দুটোই যোগ — `sizeLimit()` পড়ে (env মান থাকলে সেটা, নইলে
DEFAULTS; `MAX_HISTORY`-এর মতোই গণনা-সীমা, বাইট নয়)। `.env.example`-এ
দুটো লাইন। `api.js`-এ কোনো সংখ্যা-লিটারেল নেই।

**রুট — thin `api.js`** (`GET /api/pusher-config`-এর ঠিক পরে):

- **admin-only।** পুরনো রুট শুধু অ্যাডমিন প্যানেল পড়ত, কখনো
  anonymous নয় — thin গেটওয়েতে তার সমতুল্য `requireAdmin()`
  (ফেজ AG/AH-র রুটগুলোর মতোই)। হ্যান্ডলারের গেট আগেই চাবি ছাড়া
  ৪০১ দেয়; non-admin ইউজার ৪০৩ (`admin-role-required`)।
- **fail-closed।** বুট ছাড়া usage tracker না থাকলে ৫০৩
  (`usage-unavailable`) — বানানো লগ কখনো নয়।
- **`?limit=`।** পুরনো রুটে query param ছিল না (স্থির ১০০) — নতুন
  রুটে ঐচ্ছিক `?limit=` আছে, ডিফল্ট = সর্বোচ্চ = SSOT ১০০।
  অ-সংখ্যা (`abc`, `1.5`, `-1`), ০, বা ১০০-র বেশি হলে ৪০০
  (`invalid-limit`) — নীরবে কেটে দেওয়া নয়। উত্তরে `limit` ফিল্ডে
  প্রয়োগ হওয়া সীমা ফেরত যায়।
- **উত্তর:** `{ok, generated_at, limit, sessions, recent, active,
  agent_calls}` — `sessions` ট্র্যাকারের `listSessionLog(limit)`,
  `recent` ট্র্যাকারের `listRecentRequests(50)` (model alias-সহ),
  `active` লাইভ সেশন রেজিস্ট্রির গোনা সংখ্যা
  (`state.sessions.readSessions().length` — পড়া না গেলে `null`,
  বানানো ০ নয়), `agent_calls` ট্র্যাকারের `countAgentCalls()`।
- `GET /` রুটের তালিকায় `"GET /api/admin/session-log (admin only)"` যোগ।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `modules/usage-tracking/test-usage-tracking.js` (৪৭ → ৬৬,
+১৯):** নতুন তিন ফাংশন export-এ আছে; খালি ট্র্যাকারে `countAgentCalls()`
০ আর দুটো লিস্ট খালি; ৩টা টাচ + ২টা রিকোয়েস্ট লগে `listSessionLog`
৪ রো (আগের ১টা + নতুন ৩টা) নতুনতম আগে, limit ২/১ মানে, রো-তে শুধু
নিজের ৪ কলাম (`at,id,route,user_id` — IP/user_agent নেই);
`listRecentRequests` ৩ রো নতুনতম আগে, limit ১ মানে; খারাপ limit
(০, -১, ১.৫, `"3"`) throw করে; `countAgentCalls()` agent_stats-এর
যোগফল (২)। টেস্ট লেখার সময় গোনার ভুল ধরা পড়েছে: প্রথম সংস্করণে
`listSessionLog` ৩ রো ধরা হয়েছিল, অথচ ফাইলের আগের অংশেই একটা টাচ
জমে — মোট ৪; একইভাবে recent ৩, ২ নয়।

**e2e — `tests/test-phase-ai.js` (৩৬/৩৬, PORT ৫০৫০, fresh DATA_DIR,
ক্যানড প্রোভাইডার):** খালি অবস্থায় ২০০ — sessions/recent খালি,
agent_calls ০, limit ১০০, active সংখ্যা; চাবি ছাড়া ৪০১, ভুল চাবি
৪০১, non-admin ৪০৩ (reason `admin-role-required`); `?limit=`-এ
০/`abc`/১০১/`-1`/`1.5` — পাঁচটাই ৪০০ `invalid-limit`; একটা চ্যাট
কলে (উত্তরে আসল নাম alias-এ বদলে যায়) session_log-এ রো জমে —
newest রো route `chat`, user_id কলারেরই, রো-তে শুধু ৪ কলাম; recent
রো-র model alias `code-arch`; agent_calls ≥ ১; active লাইভ
রেজিস্ট্রির গোনার সাথে হুবহু মিল; `?limit=1`-এ একটাই সেশন রো;
body-তে আসল মডেল নাম নেই, TMP/DATA_DIR পাথ নেই, `user_agent`
টেক্সট নেই; `GET /`-এ রুট তালিকাভুক্ত।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৬০টা ফাইল, SUM ২,৬৯৪ +
৫টা counter-ছাড়া ফাইলের ১৩৬ static = **২,৮৩০ assert, ০ fail**
(আগের ২,৭৭৫ + ইউনিট ১৯ + e2e ৩৬)।

**লাইভ বুট — `tools/live-boot-check-ai.js`:** health ২০০, usage
tracker বুটে ওয়্যার (session rows ০, agent calls ০), চাবি ছাড়া
৪০১, non-admin ৪০৩, অ্যাডমিনে ২০০ (limit ১০০, sessions/recent
খালি, agent_calls ০, কোনো পাথ/মডেল-নাম লিক নেই) —
`LIVE_BOOT_AI_OK`।

## করা হয়নি / UNVERIFIED

- **UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা** (২০২৬-১২-০৫ থেকে) — এই
  ফেজ সিদ্ধান্ত নেয়নি।
- **আসল ব্রাউজার চেক হয়নি** — রুট curl/fetch দিয়ে যাচাই হয়েছে,
  ব্রাউজার/প্যানেল থেকে নয় (UNVERIFIED)।
- **পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো যায়নি**
  — ওটা `ADMIN_TOKEN` env + লাইভ Ollama চায় (`FAIL ADMIN_TOKEN is
  not set`)। ওই চেকের ধাপ ২-এ `#৯৪` প্যানেল রুট হিসেবে তালিকায় আছে —
  এখন রুট আছে বলে অ্যাডমিন টোকেনে ২০০ দেবে, কিন্তু এই পরিবেশে প্রমাণ
  হয়নি (UNVERIFIED)। এটা স্যুটের ফাইল নয় (নাম `test-*.js` নয়), তাই
  ফুল স্যুটে গোনা হয় না।
- **`/api/admin/stats` এখনো raw `request_log` ফেরত দেয়** (ফেজ Q-র
  `getUsageStats()` — `recentRequests`-এ আসল মডেল নাম সহ) — এই ফেজের
  রুট সেটা বদলায়নি, শুধু নতুন রুটে alias-নিয়ম মেনেছে। stats রুটের
  masking-সীমানা ফেজ Y ডকের অ্যাডমিন-ব্যতিক্রম অনুযায়ী (অ্যাডমিন
  রেসপন্সে upstream id চলতে পারে) — এই ফেজ সিদ্ধান্ত নেয়নি, তবে
  নতুন রুটে কঠোর নিয়ম (alias ছাড়া ফিল্ড বাদ) রাখা হয়েছে।
- **সেশন সার্চ নেই** — এই রুট শুধু নতুনতম-আগে তালিকা দেয়, user/route
  দিয়ে খোঁজা যায় না; সেটা আলাদা গ্যাপ #১০৪ (`GET /api/sessions/search`)।
- পরের ধাপ: #৯৬ `GET /api/locks` (ফেজ AJ)।
