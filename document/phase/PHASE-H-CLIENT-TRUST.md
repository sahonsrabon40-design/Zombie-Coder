# ফেজ H — ক্লায়েন্ট ট্রাস্ট (headers, version, ACME, handshake)

## পাওয়া গেছে (PLAN-V2 §৬ + অডিট ধাপ ২)
- PLAN-V2 §৬: হেডার, মেটাডাটা, ভার্সন, SSL/TLS হ্যান্ডশেক না থাকলে কোনো ক্লায়েন্টই বিশ্বাস করবে না। এখন প্রায় কিছুই নেই: TLS internal CA, পাবলিক সার্ট নেই, ভার্সন/ক্ষমতা জানানোর handshake নেই।
- ধাপ ২: TLS শেষ হয় Caddy-তে, অ্যাপে নয়। অ্যাপ শোনে শুধু 127.0.0.1:5050-এ। Caddyfile template-এ `tls internal`; `TLS_MODE=acme` হলে automatic HTTPS। reverse_proxy-তে header_up Host, X-Real-IP, flush_interval -1 (SSE)। বিল্ডে manifest.json + VERSION লেখা হয় — বুটে manifest না থাকলে fail।
- যা অডিটে পাওয়া যায়নি: অ্যাপ নিজে কোনো হেডার সেট করে কিনা, তার প্রমাণ নেই — তাই এই ফেজের হেডার সেট আমাদের চুক্তি (contract), zombiebd-র বর্তমান আচরণের দাবি নয়।

## নতুন
- `modules/client-trust/client-trust.js` — কোর, require নেই, নিজে I/O করে না। `validateVersionInfo`, `buildTrustHeaders`, `checkHeaders`, `checkCertStatus`, `createTrustChecker` (+ `domainMatches`, `LIVE_GATE_ITEMS`, ধ্রুবক)।
- `modules/client-trust/node-tls-probe.js` — প্রোডাকশন probe সীম, একাই node:http/node:https ছোঁয়। http → `{tls:false, httpVersion, headers}`; https → সাথে `cert` + `verifiedBySystemCA` (দ্বিতীয় চেষ্টায় ডিফল্ট verification দিয়ে মাপা)।
- `modules/client-trust/test-client-trust.js` — ১৩৭/১৩৭ PASS।

## চুক্তিটা (কী যাচাই হয়)
- হেডার (৫টা, বাধ্যতামূলক): `content-type` (media type), `x-zombiecoder-version` (strict semver, PLAN-V2 §৬-এর নাম), `x-zombiecoder-server` (ঠিক `ZombieCoder` — `Server` হেডার প্রক্সির, Caddy-র), `x-content-type-options` (`nosniff`), `strict-transport-security` (`max-age=` ৩১৫৩৬০০০ বা বেশি — প্রক্সিকে কনফিগার করতে হবে)। সাথে leak চেক: হেডারে internal পাথ/বাইন্ড ঠিকানা/DB ফাইল থাকলে ফেল (PLAN-V2 §৬: ভেতরের ডিটেইল জানানো যাবে না)।
- ভার্সন: `{server: MAJOR.MINOR.PATCH, api: vN, build: ১-৬৪ অক্ষরের token, capabilities: [chat, stream, tools, mission, skills]}` — capabilities বন্ধ শব্দভান্ডার (PLAN-V2 §৪ + §৮ + ফেজ F থেকে)। অচেনা capability ভুল, উপেক্ষা নয়। হেডারের ভার্সন আর versionInfo-র server মিলতে হবে — cross-check।
- সার্টিফিকেট (ACME ইন্টারফেস): `{domain, present, expiresAt, autoRenew}` — ডোমেইন মিল, মেয়াদ (৩০ দিনে warning, ৭ দিনে fail, মেয়াদোত্তীর্ণ fail), autoRenew বন্ধ হলে warning। ACME নিজে এখানে নেই — Caddy-র কাজ; আমাদের কোড কখনো সার্ট বানাবে না।
- হ্যান্ডশেক চেকলিস্ট (ক্রমে): probe → url/protocol → tls → cert-domain → cert-expiry → cert-trusted → http-version → headers (ভেতরে ঢুকিয়ে) → version-match → capabilities। probe ভুল বা TLS না থাকলে পরের আইটেম চলে না — চেক করার মতো কিছু নেই।
- মেয়াদের নিয়ম এক জায়গায়: `expiryCheck` — ACME চেক আর হ্যান্ডশেক দুজনেই এটা ডাকে (৩০/৭ দিনের সীমা একবারই লেখা)।

## সিদ্ধান্ত (ডকে লেখা, লুকানো নয়)
- সার্ভারের পরিচয় `x-zombiecoder-server`, `Server` হেডার নয় — `Server` প্রক্সির (Caddy) সম্পত্তি, ওটা বদলানো আমাদের কাজ নয়; আমাদের হেডার reverse_proxy দিয়ে পার হয়ে যায়।
- HSTS বাধ্যতামূলক — মানে Caddy কনফিগে `header Strict-Transport-Security` বসাতে হবে; না বসালে পাবলিক ক্লায়েন্টের ট্রাস্ট চেক ফেল করবে — এটাই সত্য, লুকানো হয়নি।
- `verifiedBySystemCA` মাপা হয় দ্বিতীয় চেষ্টায় (ডিফল্ট verification) — প্রথম চেষ্টা `rejectUnauthorized: false` দিয়ে সার্ট দেখে, দ্বিতীয়টা বিশ্বাস মাপে। বর্তমান সিস্টেম (tls internal) এখানে fail করবে — সেটাই PLAN-V2 §৬-এর বর্তমান অবস্থা।
- probe GET করে হেডারের পরেই কানেকশন ছেড়ে দেয় — বডি পড়ে না, ক্রেডেনশিয়াল পাঠায় না।

## ভুল ধরা (নিজের টেস্টেই ধরা পড়েছে)
- wildcard টেস্টে ভুল প্রত্যাশা: `*.example.com` সার্ট দিয়ে bare `example.com` মেলাতে চেয়েছিলাম — ঠিকই ফেল করেছে (wildcard bare ডোমেইন মেলে না)। টেস্ট ঠিক করা হয়েছে (api.example.com দিয়ে), কোড নয়।
- বিল্ডার/চেকার drift: প্রথম সংস্করণে `buildTrustHeaders` হেডার সেট হার্ডকোড করেছিল, অথচ কমেন্টে লেখা ছিল REQUIRED_HEADERS থেকে আসে — মিথ্যা দাবি। কোড ঠিক করা হয়েছে: প্রতিটা REQUIRED_HEADERS এন্ট্রিতে এখন `build` ফাংশন আছে, বিল্ডার সেই তালিকা থেকেই বানায়; ৬ষ্ঠ হেডার যোগ হলে বিল্ডার আপনাআপনি পাঠাবে।
- টেস্ট ফাইলে অপ্রয়োজনীয় খালি https সার্ভার বানিয়ে ফেলেছিলাম (key/cert ছাড়া) — লেখার সময়কার জঞ্জাল, মুছে ফেলা হয়েছে।

## যাচাই
- নতুন স্যুট ১৩৭/১৩৭ PASS — fake probe-এ পুরো হ্যান্ডশেক; আসল সীমে লোকাল HTTP সার্ভার (tls:false, হেডার ধরা) আর openssl-এ বানানো self-signed সার্টে লোকাল HTTPS সার্ভার (tls:true, verifiedBySystemCA:false — tls-internal আকৃতি, হ্যান্ডশেক ঠিক জায়গায় ফেল করে: CERT_UNTRUSTED)।
- আগের স্যুট আবার PASS: E1 ৭৩, E2 ৮২, F ৮৫, G ৮০, D1 ৪৯, D2 ৩৭, C ৫২, B-র ৫ স্যুট। (ফেজ A-র টেস্ট ফাইল এখনো নেই — খোলা আইটেম, টুকরো ৩৮।)
- কোডে বাংলা ০ (Python রেজেক্স), হিডেন চর স্থির ২৪ (১১০ ফাইল স্ক্যান)।

## খোলা আইটেম
- HTTPS সাফল্যের পথ (আসল পাবলিক সার্ট, verifiedBySystemCA:true) এই রিপোতে যাচাই হয়নি — লাইভ গেটের আইটেম (LIVE_GATE_ITEMS-এ লেখা)। openssl-এ বানানো self-signed সার্টে শুধু ব্যর্থতার পথটাই যাচাই হয়েছে — সেটাই এই ধাপের সীমা।
- Caddy-র ACME অবস্থা পড়ার কোনো প্রোডাকশন সীম নেই — লাইভ গেটে Caddy admin API থেকে status আনতে হবে; `checkCertStatus` শুধু চেকার, ডেটা আনার পথ নয়।
- `Server: Caddy` হেডার এখনো যাচাইয়ের বাইরে — প্রক্সির পরিচয়, আমাদের চুক্তির বাইরে।

## সীমানা
- এই মডিউল TLS শেষ করে না, সার্ট বানায় না, ACME চালায় না — ওগুলো Caddy-র। লাইভ সার্ভার ছাড়া কোনো দাবি নয়।
- ক্যাপাবিলিটি হ্যান্ডশেকের শব্দভান্ডার এখানে সংজ্ঞায়িত (৫টা) — zombiebd-র capability তালিকা মাপা হয়নি; লাইভ গেটে মেলাতে হবে।
- কমিট SHA: পুশের পর STATUS.md আর CHECKLIST-এ আসল SHA বসবে — কোনো placeholder নয় (ফেজ G-র নিয়ম)।
