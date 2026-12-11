# Phase AW — Frontend (/chat + /admin), Registration API, Laravel Integration Doc, MCP User Connect

> অবস্থা: তৈরি ও যাচাই শেষ। **পুশ হয়নি** — পুশ ভাইয়ার ট্যাপের অপেক্ষায়।

## ১. কী বানানো হলো (৫টি আইটেম)

### ১.১ GET /chat — চ্যাট পাতা (userId সহ)
- ভিত্তি ভাইয়ার নিজের `zc-chat.html` (Drive)। Canvas + ফাইল/ছবি আপলোড + `/v1/chat/completions` — সব রাখা হয়েছে।
- userId ঢোকানো হয়েছে তিন জায়গায়: সেটিংসে User ID ইনপুট, `?userId=` প্যারামিটার (প্যারামিটার জিতলে stored profile-ও আপডেট হয়), আর প্রত্যেক চ্যাট কলে OpenAI `user` ফিল্ড।
- বেস URL ডিফল্ট same-origin (`location.origin`) — কোনো হার্ডকোড করা পোর্ট নেই।
- সোর্সের ব্যক্তিগত ডিফল্ট প্রোফাইল (নাম/ইমেইল) মুছে ফেলা হয়েছে — কোথাও ব্যক্তিগত তথ্য নেই।
- `index.html` নেওয়া হয়নি — ওটা ব্রাউজার থেকে সরাসরি তৃতীয় পক্ষের API (rss2json, duckduckgo, wikipedia) ডাকে।

### ১.২ GET /admin — অ্যাডমিন পাতা (খোলস মাত্র)
- ভিত্তি ভাইয়ার `450.html` — কিন্তু ওটা **অন্য গেটওয়ের** ড্যাশবোর্ড ছিল (বেস `http://127.0.0.1:5010`, `/admin/*` রুট)। প্রত্যেক কল আমাদের আসল রুটে (`/api/*`, পোর্ট env থেকে) বদলে দেওয়া হয়েছে।
- যা বদলানো হয়েছে: মডেল/প্রোভাইডার/ইউজার/রিকোয়েস্ট/সেশন/মেট্রিক্স/রুট/MCP লোডার, মডেল enable/disable (load/unload-এর বদলে), প্রোভাইডার save (আমাদের save শেপে), ইউজার তৈরি (role admin/user, রেসপন্সে `apiKey`), ইউজার disable (DELETE নয়, PUT `{enabled:false}`), হেলথ চেক (`{ok, servedModels}`), কনসোল স্যাম্পল (শুধু আমাদের রুট)।
- যা নেই বলে সৎভাবে জানানো হয় (টোস্ট, ভুয়া সাকসেস নয়): মডেল load/unload, per-model context length, প্রোভাইডার schema ভিউ, মেমরি probe/pointers/clear, লগ ফাইল ভিউ, লাইভ মেট্রিক্স সকেট, MCP enable/disable টগল।
- **সাবটাইটেল/ছোট লেখা সরানো হয়েছে** (ভাইয়ার নির্দেশ): ৭টি `<p class="sub">`, ৪টি কুইক-অ্যাকশন বর্ণনা, users পাতার subtitle। শুধু একটা রাখা হয়েছে — চাবি একবার দেখানোর সতর্কবার্তা (নিরাপত্তার নোটিশ বলে)।
- HTML শুধু খোলস — সব অ্যাডমিন ফিচার API-তে থাকে; HTML-এ কোনো লজিক যায়নি।
- ফন্ট রাখা হয়েছে।

### ১.৩ Registration API — অ্যাডমিন অনুমোদন সহ
- `POST /api/auth/register` (public): `{name, contact}` → 201 `pending`। চাবি এখানে আসে না।
- `GET /api/admin/registrations` (admin): pending সবার আগে।
- `POST /api/admin/registrations/:id/approve` (admin): Phase M `createUser` দিয়ে ইউজার বানায় (role সবসময় `user` — রেজিস্ট্রেশনে কখনো অ্যাডমিন নয়), চাবি **একবারই** ফেরত দেয়। সিদ্ধ হয়ে গেলে আবার approve → 409 `registration-decided` (দ্বিতীয় চাবি নেই)।
- `POST /api/admin/registrations/:id/reject` (admin): শুধু স্ট্যাটাস বদলায়।
- রেট-লিমিট (এক জায়গায়, `lib/registration.js`): IP-তে ঘণ্টায় ৫, contact-এ দিনে ৩, এক contact-এ একটা pending (দ্বিতীয়টা 409)। লগে contact মান থাকে না।
- **ডিজাইন সিদ্ধান্ত (লেখা থাকল):** প্রস্তাব ছিল "name + requested credential" — বানানো হয়েছে "name + contact"। কারণ: চাবি ইউজার নিজে বেছে নিলে দুর্বল/ডুপ্লিকেট চাবির ঝুঁকি; অ্যাডমিন অনুমোদনের সময় গেটওয়ে চাবি বানিয়ে একবার দেখায় — এটাই Phase M-এর নিয়ম।

### ১.৪ Laravel ইন্টিগ্রেশন ডক
- `document/LARAVEL-INTEGRATION.md` — শুধু যাচাই করা রুট, মেথড/পাথ/হেডার/বডি/সাকসেস/এরর সহ।
- অ্যাডমিন টোকেন ফ্লো: আমাদের প্রজেক্টের অ্যাডমিন API key → `POST /api/auth/verify` → 24h সেশন টোকেন → Bearer দিয়ে অ্যাডমিন রুট। `GET /api/verify-session?token=` দিয়ে যেকোনো সময় যাচাই।
- **সত্যিটা লেখা আছে:** `X-Admin-Token` মূল গেট মানে না — Laravel থেকে ওই হেডার পাঠালে 401 আসবে। Bearer বা `x-api-key`-ই চলবে।

### ১.৫ MCP user connect — নিজের কানেকশন
- Phase AV ছিল শুধু অ্যাডমিন connect। এখন ইউজারও পারে:
  - `POST /api/connectors/:name/connect` (নিজের ক্রেডেনশিয়াল, `enc:v1` এনক্রিপ্ট, user-scoped)
  - `GET /api/connectors/:name` (নিজের স্ট্যাটাস, চাবি ছাড়া; না থাকলে শেয়ার্ড স্ট্যাটাস)
  - `DELETE /api/connectors/:name/disconnect` (শুধু নিজেরটা; শেয়ার্ড মোছা যায় না → 404)
  - `GET /api/connectors` (নিজের + শেয়ার্ড স্ট্যাটাস)
- কাস্টমার এন্ডপয়েন্ট `POST /api/connectors/:connector/call` এখন **নিজেরটা আগে, না থাকলে শেয়ার্ড** (`getEffectiveConfig`)। অন্য ইউজারের ক্রেডেনশিয়াল কখনো ব্যবহার হয় না।
- DB: `connector_configs`-এ `user_id` কলাম (NULL নয়, `''` = অ্যাডমিন/শেয়ার্ড); পুরনো টেবিল থাকলে মাইগ্রেশন করে পুরনো রো শেয়ার্ড হিসেবে বাঁচিয়ে রাখে।

## ২. এই ফেজে পাওয়া আসল বাগ (২টি)

1. **রেজিস্ট্রেশন approve/reject রুট 404 দিচ্ছিল।** `lib/registration.js`-এর `isRoutingRoute`-এ `!rest.includes("/")` শর্ত ছিল — কিন্তু `reg_xxx/approve`-এ `/` আছেই, তাই রুট কখনো মিলত না। ঠিক করা হয়েছে: `parts.length === 2 && (approve|reject)`। টেস্ট প্রথম রানে ধরা পড়ে (41/49), ঠিক করে 49/49।
2. **টেস্টের এনক্রিপশন চেক ভুল ছিল** (কোড নয়): `credentials` কলামে `{fields, values}` JSON থাকে, প্রত্যেক value আলাদা করে `enc:v1:` — পুরো কলাম `enc:v1:` দিয়ে শুরু হয় না। টেস্ট ঠিক করা হয়েছে (প্রত্যেক value যাচাই)।

## ৩. যাচাই (প্রমাণ)

- নতুন টেস্ট `tests/test-phase-aw.js`: **49/49**। কভার: register → pending → approve → key verify → chat; ডুপ্লিকেট 409; non-admin approve 403; approve অজানা 404; সিদ্ধ রো-তে approve 409; reject → approve 409; রেট-লিমিট (ইউনিট: contact 3/day + IP 5/hour; HTTP: 5 insert পাস, ৬ষ্ঠ 429); `/chat` 200 + userId ওয়্যারিং + ব্যক্তিগত তথ্য নেই; `/admin` 200 + stale রুট নেই + 5010 নেই; MCP user connect (own-only, shared fallback, disconnect শুধু নিজেরটা, DB-তে `enc:v1:`)।
- **নেগেটিভ কন্ট্রোল (দুটোই করা হয়েছে, তারপর ফেরত নেওয়া হয়েছে):**
  - approval gate সরালে: 47/49 — "approve decided row 409" ও "approve after reject 409" 200 হয়ে যায় (দ্বিতীয় চাবি বেরোয়)। ফেরত নিয়ে 49/49।
  - user-scoping guard (`userId-mismatch`) সরালে: 48/49 — B-এর কল A-এর userId দিয়ে 200 হয়ে যায়, স্টাবে A-এর টোকেন দেখা যায়। ফেরত নিয়ে 49/49।
- ফুল স্যুট: **3,795 assert, 0 fail** (কাউন্টার 3,442 + static 152 + AR 105 + AV 47 + AW 49)।
- লাইভ বুট: start-all `LIVE_BOOT_STARTALL_OK` + direct `node api.js` (লগ: `phase-aw-boot-log.txt`)।
- curl ট্রান্সক্রিপ্ট: `phase-aw-curl-log.txt` — register → approve → verify → chat (userId সহ) → `/chat` + `/admin` 200 → user MCP connect → নিজের টোকেনে কল।
- Hidden-chars: 54 (বেসলাইন 51; +৩ টেস্ট-রানের বাইনারি DB; বদলানো ফাইলে 0)। বদলানো JS-এ বাংলা 0। Fresh-tree HTML/ডক-এ বাংলা 0 (চ্যাটের বাংলা UI স্ট্রিংগুলো fresh-এ ইংরেজিতে অনুবাদ করা হয়েছে; runbook-এ ভাইয়ার মূল UI লেখা রাখা হয়েছে)।
- `api.js`: 4,750 → **4,813 লাইন** (রেজিস্ট্রেশন + ইউজার-কানেক্টর + পাতা সার্ভিং ওয়্যারিং)।
- PUZZLE-NOTES.md: নতুন পিস নেই (কোনো ফাংশন এক করা হয়নি)।

## ৪. বদলানো ফাইল (runbook)

- নতুন: `lib/registration.js`, `lib/connectors/connector-user.js`, `public/chat.html`, `tests/test-phase-aw.js`, `document/LARAVEL-INTEGRATION.md`, `document/phase/PHASE-AW-FRONTEND.md`
- বদল: `api.js` (রেজিস্ট্রেশন + ইউজার-কানেক্টর রাউটিং, `/chat`+`/admin` সার্ভিং, রুট তালিকা), `public/admin.html` (পুরনো dead ফাইল বদলে adapted 450), `lib/connectors/store.js` (user_id + মাইগ্রেশন + `getEffectiveConfig`), `lib/connectors/actions.js` (নিজেরটা-আগে ফলব্যাক), `lib/connectors/index.js` (barrel), `lib/foundation/db-schema.sql` (`registrations` + `connector_configs.user_id`), `README.md` (রুট তালিকায় register + `/chat` + `/admin` + ইউজার কানেক্টর), `document/STATUS.md`, `document/INDEX.md`
- অ্যাডাপ্টার স্ক্রিপ্ট (আবার চালানো যায়): `~/workspace/tools/adapt-frontend-aw.py`

## ৫. UNVERIFIED (সৎ তালিকা)

- লাইভ Laravel অ্যাপ দিয়ে ইন্টিগ্রেশন — ডক শুধু গেটওয়ের দিকের সত্য।
- লাইভ Meta আচরণ (আসল টোকেন, আসল webhook) — স্টাব দিয়ে যাচাই।
- Caddy/TLS হ্যান্ডশেক — গেটওয়ে loopback-এ plain HTTP; এই হোস্টে যাচাই হয়নি।
- লাইভ ব্রাউজারে `/chat`/`/admin` চালিয়ে দেখা — HTTP 200 যাচাই হয়েছে, ব্রাউজার রেন্ডার হয়নি।
- মডেল সার্ভার এখনো ডাউন (Cloudflare 1033) — চ্যাট যাচাই canned প্রোভাইডার দিয়ে।

## ৬. ভাইয়ার যা লাগবে (কোডের বাইরে)

1. **Meta অ্যাপ + টোকেন** — `POST /api/admin/connectors/:name/connect` দিয়ে (facebook-ads/messenger/whatsapp), আর Meta-তে webhook URL রেজিস্টার করা।
2. **Murubbi ডকের প্লেইনটেক্সট চাবি সরানো** — গেটওয়ের এনক্রিপ্টেড স্টোরে নিয়ে ডক থেকে মুছে ফেলা (কোনো চাবির মান কোড/ডক/টেস্ট/লগে নেই)।
3. **Laravel অ্যাপের চাবি** — অ্যাডমিন API key শুধু Laravel ব্যাকএন্ডের `.env`-এ; ব্রাউজারে নয়।
