# ফেজ AG — GET /api/transports (#৭৯)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #৭৯ `GET /api/transports` → COVERED-NEW (COVERED-NEW ৪১ → ৪২, GAP ৮ → ৭, DROPPED ১; যোগফল ৪২+৩৭+২৭+১৮+৭+১ = ১৩২)
- টেস্ট: ইউনিট ১০ নতুন + e2e ৩৭/৩৭; ফুল স্যুট ২,৭৩৬ assert, ০ fail (৫৮টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AG_OK`
- লগ: `~/workspace/your_files/phase-ag-test-log.txt` (পুরো স্যুট — SUM ২,৬০০ + ১৩৬ static = ২,৭৩৬, ০ fail) + `~/workspace/your_files/phase-ag-boot-log.txt` (`LIVE_BOOT_AG_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AG-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ২,৯৪২ → ২,৯৭৭ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/transports` ছিল (`zombiebd-copy/api.js:13150` —
"the admin Transport page reads this")। অ্যাডমিন প্যানেলের রুট ছিল:
প্যানেলের প্রতিটা রিকোয়েস্ট অ্যাডমিন টোকেন নিয়ে যেত
(`tests/admin-chat-e2e-check.js` panel routes — সব রুটে `adminHeaders()`),
আর রুটটা `guarded` (admin-only) তালিকায় ছিল না — গেটটা ছিল প্যানেল
টোকেন, আলাদা admin চেক নয়। ফেরত দিত: ছয়টা ট্রান্সপোর্ট
(http/https/uds/grpc/stdio/websocket) + `providers` ব্লক (প্রোভাইডার
id-র তালিকা) + `working_dir` + UDS `bound_path`/`paths` + curl কমান্ড
(`PROJECT_ROOT` সহ)।

**ইচ্ছে করে কপি করা হয়নি:** তিনটে জিনিস পুরনো রুটের আকৃতি থেকে বাদ
গেছে, কারণ thin গেটওয়ের নিয়ম ওগুলো নিষেধ করে —

1. **absolute পাথ নেই।** `working_dir`, `bound_path`, `paths`, curl
   কমান্ডের `PROJECT_ROOT` — সব absolute সার্ভার পাথ। M4 নিয়ম
   (`/api/sessions`-এর `archive_dir` বাদ দেওয়ার মতো) এখানেও প্রযোজ্য:
   ইনভেন্টরিতে পাথ থাকলে সেটা তথ্য নয়, লিক।
2. **providers ব্লক নেই।** প্রোভাইডার/মডেল রাউটিং টার্গেট, ট্রান্সপোর্ট
   নয় — পুরনো রুটের মন্তব্যেই লেখা ছিল ("Providers and models are
   routing targets, not transports")। প্রোভাইডার id বের করা হতো, অথচ
   রুটের কাজ ট্রান্সপোর্ট তালিকা — তাই ব্লকটা আনা হয়নি।
3. **gRPC/stdio/HTTPS তালিকায় নেই।** পুরনো কোডে ওই সার্ভারগুলো ছিল
   (optional ইন-প্রসেস TLS + HTTP/2)। thin গেটওয়ে ওগুলো বাঁধে না —
   TLS Caddy-র দায়িত্ব (Phase H সিদ্ধান্ত), gRPC/stdio মডিউল আছে কিন্তু
   লিসেনার হিসেবে চলে না। যা বাঁধা হয় না, তাকে "disabled" বলে সাজানো
   মানে বানানো তথ্য — তাই ইনভেন্টরি শুধু অ্যাডাপ্টার যা আসলেই চালায়,
   সেটাই বলে।

## কী বানানো হয়েছে

**`describePublic()` — `transport/transport-adapter.js`** (Phase AE-র
`describe()`-এর নিরাপদ projection, #৭৯-ই পড়ে):

| ফিল্ড | উৎস | নোট |
|---|---|---|
| `listeners.tcp` | `describe()` | listening/host/port — PORT env-এরটাই |
| `listeners.ws` | `describe()` | paths (`/`, `/ws`), originGate, authFirst |
| `listeners.uds` | `describe()` | enabled/listening **শুধু** — `paths`/`boundPath` বাদ |
| `modes` | `describe()` | http (single handler) + sse (http-response) |
| `connections` | রেজিস্ট্রি | total + byType (tcp/ws/uds) — গোনা, বানানো নয়; remote IP কাউন্টে আসে না |

`describe()` নিজে বদলায়নি — ওটা internal ইনভেন্টরি, bound path সহ
থাকে (বুট লগ/ইউনিট টেস্টের দরকার)। `describePublic()`-ই একমাত্র
জায়গা যেখানে "কী বেরোবে" ঠিক হয় — রুট শুধু ওটা ডাকে, নিজে ফিল্টার
করে না।

**রুট — thin `api.js`** (`GET /api/events`-এর ঠিক পরে):

- **admin-only।** পুরনো রুট শুধু অ্যাডমিন প্যানেল পড়ত, কখনো anonymous
  নয় — thin গেটওয়েতে তার সমতুল্য `requireAdmin()`। হ্যান্ডলারের
  গেট আগেই চাবি ছাড়া ৪০১ দেয়; non-admin ইউজার ৪০৩
  (`admin-role-required`, `/api/domain`-এর মতোই)। সার্ভার-internals
  (পোর্ট, UDS অবস্থা, কানেকশন সংখ্যা) দেখার অধিকার শুধু অ্যাডমিনের —
  এটা সিদ্ধান্ত, ডিফল্ট নয়।
- **fail-closed।** বুট ছাড়া অ্যাডাপ্টার না থাকলে ৫০৩
  (`transport-unavailable`) — বানানো ইনভেন্টরি কখনো নয়।
- **উত্তর:** `{ok, generated_at, transports: describePublic(),
  pusher: state.pusher ? state.pusher.describe() : null}` — pusher
  অংশ ফেজ AF-র `describe()` (চ্যানেল mission-barisal, লাইভ
  subscriber কাউন্ট, ক্যাপ, delivered/dropped)।
- `GET /` রুটের তালিকায় `"GET /api/transports (admin only)"` যোগ।
- ছোট পরিচ্ছন্নতা: `state` লিটারালে `transport: null` ঘোষণা যোগ —
  এতদিন বুট ধাপ প্রপার্টিটা ঘোষণা ছাড়াই বসাত (কাজ করত, কিন্তু
  `state`-এর বাকি প্রতিটা ফিল্ডের মতো ঘোষিত ছিল না)।

## টেস্টে যা প্রমাণ হয়েছে

**ইউনিট — `transport/test-transport-adapter.js` (৬৭ → ৭৭):** `describePublic()`
শুরুর অবস্থা, UDS-on-এ enabled+listening, JSON-এ কোথাও socket পাথ বা
temp dir নেই, লাইভ TCP সকেট খুললে byType.tcp ১ বাড়ে (আগের কাউন্টের
সাপেক্ষে)। টেস্টের নিজের ভুল ধরা পড়েছে: প্রথম সংস্করণে রেজিস্ট্রি খালি
ধরা হয়েছিল, অথচ fake WS সকেট দুটো (`handleUpgrade` দিয়ে নোট করা)
কখনো close হয় না — fakeSocket `close` ইভেন্ট দেয় না। কাউন্ট এখন
আপেক্ষিক (আগে/পরে), absolute নয় — রেজিস্ট্রির আচরণটাই এমন।

**e2e — `tests/test-phase-ag.js` (৩৭/৩৭, PORT ৫০৫০, fresh DATA_DIR,
ক্যানড প্রোভাইডার):** বুটে adapter + pusher ওয়্যার; চাবি ছাড়া ৪০১,
ভুল চাবি ৪০১, non-admin ৪০৩ (reason `admin-role-required`); অ্যাডমিনে
২০০ — tcp listening + পোর্ট ৫০৫০, ws paths-এ `/ws`, originGate +
authFirst, uds off + কোনো পাথ নেই, modes http+sse, connection কাউন্টের
যোগফল total-এর সমান, listeners/modes `describePublic()`-এর সাথে হুবহু
মিল; body-তে TMP/DATA_DIR পাথ নেই, আসল মডেল নাম নেই, `providers`
ব্লক নেই; `GET /`-এ রুট তালিকাভুক্ত; SSE সাবস্ক্রাইব করলে ইনভেন্টরির
pusher.subscribers ০ → ১, disconnect-এ আবার ০ — কাউন্ট লাইভ, স্ন্যাপশট
নয়।

**ফুল স্যুট — `tools/run-all-tests.sh`:** ৫৮টা ফাইল, SUM ২,৬০০ + ৫টা
counter-ছাড়া ফাইলের ১৩৬ static = **২,৭৩৬ assert, ০ fail**
(আগের ২,৬৮৯ + ইউনিট ১০ + e2e ৩৭)।

**লাইভ বুট — `tools/live-boot-check-ag.js`:** health ২০০, tcp
listening পোর্ট ৫০৫০, uds off, চাবি ছাড়া ৪০১, non-admin ৪০৩, অ্যাডমিনে
২০০ (pusher channel mission-barisal, কোনো পাথ/মডেল-নাম লিক নেই) —
`LIVE_BOOT_AG_OK`।

## করা হয়নি / UNVERIFIED

- **UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা** (২০২৬-১২-০৫ থেকে) — এই
  ফেজ সিদ্ধান্ত নেয়নি; রুট শুধু `enabled: false, listening: false`
  বলে, যেটা সত্যি।
- **আসল ব্রাউজার চেক হয়নি** — রুট curl/fetch দিয়ে যাচাই হয়েছে,
  ব্রাউজার EventSource/প্যানেল থেকে নয় (UNVERIFIED)।
- **per-user scoping নেই** — রুট admin-only, তাই মিশন-প্রতি ফিল্টারের
  প্রশ্ন এখানে ওঠে না; `GET /api/events`-এর মতো সব-সাবস্ক্রাইবার
  প্রশ্নও নয়।
- **সারাংশ টেবিল stale ছিল, ঠিক করা হয়েছে:** `document/FEATURE-GAP-CHECK.md`-এর
  "সারাংশ — গণনা" টেবিলে COVERED-NEW ৪০ / GAP ৯ লেখা ছিল — ফেজ AF
  "বাকি" লাইন আপডেট করলেও টেবিলটা আপডেট করেনি। এই ফেজে টেবিল
  ৪২ / ৭ করা হয়েছে (যোগফল আবার ১৩২)। একই সাথে `document/STATUS.md`-এ
  ফেজ AF-র এন্ট্রিতে `api.js` ২,৯৪৩ লেখা ছিল — আসল ২,৯৪২
  (ফেজ AF-র ডকেই ২,৯৪২) — ১ লাইনের টাইপো ঠিক করা হয়েছে।
- পরের ধাপ: #৮৮ `GET /api/pusher-config` (ফেজ AH)।
