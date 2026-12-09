# ফেজ AF — Pusher/SSE push (#৭২)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #৭২ Pusher/SSE push → COVERED-NEW (COVERED-NEW ৪০ → ৪১, GAP ৯ → ৮, DROPPED ১; যোগফল ৪১+৩৭+২৭+১৮+৮+১ = ১৩২)

## পুরনো Pusher আসলে কী ছিল

পুরনো কোডে Pusher ছিল **Pusher.com-এর বাইরের সার্ভিসের ক্লায়েন্ট** — কোনো লোকাল
সার্ভার-পুশ নয় (`zombiebd-copy/api.js:5439` `triggerPusherEvent` + `pushLog`/
`pushAgentStatus`/`pushOutput`/`pushDone`, `api.js:323` কনফিগ)। প্রতিটা ইভেন্ট
HMAC-SHA256 সই করে `https://api-<cluster>.pusher.com/apps/<APP_ID>/events`-এ
POST হতো, `PUSHER_APP_ID`/`PUSHER_KEY`/`PUSHER_SECRET` env থেকে নিয়ে। চ্যানেল
`"mission-barisal"`, ইভেন্ট `mission-log` / `agent-status` / `mission-output` /
`mission-done`। ডাকত মিশন চলাকালীন: শুরুতে `pushLog`, এজেন্ট কাজে
`pushAgentStatus(agent, "working")`, শেষে `pushOutput` + `pushDone`। আলাদা
একটা SSE ক্লায়েন্ট ম্যাপও ছিল (`sseClients`, `clientId -> {res, connectedAt}` —
৩০ সেকেন্ড keepalive `: keepalive`, disconnect-এ মুছে ফেলা) — কিন্তু সেটা MCP
স্ট্রিমের জন্য, Pusher-ইভেন্টের জন্য নয়।

**ইচ্ছে করে কপি করা হয়নি:** Pusher.com ইন্টিগ্রেশন — কোনো থার্ড-পার্টি
অ্যাকাউন্ট, সিক্রেট, আউটবাউন্ড কল, ডিপেন্ডেন্সি নেই। তার বদলে ইন-হাউস
ইকুইভ্যালেন্ট: একই পাঁচটা ফাংশন নাম, একই পেলোড আকার, একই চ্যানেল আর
ইভেন্ট নাম — শুধু ডেলিভারি এখন লোকাল SSE, অথ-করা সাবস্ক্রাইবারদের কাছে।

## কী বানানো হয়েছে

**নতুন মডিউল `modules/pusher/pusher.js`** (`createPusher`):

| ফাংশন | কাজ |
|---|---|
| `triggerPusherEvent(channel, eventName, data)` | চ্যানেলের সব সাবস্ক্রাইবারকে SSE ফ্রেম পাঠায়; কখনো throw করে না — খারাপ পেলোড/মৃত সকেট/ভরা কিউ ফেরত reason হয় |
| `pushLog(type, message)` | `mission-log` — `{type, message, time}` |
| `pushAgentStatus(agentId, status)` | `agent-status` — `{agent, status, time}` |
| `pushOutput(output)` | `mission-output` — `{output, time}` |
| `pushDone(stats)` | `mission-done` — `{stats, time}` |
| `subscribe(res, {user, channel})` / `unsubscribe(id)` | SSE সাবস্ক্রিপশন (নিচে) |
| `describe()` / `subscriberCount()` / `closeAll()` | ইনভেন্টরি (ভবিষ্যতের #৭৯/#৮৮ পড়বে) |

**নিয়ম (মডিউলে, ডাকার জায়গায় নয়):**

- **অথ-করা টার্গেট শুধু।** `subscribe()`-এ `user.id` লাগবেই (user না থাকলে
  `user-required`) — অ্যানোনিমাস সাবস্ক্রাইবার নেই। HTTP রুটের গেট আগেই চাবি
  ছাড়া ৪০১ দেয়; পুশ শুধু সেই চ্যানেলে স্পষ্টভাবে সাবস্ক্রাইব করা
  ক্লায়েন্টদের যায় — কখনো ব্রডকাস্ট নয়।
- **মাস্কড পেলোড।** `sanitize` ফাংশন কনস্ট্রাকশনে **বাধ্যতামূলক** (চ্যাটের
  একই `sanitizeAnswer`): পুশের JSON লেখার আগেই সেটা দিয়ে যায়, তাই মিশন
  লগ/আউটপুটে আসল মডেল নাম থাকলে alias হয়ে যায়। sanitize ছাড়া pusher
  তৈরি হয় না — fail-closed।
- **বাউন্ডেড।** সাবস্ক্রাইবার ক্যাপ (`PUSHER_MAX_SUBSCRIBERS`, ডিফল্ট ১০০) —
  তার বেশি subscribe `too-many-subscribers` হয়ে ফেরে, কিউতে জমে না।
  পার-সাবস্ক্রাইবার কিউ ক্যাপ (`PUSHER_MAX_QUEUE`, ডিফল্ট ৫০): ধীর ক্লায়েন্ট
  (যে পড়ে না) সর্বোচ্চ ৫০টা pending ফ্রেম জমায়; তার পরের ইভেন্টে সে drop
  হয় (সকেট destroy, drop গোনা হয় + সার্ভার-সাইড WARN) — মেমোরি বাড়ে না,
  সার্ভার ব্লক হয় না। মৃত সকেটে write throw করলে ফ্রেম phantom pending
  হিসেবে গোনা হয় না — সাবস্ক্রাইবার সরাসরি drop হয়।
- **disconnect-এ cleanup।** `res` বন্ধ হলেই সাবস্ক্রাইবার মুছে যায় (ফেজ AE-র
  WS সকেট-leak-ই সতর্কবার্তা: লিক হওয়া সাবস্ক্রাইবার মানেই লিক হওয়া
  সকেট)। ৩০ সেকেন্ড keepalive `: ping` (পুরনো SSE ম্যাপের মতো — প্রক্সি
  যাতে idle স্ট্রিম না কাটে), `unref` করা — প্রসেস আটকে রাখে না।

**ওয়্যারিং (`api.js`, ২,৮৭৮ → ২,৯৪২ লাইন):**

- বুট ধাপ `"pusher"` (`state.pusher`, `sanitize: sanitizeAnswer`, ক্যাপ
  `PUSHER_MAX_SUBSCRIBERS`/`PUSHER_MAX_QUEUE` — `lib/env.js` DEFAULTS-এ
  SSOT + `.env.example` §১২, `resolveSetting` দিয়ে পড়া, transport ধাপের
  মতোই)। বুট লগ: `pusher ready (in-house SSE, channel mission-barisal)`।
- রুট `GET /api/events` — SSE সাবস্ক্রাইব। অথ ছাড়া ৪০১ (হ্যান্ডলারের
  গেট), অচেনা চ্যানেল ৪০০ (একটাই চ্যানেল আছে), ভরা থাকলে ৫০৩। প্রথম ফ্রেম
  `event: subscribed` (চ্যানেল + subscriber id)। `/`-এর এন্ডপয়েন্ট
  লিস্টে যোগ করা হয়েছে।
- `handleMission`-এ হুক: শুরুতে `pushLog("start", ...)`, ফেজ-১ লুপে প্রতি
  এজেন্টে `pushAgentStatus(agentId, "working")`, ফেজ-১ শেষে
  `pushLog("phase", ...)`, শেষে `pushOutput(final)` + `pushDone({callsUsed,
  maxCalls, agents})`। পুশ কখনো মিশন ভাঙে না — মডিউলের চুক্তি, never
  throws। সাথে ঠিক করা অসংগতি: `api.js`-এ `./modules/syllabus` দুইবার
  require হতো (`ensureSyllabus` আর `readSyllabus` আলাদা লাইনে) — এক
  লাইনে এনে ডুপ্লিকেট সরানো হয়েছে (INDEX গোনায় ধরা পড়েছে)।

**মরা চাবি মোছা হয়েছে (এই ফেজেরই কাজ, Pusher.com যাওয়ার সাথে সাথে):**

- `.env.example` §১২-র `PUSHER_APP_ID`/`PUSHER_KEY`/`PUSHER_SECRET`/
  `PUSHER_CLUSTER` — কিছুই পড়ত না (api.js-এ কোনো রেফারেন্স নেই, কোনো
  টেস্ট pin করে না); জায়গায় `PUSHER_MAX_SUBSCRIBERS=100` /
  `PUSHER_MAX_QUEUE=50` + নোট।
- `lib/domain-config.js`-এর `hasPusher` ফ্ল্যাগ (৩ জায়গা: কমেন্ট,
  `HAS_PUSHER` পড়া, `PUSHER_APP_ID` override) — `GET /api/domain`-এ
  বেরোত, অথচ কোনো টেস্ট pin করে না, কোথাও খাওয়া হয় না। মুছে ফেলা
  হয়েছে; ইন-হাউস pusher-এর লাইভনেস এখন `state.pusher.describe()`-এ,
  এই ফ্ল্যাগে নয়।

## টেস্ট

- ইউনিট `modules/pusher/test-pusher.js`: **৪৪/৪৪** (sanitize বাধ্যতামূলক;
  user/channel গেট; চার হেল্পারের ফ্রেম + পেলোড; মাস্কিং — আসল নাম
  alias হয়; সাবস্ক্রাইবার ক্যাপ; কিউ ক্যাপ — ২য় স্লো ইভেন্টে drop;
  মৃত সকেটে drop; disconnect cleanup; `describe()`-এ user id নেই;
  `closeAll()`)।
- e2e `tests/test-phase-af.js`: **২৭/২৭** (PORT ৫০৫০, fresh DATA_DIR,
  ক্যানড প্রোভাইডার — বুটে pusher wired + ক্যাপ SSOT; অথ ছাড়া ৪০১,
  ভুল চাবিতে ৪০১, অচেনা চ্যানেলে ৪০০; আসল মিশন চালিয়ে সাবস্ক্রাইবারে
  চার ইভেন্ট + `mission-done`-এ stats; কোনো ফ্রেমে আসল মডেল নাম নেই;
  disconnect-এ কাউন্ট ১ → ০; দ্বিতীয় সাবস্ক্রাইবার আবার পুশ পায়)।
- **ফুল স্যুট: ২,৫৫৩ কাউন্টার + ১৩৬ static = মোট ২,৬৮৯ assert, ০ fail,
  ৫৭টা ফাইল** (আগে ২,৬১৮ → +৭১)।
- **লাইভ বুট: `LIVE_BOOT_AF_OK`** (PORT ৫০৫০, fresh DATA_DIR, চাবি সেট
  করা হয়নি; health ২০০, pusher channel mission-barisal, ০ সাবস্ক্রাইবার,
  ক্যাপ ১০০/৫০, `/api/events` অথ ছাড়া ৪০১)।

## চেক

- hidden-chars: **৪৯ (বেসলাইন, অপরিবর্তিত); ফেজ AF-র ফাইলে ০**।
- কোডে বাংলা: **০** (বদলানো ৭টা JS ফাইলে)।
- `node --check`: সব পাস।

## করা হয়নি / UNVERIFIED

- `GET /api/pusher-config` (#৮৮, P2) বানানো হয়নি — ইন-হাউস pusher
  আছে, কিন্তু config রুট নেই। #৮৮-র মানে এখন বদলেছে: Pusher.com-এর
  key/cluster নয়, ইন-হাউস pusher-এর কনফিগ (SSE endpoint + চ্যানেল)
  ফেরাবে — রুট বাকি।
- `GET /api/transports` (#৭৯, P2) বানানো হয়নি — অ্যাডাপ্টারের
  `describe()` + pusher-এর `describe()` ডেটা দেয়, রুট বাকি।
- পার-ইউজার স্কোপিং নেই: পুশ চ্যানেলের সব অথ-করা সাবস্ক্রাইবারের
  কাছে যায় (পুরনো Pusher.com চ্যানেলের মতোই)। মিশন-প্রতি ইউজার
  ফিল্টার ভবিষ্যতের hardening হিসেবে নোট করা আছে — এই ফেজে বানানো
  হয়নি, কারণ হেল্পারগুলো ইউজার বহন করে না।
- আসল ব্রাউজারের SSE (EventSource) দিয়ে সাবস্ক্রাইব দেখা হয়নি
  (raw HTTP দিয়ে টেস্ট); keepalive-র ৩০ সেকেন্ড ইন্টারভ্যাল প্রক্সি
  টাইমআউটের বিরুদ্ধে লাইভে প্রমাণ হয়নি।
- লাইভ মডেল সার্ভার ডাউন (Cloudflare 1033, ২০২৬-১২-০৭ থেকে) — ক্যানড
  প্রোভাইডার দিয়ে যাচাই হয়েছে, লাইভ key দিয়ে নয়।

## লগ + অডিও

- লগ: `~/workspace/your_files/phase-af-test-log.txt` (ফুল স্যুটের সম্পূর্ণ
  আউটপুট — SUM ২,৫৫৩, fail ০) + `~/workspace/your_files/phase-af-boot-log.txt`
  (`LIVE_BOOT_AF_OK`)।
- অডিও: `~/workspace/your_files/phase-af-audio.mp3` + স্ক্রিপ্ট
  `~/workspace/your_files/phase-af-audio-script.txt` (পুশের দাবি নেই)।

## A-to-Z রি-চেক

- ফুল স্যুট আবার (SUM ২,৫৫৩, fail ০, exit ০) ✓, লাইভ বুট আবার
  (`LIVE_BOOT_AF_OK`) ✓, hidden-chars আবার (৪৯) ✓, গ্যাপ গণনা হাতে
  মিলিয়ে (৪১+৩৭+২৭+১৮+৮+১ = ১৩২) ✓, ডক আবার (INDEX ৯৩/৪৩, README
  "পুশ হয়নি" ১ বার — ফেজ AF-রটা, api.js ২,৯৪২) ✓, বাংলা-ইন-কোড
  আবার (০) ✓, `.verify/` নেই ✓, পুশ পাথের ফাইল সব আছে ✓।
