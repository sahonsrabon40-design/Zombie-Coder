# ফেজ AL — GET /api/config/origin (#১১১)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #১১১ `GET /api/config/origin` → COVERED-NEW (COVERED-NEW ৪৬ → ৪৭, GAP ৩ → ২, DROPPED ১; যোগফল ৪৭+৩৭+২৭+১৮+২+১ = ১৩২)
- টেস্ট: ইউনিট ১১/১১ নতুন + e2e ৩৬/৩৬; ফুল স্যুট ৩,০২৯ assert, ০ fail (৬৪টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AL_OK`
- লগ: `~/workspace/your_files/phase-al-test-log.txt` (পুরো স্যুট — SUM ২,৮৯৩ + ১৩৬ static = ৩,০২৯, ০ fail) + `~/workspace/your_files/phase-al-boot-log.txt` (`LIVE_BOOT_AL_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AL-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ৩,২৭৪ → ৩,৩২৩ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/config/origin` ছিল
(`zombiebd-copy/api.js:14067` — "Full origin config")।
ফেরত দিত সার্ভারের নিজের origin পরিচয় + কানেকশন এন্ডপয়েন্ট:

- `origin` (DOMAIN_CFG.name), `version`, `url` (APP_URL নইলে
  `http://localhost:${PORT}`), `domain`, `type`
- `session` — verify URL, `autoCreate: true`, connect endpoint
- `mcp` — http/ws/connect URL
- `tools` — `Object.keys(MCP_TOOLS)` (সব টুলের নাম)
- `identity` — নাম + প্রজেক্ট

**অথ ছিল না** — মন্তব্যে লেখা ছিল "Any client can GET this to
know how to connect. No auth required — this is public info."
কিন্তু লক্ষণীয়: পুরনো রুটের body-তে **allowlist ছিল না** —
কোন origin-কে বিশ্বাস করা হয়, সেটা এই রুট কোনোদিন ফেরত
দেয়নি। আর `url`-এর fallback ছিল `http://localhost:${PORT}` —
PORT env থেকে, হার্ডকোড নয়।

## কী বানানো হয়েছে

**`describe()` — `modules/cors/cors.js` (নতুন export):**
ফেজ AD-র `createCors`-এর read-only projection — লাইভ গেট যা
enforce করে, ঠিক তাই ফেরে: `allowed` (explicit allowlist),
`app_origin` (APP_URL origin, না থাকলে `null`), `refused`
(বুটে refused এন্ট্রি — `*` আর ভুল মান, কখনো honored নয়),
`rules` (মডিউলের চারটে স্থির নিয়ম — wildcard কখনো নয়,
subdomain মেলে না, loopback self-origin, credentials নেই)।
অ্যারে কপি ফেরে — caller গেটের নিজের লিস্ট বদলাতে পারে না।
allowlist-লজিকের কোনো কপি নেই; `parseAllowedOrigins` /
`isOriginAllowed` একটাই জায়গায়, আগের মতো।

**রুট — thin `api.js`** (`POST /api/config`-এর ঠিক পরে —
কনফিগ পরিবার এক জায়গায়):

- **admin-only** (`requireAdmin()`; হ্যান্ডলারের গেটে চাবি
  ছাড়া ৪০১, non-admin ৪০৩ `admin-role-required`)। পুরনো রুট
  public ছিল, কিন্তু তার body-তে allowlist ছিল না — allowlist
  অপারেটরের কনফিগ (সার্ভার কোন origin-কে বিশ্বাস করে), একই
  শ্রেণি `/api/transports` আর `/api/pusher-config`-এর মতো,
  তাই সেটা নতুন করে public করা হয়নি। এটাই fail-closed
  সিদ্ধান্ত; public connection-info চাইলে আলাদা সিদ্ধান্ত
  লাগবে (নিচে UNVERIFIED দেখুন)।
- **উত্তর লাইভ মডিউল থেকে, রুট নিজের কপি রাখে না:**
  `{ok, generated_at, server, allowed, app_origin, refused,
  rules, source_key, read_only}` — `server` পুরনো রুটের
  origin-পরিচয়ের মূল অংশ (name `ZombieCoder`, version
  package থেকে, url = `app_origin` নইলে
  `http://localhost:<PORT>` — পুরনো fallback হুবহু);
  `source_key: "CORS_ALLOWED_ORIGINS"` বলে দেয় মানটা কোথা
  থেকে আসে; `read_only: true` বলে দেয় মিউটেশন নেই।
- **fail-closed:** CORS মডিউল বুট না হলে ৫০৩
  (`cors-unavailable`), কখনো বানানো কনফিগ নয়।
- **read-only, সত্যিই:** এই পাথে POST হ্যান্ডলার নেই —
  হ্যান্ডলারের শেষের ৪০৪-এ পড়ে। allowlist বুটে একবার পড়া
  হয় (`CORS_ALLOWED_ORIGINS`, DB-then-env) — বদলাতে হলে
  সেটিং বদলে restart লাগে; গ্যাপ row-তে মিউটেশন চাওয়া
  হয়নি, তাই বানানো হয়নি।
- **ইচ্ছে করে আনা হয়নি:** পুরনো রুটের `tools` তালিকা —
  `GET /api/tools/manifest` আগেই সেটা দেয়, কপি নয়।
  `session`/`mcp` এন্ডপয়েন্ট URL — `GET /`-এ তালিকাভুক্ত
  আছে। কোনো সিক্রেট, IP, আসল মডেল নাম নেই: allowed /
  refused / app_origin অপারেটরের টাইপ করা origin, rules
  মডিউলের আচরণ, ডেটা নয়।
- **`GET /`-এ রুট তালিকাভুক্ত** (`GET /api/config/origin
  (admin only)`)।
- **নতুন SSOT key নেই** — `CORS_ALLOWED_ORIGINS` আর
  `APP_URL` আগেই `lib/env.js` DEFAULTS-এ আছে (ফেজ AD)।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `modules/cors/test-cors.js` (৫০ → ৬১, +১১ নতুন):**
খালি কনফিগে describe `{allowed: [], app_origin: null,
refused: [], rules}` হুবহু; ভরা কনফিগে allowed শুধু পার্স
হওয়া origin (ডুপ্লিকেট বাদ), app_origin APP_URL origin,
refused-এ `*` আর ভুল মান; describe গেটের নিজের
`allowed`/`refused`-এর সাথে হুবহু; allowed-ই গেট honors
করে, refused কখনো নয়; describe()-এর ফেরত বদলালে গেট
অপরিবর্তিত থাকে (কপি প্রমাণ)।

**e2e — `tests/test-phase-al.js` (৩৬/৩৬, PORT ৫০৫০, fresh
DATA_DIR, ক্যানড প্রোভাইডার):** env allowlist
`https://shop.example.com, http://localhost:3000, *,
not-a-url` + ডুপ্লিকেট, APP_URL
`https://gateway.example.com`; বুটে live allowlist ২টা
origin, refused ২টা; চাবি ছাড়া ৪০১, ভুল চাবি ৪০১,
non-admin ৪০৩ `admin-role-required`; অ্যাডমিনে ২০০ —
`ok`, `generated_at`, server name/version/url (url =
app_origin), allowed/app_origin/refused/rules সব
`state.cors.describe()`-এর সাথে হুবহু, `source_key`
`CORS_ALLOWED_ORIGINS`, `read_only: true`; **রিপোর্ট করা
allowlist-ই গেট honors করে** — allowed Origin-এ CORS
হেডার আসে, disallowed-এ আসে না, allowed origin-এর
subdomain-এও আসে না; POST `/api/config/origin` ৪০৪
`not-found`, তারপরও allowlist অপরিবর্তিত; body-তে TMP /
DATA_DIR পাথ নেই, আসল মডেল নাম নেই, `key` ফিল্ড নেই,
`tools` তালিকা নেই; `GET /`-এ রুট তালিকাভুক্ত।

**টেস্টে ধরা পড়া আসল ভুল ০টা:** প্রথম রানেই ৩৬/৩৬।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৬৪টা ফাইল, SUM
২,৮৯৩ + ৫টা counter-ছাড়া ফাইলের ১৩৬ static = **৩,০২৯
assert, ০ fail** (আগের ২,৯৮২ + ইউনিট ১১ + e2e ৩৬)।

**লাইভ বুট:** health ২০০ (servedModels ১, agents ৯), চাবি
ছাড়া `/api/config/origin` ৪০১, অ্যাডমিনে ২০০ (allowed
`["https://shop.example.com"]`, app_origin
`https://gateway.example.com`, আসল মডেল নাম নেই) —
`LIVE_BOOT_AL_OK`।

## করা হয়নি / UNVERIFIED

- UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা (২০২৬-১২-০৫ থেকে);
  এই ফেজ সিদ্ধান্ত নেয়নি।
- আসল ব্রাউজার থেকে রুট চেক হয়নি।
- পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো
  যায়নি (`ADMIN_TOKEN` + লাইভ Ollama লাগে)।
- `/api/admin/stats` এখনো raw `request_log` ফেরত দেয় (আসল
  মডেল নাম সহ — ফেজ Y ডকের অ্যাডমিন-ব্যতিক্রম অনুযায়ী, এই
  ফেজ সিদ্ধান্ত নেয়নি)।
- পুরনো রুটের public connection-info আকৃতি (origin পরিচয় +
  session/mcp এন্ডপয়েন্ট + tools) public রুট হিসেবে ফেরানো
  হয়নি — allowlist ছাড়া ওই তথ্য `GET /` + `/api/version` +
  `/api/tools/manifest`-এ আছেই, আর allowlist-সহ public রুট
  চাইলে ভাইয়ার সিদ্ধান্ত লাগবে (allowlist public করা নতুন
  exposure হতো)।
- ৫০৩ শাখা (`cors-unavailable`) e2e-তে প্রমাণ হয়নি — CORS
  মডিউল বুটে সবসময় থাকে; শাখাটা fail-closed গার্ড হিসেবে
  আছে।
- allowlist বুট-সময়ের (boot-time) স্ন্যাপশট — রানটাইমে
  `CORS_ALLOWED_ORIGINS` বদলালে রুট পুরনো মানই দেখাবে,
  restart না হওয়া পর্যন্ত। এটা ফেজ AD-র ডিজাইন (বুটে
  একবার পড়া); রানটাইম allowlist বদল গ্যাপ #৮-এর
  `MUTABLE_RUNTIME_KEYS`-এ নেই — আলাদা সিদ্ধান্ত লাগবে।
