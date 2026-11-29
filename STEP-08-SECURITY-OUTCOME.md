# ধাপ ৮ — সিকিউরিটি: আলাদা কাজ নয়, টপ-টু-বটমের ফল

ভাইয়ার কথা: টপ-টু-বটম ঠিক করলে সিকিউরিটি নিজেই আসবে, ইনশাআল্লাহ।
এই ধাপে দেখা হলো — আগের ৭ ধাপে কী ঠিক হয়েছে, কী বাকি।

## ১ — যা ইতিমধ্যে ভালো (প্রমাণ সহ)
- Admin edge-এ ব্লক: `/admin*`, `/api/admin*` — ৪০৪, API-তে forward হয় না (Caddyfile)।
- `MISSION_ALLOW_PRIVILEGED=false` ডিফল্ট, `AGENT_FS_SCOPE=session` ডিফল্ট।
- Model null হলে hard stop — চুপচাপ অন্য provider-এ যায় না (`agent/index.js`)।
- Capability: DB না থাকলে deny করে।
- zero-width guard আছে (`scripts/zero-width-guard.js`)।
- Retention: `models.db` কখনো মুছে না, active log কখনো মুছে না।
- `.env` git-ignored, “Never commit or push .env” লেখা আছে।

## ২ — P0 যা এখনো খোলা
- টুল unauthenticated, `/v1/chat/completions`-এ anonymous access (অডিট) — এখনো ঠিক হয়নি।
- gRPC h2c cleartext, auth নেই (GRPC_PORT ৫০৫২)।
- Capability “unknown ⇒ allow” — অচেনা মডেল সব পায় (ধাপ ৩)।
- `SERVER_TYPE=development` ডিফল্ট — production-এও development দিয়ে শুরু।
- `vm.runInNewContext`-এ `require: require` — agent ফাইল যেকোনো মডিউল ডাকতে পারে (ধাপ ৩)।
- WebSocket auth result chat/question-এ চেক হয় না (অডিট) — এই চেকে আবার পড়া হয়নি (UNVERIFIED)।

## ৩ — টপ-টু-বটম ঠিক করলে কী বদলাবে
- হার্ডকোড মুছলে: এক জায়গায় বদলালে সব জায়গায় বদলাবে — ভুল URL/পোর্টে সার্ভার খুলবে না।
- অসংগতি মুছলে: README-র সংখ্যা আর লাইভ সংখ্যা মিলবে — কেউ ভুল ধরে এগোবে না।
- ডুপ্লিকেট মুছলে: একই কাজ দুই জায়গায় থাকবে না — এক জায়গায় ঠিক করলেই হবে, আরেক জায়গায় ফাঁক থাকবে না।
- এগুলোই সিকিউরিটি — আলাদা প্যাচ নয়।

## ৪ — এখনো ইন্টারনেটে খুলবে না
- P0 ঠিক না হওয়া পর্যন্ত gateway শুধু 127.0.0.1-এ, Caddy-র পেছনে, internal TLS-এ।
- লাইভ টেস্ট হয়নি — সার্ভার চালানো হয়নি, টুল গোনা হয়নি।

## পরের ধাপ
ধাপ ৯ — api.js ডুপ্লিকেট স্ক্যান (ক্লোন/লাইভ অনুমতি পেলে), তারপর P0 ফিক্স — একটা ফিচার করে।
