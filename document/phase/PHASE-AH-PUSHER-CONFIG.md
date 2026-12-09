# ফেজ AH — GET /api/pusher-config (#৮৮)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #৮৮ `GET /api/pusher-config` → COVERED-NEW (COVERED-NEW ৪২ → ৪৩, GAP ৭ → ৬, DROPPED ১; যোগফল ৪৩+৩৭+২৭+১৮+৬+১ = ১৩২)
- টেস্ট: ইউনিট ৩ নতুন + e2e ৩৬/৩৬; ফুল স্যুট ২,৭৭৫ assert, ০ fail (৫৯টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AH_OK`
- লগ: `~/workspace/your_files/phase-ah-test-log.txt` (পুরো স্যুট — SUM ২,৬৩৯ + ১৩৬ static = ২,৭৭৫, ০ fail) + `~/workspace/your_files/phase-ah-boot-log.txt` (`LIVE_BOOT_AH_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AH-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ২,৯৭৭ → ৩,০২১ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/pusher-config` ছিল (`zombiebd-copy/api.js:13501` —
\"Returns Pusher key and cluster for client-side connection (safe — no
secret)\")। অথ ছাড়াই উত্তর দিত: `{enabled: PUSHER_ENABLED, key:
PUSHER_KEY || null, cluster: PUSHER_CLUSTER || "ap2"}` — Pusher.com-এর
public key + cluster, যাতে অ্যাডমিন প্যানেল (`public/admin.html:2582`,
`initPusher()`) ব্রাউজার থেকে `js.pusher.com` লোড করে `mission-barisal`
চ্যানেলে সাবস্ক্রাইব করতে পারে। রুটটা `guarded` (admin-only) তালিকায়
ছিল না, তবু শুধু অ্যাডমিন প্যানেলই পড়ত — প্যানেলের প্রতিটা রিকোয়েস্ট
অ্যাডমিন টোকেন নিয়ে যেত (`tests/admin-chat-e2e-check.js` panel routes
— সব রুটে `adminHeaders()`, #৮৮-ও তালিকায় আছে)।

**ইচ্ছে করে কপি করা হয়নি:** পুরনো উত্তরের দুটো ফিল্ডই আর নেই —

1. **`key` নেই।** Pusher.com ইন্টিগ্রেশন ফেজ AF-তে ইচ্ছে করে বাদ দেওয়া
   হয়েছে (কোনো থার্ড-পার্টি অ্যাকাউন্ট/সিক্রেট/আউটবাউন্ড কল নেই) আর
   মরা `PUSHER_*` env key মোছা হয়েছে। ফেরানোর মতো কোনো key আর নেই —
   ক্লায়েন্ট এই সার্ভারের SSE এন্ডপয়েন্টেই সাবস্ক্রাইব করে, নিজের
   অথ নিয়ে। key-র জায়গায় `transport: "sse"` + `endpoint:
   "/api/events"` — কোথায়, কীভাবে কানেক্ট করবে, সেটাই কনফিগ।
2. **`cluster` নেই।** cluster Pusher.com-এর ধারণা (কোন ডেটাসেন্টার) —
   ইন-হাউস pusher-এর কোনো cluster নেই, তাই বানানো `"ap2"` ডিফল্ট
   কখনো ফেরানো হয় না। পুরনো রুটের `cluster || "ap2"` ছিল বানানো
   তথ্যেরই এক রূপ — সার্ভারে cluster না থাকলে উত্তরে cluster থাকবে
   না।

## কী বানানো হয়েছে

**রুট — thin `api.js`** (`GET /api/transports`-এর ঠিক পরে):

- **admin-only।** পুরনো রুট শুধু অ্যাডমিন প্যানেল পড়ত, কখনো anonymous
  নয় — thin গেটওয়েতে তার সমতুল্য `requireAdmin()` (ফেজ AG-র
  `/api/transports`-এর মতোই)। হ্যান্ডলারের গেট আগেই চাবি ছাড়া ৪০১
  দেয়; non-admin ইউজার ৪০৩ (`admin-role-required`)। ক্যাপ আর লাইভ
  subscriber সংখ্যা সার্ভার-internals — দেখার অধিকার শুধু
  অ্যাডমিনের।
- **fail-closed।** বুট ছাড়া pusher না থাকলে ৫০৩
  (`pusher-unavailable`) — বানানো কনফিগ কখনো নয়।
- **উত্তর:** `{ok, generated_at, enabled: true, transport: "sse",
  endpoint: "/api/events", channel, events: [চারটা ইভেন্ট নাম],
  maxSubscribers, maxQueue, keepAliveMs, subscribers, delivered,
  dropped, eventsSent}` — সব ফিল্ড লাইভ pusher-এর `describe()` থেকে
  (ক্যাপ SSOT — `lib/env.js` `PUSHER_MAX_SUBSCRIBERS` ১০০ /
  `PUSHER_MAX_QUEUE` ৫০, বুটের \"pusher\" ধাপে পড়া), ইভেন্ট নাম
  pusher-এর `EVENTS` থেকে, endpoint পাথ একটাই লিটারেল
  (`"/api/events"` — রুটের নিজের পাথ, কনফিগ ভ্যালু নয়)। `eventsSent`
  নামটা ইচ্ছে করে আলাদা: `describe()`-এর কাউন্টার `events`-এর সাথে
  ইভেন্ট-নামের তালিকা `events`-এর নাম মিলে যেত — উত্তরে দুটো আলাদা
  ফিল্ড, তাই কাউন্টারটার নাম বদলানো হয়েছে।
- `GET /` রুটের তালিকায় `\"GET /api/pusher-config (admin only)\"` যোগ।

**ছোট যোগ — `modules/pusher/pusher.js` `describe()`:** `keepAliveMs`
ফিল্ড যোগ (ডিফল্ট ৩০০০০) — এতদিন keepalive ইন্টারভাল pusher-এর
ভেতরে লুকানো ছিল, অথচ কনফিগেরই অংশ। রুট এখন কনফিগের সব সংখ্যা এক
জায়গা (`describe()`) থেকে পায়, নিজে কিছু ধরে নেয় না।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `modules/pusher/test-pusher.js` (৪৪ → ৪৭):** `describe()`-এর
আকৃতিতে `keepAliveMs` যোগ, ডিফল্ট ৩০০০০, টেস্ট-pusher-এ ০ (helper
`keepAliveMs: 0` দিয়ে বানায় — টাইমার ছাড়া), কাস্টম ৫০০০ বজায় থাকে।
টেস্টের নিজের ভুল ধরা পড়েছে: প্রথম সংস্করণে ডিফল্ট pusher-এর
`keepAliveMs` ৩০০০০ ধরা হয়েছিল, অথচ helper সবসময় ০ দিয়ে বানায় —
`describe()`-এর মান helper-এর দেওয়া মানই, ডিফল্ট নয়।

**e2e — `tests/test-phase-ah.js` (৩৬/৩৬, PORT ৫০৫০, fresh DATA_DIR,
ক্যানড প্রোভাইডার):** বুটে pusher ওয়্যার + ক্যাপ SSOT-এরটাই; চাবি ছাড়া
৪০১, ভুল চাবি ৪০১, non-admin ৪০৩ (reason `admin-role-required`);
অ্যাডমিনে ২০০ — enabled true, transport sse, endpoint `/api/events`,
চ্যানেল mission-barisal, চারটা ইভেন্ট নাম, ক্যাপ ১০০/৫০, keepAlive
৩০০০০, শুরুতে subscribers/delivered/dropped/eventsSent ০, আর প্রতিটা
ফিল্ড `describe()`-এর সাথে হুবহু মিল (রুট নিজের কপি রাখে না); body-তে
`key`/`cluster` ফিল্ড নেই, `cluster`/`pusher.com` টেক্সট নেই, TMP/DATA_DIR
পাথ নেই, আসল মডেল নাম নেই; `GET /`-এ রুট তালিকাভুক্ত; SSE সাবস্ক্রাইব
করলে কনফিগের subscribers ০ → ১, disconnect-এ আবার ০ — কাউন্ট লাইভ,
স্ন্যাপশট নয়।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৫৯টা ফাইল, SUM ২,৬৩৯ + ৫টা
counter-ছাড়া ফাইলের ১৩৬ static = **২,৭৭৫ assert, ০ fail**
(আগের ২,৭৩৬ + ইউনিট ৩ + e2e ৩৬)।

**লাইভ বুট — `tools/live-boot-check-ah.js`:** health ২০০, pusher বুটে
ওয়্যার (চ্যানেল mission-barisal, ক্যাপ ১০০/৫০, keepalive ৩০০০০),
চাবি ছাড়া ৪০১, non-admin ৪০৩, অ্যাডমিনে ২০০ (endpoint `/api/events`,
কোনো key/cluster ফিল্ড নেই, কোনো পাথ/মডেল-নাম লিক নেই) —
`LIVE_BOOT_AH_OK`।

## করা হয়নি / UNVERIFIED

- **UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা** (২০২৬-১২-০৫ থেকে) — এই
  ফেজ সিদ্ধান্ত নেয়নি।
- **আসল ব্রাউজার চেক হয়নি** — রুট curl/fetch দিয়ে যাচাই হয়েছে,
  ব্রাউজার EventSource/প্যানেল থেকে নয় (UNVERIFIED)।
- **পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো যায়নি**
  — ওটা `ADMIN_TOKEN` env + লাইভ Ollama চায় (`FAIL ADMIN_TOKEN is
  not set`)। ওই চেকের ধাপ ২-এ `#৮৮` প্যানেল রুট হিসেবে তালিকায় আছে —
  এখন রুট আছে বলে অ্যাডমিন টোকেনে ২০০ দেবে, কিন্তু এই পরিবেশে প্রমাণ
  হয়নি (UNVERIFIED)। এটা স্যুটের ফাইল নয় (নাম `test-*.js` নয়), তাই
  ফুল স্যুটে গোনা হয় না।
- **প্যানেলের `initPusher()` এখনো পুরনো আকৃতি আশা করে** — পুরনো
  `public/admin.html:2582` `cfg.enabled && cfg.key` দেখে Pusher.com
  স্ক্রিপ্ট লোড করত। নতুন উত্তরে `key` নেই, তাই প্যানেল (অ্যাডমিন
  প্যানেল #৯০/#৯১, এখনো বাকি) এই কনফিগ দিয়ে SSE-তে কানেক্ট করার
  কোড লিখতে হবে — এই ফেজের স্কোপ নয়, প্যানেলের কাজের সময়।
- পরের ধাপ: #৯৪ `GET /api/admin/session-log` (ফেজ AI)।
