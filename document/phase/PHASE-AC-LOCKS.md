# ফেজ AC — Locks (লক লগ, P2 গ্যাপ #৬০)

**তারিখ:** ২০২৬-১২-০৬ (ম্যানুয়াল, ভাইয়ার সরাসরি নির্দেশে — "লগ সহ পরবর্তী ধাপ শুরু কর এবং পুস কর")
**গ্যাপ:** #৬০ Locks — `ensureLockDir`/`writeLockLog`/`readLockLogs`/`getLockStats` (পুরনো `api.js:৫৫৬৬`)

## যা বানানো হয়েছে

নতুন মডিউল `modules/locks/locks.js` — `createLockLog({lockDir, now, maxPerDay, retainDays, staleMs})`। পুরনো কোডের চারটে ফাংশন একই নামে, একই এন্ট্রি স্কিমায়, একই স্টোরেজ নিয়মে — সাথে `findStaleLocks()` (যেটা `getLockStats()` ব্যবহার করে)।

### পুরনো কোডে যা ছিল (পড়ে নিশ্চিত)

- লক লগ একটা JSON ডিবাগ মেমরি — দৈনিক ফাইল `locks/YYYY-MM-DD.json`, প্রতিদিন সর্বোচ্চ ২০০০ এন্ট্রি, ৩০ দিনের পুরনো ফাইল auto-rotate।
- এন্ট্রি স্কিমা: `lock_id`, `timestamp`, `date`, `time`, `agent`, `operation`, `status` (success/failure/timeout/pending), `duration_ms`, `details`, `session_id`, `provider`, `model`, `error`, `request_id`, `input_preview`।
- `writeLockLog` কখনো throw করে না (ফেল করলে `null` + `[LOCK_LOG_FAIL]`)।
- পুরনো কোডে ডাকার জায়গা ছিল মাত্র দুটো: সেশন তৈরি (session-registry ইনজেকশন) আর heartbeat watchdog। thin `api.js`-এ watchdog নেই (শুধু client heartbeat আছে, সেটা আলাদা), তাই এই ফেজে শুধু সেশন তৈরির পথটাই ওয়্যার হয়েছে।

### সৎ নোট — এটা mutex নয়

পুরনো লক লগে কোনো lock acquire/release নেই — কিছুই কখনো কোনো lock "ধরে" থাকে না। এটা শুধু অপারেশনের ইতিহাস। তাই এই ফেজে mutex বানানো হয়নি (পুরনো কোডে যা নেই, তা বানানো হতো নতুন আচরণ — সেটা #৬০-র স্কোপ নয়)। "stale" মানে এখানে: কোনো lock-এর **সর্বশেষ** এন্ট্রি এখনো `pending` আর সেটা stale-সীমার চেয়ে পুরনো — অর্থাৎ অপারেশনটা শুরু হয়ে আর শেষ হয়নি। `getLockStats().stale` সেটা রিপোর্ট করে (count + lock_id); কিছুই auto-release বা reuse করা হয় না — লগ ইতিহাস, lock নিজে নয়। একইভাবে "দ্বিতীয় holder refuse" মানে: কোনো lock_id-র সর্বশেষ এন্ট্রি `pending` থাকতে আরেকটা `pending` লেখা refuse হয় (`null` + `[LOCK_LOG_DUP]` সতর্কবার্তা)। একই lock_id-তে পরে success/failure/timeout এলে lock বন্ধ হয়, তারপর নতুন `pending` আবার লেখা যায়।

### পুরনো কোডের চেয়ে তিনটে hardening (ইচ্ছাকৃত, ডকে লেখা)

1. **তারিখ যাচাই:** `readLockLogs(dateStr)` শুধু `YYYY-MM-DD` নেয় — পুরনো কোড `path.join(LOCK_DIR, dateStr + ".json")` যাচাই ছাড়াই করত, crafted তারিখে ডিরেক্টরি escape হতো। এখন ভুল তারিখে `[]` ফেরে, কোনো ফাইল lock dir-এর বাইরে যায় না (unit-এ প্রমাণিত)।
2. **সিক্রেট ফিল্টার:** `details`-এর key-তে key/token/secret/password/auth/bearer/credential থাকলে সেটা লেখার আগেই ফেলা হয় — অসাবধান caller-ও লগে সিক্রেট তুলতে পারে না।
3. **ডুপ্লিকেট-pending refuse:** উপরে লেখা — পুরনো কোড অন্ধভাবে append করত।

### কোথায় চলে, কোথায় চলে না

- **চলে:** সেশন তৈরি — `lib/session-registry.js`-এর `writeLockLog` ইনজেকশন এখন আসল `state.lockLog.writeLockLog` (আগে ডিফল্ট no-op ছিল)। `api.js`-এ "paths" ধাপে `paths.lockDir` (`LOCK_DIR` env জিতলে, না হলে `<dataDir>/locks` — পুরনো ডিফল্ট), "db" ধাপে `mkdir` + `state.lockLog`, "integrate" ধাপে সেশন-রেজিস্ট্রিতে ইনজেকশন। বুট লগে "lock log ready"।
- **চলে না (ইচ্ছাকৃত):** heartbeat লগ নেই (thin গেটওয়েতে watchdog নেই); ফাইল লেখা, মিশন রান, চ্যাট — পুরনো কোডেও এগুলো লগ করত না। `GET /api/locks` রুট নেই — সেটা আলাদা গ্যাপ #৯৬, পরের ধাপে।

### লগ ফরম্যাট

`locks/<YYYY-MM-DD>.json` — এন্ট্রির JSON array, নতুন এন্ট্রি শেষে। একটা এন্ট্রি যেমন:

```json
{
  "lock_id": "sess-a9a0f601-fb4",
  "timestamp": "2026-12-06T12:18:34.919Z",
  "date": "2026-12-06",
  "time": "12:18:34",
  "agent": "system",
  "operation": "session_create",
  "status": "success",
  "duration_ms": 0,
  "details": { "client_id": "…", "editor": "api" },
  "session_id": "…"
}
```

`agent` = owner (পুরনো স্কিমায় owner-এর নাম `agent`)। ভাঙা ফাইল পড়ায় `[]`, পরের লেখায় ফাইল আবার তৈরি হয় — কখনো crash নয়।

### Env SSOT (নতুন key)

`lib/env.js` DEFAULTS + `LOCK_KEYS` ভ্যালিডেশন + `.env.example` (এক লাইন করে): `LOCK_STALE_MS=3600000` (pending কত পুরনো হলে stale — ১ ঘণ্টা), `LOCK_MAX_PER_DAY=2000`, `LOCK_RETAIN_DAYS=30`। `LOCK_DIR` আগেই `.env.example`-এ ছিল (`data/locks`) — `api.js`-এর "paths" ধাপে resolve হয় (CACHE_DIR-এর মতো)।

## টেস্ট

- Unit `modules/locks/test-locks.js`: **৭৮/৭৮** (schema/defaults, acquire/release ক্রম, ডুপ্লিকেট-pending refuse, stale (fake clock), সিক্রেট ফিল্টার, তারিখ যাচাই/traversal, ভাঙা ফাইল recovery, max/day cap, rotation, দিন-ফিল্টার, stats আকৃতি)।
- E2E `tests/test-phase-ac.js`: **২৮/২৮** (PORT ৫০৫০, fresh DATA_DIR, ক্যানড প্রোভাইডার — অথ ছাড়া set-working-dir ৪০১ + কিছুই লেখা হয়নি; দুই অ্যাডমিনের দুই সেশন → দুটো `session_create` এন্ট্রি, ক্রমে, distinct session_id; live ইনস্ট্যান্সে ডুপ্লিকেট-pending refuse; stats stale ০)।
- **মোট যাচাই করা assert: ২,৪২৪, ০ fail (৫১টা ফাইল — সব test-*.js; আগের ২,৩১৮ + ৭৮ + ২৮)।** গোনার নিয়ম আগের মতোই — `provider/models/`-এর ৫টা counter-ছাড়া ফাইলের ১৩৬ `assert.` স্ট্যাটিক গোনা; বাকি ফাইলগুলোর `passed=N failed=0` লাইন গোনা হয়েছে (`tools/run-all-tests.sh`)।
- টেস্টে ধরা পড়া আসল ভুল ২টা (দুটোই "সর্বশেষ এন্ট্রি" ধারণা): প্রথমে ডুপ্লিকেট-গার্ড যেকোনো `pending` এন্ট্রি দেখলেই refuse করত — completion-এর পরও নতুন `pending` refuse হতো; আর `findStaleLocks` release-হয়ে-যাওয়া lock-কেও stale বলত। দুটোই ঠিক করা হয়েছে — এখন শুধু lock-এর সর্বশেষ এন্ট্রিটাই দেখা হয়।

## লাইভ বুট + লগ

- লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health 200, রুট লিস্ট ৪৯টা, lock log wired, lock dir তৈরি, অথ ছাড়া set-working-dir ৪০১, এক সেশনে ১টা `session_create` এন্ট্রি, `LIVE_BOOT_AC_OK`)।
- **লগ (ভাইয়ার "লগ সহ" নির্দেশে — রিপোর ভেতরে নয়, আলাদা ফাইলে):**
  - `~/workspace/your_files/phase-ac-test-log.txt` — পুরো স্যুটের সম্পূর্ণ আউটপুট (`tools/run-all-tests.sh`, stdout + stderr, কাটা হয়নি): ৫১টা ফাইল, SUM(passed counters)=২২৮৮ + ১৩৬ static = ২,৪২৪ assert, ০ fail, FAILED_FILES খালি।
  - `~/workspace/your_files/phase-ac-boot-log.txt` — লাইভ-বুট চেকের সম্পূর্ণ আউটপুট (`tools/live-boot-check-ac.js`): বুটের ১৩ ধাপ + health/রুট/৪০১/লক-এন্ট্রি প্রমাণ, শেষে `LIVE_BOOT_AC_OK`।

## চেক

- হিডেন চর **৪৯ (বেসলাইন; ফেজ AC-র ফাইলে ০)** — `.verify/` মুছে তারপর চালানো।
- কোডে বাংলা **০**। `node --check` সব বদলানো ফাইলে ok।
- `api.js` ২,৭৩৯ → **২,৭৬০ লাইন** (+২১: require + state ফিল্ড + paths lockDir + db ধাপে তৈরি + integrate ধাপে ইনজেকশন)।

## ডক

- এই ফাইল (`document/phase/PHASE-AC-LOCKS.md`)।
- `document/STATUS.md` — ফেজ AC এন্ট্রি (২০২৬-১২-০৬)।
- `README.md` — ফেজ AC বুলেট + api.js ২,৭৬০।
- `document/PUZZLE-NOTES.md` — টুকরো ৮৬।
- `document/FEATURE-GAP-CHECK.md` — #৬০ → COVERED-NEW; COVERED-NEW ৩৭ → ৩৮, GAP ১৩ → ১২ (P0: ০, P1: ০, P2: ১৩ → ১২)।
- `document/INDEX.md` — ডক ৮৩ → ৮৪, ফেজ ডক ৩৮ → ৩৯, tests/ ১১০ → ১১১ js (test-*.js ৪৯ → ৫১, assert ২,৩১৮ → ২,৪২৪)।

## অডিও

`~/workspace/your_files/phase-ac-audio.mp3` + স্ক্রিপ্ট — পুশের দাবি নেই (পুশ ভাইয়ার অনুমতিতে মূল চ্যাট থেকে হবে)।

## A-to-Z আবার যাচাই (ফেজ complete দেখানোর পর, আলাদা পাস)

- পুরো স্যুট আবার চালানো: `tools/run-all-tests.sh` — ৫১টা ফাইল, ২,৪২৪ assert, ০ fail (লগ ফাইলে আছে)।
- লাইভ বুট আবার চালানো: `tools/live-boot-check-ac.js` — `LIVE_BOOT_AC_OK` (লগ ফাইলে আছে)।
- হিডেন চর আবার: ৪৯, AC ফাইলে ০। কোডে বাংলা ০। `node --check` সব ok।
- ডক + গ্যাপ গণনা আবার যাচাই: COVERED-NEW ৩৮, GAP ১২ (P2: ১২), #৬০ COVERED-NEW, পাজল টুকরো ৮৬, api.js ২,৭৬০, অডিও + লগ + পুশ-পথ ফাইল সব আছে।

## হয়নি / UNVERIFIED

- **পুশ হয়নি** — পুশের পথ `~/workspace/phase-ac-push-paths.txt`-এ (১৩টা ফাইল); পুশ শুধু ভাইয়ার অনুমতিতে মূল চ্যাট থেকে হবে।
- `GET /api/locks` (#৯৬) বাকি — রুট বানানো হয়নি (এই ফেজের স্কোপ নয়); `readLockLogs`/`getLockStats` তৈরি আছে, রুট পরে ওগুলোই ডাকবে।
- ব্রিজের OS-entry প্রশ্ন খোলা আছে (ডিজাইন ডক §৬); UDS সিদ্ধান্ত (mcp-config থেকে UDS বাঁধা না সরানো) ভাইয়ার হাতে; personas-remote ফরম্যাট নেই; লাইভ গেটে `CUSTOM_PROVIDER_1_KEY` ভাইয়ার কাছ থেকে লাগবে।
- পরের ধাপ: #৬১ R2T (P2-র পরেরটা)।
