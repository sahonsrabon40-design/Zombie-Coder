# ফেজ AK — GET /api/sessions/search (#১০৪)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #১০৪ `GET /api/sessions/search` → COVERED-NEW (COVERED-NEW ৪৫ → ৪৬, GAP ৪ → ৩, DROPPED ১; যোগফল ৪৬+৩৭+২৭+১৮+৩+১ = ১৩২)
- টেস্ট: ইউনিট ২৭/২৭ নতুন + e2e ৫৭/৫৭; ফুল স্যুট ২,৯৮২ assert, ০ fail (৬৩টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AK_OK`
- লগ: `~/workspace/your_files/phase-ak-test-log.txt` (পুরো স্যুট — SUM ২,৮৪৬ + ১৩৬ static = ২,৯৮২, ০ fail) + `~/workspace/your_files/phase-ak-boot-log.txt` (`LIVE_BOOT_AK_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AK-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ৩,২০৩ → ৩,২৭৪ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/sessions/search?q=keyword` ছিল
(`zombiebd-copy/api.js:16792` — "Search session archives")।
`q` প্যারামিটার নিয়ে `searchSessions(undefined, query)` ডাকত —
`searchSessions` (`api.js:3966`) প্রথমে প্রজেক্ট-মেমরি স্টোরের
`store.search()` চালাত (আর্কাইভ করা সেশন টেক্সটে কিওয়ার্ড),
আর স্টোর না থাকলে `agents/sessions/_index.json` পড়ে ইনডেক্সের
কি-তে সাবস্ট্রিং মেলাত (খালি কিওয়ার্ড সব কি-তে মেলে — সব সেশন
ফিরত)। উত্তর `{ok, query, results, count}`।

**অথ ছিল না।** পুরনো রুটে কোনো `adminRouteAuthorized` বা
`authFromRequest` চেক ছিল না — যে কেউ আর্কাইভ সার্চ করতে পারত।
আর পুরনো `/{id}` রুটে একটা সতর্ক মন্তব্য ছিল
(`api.js:14452` — "/api/sessions/search has its own handler
below; without this guard...") — `/api/sessions/search`-কে
`/{id}`-এর হাত থেকে বাঁচাতে আলাদা গার্ড লাগে, নইলে "search"
একটা সেশন id হিসেবে ধরা পড়ে।

**ইচ্ছে করে কপি করা হয়নি:**

1. **anonymous নয় — চাবি লাগে, আর স্কোপ per-user।** পুরনো রুট
   অথ ছাড়াই চলত; thin গেটওয়েতে সেটা ফেরানো হয়নি। হ্যান্ডলারের
   গেট আগেই চাবি ছাড়া ৪০১ দেয়। তারপর স্কোপ: non-admin কলার
   শুধু নিজের সেশন দেখে (`client_id === user.id` — ফেজ V
   `/api/connect`-এর একই মিল), অ্যাডমিন সব দেখে। পুরনো রুট
   admin-only-ও ছিল না, তাই "admin-only রাখা" প্রশ্নই ওঠে না —
   সিদ্ধান্তটা গ্যাপ রো আর টাস্কের নিয়ম অনুযায়ী: নিজেরটা নিজে,
   সবটা শুধু অ্যাডমিন। ইউজারের খোঁজ ৪০৩ নয় — ২০০, কিন্তু শুধু
   নিজের সেশন (AG/AH/AI/AJ-র admin-only রুটগুলোর থেকে এটাই
   পার্থক্য)।
2. **আর্কাইভ/ইনডেক্স নয় — লাইভ রেজিস্ট্রি।** পুরনো সার্চ
   প্রজেক্ট-মেমরি স্টোরের আর্কাইভ আর `_index.json` পড়ত — thin
   গেটওয়েতে ওই আর্কাইভ নেই, আর নতুন করে বানানো হয়নি। সার্চ
   চলে `state.sessions.readSessions()`-এর ওপর — একটাই স্টোর,
   রুটে কোনো কপি নেই, কোনো দ্বিতীয় ইনডেক্স নেই। ফলে মেসেজের
   ভেতরের টেক্সটে সার্চ হয় না — রেজিস্ট্রিতে মেসেজ টেক্সট
   থাকেই না, শুধু গোনা (`messages` সংখ্যা) থাকে। এটা সীমা,
   ঘাটতি নয়: পুরনো আর্কাইভ-সার্চের সমতুল্য ডেটা thin-এ নেই।
3. **ম্যাচ শুধু stripped আকৃতিতে।** পুরনো সার্চ আর্কাইভের
   কাঁচা টেক্সট মেলাত। নতুন ম্যাচ `stripSession()`-এর আকৃতির
   ওপর চলে — id, conversation_id, client_id, editor, status,
   provider, model — IP আর metadata ম্যাচের সামনেই আসে না।
   `agent` ফিল্টার নেই: পুরনো রুটে ছিল না, আর agent_id
   সার্ভার-সাইড metadata-তে থাকে, যা কখনো বাইরে যায় না।
4. **আসল মডেল নামে সার্চ হয় না।** রুট ম্যাচের আগেই model
   ফিল্ড alias-এ বদলায় (`modelAlias()`; alias না থাকলে ফিল্ড
   বাদ — stripAgent-এর fail-closed নিয়ম)। তাই `q`-তে আসল নাম
   লিখলে কিছুই মেলে না — ইচ্ছাকৃত। খালি `q` সব মেলে, পুরনো
   খালি কিওয়ার্ডের মতোই।
5. **আনবাউন্ডেড নয় — `?limit=` SSOT ৫০।** পুরনো রুটের কোনো
   সীমা ছিল না। নতুন রুটে ডিফল্ট = সর্বোচ্চ = SSOT
   `SESSION_SEARCH_LIMIT` (৫০); খারাপ input ৪০০
   (`invalid-limit`)। `q` ২০০ অক্ষরের বেশি হলে ৪০০
   (`invalid-query`) — নীরবে কাটা হয় না।

## কী বানানো হয়েছে

**ম্যাচার — `modules/session-search/session-search.js` (নতুন):**
pure ফাংশন, কোনো I/O নেই — `matchSession(session, query)`
(case-insensitive substring, খালি query সব মেলে, non-string
query বা non-object সেশন কখনো মেলে না) + `searchSessions(list,
query)` (রেজিস্ট্রির ক্রমেই ফেরে, non-array-তে খালি তালিকা) +
`MAX_QUERY_LENGTH` (২০০ — রুট এই একটাই ধ্রুবক পড়ে, api.js-এ
কোনো সংখ্যা-লিটারেল নেই)। সার্চ-যোগ্য ফিল্ডের তালিকা
`SEARCHABLE_FIELDS` — একটাই জায়গা।

**সীমা SSOT — `lib/env.js` + `lib/size-budget.js`:**
`SESSION_SEARCH_LIMIT: "50"` (DEFAULTS + KEYS + `.env.example`
— এক লাইন)। `sizeLimit()` পড়ে।

**রুট — thin `api.js`** (`GET /api/sessions`-এর ঠিক পরে,
`/{id}` রেগেক্সের ঠিক আগে — পুরনো গার্ড-মন্তব্যের কারণেই এই
ক্রম; নইলে "search" id হিসেবে ধরা পড়ত):

- **স্কোপ আগে, ম্যাচ পরে।** `readSessions()` থেকে
  `client_id === user.id` (non-admin) বা সব (admin) ছেঁকে,
  তারপর `stripSession()` + model alias-মাস্ক, তারপর
  `searchSessions()`। অন্যের সেশন স্কোপেই বাদ পড়ে — কিওয়ার্ড
  দিয়ে খুঁজলেও মেলে না (e2e-তে প্রমাণিত)।
- **উত্তর পুরনো আকৃতি + দুটো যোগ:** `{ok, query, results,
  count, total, limit}` — `count` ফেরতের সংখ্যা, `total`
  limit-এর আগের মোট মিল; পুরনো চার ফিল্ড (`ok/query/results/
  count`) হুবহু আছে।
- **`GET /`-এ রুট তালিকাভুক্ত** (`GET /api/sessions/search?
  q=<keyword>`)।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `modules/session-search/test-session-search.js`
(২৭/২৭, নতুন):** খালি query মেলে, non-string query/
non-object সেশন মেলে না, id/editor/client_id/status/provider/
model alias-এ সাবস্ট্রিং মেলে, case-insensitive + trim,
অ-স্ট্রিং ফিল্ড (messages সংখ্যা) এড়ানো হয়, metadata/IP
সার্চ-যোগ্য নয়, ক্রম অপরিবর্তিত, non-array-তে খালি, input
mutate হয় না।

**e2e — `tests/test-phase-ak.js` (৫৭/৫৭, PORT ৫০৫০, fresh
DATA_DIR, ক্যানড প্রোভাইডার):** খালি অবস্থায় ২০০ — total ০,
limit ৫০; চাবি ছাড়া ৪০১, ভুল চাবি ৪০১; আসল রেজিস্ট্রি দিয়ে ৪
সেশন (ইউজারের ২, অ্যাডমিনের ১, অন্য ক্লায়েন্টের ১ — customId
দিয়ে reuse এড়ানো); অ্যাডমিনের total ৪, অন্য ক্লায়েন্টের
সেশনও মেলে; ইউজারের total ২ — শুধু নিজের, অ্যাডমিন/অন্যের
সেশন নেই; `q=ak-vscode` নিজের ১টা মেলে, `AK-VSCODE`-ও মেলে,
`q=beta` id-তে মেলে, `q=active` status-এ ২টা মেলে, অচেনা
কিওয়ার্ডে খালি (২০০); `q=ak-other` ইউজারের জন্য ০, অ্যাডমিনের
জন্য ১; `q=code-arch` alias-এ মেলে, আসল নামে ০; `?limit=`-এ
০/`abc`/৫১/`-1`/`1.5` — পাঁচটাই ৪০০ `invalid-limit`;
`limit=1`-এ ১টা ফলাফল, total অপরিবর্তিত; ২০১ অক্ষরের `q` ৪০০
`invalid-query`, ২০০ অক্ষরের `q` ২০০; আসল নামের সেশনের model
`code-arch`, alias-হীন মডেলের ফিল্ডটাই নেই; body-তে আসল মডেল
নাম নেই, alias-হীন নাম নেই, সেশন IP নেই, metadata working_dir
আর user_agent নেই, TMP/DATA_DIR পাথ নেই, loopback IP নেই;
`GET /`-এ রুট তালিকাভুক্ত; `/api/sessions/{id}` আগের মতো
চলে, আর `/api/sessions/search` `{id}` রুটে গিলে যায় না।

**টেস্টে ধরা পড়া আসল ভুল ০টা:** প্রথম রানেই ৫৭/৫৭।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৬৩টা ফাইল, SUM ২,৮৪৬ +
৫টা counter-ছাড়া ফাইলের ১৩৬ static = **২,৯৮২ assert, ০ fail**
(আগের ২,৮৯৮ + ইউনিট ২৭ + e2e ৫৭)।

**লাইভ বুট:** health ২০০ (servedModels ২, agents ৯), চাবি
ছাড়া `/api/sessions/search` ৪০১, অ্যাডমিনে ২০০ (total ০,
limit ৫০) — `LIVE_BOOT_AK_OK`।

## করা হয়নি / UNVERIFIED

- **UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা** (২০২৬-১২-০৫ থেকে) — এই
  ফেজ সিদ্ধান্ত নেয়নি।
- **আসল ব্রাউজার চেক হয়নি** — রুট curl/fetch দিয়ে যাচাই হয়েছে,
  ব্রাউজার/প্যানেল থেকে নয় (UNVERIFIED)।
- **মেসেজ টেক্সটে সার্চ হয় না** — রেজিস্ট্রিতে মেসেজ টেক্সট নেই,
  শুধু সংখ্যা; পুরনো আর্কাইভ-সার্চের ওই অংশের সমতুল্য thin-এ
  নেই (সচেতন সীমা, ওপরে §৩-এ লেখা)।
- **পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো যায়নি**
  — ওটা `ADMIN_TOKEN` env + লাইভ Ollama চায়। এটা স্যুটের ফাইল নয়
  (নাম `test-*.js` নয়), তাই ফুল স্যুটে গোনা হয় না।
- **`/api/admin/stats` এখনো raw `request_log` ফেরত দেয়** (ফেজ Q-র
  `getUsageStats()` — `recentRequests`-এ আসল মডেল নাম সহ) — এই
  ফেজের রুট সেটা বদলায়নি, শুধু নতুন রুটে কঠোর alias-নিয়ম মেনেছে।
- **P2 সেকশনের শিরোনাম stale ছিল** — গ্যাপ চেকে "P2 — পরে (৭টি
  বাকি)" লেখা ছিল, অথচ ফেজ AJ-র পর বাকি ছিল ৪টা। এই ফেজে
  শিরোনাম "(৩টি বাকি)"-তে ঠিক করা হয়েছে (ফেজ AG যেমন সারাংশ
  টেবিলের stale সংখ্যা ঠিক করেছিল)।
