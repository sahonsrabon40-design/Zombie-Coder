# ফেজ AD — CORS + origin allowlist (P2 #৬২) + R2T DROPPED (#৬১)

**তারিখ:** ২০২৬-১২-০৬ (ম্যানুয়াল — ভাইয়ার সরাসরি নির্দেশে: "R2T বাদ দাও — #62 CORS-এ যাও")
**গ্যাপ:** #৬২ → COVERED-NEW; #৬১ → DROPPED (ভাইয়ার সিদ্ধান্ত)
**ডিজাইন:** `document/DESIGN-CONNECT-AUTH.md` §৫/§৮ (R7 তিন স্তর — loopback bind → secret token → TLS/proxy + narrow CORS) + D3 রিসার্চ (VS Code Tunnels, Ollama, llama.cpp, OpenCode CVE-2026-22812/22813, LM Studio)

## কী বানানো হয়েছে

নতুন মডিউল `modules/cors/cors.js` (`createCors` — পুরনো তিন নাম একই নামে: `isOriginAllowed`/`getCorsOrigin`/`mcpOriginGate`, সাথে `parseAllowedOrigins`) + thin `api.js`-এ ওয়্যারিং (হ্যান্ডলারের শুরুতে + বুট ধাপ `cors`) + একটাই env key (`CORS_ALLOWED_ORIGINS` — `lib/env.js` DEFAULTS-এ SSOT, `.env.example` §১৪)।

## ডিজাইন — narrow CORS, কখনো `*` নয়

- **explicit allowlist, কখনো `*` নয়, কখনো যেকোনো Origin reflect নয়।** allowlist সার্ভার-সাইড কনফিগ (`CORS_ALLOWED_ORIGINS`, কমা-দিয়ে-আলাদা, খালি = non-loopback cross-origin সব deny)। `*` এন্ট্রি `refused`-এ পড়ে — কখনো honored হয় না, বুটে WARN লগ হয়।
- **matcher:** Origin নেই → pass (native client/curl — গেট করার কিছু নেই); malformed / non-http(s) → refuse; allowlist-এ exact `.origin` মিল → pass; APP_URL-এর origin → pass; **loopback self-origin নিয়ম** — Origin hostname loopback (`lib/net.js` `isLoopbackHost` শেয়ার্ড — কোনো প্রাইভেট কপি নেই) AND Host হেডার loopback AND একই host:port — DNS-rebinding প্রতিরোধ; subdomain মেলে না (exact match শুধু)।
- **preflight fail-closed:** OPTIONS হ্যান্ডলারের শুরুতে, auth চেকের আগে (preflight-এ auth হেডার থাকে না — ডিজাইন অনুযায়ী)। allowed → ২০৪ + Allow-Methods/Allow-Headers/Max-Age (৮৬৪০০); disallowed → ২০৪, CORS হেডার কিছুই নেই; কনফিগ লিক করে এমন কোনো এরর নয়।
- **auth-ই সীমানা, Origin নয়:** allowed origin-ও চাবি/সেশন ছাড়া ৪০১ পায় (e2e-তে প্রমাণ)। CORS শুধু ব্রাউজারকে রেসপন্স পড়তে দেয় কি না ঠিক করে — অথকে দুর্বল করে না।
- **`Vary: Origin` সবসময়; refused origin-এ কোনো `Access-Control-Allow-Origin` হেডার নেই** (খালি হেডারও নয় — পুরনো কোড খালি হেডার পাঠাতো) + সার্ভার-সাইড WARN (`[CORS] ORIGIN_GATE_DENIED`, origin ১২০ অক্ষরে কাটা, সিক্রেট ছাড়া)।
- **ওয়্যারিং এক জায়গায়:** `createServer` হ্যান্ডলারের IIFE-র শুরুতে, auth চেকের আগে — তাই JSON (`sendJson`), SSE (দুটো `writeHead` সাইট) আর ৪০১ — সব রেসপন্সে একই হেডার। বুট ছাড়া সার্ভার বানালে fail-closed ডিফল্ট (`DEFAULT_CORS` — খালি allowlist)।
- **`Access-Control-Allow-Credentials` ইচ্ছে করে নেই:** thin গেটওয়েতে অথ header-based (Bearer / x-api-key), কোনো cookie অথ ওয়্যার করা নেই — credentialed mode অপ্রয়োজনীয় surface। cookie ফ্লো এলে আবার দেখতে হবে।

## পুরনো কোড থেকে ইচ্ছে-করে-আলাদা ৫টা (কারণসহ)

1. Credentials হেডার নেই (উপরে)।
2. Allow-Methods/Allow-Headers/Max-Age শুধু preflight-এ — সব রেসপন্সে নয় (শুধু সেখানেই অর্থ আছে)।
3. Refused origin-এ খালি Allow-Origin হেডার নয় — হেডারই নেই।
4. allowlist শুধু `CORS_ALLOWED_ORIGINS` env থেকে — `lib/domain-config.js` `deriveCorsOrigins` (APP_URL + ম্যানিফেস্ট + হার্ডকোড পোর্ট ৩০০০ থেকে derivation) ব্যবহার করা হয়নি — derivation explicit allowlist নয়। APP_URL-এর নিজের origin তবু allowed।
5. `mcpOriginGate` হ্যান্ডলারে ওয়্যার করা হয়নি (হ্যান্ডলার নিজেই হেডার বসায় + preflight জবাব দেয়) — ফাংশনটা আছে, টেস্ট করা আছে, কোনো এন্ডপয়েন্ট origin-only ৪০৩ গেট চাইলে ব্যবহার করবে।

## R2T (#৬১) — DROPPED (ভাইয়ার সিদ্ধান্ত, ২০২৬-১২-০৬)

- **বানানো হয়নি, বানানো হবে না।** ভার্চুয়াল মডেল `[[TOOL:exec]]` মার্কার থেকে OS কমান্ড চালাতো, ২০২৫-১১-২৫-এর আগে ডিফল্ট-on, অ্যাডমিন গেট ছাড়া (exec ঝুঁকি)। আসল কাজ ফেজ C/L/Z (মার্কার→টুল, অথসহ) + ফেজ V (ফাইল read/list)-তে আছেই — শুধু exec নেই, ইচ্ছে করে।
- **গণনা (সৎভাবে):** নতুন স্ট্যাটাস DROPPED যোগ করা হয়েছে (মোট ১৩২ ধরে রাখতে): COVERED-NEW ৩৮ → ৩৯, GAP ১২ → ১০ (P0: ০, P1: ০, P2: ১২ → ১০), DROPPED ১। যোগফল: ৩৯+৩৭+২৭+১৮+১০+১ = ১৩২। GAP LIST হেডার "(মোট ১৩টি)" stale ছিল (১২টা বাকি থাকতেও ১৩ লেখা ছিল) — এখন "(মোট ১০টি)"।
- **`.env.example`-র `R2T_ENABLED=false` লাইন (১৮৬) রাখা হয়েছে, মোছা হয়নি:** `tests/r2t-default-off-check.js` লাইন ২৭ সেটা pin করে, আর "OPT-IN ONLY"/"shared edge" শব্দদুটোও pin করা — মুছলে চেক ভাঙতো। grep-এ যাচাই: `api.js`-এ `R2T_ENABLED` কোথাও পড়া হয় না (dead key), কিন্তু pin-করা dead key — তাই রাখা হয়েছে, কারণ ডকে লেখা আছে।
- **চেক আপডেট (এই ফেজে):** `tests/r2t-default-off-check.js` আগে ২/৪ ফেল করতো (api.js-র অর্ধেক R2T কোড দাবি করতো, যা কখনো ছিল না)। DROPPED সিদ্ধান্তের পর ওই দুটো চেক সিদ্ধান্তের উল্টো দাবি করতো — তাই মুছে না ফেলে **DROP-এর রিগ্রেশন গার্ড** হিসেবে লেখা হয়েছে: api.js-এ কোনো R2T execution পথ নেই (`executeR2tRequest`/`basicR2tExecutor`/`R2T_ENABLED`/`R2T_DISABLED`/`[[TOOL:exec]]` — কিছুই নেই), `.env.example` pin আগের মতো, গ্যাপ ডকে #৬১ DROPPED। এখন **৪/৪ পাস** (`R2T_DEFAULT_OFF_OK`)।

## টেস্ট

- **ইউনিট** `modules/cors/test-cors.js` — **৫০/৫০**: parse (খালি, ডুপ্লিকেট, trailing slash, `*` refused, ftp/malformed refused, array ইনপুট), matcher (exact, appUrl, subdomain, পোর্ট, http/https, malformed, `*`), খালি লিস্ট = deny-all, loopback self-origin (মিল/rebinding/পোর্ট-অমিল/localhost-vs-127/Host-নেই/malformed-Host), `getCorsOrigin`, `mcpOriginGate` (৪০৩ + বডি + লগ)।
- **টেস্টে ধরা পড়া আসল ভুল ১টা:** ডুপ্লিকেট ভ্যালিড origin প্রথমে `refused`-এ পড়ছিল — অথচ সেটা honored হয় (প্রথমটা রাখা হয়)। ঠিক করা হয়েছে: ডুপ্লিকেট নীরবে বাদ যায়, `refused`-এ যায় শুধু অবৈধ এন্ট্রি।
- **e2e** `tests/test-phase-ad.js` — **৪০/৪০** (PORT ৫০৫০, fresh DATA_DIR, ক্যানড প্রোভাইডার, env-এ `*` ঢুকিয়ে): allowed origin হেডার পায়, disallowed পায় না, preflight allowed ২০৪ + হেডার / disallowed ২০৪ + হেডার নেই, allowed origin অথ ছাড়া **৪০১** (হেডারসহ), loopback self-origin মিলে echo / rebinding Host-এ নেই, subdomain নেই, `*` কনফিগে থাকলেও evil denied, **SSE স্ট্রিমে একই হেডার** (token + `[DONE]` সহ), credentials হেডার কোথাও নেই।
- **ফুল স্যুট:** `tools/run-all-tests.sh` — SUM কাউন্টার **২,৩৭৮ + ১৩৬ static = মোট ২,৫১৪ assert, ০ fail (৫৩টা ফাইল: ৪৮ কাউন্টার + ৫ no-counter)**। আগের মোট ২,৪২৪ → নতুন ৯০ (৫০ + ৪০)।
- **লাইভ বুট:** `tools/live-boot-check-ad.js` — PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ২০০, allowlist wired (১ origin, `*` refused), allowed হেডার, disallowed নেই, preflight ২০৪, অথ ছাড়া ৪০১ — **`LIVE_BOOT_AD_OK`**। বুট লগে `[BOOT] cors ok — cors allowlist ready (2 origins, 1 refused)` (e2e-তে)।
- **লগ:** `~/workspace/your_files/phase-ad-test-log.txt` (ফুল স্যুটের সম্পূর্ণ আউটপুট) + `~/workspace/your_files/phase-ad-boot-log.txt` (`LIVE_BOOT_AD_OK`)।

## চেক

- hidden-chars: `.verify/` মুছে `python3 tools/check-hidden-chars.py --root . --out /tmp/phase-ad-hidden.txt` — **৪৯ (বেসলাইন, অপরিবর্তিত); ফেজ AD-র ফাইলে ০** (cors.js, test-cors.js, test-phase-ad.js, live-boot-check-ad.js, api.js, lib/env.js)।
- কোডে বাংলা: **০** (বদলানো ৬টা JS ফাইলে)।
- `node --check`: cors.js, test-cors.js, test-phase-ad.js, live-boot-check-ad.js, api.js, lib/env.js, r2t-default-off-check.js — সব পাস।
- `api.js` ২,৭৬০ → **২,৮২৪ লাইন** (+৬৪: require ২ + state ১ + DEFAULT_CORS ৪ + বুট ধাপ `cors` ~২৪ + হ্যান্ডলার ব্লক ~৩৩)।

## করা হয়নি / UNVERIFIED (সৎ তালিকা)

- `GET /api/config/origin` (#১১১, P2) — origin-কনফিগ এন্ডপয়েন্ট বানানো হয়নি; allowlist শুধু env থেকে, রানটাইমে বদলানো যায় না (আলাদা গ্যাপ, খোলা আছে)।
- WebSocket upgrade পথ ছোঁয়া হয়নি — WebSocket-এ CORS লাগে না (পুরনো কোডের মন্তব্য অনুযায়ী), `server.on('upgrade')` আগের মতো অথ-ফার্স্ট।
- আসল ব্রাউজারের preflight দেখা হয়নি — টেস্ট fetch + raw `http.request` দিয়ে (Origin/Host সেমান্টিক্স একই, কিন্তু ব্রাউজারের preflight ক্যাশ/Max-Age আচরণ লাইভে দেখা হয়নি — UNVERIFIED)।
- APP_URL origin e2e-তে খালি ছিল (unit-টেস্টে প্রমাণ) — e2e-তে APP_URL সেট করে প্রমাণ করা হয়নি।
- `tests/env-loader-check.js` ২৭/২৯ ফেল — আগের মতোই, ফেজ T-র env-loader আর্কিটেকচার, এই ফেজের সাথে সম্পর্ক নেই।
- `tests/all-transports-check.js`-এর চেক ১২ (ws, অথ ছাড়া upgrade আশা করে) — আগের মতোই UNVERIFIED।
- `document/INDEX.md` §২-খ ফেজ টেবিলে ফেজ V–AD-র সারি নেই (হেডার এখনো "ফেজ A–U + ধাপ ১–৪") — U-র পর থেকে টেবিল আপডেট হয়নি (pre-existing)। এই ফেজে শুধু গণনা ঠিক করা হয়েছে; ৯টা সারি পুনর্গঠন আলাদা INDEX-রক্ষণাবেক্ষণের কাজ, এই ফেজের স্কোপ নয় — খোলা অসঙ্গতি হিসেবে রেকর্ড করা হলো।
- INDEX §১-এর গোনা ঠিক করা হয়েছে এই ফেজে: হেডার ৮৪ বললেও লিস্টে ৮৮ আর ডিস্কে ৮৯ ছিল (`document/hidden-chars-report.md` লিস্টে ছিল না) — এখন সত্যি ৯০ (৪০টা ফেজ ডক সহ)। `.env.example` সারিও stale ছিল (১৯০/১৫১ লেখা, আসলে ১৯৮/১৫৯ ছিল) — এখন ১৯৯ লাইন, ১৬০ key।

## ফাইল (পুশের জন্য)

- নতুন: `modules/cors/cors.js`, `modules/cors/test-cors.js`, `tests/test-phase-ad.js`, `tools/live-boot-check-ad.js`, `document/phase/PHASE-AD-CORS.md`
- বদল: `api.js`, `lib/env.js`, `.env.example`, `tests/r2t-default-off-check.js`, `document/FEATURE-GAP-CHECK.md`, `document/STATUS.md`, `document/PUZZLE-NOTES.md`, `document/INDEX.md`, `README.md`
- পুশ হয়নি — পুশের পাথ `~/workspace/phase-ad-push-paths.txt`-এ। পুশ শুধু মেইন চ্যাট থেকে, ভাইয়ার অনুমতিতে।
- পরের ধাপ (গ্যাপ ক্রমে): #৬৮ TransportAdapter (P2)।

## পাজল নোট

টুকরো ৮৭ — `document/PUZZLE-NOTES.md` দেখুন: একটা গেট, সব রেসপন্স; loopback নিয়মের প্রাইভেট কপি নয়, `lib/net.js` শেয়ার্ড; ডুপ্লিকেট honored, refused নয়।
