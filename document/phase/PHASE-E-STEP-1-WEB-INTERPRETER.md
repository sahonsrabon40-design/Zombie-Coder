# ফেজ E ধাপ ১ — ওয়েব ইন্টারপ্রেটার সীমানা

**তারিখ:** ২০২৬-১১-৩০
**নিয়ম:** ওয়েব লেয়ার পাতলা থাকবে — input → classify → intent → route → delegate। ফাইল, কম্পাইল, টুল — সব সীমানার ওপারে। ইন্টারপ্রেটার দ্বিতীয় api.js হবে না। (PLAN-V2 §৫)

## পাওয়া গেছে (GitHub read-only, zombiebd)

- `modules/chat-interpreter.js` (৫,২২৮ অক্ষর) — ওয়েব-চ্যাটই একমাত্র চ্যানেল, ভুল চ্যানেলে hard error (`ZC_CHAT_CHANNEL`), `classifyIntent` আসে `./intent` থেকে, `WEB_CHAT_TOOLS` আসে `./surface-policy` থেকে। ওয়েব সার্চ injected adapter (`webSearch(query)`) — হার্ডকোড প্রোভাইডার নেই। রেজাল্ট untrusted data হিসেবে bounded context block-এ ঢোকে (সর্বোচ্চ ৪,০০০ অক্ষর), history ক্যাপ ১০, টুল রেজাল্ট ক্যাপ ৫। মডেলকে সে নিজে ডাকে না — মেসেজ প্যাক বানিয়ে ফেরত দেয়, রুট ডাকে।
- `modules/surface-policy.js` + `docs/SURFACE-POLICY.md` — web-chat শুধু `web_search`, `get_time`, `calculate` দেখে; ফাইল/শেল/privileged টুল কখনো নয়। চ্যানেল চেক hard error, warning নয়।
- তিনটে ওয়েব দরজা, একটাই পাইপলাইন: `/api/input` (api.js:17433 → handleMessage 17462), `/v1/chat/completions`, `/api/mission` — রিপোর নিজের পরিকল্পনাতেই লেখা (docs/PLAN-2026-11-24-A2Z.md): একটাই ফাংশন `handleMessage()` পাইপলাইন চালাবে, বাকি এন্ট্রি শুধু HTTP → msg অনুবাদ করবে।
- **প্রজেক্ট ধারণা নেই:** `createProject` / `create_project` — ০ হিট। ওয়েব লেয়ারে প্রতি-প্রজেক্ট working directory বলে কিছু নেই। `modules/workspace-adapter.js` আছে, কিন্তু সেটা OpenCode প্লাগইনের seam (`<project>/.zombiecoder/`), ওয়েবের নয়।
- **স্ট্রিমিং ইন্টেন্ট নেই:** স্ট্রিমিং রুট করে (SSE, Caddy-তে `flush_interval -1`), ইন্টারপ্রেটার চাঙ্ক ফ্রেম করে না।
- **সীমানার প্রমাণ নেই:** chat-interpreter-এ `fs` নেই ঠিকই, কিন্তু সেটা ধরে রাখার মতো কোনো static চেক নেই।

## নতুন (রেফারেন্স কোড, আমাদের রিপো)

- `modules/web/web-interpreter.js` — একটাই এন্ট্রি `interpret(spec)`:
  - চ্যানেল `web-chat` ছাড়া অন্য কিছু → hard error `ZC_WEB_SURFACE` (chat-interpreter-এর ধাঁচে)।
  - `classifyWebInput` — deterministic, কিওয়ার্ড/রেজেক্স, মডেল কল নেই: `chat` / `web_search` / `stream_chat` / `project_create`। মিল না পেলে general-chat fallback, কারণসহ (ফেজ D-র রাউটারের মতো — চুপচাপ নয়)।
  - ফাইল-অনুরোধ (write_file নাম, "write/delete … file/folder", "save to/this") → hard error `ZC_WEB_SURFACE`, কোনো delegate-এই যায় না। "write code" চ্যাটই থাকে — লেখা হিসেবে কোড দেওয়া ঠিক, ডিস্কে লেখা নয়।
  - `project_create` — নাম slug হতে হবে (`validateProjectName`: lowercase করে, `..` / `/` / স্পেস / বাক্য সব reject, অনুমান নয়)। নাম যাচাই করে injected `createProject({name})` ডাকে; delegate `workingDir` না দিলে hard error। ইন্টারপ্রেটার নিজে পাথ বানায় না — পাথ বানানো delegate-এর কাজ (ধাপ ২: working-dir ম্যানেজার)।
  - `stream_chat` (`spec.stream === true`) — injected `streamChat` async iterable ফেরত দিতেই হবে; ইন্টারপ্রেটার চাঙ্ক একটা একটা করে `{type:"chunk"}`-এ ফ্রেম করে, শেষে `{type:"done"}`; পুরো আউটপুট বাফার করে না (টেস্টে গেট দিয়ে প্রমাণ: প্রথম চাঙ্ক আসে delegate শেষ হওয়ার আগেই)।
  - ওয়েব সার্চ — injected `webSearch`, রেজাল্ট normalize (ক্যাপ ৫, title ২০০, url ৫০০, snippet ৫০০), context block-এ "untrusted data" লেবেল (chat-interpreter-এর বাউন্ডই নেওয়া হয়েছে)। সার্চ ফেল করলে error লেখা থাকে, চ্যাট তবু চলে।
  - কার্যকর allowlist শুধু `web_search` — surface-policy-তে `get_time`/`calculate` লেখা থাকলেও ফেজ C-তে প্রমাণিত ওরা ক্যাটালগে নেই (মরা নাম), তাই অফার করা হয় না। `DOCUMENTED_WEB_CHAT_TOOLS`-এ লেখা আছে, পার্থক্যটা টেস্টে ধরা আছে।
- `modules/web/test-web-interpreter.js` — **৭৩/৭৩ PASS**: static সীমানা প্রমাণ (ফাইলে `require(` নেই, `fs.` নেই, `fetch(` নেই, `child_process` নেই, `process.env` নেই, URL নেই) + ফাংশন টেস্ট + UX টেস্ট (সিমুলেটেড ওয়েব সেশন: সার্চ, প্রজেক্ট তৈরি, ফাইল-অনুরোধে hard error)।

## ভুল ধরা (এই ধাপে)

- প্রথম টেস্টে "save this for later"-কে চ্যাট ধরেছিলাম — ভুল। "save this" সেভ-অনুরোধই; web-chat-এ সেভ করার ক্ষমতা নেই, তাই fail-closed হিসেবে hard error-ই ঠিক। টেস্ট ঠিক করা হয়েছে, রেজেক্স নয়।

## খোলা (পরের ধাপে)

- ধাপ ২ — working-dir ম্যানেজার: `createProject`-এর ভেতরে পাথ বানানো, রুটের ভেতরে থাকা, অন্য প্রজেক্টের ফাইল না ছোঁয়া, global বনাম working dir রুট নিয়ম (ফেজ I-এর সাথে মিলিয়ে)।
- `get_time`/`calculate` মরা নাম — ক্যাটালগে যোগ হবে, নাকি surface-policy থেকে মুছবে, সিদ্ধান্ত বাকি (ফেজ C-র খোলা পয়েন্টই)।
- লাইভ স্ট্রিমিং end-to-end যাচাই হয়নি — লাইভ গেটে (কোলাব এন্ডপয়েন্ট) দেখতে হবে।
- `interpret` মেসেজ প্যাক বানায়, মডেল ডাকে না — api.js-এ বসানোর সময় রুটকে `handleMessage`-এর সাথে মেলাতে হবে (তিন দরজা, এক পাইপলাইন — রিপোর নিজের পরিকল্পনাই এটা বলে)।
