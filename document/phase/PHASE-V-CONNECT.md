# ফেজ V — POST /api/connect (গ্যাপ #১৩২)

**তারিখ:** ২০২৬-১২-০৪ ২২:৫০
**কাজ:** P1 গ্যাপ #১৩২ (`POST /api/connect` — একত্রিত handshake/read_file/write_file এন্ডপয়েন্ট)। ডিজাইন `document/DESIGN-CONNECT-AUTH.md` (ভাইয়ার D1/D2/D3 উত্তর, ২০২৬-১২-০৪) — ডিজাইন অনুযায়ীই বানানো হয়েছে, নতুন করে গবেষণা করা হয়নি। P1 এখন ০ — গ্যাপ বাকি শুধু P2-র ১৯টা।

## পুরনো হ্যান্ডলারে কী ছিল (রেফারেন্স — পুনরাবৃত্তি নয়)

- `zombiebd-copy/api.js:16848-17080` — "SECRET HANDSHAKE": `session_id` না দিলেই নতুন সেশন বানিয়ে "You are now trusted as local client" — তারপর `read_file`/`write_file`/এজেন্ট সব খুলে যেত। `{"action":"handshake","client":"evil"}` → `{"verified":true}`; `read_file` দিয়ে প্রজেক্টের `.env` পড়া যেত; একটাই গ্লোবাল `mcpWorkingDir` — এক ক্লায়েন্ট আরেক ক্লায়েন্টের ডির বদলে দিতে পারত। এই নকশার কিছুই ফেরানো হয়নি।

## অথ প্রিসিডেন্স — যেমন বানানো হয়েছে (R1/R2, D1)

প্রতিটা অ্যাকশন এই ক্রমে যাচাই হয় (`handleConnect`, `api.js`):

1. **চাবি থাকলে চাবিই সত্য** — `state.auth.authenticate(req.headers)`। বৈধ চাবি/সেশন → DB-র ভূমিকা (`admin`/`user`)। পড়ার অ্যাকশন (`read_file`, `list_directory`, `info`) যেকোনো ভূমিকা করতে পারে; `write_file`, `mission`, `agent`/`chat` — `admin` ছাড়া ৪০৩।
2. **চাবি না থাকলে keyless সেশন** — বডির `session_id` দিয়ে রেজিস্ট্রি খোঁজা হয়; মিললে, মেয়াদ থাকলে, আর `metadata.keyless === true` হলে — পড়ার অ্যাকশন শুধু। keyless হ্যান্ডশেক (চাবি ছাড়া সেশন বানানো) শুধু তখনই, যখন বুটে `CONNECT_REQUIRE_API_KEY=false` ছিল; ডিফল্ট (`true`) হলে keyless হ্যান্ডশেক ৪০১।
3. **এর বাইরে সব ৪০১** — চাবি নেই, সেশন নেই/ভুল/মেয়াদোত্তীর্ণ → ৪০১; কখনো সেশন বানানো নয়, কখনো নতুন সেশন দিয়ে "রিসেট" নয়।

**সেশন কারটা, তা মেলানো হয়** — অথ হওয়া ইউজার শুধু নিজের সেশনই ব্যবহার করতে পারে (`session.client_id === user.id`); অন্যের সেশন → ৪০১। keyless সেশন ব্যবহার করতে হলে `metadata.keyless === true` লাগবেই — শুধু `session_id` জানলেই হয় না।

**keyless যন্ত্রাংশ** — ফ্ল্যাগটা সেশনের মেটাডাটায় থাকে (`metadata.keyless`), বুটে একবার পড়া সার্ভার-সাইড env থেকে (`CONNECT_REQUIRE_API_KEY`, ডিফল্ট `true`, `resolveSetting` দিয়ে — `modules/config.js`-এর নিয়মে)। ক্লায়েন্টের ইনপুট থেকে কখনো নয়; env পরে বদলালে আগের সেশন বদলায় না (সেশনে স্টোর করা মানই সত্য)। ঝুঁকি সৎভাবে: এটা অপারেটরের opt-in, শুধু লোকাল টেস্টের জন্য — শেয়ার্ড/পাবলিক edge-এ কখনো নয়। keyless সেশনে অথ করা ইউজার নেই, তাই keyless-এ `write_file`/`mission`/`agent` env `false` থাকলেও ৪০৩। "act" ভূমিকা বানানো হয়নি — ভূমিকা `admin`/`user`-ই থাকে (ডিজাইন ডক §৩ দেখো — UNVERIFIED)।

## অ্যাকশন

| অ্যাকশন | কাজ | কে পারে |
|---|---|---|
| `handshake` | `project` স্লাগ → `resolveProjectDir` → নতুন সেশন (`session_id` ফেরত); প্রতি হ্যান্ডশেকে নতুন id — পুরনো সেশন কখনো অন্য প্রজেক্টে rebind হয় না | অথ করা user/admin; keyless শুধু env `false` হলে |
| `read_file` | সেশনের প্রজেক্টের ভেতরে ফাইল পড়া (ফেজ E working-dir ম্যানেজার: slug + realpath walk + dangling-link refusal) | যেকোনো অথ করা ইউজার / keyless সেশন |
| `write_file` | সেশনের প্রজেক্টের ভেতরে ফাইল লেখা | `admin` শুধু |
| `list_directory` | ডিরেক্টরি তালিকা (শুধু নাম, absolute path নয়) | যেকোনো অথ করা ইউজার / keyless সেশন |
| `info` | সেশন + প্রজেক্টের তথ্য (slug/basename শুধু) | যেকোনো অথ করা ইউজার / keyless সেশন |
| `mission` | বিদ্যমান `handleMission` ডাকা হয় (বাজেট/গার্ড/ডিবেট যেমন আছে তেমন) — লজিকের পুনরুৎপাদন নেই | `admin` শুধু |
| `agent` / `chat` | বিদ্যমান `handleChat`/`runChatLoop` ডাকা হয়, সেশনের working dir + session id দিয়ে (persona + SSOT + মেমরি যেমন আছে তেমন) — লজিকের পুনরুৎপাদন নেই | `admin` শুধু |

**সেশন-প্রজেক্ট বাঁধন** — হ্যান্ডশেকে স্লাগ + working_dir দুটোই সেশন মেটাডাটায় থাকে। ফাইল অ্যাকশনের আগে স্লাগ থেকে ডির resolve করে স্টোর করা working_dir-এর সাথে মেলানো হয় — না মিললে ৪০৩ (`session-project-mismatch`)। গ্লোবাল working dir নেই — পুরনো `mcpWorkingDir` প্যাটার্ন ফেরেনি।

**R5 — উত্তরে গোপন কিছু নয়** — absolute path কখনো ফেরত নয় (slug/basename শুধু — টেস্টে উত্তরের JSON-এ DATA_DIR নেই যাচাই করা হয়)। `.env`, `.env.*`, `*.key`, `*.pem`, credential ফাইল পড়া/লেখা যাবে না (`connectFileRefused` deny-list — ৪০৩)। পড়া কনটেন্টে `hasLeak` চেক — লিক প্যাটার্ন মিললে ৪০৩ (`content-refused`)। আসল মডেলের নাম নয়, alias শুধু (উত্তর `sanitizeAnswer` দিয়ে যায় — handleChat-এর নিয়মেই)।

**R6 — সীমা** — বডি `MAX_BODY_SIZE` (১০ MiB, `lib/size-budget.js` থেকে — নিচে "ঠিক করা অসংগতি" দেখো)। পড়া/লেখায় আলাদা ক্যাপ: `CONNECT_READ_MAX_BYTES` / `CONNECT_WRITE_MAX_BYTES` (১ MiB করে, `lib/env.js` DEFAULTS-এ — SSOT একটাই)। ফেজ N রেট-লিমিট লেজার এই রুটেও চলে, `connect` চাবি দিয়ে: এন্ট্রিতে চেক (লিমিট থাকলে ৪২৯ + `retryAfterMs`); mission/agent ডেলিগেট করে `callModel` — প্রোভাইডার ৪২৯ পেলে লেজারে ওঠে (আগের নিয়মেই); আর ডেলিগেট করা কল ৫০৩ হলে আর কোনো প্রোভাইডার ঐ মুহূর্তে লেজারে rate-limited থাকলে `connect` চাবিও ৬০ সেকেন্ডের জন্য লিমিট হয় (callModel-এর ৬০ সেকেন্ডের উইন্ডোই)। অ্যাডমিন রিসেট (`POST /api/rate-limit/reset`) বাকি লেজারের সাথে এটাও মোছে।

**R7 — সীমানা** — বদলায়নি: loopback bind ডিফল্ট, চাবিই সীমানা (Origin নয়, CORS reflect-any নয়), মেশিন ছাড়লে Caddy + TLS + অথ।

## api.js-এ ওয়্যারিং

- `handleConnect(body, req)` + সহায়ক (`connectHandshake`, `connectLookupSession`, `connectSessionProject`, `connectCreateSession`, `connectFileRefused`, `connectNoteProviderRateLimit`, `parseConnectRequireApiKey`, `connectFileErrorStatus`) — সব `api.js`-এই; নতুন মডিউল লাগেনি (হ্যান্ডলার api.js-এ থাকার মতোই ছোট)।
- গ্লোবাল অথ গেটে `/api/connect`-এর জন্য ছাড় (`isConnect`) — কারণ keyless সেশন বডির `session_id` দিয়ে প্রমাণ হয়, আর বডি গেটের পরে পড়া হয়। রুট ব্লকেই `handleConnect` পুরো প্রিসিডেন্স চালায়; গেটের ছাড় মানে অথ-ছাড় নয় — চাবি/সেশন ছাড়া প্রতিটা অ্যাকশন ৪০১।
- বুটে নতুন ধাপ `connect` — `CONNECT_REQUIRE_API_KEY` পড়ে `state.connectRequireApiKey`-এ রাখে (বুট লগে এক লাইন)।
- `GET /`-এর endpoint লিস্টে `"POST /api/connect"`।
- এক্সপোর্ট: `handleConnect`, `connectFileRefused`, `parseConnectRequireApiKey` (টেস্টের জন্য — `handleChat`/`handleMission`-এর মতোই)।

## ঠিক করা অসংগতি (ফেজ V-তে ধরা পড়েছে)

- **বডি ক্যাপের SSOT ভাঙা ছিল** — `lib/env.js` DEFAULTS বলত `MAX_BODY_SIZE` ১০ MiB আর কমেন্টে লেখা ছিল "HTTP request body (api.js readBody)", অথচ `api.js`-এ হার্ডকোড `MAX_BODY_BYTES = 1 MiB` চলত। এখন `readBody` `lib/size-budget.js`-এর `limit("MAX_BODY_SIZE")` পড়ে — হার্ডকোড লিটারাল মুছে গেছে। আচরণের বদল: সব রুটের বডি ক্যাপ ১ MiB → ১০ MiB (ডকুমেন্টেড মানটাই)। কোনো টেস্ট ১ MiB ক্যাপের উপর নির্ভর করত না (খোঁজা হয়েছে — `body-too-large` শুধু `api.js`-এই ছিল)।
- **নতুন SSOT key** — `CONNECT_READ_MAX_BYTES`, `CONNECT_WRITE_MAX_BYTES`, `CONNECT_REQUIRE_API_KEY` — `lib/env.js` DEFAULTS + `lib/size-budget.js` KEYS + `.env.example` §৩ (এক লাইন করে)।

## টেস্ট

- `tests/test-phase-v-unit.js` (২৩/২৩) — deny-list + env parse-এর ইউনিট (`.env`/`.env.local`/`.key`/`.pem`/credential → refuse; `false`/`0`/`no`/`off` → keyless খোলে; খালি/অচেনা → fail-closed `true`)।
- `tests/test-phase-v.js` (৬৫/৬৫, ক্যানড প্রোভাইডার + fresh DATA_DIR, `CONNECT_REQUIRE_API_KEY=false`) — অথ ম্যাট্রিক্স: অথ ছাড়া ৪০১; ভুল/মেয়াদোত্তীর্ণ সেশন ৪০১; অন্যের সেশন ৪০১; user পড়া ok / লেখা-mission-agent ৪০৩; admin সব ok; `../` + absolute path + symlink escape ৪০৩; `.env` পড়া/লেখা ৪০৩; উত্তরে absolute path নেই; keyless হ্যান্ডশেক/পড়া চাবি ছাড়া ok, keyless লেখা/mission/agent ৪০৩। **A-to-Z এডিটর ফ্লো**: `/api/connect` agent → chat → LLM → agent → persona → session → memory → SSOT — ক্যানড উত্তরে মার্কার; সিস্টেম প্রম্পটে persona + SSOT head + syllabus নিয়ম; টার্ন `agent_memory`-তে connect সেশন id-তে সেভ (DB-তে গুনে দেখা); দ্বিতীয় কলে সিস্টেম প্রম্পটে আগের টার্ন ফিরে আসে (মেমরি লোড); উত্তরে আসল মডেলের নাম নেই, `model` ফিল্ড alias। mission-ও connect দিয়ে ২০০। রেট-লিমিট: ক্যানড ৪২৯ → agent ৫০৩ → পরের connect কল ৪২৯ (`retryAfterMs` সহ) → অ্যাডমিন রিসেট → আবার ২০০।
- `tests/test-phase-v-keyless-default.js` (১৫/১৫, env unset) — ডিফল্ট `true`: keyless হ্যান্ডশেক/পড়া ৪০১; অথ করা হ্যান্ডশেকে `keyless:false`; ডিফল্ট-true সেশন চাবি ছাড়া ব্যবহার করা যায় না।
- টেস্টে ধরা পড়া ভুল ১টা (টেস্টের, কোডের নয়): ভুয়া সেশন দিয়ে unknown action ডাকলে ৪০০ আশা করা হয়েছিল — আসলে সেশন চেক আগেই ৪০১ দেয়, সেটাই ঠিক; বৈধ সেশন দিয়ে unknown action → ৪০০, আলাদা চেক হিসেবে লেখা হয়েছে।
- মোট ১,৭৬৮ টেস্ট, ০ fail (৩৭টা ফাইল — আগের ১,৬৬৫ + ফেজ V-র ১০৩)। লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, `/api/connect` অথ ছাড়া ৪০১; বুট লগ + DATA_DIR মুছে ফেলা হয়েছে)। হিডেন চর ৪৯ (বেসলাইন; ফেজ V-র ফাইলে ০)। কোডে বাংলা ০। `api.js` ২,১৯০ → ২,৪৪৬ লাইন। গ্যাপ চেক: #১৩২ → COVERED-NEW; COVERED-NEW ৩০ → ৩১, GAP ২০ → ১৯ (P0: ০, P1: ১ → ০, P2: ১৯)।

## ইচ্ছে করে করা হয়নি / বাকি

- **ব্রিজের OS-entry প্রশ্ন খোলাই আছে** (ডিজাইন ডক §৬) — spawn করা চাইল্ড env inherit করে, uid drop নেই, রিসোর্স ক্যাপ নেই, দুই UDS সকেটের মালিকানা লেখা নেই। এটা ফেজ V-র স্কোপ নয় — সিদ্ধান্ত লাগবে ব্রিজ loopback-এর বাইরে যাওয়ার আগে।
- `/api/input` পথে context pack ইনজেক্ট এখনো হয় না (ফেজ R-র follow-up)। #৯৪ session-log রুট (P2)। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)। আসল DuckDuckGo-র বিরুদ্ধে লাইভ সার্চ প্রমাণ বাকি (UNVERIFIED)।
- `tests/all-transports-check.js`-এর চেক ১২ (ws) অথ ছাড়া upgrade আশা করে — thin গেটওয়েতে এখন ৪০১ (UNVERIFIED: অডিটকে dedicated key দেওয়া হবে কি না)।
- পুশ হয়নি — এই ফেজে পুশ করা হয়নি; পুশের পথ `~/workspace/phase-v-push-paths.txt`-এ।
