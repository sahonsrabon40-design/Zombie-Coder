# ফেজ AJ — GET /api/locks (#৯৬)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #৯৬ `GET /api/locks` → COVERED-NEW (COVERED-NEW ৪৪ → ৪৫, GAP ৫ → ৪, DROPPED ১; যোগফল ৪৫+৩৭+২৭+১৮+৪+১ = ১৩২)
- টেস্ট: ইউনিট ৬ নতুন + e2e ৬২/৬২; ফুল স্যুট ২,৮৯৮ assert, ০ fail (৬১টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AJ_OK`
- লগ: `~/workspace/your_files/phase-aj-test-log.txt` (পুরো স্যুট — SUM ২,৭৬২ + ১৩৬ static = ২,৮৯৮, ০ fail) + `~/workspace/your_files/phase-aj-boot-log.txt` (`LIVE_BOOT_AJ_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AJ-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ৩,০৯২ → ৩,২০৩ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/locks` ছিল (`zombiebd-copy/api.js:13824` —
"Lock Log viewer — JSON format debug memory")। তিনটে আকৃতি:

- `/api/locks` — সব এন্ট্রি পড়ে (`readLockLogs()`), `latest` শেষ
  ৫০টা উল্টো ক্রমে + `getLockStats()` পুরোটা + `details` হিন্ট
  ("Use /api/locks/YYYY-MM-DD for specific date, /api/locks/stats
  for summary");
- `/api/locks/stats` — `getLockStats()` হুবহু (total, by_status,
  by_agent, by_operation, latest শেষ ১০টা, summary, agent_health,
  trends today/yesterday);
- `/api/locks/YYYY-MM-DD` — `{date, locks, count}` (ওই দিনের ফাইল
  থেকে; `readLockLogs(dateStr)` দুবার ডাকা হতো — একবার locks, আরেকবার
  count-এর জন্য)।

**অথ ছিল না।** পুরনো রুটে কোনো `adminRouteAuthorized` চেক ছিল না —
যে কেউ লক লগ পড়তে পারত। আর `readLockLogs(dateStr)` তারিখ যাচাই
করত না — `path.join(LOCK_DIR, dateStr + ".json")` সরাসরি বসাত,
তাই crafted তারিখে dir escape সম্ভব ছিল। এন্ট্রির `model` আসল নাম
হুবহু ফিরত, `details`/`error`/`input_preview` কোনো ফিল্টার ছাড়াই
ফিরত।

**ইচ্ছে করে কপি করা হয়নি:**

1. **anonymous নয় — admin-only।** পুরনো রুট অথ ছাড়াই চলত; thin
   গেটওয়েতে সেটা ফেরানো হয়নি। লক এন্ট্রিতে session id আর input
   preview থাকে — fail-closed সিদ্ধান্তে `requireAdmin()` (ফেজ
   AG/AH/AI-র রুটগুলোর মতোই)। হ্যান্ডলারের গেট আগেই চাবি ছাড়া
   ৪০১ দেয়; non-admin ইউজার ৪০৩ (`admin-role-required`)।
2. **তারিখ কঠোরভাবে যাচাই।** রুটে `YYYY-MM-DD` + আসল ক্যালেন্ডার
   তারিখ (২০২৬-০২-৩০, ২০২৬-১৩-৯৯, `..%2F..` সব ৪০০
   `invalid-date`) — ফেজ AC-র মডিউল নিজেও `DATE_RE` ছাড়া ফাইল
   ছোঁয় না। ফাইল নেই এমন বৈধ তারিখে খালি তালিকা, এরর নয়।
3. **আসল মডেল নাম কোথাও ফেরে না।** পুরনো রুট `model` হুবহু ফিরত।
   নতুন রুট প্রতিটা এন্ট্রির model `modelAlias()` দিয়ে alias-এ
   বদলায়, alias না থাকলে ফিল্ডটাই বাদ দেয় (stripAgent-এর
   fail-closed নিয়ম) — আর free-text ফিল্ড (`error`,
   `input_preview`, string detail value) আর stats-এর ভেতরের error
   স্ট্রিংও `stripRealNames()` দিয়ে মাস্ক করা হয়। `provider`
   থাকে — ওটা রাউটিং id, অ্যাডমিন রুটগুলো এমনিতেই দেখায়।
4. **details পড়ার সময়ও ফিল্টার।** ফেজ AC লেখার সময় সিক্রেট-কি
   ফিল্টার দিয়েছিল; কিন্তু ফিল্টারের আগের দিনের ফাইল (বা হাতে
   লেখা ফাইল) এখনো সিক্রেট ধরে থাকতে পারে। তাই রুট প্রতিটা
   এন্ট্রি ফেরতের আগে `sanitizeEntry()` দিয়ে আবার ফিল্টার করে —
   লেখকের ফিল্টারকে বিশ্বাস নয়, পাঠকের ফিল্টারই শেষ সীমানা।

## কী বানানো হয়েছে

**রিড-টাইম ফিল্টার — `modules/locks/locks.js`:** নতুন export
`sanitizeEntry(entry)` — এন্ট্রির কপি ফেরত দেয়, `details`-এ লেখার
সময়ের একই সিক্রেট-কি ফিল্টার (`cleanDetails`) আবার প্রয়োগ করে।
মডিউলের ভেতরে `cleanDetails` একটাই জায়গা — রুটে রেগেক্সের
ডুপ্লিকেট নেই। অ-অবজেক্ট input-এ `{}` ফেরে।

**সীমা SSOT — `lib/env.js` + `lib/size-budget.js`:** পুরনো রুটের
স্থির ৫০ এখন নাম-দেওয়া সীমা — `LOCK_LOG_LIMIT: "50"` (base রুটের
latest রো, আর `?limit=`-এর সর্বোচ্চও এটাই)। `size-budget.js`-এর
`KEYS`-এ যোগ — `sizeLimit()` পড়ে। আর একটা সচেতন পার্থক্য:
`SESSION_LOG_LIMIT` কোনো validation তালিকায় নেই, কিন্তু
`LOCK_LOG_LIMIT` `LOCK_KEYS`-এ ঢুকেছে — লক knob-গুলো
`lib/env.js`-এ positive-integer হিসেবে validate হয়, তাই নতুন লক
সীমাও সেই তালিকাতেই থাকে। `.env.example`-এ এক লাইন। `api.js`-এ
কোনো সংখ্যা-লিটারেল নেই।

**রুট — thin `api.js`** (`GET /api/admin/session-log`-এর ঠিক পরে):

- **তিন আকৃতি, পুরনো নামেই।** `/api/locks` (base), `/api/locks/stats`,
  `/api/locks/<date>` — `url.pathname` দিয়ে শাখা (exact `/api/locks`
  বা `/api/locks/` প্রিফিক্স; `/api/locksfoo` মেলে না)। পুরনো
  `details` হিন্ট স্ট্রিং base উত্তরে হুবহু আছে।
- **fail-closed।** বুট ছাড়া lock log না থাকলে ৫০৩
  (`lock-log-unavailable`) — বানানো লগ কখনো নয়। এন্ট্রি আসে
  বিদ্যমান মডিউল থেকে (`readLockLogs`/`getLockStats`) — রুটে
  কপি নেই, ফাইল-পড়া নেই।
- **`?limit=` শুধু base রুটে।** পুরনো রুটে query param ছিল না
  (স্থির ৫০) — নতুন রুটে ঐচ্ছিক `?limit=`, ডিফল্ট = সর্বোচ্চ =
  SSOT ৫০। অ-সংখ্যা (`abc`, `1.5`, `-1`), ০, বা ৫০-র বেশি হলে
  ৪০০ (`invalid-limit`) — নীরবে কেটে দেওয়া নয়। date/stats রুটে
  limit নেই (পুরনো রুটেও ছিল না; date রুট ওই দিনের সব এন্ট্রি
  দেয় — মডিউলের ২০০০/দিন ক্যাপই সীমা)।
- **উত্তর:** base `{ok, generated_at, limit, total, latest, stats,
  details}`; stats `{ok, generated_at, stats}`; date `{ok,
  generated_at, date, locks, count}`। `stats.latest`-ও একই
  `maskEntry` দিয়ে মাস্ক করা হয়।
- `GET /` রুটের তালিকায় `"GET /api/locks (admin only)"` যোগ।
  `integrate` ধাপের মন্তব্য ঠিক করা হয়েছে ("gap #96 stays open"
  আর নয়)।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `modules/locks/test-locks.js` (৭৮ → ৮৪, +৬):**
`sanitizeEntry` সিক্রেট-কি বাদ দেয় (`api_key`/`password` গায়েব,
`note`/`n` থাকে), input mutate করে না, অ-অবজেক্টে `{}` ফেরে,
details না থাকলে খালি `{}`।

**e2e — `tests/test-phase-aj.js` (৬২/৬২, PORT ৫০৫০, fresh
DATA_DIR, ক্যানড প্রোভাইডার, `LOCK_DIR` আলাদা temp dir):** খালি
অবস্থায় ২০০ — total ০, latest খালি, stats.total ০, limit ৫০,
`details` হিন্টে `/api/locks/stats` আছে; চাবি ছাড়া ৪০১, ভুল চাবি
৪০১, non-admin ৪০৩ (reason `admin-role-required`) — base, stats
আর date তিন শাখাতেই; `?limit=`-এ ০/`abc`/৫১/`-1`/`1.5` — পাঁচটাই
৪০০ `invalid-limit`; তারিখে ২০২৬-১৩-৯৯/২০২৬-০২-৩০/`abc`/
২০২৬-২-৩/`..%2F..`/`2026-01-01.json` — ছয়টাই ৪০০
`invalid-date`; মডিউল দিয়ে লেখা success + failure এন্ট্রি base
রুটে ফেরে (total ৪, latest নতুনতম আগে) — failure-র model alias
`code-arch`, error স্ট্রিংও alias-এ, detail-এ লেখা আসল নামও
alias-এ, success-র `api_key` detail লেখার সময়ই বাদ; হাতে লেখা
দিনের ফাইলের এন্ট্রি (password detail + আসল model নাম) পড়ার
সময়ের ফিল্টারে পরিষ্কার হয়ে ফেরে; পুরনো pending এন্ট্রি stats-এ
stale হিসেবে রিপোর্ট হয় (count ১, lock_id মেলে); `?limit=1`-এ
একটাই latest এন্ট্রি, total অপরিবর্তিত; date রুটে আজকের ৩ এন্ট্রি,
ফাইল নেই এমন দিনে count ০; stats রুটে total ৪, stale ১; body-তে
আসল মডেল নাম নেই, লেখার সময়ের সিক্রেট নেই, হাতে-লেখা ফাইলের
সিক্রেট নেই, TMP/DATA_DIR/LOCK_DIR পাথ নেই, loopback IP নেই —
তিন শাখার body-তেই; `GET /`-এ রুট তালিকাভুক্ত।

**টেস্টে ধরা পড়া আসল ভুল ১টা:** প্রথম রানে ৫৭/৬০ — তিনটা
"আসল মডেল নাম নেই" চেক ফেল। `model` ফিল্ড alias হচ্ছিল, কিন্তু
এন্ট্রির `error` ফিল্ডে ("provider failed for \<আসল নাম\>")
আসল নাম হুবহু থেকে যাচ্ছিল। ঠিক করা হয়েছে: `maskEntry` এখন
`error`, `input_preview` আর string detail value-তেও
`stripRealNames()` চালায়, আর stats-এর error স্ট্রিংও একই
`realToAliasMap()` দিয়ে মাস্ক হয় — তারপর ৬২/৬২। শিক্ষা:
মাস্কিং একটা ফিল্ডের নয়, উত্তরের সব free-text-এর।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৬১টা ফাইল, SUM ২,৭৬২ +
৫টা counter-ছাড়া ফাইলের ১৩৬ static = **২,৮৯৮ assert, ০ fail**
(আগের ২,৮৩০ + ইউনিট ৬ + e2e ৬২)।

**লাইভ বুট:** health ২০০, চাবি ছাড়া `/api/locks` ৪০১,
অ্যাডমিনে ২০০ (total ০, limit ৫০), `/api/locks/stats` ২০০ —
`LIVE_BOOT_AJ_OK`।

## করা হয়নি / UNVERIFIED

- **UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা** (২০২৬-১২-০৫ থেকে) — এই
  ফেজ সিদ্ধান্ত নেয়নি।
- **আসল ব্রাউজার চেক হয়নি** — রুট curl/fetch দিয়ে যাচাই হয়েছে,
  ব্রাউজার/প্যানেল থেকে নয় (UNVERIFIED)।
- **৫০৩ শাখা (`lock-log-unavailable`) e2e-তে প্রমাণ হয়নি** —
  lock log বুটে সবসময় থাকে, তাই শাখাটা কোডে আছে কিন্তু লাইভে
  পৌঁছানো যায়নি (UNVERIFIED)।
- **পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো যায়নি**
  — ওটা `ADMIN_TOKEN` env + লাইভ Ollama চায়। এটা স্যুটের ফাইল নয়
  (নাম `test-*.js` নয়), তাই ফুল স্যুটে গোনা হয় না।
- **`/api/admin/stats` এখনো raw `request_log` ফেরত দেয়** (ফেজ Q-র
  `getUsageStats()` — `recentRequests`-এ আসল মডেল নাম সহ) — এই
  ফেজের রুট সেটা বদলায়নি, শুধু নতুন রুটে কঠোর alias-নিয়ম মেনেছে।
- পরের ধাপ: #১০৪ `GET /api/sessions/search` (ফেজ AK)।
