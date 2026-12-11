# ফেজ AY — ফ্রন্টএন্ড/অ্যাডমিন সম্পূর্ণকরণ + রিচেক (২০২৬-১২-১২)

ভাইয়ার নির্দেশে পুরো ফ্রন্টএন্ড/অ্যাডমিন আবার যাচাই করে যা নেই তা বানানো হয়েছে।
পুশ হয়নি — ম্যানিফেস্ট তৈরি, পুশ মেইন চ্যাট থেকে ভাইয়ার ট্যাপে হবে।

## ১. রিচেক টেবিল (আগে কী ছিল)

| # | আইটেম | আগে | প্রমাণ |
|---|---|---|---|
| ১ | হোম + রোল রিডাইরেক্ট | partial | হোম/Login/Register/সেশন ছিল; Chat মেনু, ইমেইল লগইন, রোল রিডাইরেক্ট ছিল না |
| ২ | ইমেইল+পাসওয়ার্ড লগইন | missing | শুধু API-key → সেশন ছিল |
| ৩ | অ্যাডমিন সার্ভিস ম্যাপিং UI | backend exists, UI missing | `lib/service-mapping.js` + admin রুট ছিল; `/admin`-এ সেকশন ছিল না |
| ৪ | নো-ম্যাপিং ফলব্যাক | উল্টো আচরণ | ম্যাপিং না থাকলে ৫০১; ছবি গেটে hard-fail |
| ৫ | অ্যাডমিন ইউজার | partial | CRUD/API-key ছিল; ইমেইল/পাসওয়ার্ড/রিসেট/enable/delete UI অসম্পূর্ণ |
| ৬ | মডেল টেস্ট + Playground | partial/ভাঙা | Playground auth ছাড়া, ভুল মডেল মান; প্রতি-মডেল টেস্ট ছিল না |
| ৭ | Sync | exists/partial | ব্যাকএন্ড + Sync All ছিল; sync-এর পর ক্যাটালগ refresh ওয়্যার ছিল না; env প্রোভাইডারের probe ভুল ঠিকানায় যেত |
| ৮ | এজেন্ট → মডেল ম্যাপিং | backend exists, UI missing | `GET/POST /api/admin/agents` ছিল; অ্যাডমিন পেজ ছিল না |
| ৯ | চ্যাট সার্চ + সার্ভার সেশন | সার্চ exists, সার্ভার সেশন missing | সার্চ গেটওয়ে দিয়ে যেত; থ্রেড শুধু localStorage-এ |
| ১০ | অ্যাডমিন সেশন ম্যানেজমেন্ট | partial | সেশন লিস্ট/সার্চ ছিল; ইউজার-গ্রুপ কথোপকথন ব্যবস্থাপনা ছিল না |
| ১১ | অ্যাডমিনে কানেক্টর | backend exists, UI missing | admin রুট ছিল; UI + কে-কোনটা-ব্যবহার-করে ভিউ ছিল না |
| ১২ | প্যানেল থেকে প্রোভাইডার | mostly exists | add/edit/toggle/sync/delete ছিল; প্রোভাইডার Test বাটন ছিল না |
| ১৩ | সেটআপ স্ক্রিপ্ট | `scripts/setup.sh` missing | `scripts/install.sh` + edge ইনস্টলার ছিল |

আরেকটা অসংগতি ধরা পড়েছে: fresh ট্রির `lib/admin-routes.js`-এ ফেজ AW-র
`GET /api/admin/models` ব্লক ছিল না (রানবুকে ছিল)। AY-র byte-identical সিঙ্কে ঠিক হয়েছে।
আরেকটা: AW টেস্ট AX-এর পর থেকে ৪৮/৪৯ ছিল (chat.html বদলে যাওয়ায় পুরনো
`settingUserIdInput` অ্যাসারশন) — আলাদা করে যোগ করা ৪৯ সংখ্যাটা stale ছিল।
অ্যাসারশন আসল ওয়্যারিং (`requestPayload.user` + `conversation_id`) যাচাই করে
আবার ৪৯/৪৯।

## ২. যা বানানো হয়েছে

- **হোম:** হেডারে Login / Registration / Chat মেনু। ইমেইল+পাসওয়ার্ড বা API key
  দিয়ে লগইন; রোল অনুযায়ী user → `/chat`, admin → `/admin`। Accept negotiation
  আর রেজিস্ট্রেশন ফ্লো আগের মতোই।
- **লগইন:** `POST /api/auth/login` — scrypt হ্যাশ (`node:crypto`, timing-safe
  compare), অজানা ইমেইলেও dummy-hash burn (timing oracle কমাতে), জেনেরিক ৪০১,
  rate limit (env SSOT: `LOGIN_RATE_LIMIT_MAX`/`LOGIN_RATE_WINDOW_MS`, ৪২৯ +
  Retry-After)। API-key auth, Laravel ফ্লো, রেজিস্ট্রেশন approval অক্ষত।
  `POST /api/auth/change-password` নিজের পাসওয়ার্ড বদলায়।
- **ডিফল্ট অ্যাকাউন্ট seed:** একটাই bootstrap seed-এ create-if-missing —
  অ্যাকাউন্ট থাকলে কিছুই বদলায় না (বদলানো পাসওয়ার্ডও নয়), না থাকলে তৈরি হয়।
  মান env থেকে (`ADMIN_EMAIL`/`ADMIN_PASSWORD`/`DEFAULT_USER_EMAIL`/
  `DEFAULT_USER_PASSWORD`), না থাকলে `lib/env.js` DEFAULTS (একটাই SSOT)।
  অ্যাডমিনের মান ভাইয়ার নিশ্চিত করা; ডিফল্ট ইউজারের মান এখনো placeholder
  (নিশ্চিত হলে বদলাবে)। পাসওয়ার্ড scrypt হ্যাশে থাকে, কখনো লগ/রেসপন্সে নয়।
  ডিফল্ট পাসওয়ার্ড সক্রিয় থাকলে বুট লগে WARNING + অ্যাডমিন প্যানেলে ব্যানার।
- **সার্ভিস ম্যাপিং UI:** `/admin`-এ Service Mapping — audio/video/image,
  প্রোভাইডার অনুযায়ী গ্রুপ করা চেকবক্স (multi-select, একাধিক প্রোভাইডার/মডেল),
  বর্তমান ম্যাপিং দেখায়, Save-এ diff করে POST/DELETE। ক্যাটালগের জন্য নতুন
  admin-only `GET /api/admin/provider-models` — **নোট:** ম্যাপিং ড্রপডাউনের
  জন্য এই admin-only এন্ডপয়েন্ট আসল মডেল নাম ফেরত দেয় (অ্যাডমিন UI
  loopback-only); সাধারণ ক্লায়েন্ট alias-ই দেখে, নিয়ম বদলায়নি।
- **নো-ম্যাপিং ফলব্যাক (ফেজ AT থেকে আচরণ বদল):** সার্ভিসে মডেল ম্যাপ না থাকলে
  আর ৫০১ নয় — টেক্সট/প্রম্পট স্বাভাবিক চ্যাট লুপে যায়, সৎ JSON ফেরত আসে
  (`mapped:false`, `fallback:"chat-completion"`, সার্ভিসের নাম, মডেলের উত্তর)।
  ভুয়া অডিও/ভিডিও বাইট কখনো নয়; মডেল উত্তর দিতে না পারলে সৎ এরর।
  অজানা alias চাইলে ৪০৪ (চুপচাপ অন্য মডেল নয়)। ম্যাপ করা মডেল কিন্তু
  অ্যাডাপ্টার নেই — আগের মতো সৎ ৫০১। ছবি অংশে image ম্যাপিং না থাকলে
  honest placeholder টেক্সট দিয়ে completion হয়, মডেল সৎ উত্তর দেয়।
  ফেজ AT ডক ঐতিহাসিক হিসেবে থাকে; STATUS/INDEX/README-তে বদল লেখা হয়েছে।
- **অ্যাডমিন ইউজার:** ইমেইল/পাসওয়ার্ড/রোল দিয়ে তৈরি, তালিকায় সংরক্ষিত তথ্য
  (হ্যাশ/কী কখনো নয়), পাসওয়ার্ড রিসেট, enable/disable, delete — last-admin
  গার্ড অক্ষত (delete/demote/disable তিনটেই আটকায়)।
- **মডেল টেস্ট + Playground:** প্রতি মডেলে Test বাটন — আসল প্রোভাইডার কল,
  সৎ ফল, alias-safe (`POST /api/admin/models/test`, admin-only)।
  Playground অ্যাকশন `/chat?model=<alias>`-এ নেয়, মডেল preselected।
- **Sync:** Sync All + প্রতি-প্রোভাইডার sync-এর পর ক্যাটালগ/ম্যাপিং refresh।
  আসল ভুল ঠিক: env প্রোভাইডারের DB রো-তে base URL থাকে না বলে sync/test
  probe `http://localhost`-এ যেত — এখন env resolver থেকে আসল base URL।
  প্যানেলের প্রোভাইডার Test বাটনও যোগ (ব্যাকএন্ড আগেই ছিল)।
- **এজেন্ট → মডেল:** `/admin`-এ Agents পেজ — প্রতি এজেন্টে প্রোভাইডার-মডেল
  ড্রপডাউন, DB-তে সেভ, বুট কখনো overwrite করে না। পরের চ্যাটে ব্যবহার
  ক্যানড প্রোভাইডারে প্রমাণিত।
- **চ্যাট:** web search গেটওয়ে দিয়ে end-to-end যাচাই (ক্যানড সার্চ মার্কার
  উত্তরে)। প্রতি-ইউজার কথোপকথন সার্ভারে (`chat_conversations`/
  `chat_messages` টেবিল + `/api/chat/conversations` CRUD, মালিকানা-স্কোপ);
  চ্যাট পেজ restore + পর্যায়ক্রমিক sync করে; `conversation_id` পাঠালে
  গেটওয়ে নিজেও টার্ন পারসিস্ট করে।
- **অ্যাডমিন সেশন:** `GET /api/admin/sessions` ইউজার অনুযায়ী গ্রুপ —
  লগইন সেশন (টোকেন-মুক্ত), connect সেশন (alias-সহ), কথোপকথন সংখ্যা;
  কথোপকথন দেখা/মোছা admin-only। `GET /api/sessions` এখন non-admin-এর
  জন্য নিজেরটাই (আগে সবাই সবারটা দেখত — অসংগতি ঠিক)।
- **কানেক্টর:** `/admin`-এ Connectors সেকশন — facebook-ads/messenger/
  whatsapp স্ট্যাটাস, connect/disconnect (বিদ্যমান admin রুট), আর
  `GET /api/admin/connector-usage` দিয়ে কে কোন কানেক্টর ব্যবহার করে
  (shared/own, audit সংখ্যা; সিক্রেট কখনো নয়)।
- **সেটআপ স্ক্রিপ্ট:** নতুন `scripts/setup.sh` — Linux-এ Node ২৪+ চেক/ইনস্টল
  (অফিসিয়াল tarball, SHA256 যাচাই), Caddy না থাকলে apt/dnf/pacman শাখায়
  guarded idempotent ইনস্টল, বিদ্যমান edge টেমপ্লেট থেকে Caddyfile রেন্ডার,
  `.env` না থাকলে তৈরি (কখনো overwrite নয়), বুট দিয়ে DB seed, গেটওয়ে +
  Caddy স্টার্ট, URL ছাপে। `--dry-run`/`--check`/`--yes`/`--skip-caddy`/
  `--no-start`। `start.js`/`start.sh` অক্ষত।

## ৩. প্রুফ

- `tests/test-phase-ay.js` **৯৬/৯৬** (ক্যানড প্রোভাইডার + ক্যানড সার্চ,
  env-এ টেস্ট-শুধু ক্রেডেনশিয়াল)।
- নেগেটিভ কন্ট্রোল ২টা: seed-overwrite গার্ড সরালে ৬১/৯২ (৩১ fail);
  কথোপকথন মালিকানা গার্ড সরালে ৯১/৯২ (ownership fail)। দুটোই
  byte-identical restore (sha256 যাচাই)।
- পুরনো টেস্ট আপডেট শুধু ইচ্ছাকৃত আচরণ-বদলে: AS (ছবি placeholder,
  অডিও ফলব্যাক), AT (খালি সার্ভিস ফলব্যাক, অজানা alias ৪০৪), AX (হোমে
  ইমেইল+পাসওয়ার্ড), AW (আসল userId ওয়্যারিং)। কোনোটা দুর্বল করা হয়নি —
  AS ৭১/৭১, AT ৪২/৪২, AX ৬৭/৬৭, AW ৪৯/৪৯।
- ফুল স্যুট: counters ৩,৬০৫ + static ১৫২ + AR ১০৫ + AV ৪৭ + AW ৪৯ =
  **৩,৯৫৮ assert, ০ fail**।
- লাইভ বুট: start-all `LIVE_BOOT_STARTALL_OK` + সরাসরি `node api.js`
  `LIVE_BOOT_AY_DIRECT_OK`; বুট লগে ডিফল্ট-পাসওয়ার্ড WARNING (মান ছাড়া)।
- curl ট্রান্সক্রিপ্ট: হোম মেনু, admin/user লগইন রোলসহ, ভুল পাসওয়ার্ড
  ৪০১, ক্যাটালগ, ৩-মডেল multi-select ম্যাপিং, ম্যাপড ৫০১, unmap-এর পর
  ফলব্যাক JSON, ভিডিও ফলব্যাক, ইউজার CRUD, মডেল টেস্ট, প্রোভাইডার
  টেস্ট+sync, এজেন্ট ম্যাপিং, web search, কথোপকথন, অ্যাডমিন সেশন,
  কানেক্টর স্ট্যাটাস/usage — সিক্রেট redacted।
- হিডেন চর ৫৪ (বেসলাইন; AY ফাইলে ০)। কোডে বাংলা ০ (chat.html-এর জানা
  `\u09xx` সার্চ-কীওয়ার্ড escape আগের মতোই, নতুন যোগ হয়নি)।
- `api.js` ৪,৯৩৩ → ৫,৫৮৭ লাইন।

## ৪. UNVERIFIED

- `/`, `/chat`, `/admin`-এর লাইভ ব্রাউজার রেন্ডার (AY UI স্ক্রিপ্টসহ) —
  এই পরিবেশে ব্রাউজার প্রুফ হয়নি; ভাইয়ার মেশিনে একবার খুলে দেখতে হবে।
- `scripts/setup.sh`-এর আসল প্যাকেজ ইনস্টল + Caddy TLS হ্যান্ডশেক —
  `bash -n` + dry-run যাচাই হয়েছে, আসল ইনস্টল হয়নি।
- লাইভ মডেল উত্তর (সার্ভার down, Cloudflare 1033), লাইভ Meta, লাইভ
  Laravel app, লাইভ DuckDuckGo — আগের মতোই।
- ডিফল্ট ইউজার ক্রেডেনশিয়াল placeholder — নিশ্চিত মান এলে বদলাবে।
- আসল অডিও/ভিডিও প্রসেসিং — ম্যাপ করা মডেলেও অ্যাডাপ্টার নেই, সৎ ৫০১।

## আপগ্রেড-বুট ফিক্স (2026-12-12, পুশের পর ধরা পড়েছে)

র‍্যাম মাপতে গিয়ে পুরনো (pre-AY) ডেটাবেজে বুট করে দেখা গেছে:
`db-schema.sql`-এর `idx_users_email` ইনডেক্স মাইগ্রেশনের আগেই চলত,
তাই email কলাম না থাকা পুরনো ডেটাবেজে বুট ক্র্যাশ করত
(`no such column: email`)। ফিক্স: ইনডেক্স এখন শুধু
`ensureUserColumns` বানায় (কলাম যোগের পর); স্কিমা ফাইলে নেই।
রিগ্রেশন টেস্ট যোগ হয়েছে (pre-AY আকৃতির ডেটাবেজে child-process
বুট, সিডেড অ্যাডমিন লগইন, পুরনো রো সংরক্ষিত) — AY টেস্ট এখন
৯৬/৯৬, স্যুট ৩,৯৫৮/০। নেগেটিভ কন্ট্রোল: ইনডেক্স ফেরত বসালে
আপগ্রেড কেস ফেল করে (বুট ক্র্যাশ), ফিক্সে পাস।
