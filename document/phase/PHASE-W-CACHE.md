# ফেজ W — ক্রস-সেশন ইউজার ক্যাশ (গ্যাপ #৭)

**তারিখ:** ২০২৬-১২-০৪ ২৩:২১
**কাজ:** P2 গ্যাপ #৭-এর ক্যাশ অর্ধেক (ক্রস-সেশন ইউজার ক্যাশ)। #৭-এর row-তে দুটো জিনিস ছিল — ক্যাশ আর Git Config। Git Config অর্ধেক (`GIT_*_URL` দিয়ে personas/skills/instructions ডাউনলোড) আলাদা P2 গ্যাপ #৪৫ (Git Runtime Download) — এই ফেজে করা হয়নি, #৪৫ এখনো GAP। P1 এখন ০ — গ্যাপ বাকি শুধু P2-র ১৮টা।

## পুরনো কোডে কী ছিল (রেফারেন্স — পুনরাবৃত্তি নয়)

- `zombiebd-copy/api.js:386-390` — `CACHE_DIR` / `CACHE_TTL` (২৪ ঘণ্টা) / `CACHE_MAX_ENTRIES` (১০০০) ঘোষণা করা ছিল, আর বুটে শুধু ডিরেক্টরি বানানো হতো (`:6051`, লগ `:17548`)। কিন্তু **কোনো get/set ফাংশন ছিল না, কোনো consumer ছিল না** — ক্যাশের নামে শুধু তিনটে কনস্ট্যান্ট আর একটা খালি ডিরেক্টরি। তাই পুরনো চুক্তি থেকে নেওয়ার মতো কোনো API ছিল না; মডিউলের আকৃতি নতুন করে বানাতে হয়েছে, রিপোর নিয়ম (`modules/context-pack/`, `modules/usage-tracking/`-এর মতো `createX` ফ্যাক্টরি) অনুযায়ী।

## যেমন বানানো হয়েছে

**মডিউল** — `modules/user-cache/user-cache.js` (`createUserCache({ cacheDir, ttlMs, maxEntries, now })`):

- **পারসিস্টেন্স** — প্রতি এন্ট্রি একটা JSON ফাইল: `<CACHE_DIR>/<sha256(userId)>/<sha256(userId + "\0" + key)>.json`। ফাইলে `{ v, userId, key, value, expiresAt, updatedAt }`। ইউজার id/key কখনো ফাইলের নামে নয় (hash শুধু) — পাথ-ইনজেকশন/অদ্ভুত অক্ষরের ঝুঁকি নেই। লেখা atomic (tmp ফাইল + rename)। ফাইল ডিস্কে থাকে বলে গেটওয়ে রিস্টার্টেও এন্ট্রি বেঁচে থাকে; নতুন ইনস্ট্যান্স একই ডিরেক্টরি পড়ে।
- **API** — `get(userId, key)` / `set(userId, key, value, { ttlMs })` / `delete` / `clear(userId)` / `clearAll()` / `prune()` / `stats()`। `get` মিস/মেয়াদোত্তীর্ণ/ভাঙা এন্ট্রিতে `null`; `set` ভুল ইনপুটে `false` — কখনো throw নয়, কলার কখনো ভাঙে না।
- **TTL** — `expiresAt = now + ttlMs`; `now >= expiresAt` হলে মেয়াদোত্তীর্ণ (সীমানা সহ — ঠিক `expiresAt`-এই মরে)। `ttlMs: 0` মানে এন্ট্রি জন্মেই মেয়াদোত্তীর্ণ — ইচ্ছাকৃত "ক্যাশ করো না" মান। `now` ইনজেক্ট করা যায় (টেস্টে ভুয়া ঘড়ি)।
- **Eviction** — এন্ট্রি `maxEntries` ছাড়ালে সবচেয়ে পুরনো `updatedAt` আগে মুছে (FIFO — `get` recency বদলায় না, সেটাই ডকুমেন্টেড আচরণ)। একই key আবার লিখলে সংখ্যা বাড়ে না।
- **Fail-closed** — ভাঙা JSON / ভুল আকৃতি / ভুল ভার্সন / userId-key না মেলা এন্ট্রি পড়ায় `null` ফেরত দেয় আর ফাইলটা best-effort মুছে দেয় — কখনো crash নয়। লেখা ব্যর্থ হলে `set` `false`। মান JSON-serializable হতেই হবে (circular/`undefined` → `false`) — খারাপ মান ক্যাশে ঢুকতে পারে না।
- **SSOT** — `CACHE_TTL` / `CACHE_MAX_ENTRIES` এখন `lib/env.js` DEFAULTS-এ (৮৬৪০০০০০ / ১০০০ — `.env.example`-এ আগেই ছিল, এখন DEFAULTS-ও মেলে) + `CACHE_KEYS` ভ্যালিডেশন (`loadEnv`-এ positive integer চেক, `SIZE_KEYS`-এর পাশেই)। মডিউল env → opts → DEFAULTS এই ক্রমে পড়ে; ভুল মান → DEFAULTS। কোডে কোথাও লিটারাল নেই।

**ওয়্যারিং** (`api.js`):

- বুটের "paths" ধাপে `paths.cacheDir` — `lib/env.js`-এর `resolveRuntimePaths`-এর নিয়মেই (`CACHE_DIR` env থাকলে APP_ROOT-এর সাপেক্ষে, না থাকলে `<root>/cache`)। "db" ধাপে `mkdir` + `state.userCache = createUserCache(...)` — বুট লগে "user cache ready"। এতে গ্যাপ #১৬-এর একটা অংশও ঠিক হলো (CACHE_DIR এখন বুটে বানানো হয় — তবে #১৬ এখনো WIRED-COPIED (আংশিক), কারণ LOG_DIR ইত্যাদি এখনো বানানো হয় না; এই ফেজে #১৬-র স্ট্যাটাস বদলানো হয়নি)।
- **আসল consumer: `POST /api/input`-এর webSearch delegate** — একই ইউজার একই query (একই `maxResults` cap) আবার করলে ক্যাশের ফলাফল ফেরত যায়, সার্চ ইঞ্জিনে দ্বিতীয়বার যাওয়া হয় না। অথ ছাড়া ইনপুট ক্যাশ ছোঁয় না (নেমস্পেস করার ইউজার নেই); ক্যাশ মিস/ফেল মানেই লাইভ সার্চ, কখনো এরর নয়। ব্যর্থ সার্চ (`searchError`) ক্যাশে ওঠে না — ভুল উত্তর মনে রাখা হয় না।

## টেস্ট

- `modules/user-cache/test-user-cache.js` (৫৫/৫৫) — roundtrip + পার-ইউজার isolation; TTL সীমানা (ভুয়া ঘড়ি: ৯৯৯ms-এ বাঁচে, ঠিক ১০০০ms-এ মরে; per-call override; ttl 0); max-entries eviction ক্রম (সবচেয়ে পুরনো আগে, rewrite-এ সংখ্যা বাড়ে না); নতুন ইনস্ট্যান্সে পারসিস্টেন্স; খালি/ভুল key, circular/`undefined` মান; ভাঙা এন্ট্রি (ভাঙা JSON + ভুল আকৃতি — `prune` মুছে দেয়, ভালো এন্ট্রি বাঁচে); clear/clearAll/prune/stats; env SSOT (env থেকে TTL/max পড়া, unset/ভুল মান → DEFAULTS); `cacheDir` ছাড়া throw।
- টেস্টে ধরা পড়া ভুল ১টা (কোডের): `delete` না-থাকা key-তেও `true` দিত — `fs.rmSync({ force: true })` না-থাকলেও সফল জানায়। এখন `existsSync` চেক করে তারপর মুছে।
- `tests/test-phase-w.js` (২৫/২৫, ক্যানড প্রোভাইডার + ক্যানড সার্চ + fresh DATA_DIR/CACHE_DIR) — প্রথম সার্চে ইঞ্জিনে হিট ১, ক্যাশ ফাইল ১; একই ইউজারের দ্বিতীয় সার্চে হিট বাড়ে না (মার্কার সহ ফলাফল, ক্যাশ থেকে); অন্য ইউজার একই query-তে আবার হিট (isolation, নিজের ফাইল); অন্য query-তে হিট; লাইভ ক্যাশে ১ms TTL মানে; **আসল রিস্টার্ট** (`server.close()` → `main()` আবার, একই DATA_DIR/CACHE_DIR, একই চাবি) — রিস্টার্টের পর ৩ এন্ট্রি ডিস্কে, একই ইউজারের সার্চে ইঞ্জিনে হিট বাড়ে না, অন্য ইউজারেরও না।
- মোট: ইউনিট + ফেজ e2e মিলিয়ে ১,৪২৩ assert, ০ fail (২৭টা ফাইল — ১৭টা মডিউল ইউনিট + ১০টা test-phase-*; ফেজ V-র মোট ১,৭৬৮ ছিল ৩৭ ফাইলের গোনা, যার ভেতরে আরও ১০টা চেক-ফাইল ছিল — সেগুলোর অনেকগুলোই এখন stale (যেমন `tests/docs-claims-check.js` `docs/` ডিরেক্টরি খোঁজে, যেটা রানবুকে নেই; `tests/hardening-check.js` লাইভ edge সার্ভার চায় :443-এ) — ফেজ W-র সাথে সম্পর্কহীন, আগের অবস্থাই; তাই এই ফেজের মোট হিসেবে যাচাই করা ২৭ ফাইলের ১,৪২৩-ই সৎ সংখ্যা। `tests/env-loader-check.js` ২৭/২৯ — ২টা fail আগের অবস্থা (api.js-এ `require("./lib/env")` `.js` ছাড়া, আর `modules/config` require — দুটো লাইনই ফেজ T/আগের, ফেজ W ছোঁয়নি)।
- লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR — health ok, `/api/input` অথ ছাড়া ৪০১, বুট লগে "user cache ready"; key সেট করা হয়নি; বুট লগ + DATA_DIR + খালি `cache/` ডিরেক্টরি মুছে ফেলা হয়েছে)।
- হিডেন চর ৪৯ (বেসলাইন; ফেজ W-র ফাইলে ০)। কোডে বাংলা ০।

## না করা / UNVERIFIED

- **Git Config অর্ধেক করা হয়নি** — `GIT_*_URL` এখনো অব্যবহৃত; সেটা গ্যাপ #৪৫, আলাদা ফেজের কাজ।
- **আর কোনো consumer নেই** — এই ফেজে শুধু web-search delegate-ই ক্যাশ ব্যবহার করে। অন্য জায়গা (যেমন SSOT পড়া, provider মডেল তালিকা) ক্যাশের উপযুক্ত কি না, তা এই ফেজে ঠিক করা হয়নি — ভুয়া consumer বানানো হয়নি।
- **আসল DuckDuckGo-র বিরুদ্ধে লাইভ সার্চ প্রমাণ বাকি** (ফেজ S থেকেই UNVERIFIED — ক্যানড সার্ভার দিয়ে যাচাই হয়েছে)।
- **Eviction FIFO, LRU নয়** — `get` recency বদলায় না; ঘন ঘন পড়া এন্ট্রিও পুরনো হলে মুছে যাবে। সচেতন সিদ্ধান্ত (প্রতি `get`-এ ফাইল লেখা এড়াতে), ডকুমেন্টেড।
- ব্রিজের OS-entry প্রশ্ন খোলা আছে (ফেজ V থেকে)। `/api/input` পথে context pack ইনজেক্ট এখনো হয় না (ফেজ R-র follow-up)। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)।

## পুশ

পুশ হয়নি — পুশের পথ `~/workspace/phase-w-push-paths.txt`-এ।
