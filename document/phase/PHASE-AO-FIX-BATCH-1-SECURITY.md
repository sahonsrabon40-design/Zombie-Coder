# ফেজ AO — Fix Batch 1 — Security (২০২৬-১২-০৯)

> ভাইয়ার সিদ্ধান্ত (২০২৬-১২-০৯ ২১:০৫, "নিরাপত্তা আগে — ব্যাচ ১ থেকে শুরু করো"): line-by-line রিভিউয়ের ৭৭টা ফাইন্ডিংয়ের মধ্যে নিরাপত্তার ৫টা বড় (big) ফাইন্ডিং আগে। এই ফেজে শুধু সেই ৫টা — Batch 2 (mission waste) আর Batch 3 (wire-or-doc) ছোঁয়া হয়নি।
> রিভিউ ডক: `document/phase/REVIEW-LINE-BY-LINE.md` + `REVIEW-LINE-BY-LINE-API.md` + `REVIEW-LINE-BY-LINE-MODULES.md` (read-only, কোড বদলায়নি)। রিভিউয়ের লাইন নম্বর অন্ধভাবে বিশ্বাস করা হয়নি — প্রতিটা ফাইন্ডিং কোডে নিজে যাচাই করে তারপর ফিক্স করা হয়েছে।
> ফল: ৫টাই **true positive** — একটাও false positive নয়। নেগেটিভ কন্ট্রোল দিয়ে প্রমাণ করা হয়েছে (নিচে §৭)।

## ১. F-01 — মিশনের final উত্তরে masking gap

**ফাইন্ডিং:** `api.js`-এ মিশনের পথে `sanitizeAnswer()` ডাকা হতো `combined.answer`-এর উপর, তারপর `resolveAgentCallsIn` delegate করা এজেন্টের কাঁচা উত্তর ভেতরে ঢুকিয়ে দিত, আর `final = resolvedFinal.text` সেই কাঁচা টেক্সটই ফিরত — আর sanitize হতো না। চ্যাটের পথ (`handleChat`, `api.js:967`) আর WebSocket (`api.js:1132`) resolve-এর পর sanitize করে — মিশনই একমাত্র পথ যেটা করত না।

**প্রমাণ (কোডে যাচাই):** `executeAgentCall` (`modules/agent-call/agent-call.js:208-268`) `callModel`-কে সরাসরি ডাকে আর কাঁচা টেক্সট ফেরত দেয়; `runChatLoop` `resolvedCalls.text` unsanitized ফেরত দেয়। তাই delegate করা উত্তরে আসল মডেল নাম থাকলে সেটা মিশনের `final`-এ হুবহু বেরিয়ে যেত।

**ফিক্স (এক লাইন):** `api.js:1280` —
```js
const final = sanitizeAnswer(resolvedFinal.text);
```
আগে ছিল `const final = resolvedFinal.text;`। Resolve-এর পর, ফেরত দেওয়ার আগে — একটাই জায়গা, যেখান থেকে উত্তর বেরোয়।

**প্রমাণ টেস্ট:** `tests/test-phase-ao.js`-এর মিশন টেস্ট — ক্যানড প্রোভাইডার delegate করা উত্তর দেয় যাতে আসল নাম `nvidia/nemotron-3.5-bolt-e4b` আছে; মিশনের `final`-এ আসে alias `code-arch` + delegate করা টেক্সট, আসল নাম কোথাও নেই। সার্ভার-সাইডে `[LEAK]` লাইন লগ হয় (sanitize ধরেছে তার চিহ্ন)। মিশন এখনো agent call resolve করে — বৈধ ব্যবহার অটুট।

## ২. A-3 — GET /api/sessions/{id}-এ ownership চেক ছিল না

**ফাইন্ডিং:** যেকোনো অথ-করা ইউজার যেকোনো সেশন id দিয়ে সেটা পড়তে পারত — `client_id` মেলানো হতো না।

**প্রমাণ (কোডে যাচাই):** রিভিউয়ের বলা `api.js:2146-2156` পথে সেশন পাওয়া গেলেই `stripSession(found)` ফেরত দেওয়া হতো, মালিক যাচাই ছাড়া।

**ফিক্স:** `api.js:2170-2179` — admin ছাড়া বাকি সবাইকে `found.client_id === user.id` মিলতে হবে; না মিললে **404 `session-not-found`** — হুবহু missing id-র মতো। অন্যের সেশন আছে কি নেই, তা বোঝার উপায় নেই (existence leak নেই)। Admin সব পড়তে পারে।

**প্রমাণ টেস্ট:** `tests/test-phase-ao.js` — নিজের সেশন 200, অন্যের সেশন 404, admin 200, missing id 404, চাবি ছাড়া 401। 404 দুটো হুবহু একই body।

## ৩. A-4 — ensureSessionForDir অন্যের সেশন rebind করত

**ফাইন্ডিং:** `lib/session-registry.js`-এ `ensureSessionForDir` session id দিয়ে `working_dir` বদলে দিত + expiry বাড়িয়ে দিত — `client_id` যাচাই ছাড়া। যেকোনো ইউজার অন্যের সেশন নিজের working_dir-এ বেঁধে নিতে পারত।

**প্রমাণ (কোডে যাচাই):** একমাত্র production caller `api.js:2882` (`POST /api/set-working-dir`, `clientId: user.id` পাঠায়) — কিন্তু রেজিস্ট্রি সেই `clientId` দেখতই না।

**ফিক্স (fail-closed):** `lib/session-registry.js:236` —
```js
if (!o.clientId || session.client_id !== o.clientId) return null;
```
রুট (`api.js:2882`) null পেলে 404 `session-not-found` দেয় — আবারও missing-এর মতো, existence leak নেই। Rebind হয় না, expiry বাড়ে না।

**প্রমাণ টেস্ট:** `tests/test-phase-ao.js` — অন্যের সেশনে rebind চেষ্টা 404, ভিকটিমের `working_dir` অপরিবর্তিত; নিজের সেশনে bind কাজ করে; sessionId ছাড়া নতুন সেশন তৈরি কাজ করে।

## ৪. A-5 — /api/admin/stats আসল মডেল নাম ফেরত দিত

**ফাইন্ডিং:** `getUsageStats()` `model_stats` রো দেয় আসল নাম key হিসেবে + `request_log` রো দেয় `model` = আসল নাম। session-log রুট (`GET /api/admin/session-log`, ফেজ AI) একই রো alias করে — stats রুট করত না। Admin-only রুট, তবু নিয়ম একটাই: আসল নাম সার্ভার ছাড়ে না।

**প্রমাণ (কোডে যাচাই):** `api.js:1823-1826` (এখন 1836-1844) + `modules/usage-tracking/usage-tracking.js:216-223` — stats body-তে আসল নাম হুবহু।

**ফিক্স (রুটে, সোর্সে নয় — DB-র key ভেতরের ব্যাপার, বাইরে যাওয়া body-ই মাস্ক হয়):** `api.js:1836-1844` — `aliasModelField` দিয়ে `stats.models` + `stats.recentRequests` `modelAlias` দিয়ে ম্যাপ করা; alias না থাকলে ফিল্ড বাদ যায়, **রো বাদ যায় না** — totals মেলে।

**প্রমাণ টেস্ট:** `tests/test-phase-ao.js` — stats body-তে alias `code-arch`, পুরো body-র bytes-এ আসল নাম কোথাও নেই; totals DB-র সাথে মেলে; non-admin 403।

## ৫. A-6 — /api/mcp-clients যেকোনো অথ-করা ইউজারকে কাঁচা MCP URL + error দিত

**ফাইন্ডিং:** রুটে `requireAdmin()` ছিল না, আর `listServers()` হুবহু ফেরত দেওয়া হতো — কাঁচা সার্ভার URL (যাতে credential থাকতে পারে) + ভেতরের error টেক্সট।

**প্রমাণ (কোডে যাচাই):** `api.js:2195-2201` (এখন 2225-2245) — কোনো admin গেট নেই, `listServers()` সরাসরি।

**ফিক্স — সিদ্ধান্ত: admin-only নয়, non-admin-দের জন্য ছাঁটা আকৃতি। কেন:** এই রুট আগে থেকেই যেকোনো অথ-করা ইউজারকে উত্তর দিত — `tests/test-api-integration.js:149` user key দিয়ে 200 আশা করত। এটা আসলে admin surface নয় (তুলনা: `GET /api/config/mcp` admin-only, আর `GET /api/admin/mcp-connections` admin-only)। তাই আকৃতি বদলানো হয়েছে, গেট নয় — `api.js:2233` — non-admin পায় শুধু `name`/`transport`/`status`/`tools`/`lastSeen`, admin পায় পুরোটা। URL, error টেক্সট, credential, ভেতরের কিছুই non-admin-এর কাছে যায় না।

**প্রমাণ টেস্ট:** `tests/test-phase-ao.js` — user-এর উত্তরে URL/error/credential/ভেতরের টেক্সট নেই; admin-এর উত্তরে পুরো আকৃতি; চাবি ছাড়া 401।

## ৬. পুরনো টেস্ট — ৩টা ফাইল, পুরনো আচরণ pin করত

ফুল স্যুটে ৩টা fail এসেছিল — তিনটাই পুরনো টেস্ট যেগুলো পুরনো (লিক করা) আচরণকে সঠিক ধরে লিখেছিল। ফিক্স নয়, টেস্ট আপডেট করা হয়েছে — নতুন intended আচরণ অনুযায়ী, দুর্বল না করে:

- `tests/test-api-integration.js:61,133` — সেশন এখন টেস্ট ইউজারের id দিয়ে তৈরি (`user.user.id`), আর `/api/clients` চেকও সেই id দেখে। সেশন ডেটা একই, মালিক শুধু ঠিক।
- `tests/test-leak-fixes.js:108` — H4 সেশন এখন টেস্ট ইউজারের id দিয়ে তৈরি; secret IP/metadata একই আছে — strip চেক আগের মতোই কড়া।
- `tests/test-phase-q.js:162` — model stats রো এখন alias `code-arch` দিয়ে খোঁজা হয়, আর নতুন চেক: পুরো stats body-তে আসল নাম নেই। DB-র রো এখনো আসল নাম key-তে (সার্ভারের ভেতরের ব্যাপার, ঠিক আছে)।

## ৭. নেগেটিভ কন্ট্রোল — প্রতিটা ফিক্স দরকারি, প্রমাণিত

`/tmp/ao-negative-control.py` — প্রতিটা ফিক্স একটা করে ফিরিয়ে (revert) প্রুফ টেস্ট চালানো হয়েছে:

| ফিক্স ফেরানো হলে | প্রুফ টেস্ট |
|---|---|
| F-01 | 36/3 fail |
| A-3 | 36/3 fail |
| A-4 | 37/2 fail |
| A-5 | 36/3 fail |
| A-6 | 35/4 fail |

ফাইলগুলো byte-identical ফেরানো হয়েছে (diff দিয়ে যাচাই); ফিক্স করা কোড আবার 39/39। কোনো false positive নেই — ৫টাই সত্যিকারের ছিদ্র।

## ৮. টেস্ট — ফুল স্যুট

- নতুন প্রুফ: `tests/test-phase-ao.js` **39/39** (PORT 5050, fresh DATA_DIR, ক্যানড প্রোভাইডার 5173)।
- ফুল স্যুট: **3,240 assert, 0 fail (68টা ফাইল)** — SUM 3,104 + 136 static (5টা counter-less `provider/models/` ফাইল)। আগের 3,200 + 39 নতুন + 1 নতুন চেক (phase-q) = 3,240।
- লগ: `~/workspace/your_files/phase-ao-test-log.txt` (পুরো স্যুটের সম্পূর্ণ আউটপুট) + `~/workspace/your_files/phase-ao-boot-log.txt` (`LIVE_BOOT_AO_OK`)।
- লাইভ বুট: `tools/live-boot-check-ao.js` — health 200, sessions/{id} / admin/stats / mcp-clients অথ ছাড়া 401, `/v1/models` alias-only — `LIVE_BOOT_AO_OK`।

## ৯. চেক

- হিডেন চর: **49** (বেসলাইন; ফেজ AO-র ফাইলে 0) — `.verify/` মুছে তারপর চেক।
- কোডে বাংলা: **0** (বদলানো ৭টা JS ফাইলে)।
- `node --check`: বদলানো ৭টা ফাইল সব pass।
- `api.js`: 3,452 → **3,500 লাইন**।

## ১০. গ্যাপ চেক — বদলায়নি

`document/FEATURE-GAP-CHECK.md` বদলানো হয়নি — রিভিউ ফাইন্ডিং গ্যাপ রো নয়, আর কোনো ফিক্স কোনো রো-র সত্য বদলায়নি। COVERED-NEW 49 / GAP 0 / DROPPED 1 — আগের মতোই (49+37+27+18+0+1 = 132)।

## ১১. পাজল নোট

টুকরো ৯৯ — `document/PUZZLE-NOTES.md`।

## ১২. UNVERIFIED / বাকি

- `GET /api/admin/mcp-connections` (`api.js:2561-2566`) admin-only (`requireAdmin()` আছে), কিন্তু এখনো কাঁচা `listServers()` ফেরত দেয় — A-6-এর একই শ্রেণির লিক, admin-দের কাছে। রিভিউ Batch 1-এ এটা flag করেনি, তাই এই ফেজে ছোঁয়া হয়নি — সিদ্ধান্ত দরকার (admin-দের কাছেও ছাঁটা আকৃতি, নাকি admin surface হিসেবে রাখা)।
- Batch 2 (mission waste: debate উত্তর ফেলে দেওয়া, `/v1/models`, চ্যাট history) আর Batch 3 (wire-or-doc) — শুরু হয়নি; ভাইয়ার নির্দেশের অপেক্ষায়।
- মডেল সার্ভার (gpu.zombiecoder.my.id) ২০২৬-১২-০৭ থেকে down (Cloudflare 1033) — লাইভ মডেল পথ এখনো বন্ধ; শুধু ক্যানড প্রোভাইডার চলে। লাইভ গেট এখনো খোলা (`CUSTOM_PROVIDER_1_KEY` ভাইয়া নিজে `.env`-এ বসাবেন)।
- UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা (২০২৬-১২-০৫ থেকে); আসল ব্রাউজার থেকে রুট চেক হয়নি।

## ১৩. পুশ

**পুশ হয়নি।** পুশের পথ `~/workspace/phase-ao-push-paths.txt`-এ। পুশ শুধু মেইন চ্যাট থেকে, ভাইয়ার কথায় + তার নিজের allow ট্যাপে।
