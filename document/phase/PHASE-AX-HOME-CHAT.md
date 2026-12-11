# ফেজ AX — হোম পেজ + চ্যাট আপগ্রেড (user area, Settings popup, session export, connector options)

- তারিখ: ২০২৬-১২-১১
- ভিত্তি: ফেজ AW (কমিট `8df9dd13`, স্যুট ৩,৭৯৫) — `/chat` + `/admin`, Registration API, Laravel ডক, MCP ইউজার connect।
- পুশ হয়েছে — ২০২৬-১২-১১ ০৯:৩৪, কমিট `7c44617d` (Zombie-Coder), `c7d13842` (zombie)।

## ০. ধারণা — "z.html" = chat.html

ভাইয়া "z.html" বলেছিলেন, কিন্তু Drive-এ `z.html` / `Z.html` / `z.htm` নামে কোনো ফাইল নেই (খুঁজে দেখা হয়েছে)। তিনি যা বর্ণনা করেছেন — ইউজার এরিয়া, Settings popup, প্রোফাইল, session export — তা হুবহু `chat.html`-এ আছে। তাই **chat.html-ই সেই ফাইল** ধরে নেওয়া হয়েছে; এই ধারণা ডকে লেখা থাকল। ভুল হলে ভাইয়া শুধরে দিলেই হবে।

## ১. সোর্স ফাইল (ভাইয়ার নিজের Drive ফাইল — কপি করার অনুমতি তিনিই দিয়েছেন)

- `home.html` — Drive id `1LFHmqPz-fEFs2nRDbWioFjDAKHy2WTVL`, ২৯৪,৯৫১ বাইট, ২০২৬-১২-০৮। "Zombie Coder — AI Sprint Agency" ল্যান্ডিং পেজ (Home/About/Services/Work/Pricing/Account/Contact), Login + Register মোডাল। **সম্পূর্ণ স্ট্যাটিক**: ১,২৫২ লাইনে ০টা fetch — ফর্ম কোথাও যায় না, `handleLoginSubmit` / `handleRegisterSubmit` শুধু ভুয়া সাফল্য লেখা দেখায় ("Welcome back…", "Account created for …")। Login ফিল্ড: phone + gmail + password; register: name + gmail + password + confirmPassword।
- `chat.html` — Drive id `1x43Yna89aBZ-lW_9xkQOowxM54abz8kW`, ১৫৬,৬৬১ বাইট, ২০২৬-১২-০৯। পূর্ণ চ্যাট অ্যাপ: New thread/project, Threads, Signed in, Sign in, Settings, Log out, Sessions, Rename chat, Export session, Session history, API Settings, Delete chat, File 10MB / Photo 10MB / Video 15MB আপলোড, Connect a model, Models, Base URL, web search ট্যাব, Canvas (চ্যাটের সাথে সিঙ্ক করা live HTML/CSS/JS ওয়ার্কস্পেস)।

## ২. সোর্সে যা যা ভাঙা/বিপজ্জনক ছিল (কোডে যাচাই করা)

chat.html-এ:
- গেটওয়েতে নেই এমন এন্ডপয়েন্ট ডাকত: `/api/chat/conversations`, `/api/chat/bootstrap`, `/api/chat/projects`, `/api/chat/export`, `/api/auth/me`, `/api/auth/login`, `/api/auth/logout`। `/v1/models` আছে — সেটাই একমাত্র ঠিক কল ছিল।
- ব্রাউজার থেকে সরাসরি থার্ড-পার্টি fetch: rss2json, DuckDuckGo API, Wikipedia, Bing/Google/DuckDuckGo সার্চ লিংক, news.google.com RSS, হার্ডকোড `https://api.groq.com/openai/v1`, `https://127.0.0.1/v1`, `https://127.0.0.1:5050/v1` বেস URL। সব সরানো/গেটওয়েতে পুনঃনির্দেশ করা হয়েছে।
- হার্ডকোড প্রোফাইল: `state.profile` ডিফল্ট নাম `'sahon os'`, ইমেইল `'sahonsrabon03@gmail.com'`, memberSince `'September 2026'` — **মোছা হয়েছে**; লগইন করা ইউজারের আসল পরিচয় `POST /api/auth/session` থেকে আসে। `initIdentityAndProfile` ভুয়া `User-XXXXXX@zombiecoder.internal` বানাত — মোছা।
- API-key vault: localStorage-এ `zc_api_key_vault` (XOR-obfuscated, ২৪ ঘণ্টা TTL) — **মোছা হয়েছে**; চাবি একবার `POST /api/auth/verify`-তে দিয়ে ২৪ ঘণ্টার সেশন টোকেন নেওয়া হয়, টোকেন শুধু sessionStorage-এ থাকে, চাবি কোথাও সংরক্ষিত হয় না।
- `ZCUrl` ১০ বার ব্যবহৃত কিন্তু **কোথাও সংজ্ঞায়িতই নয়** — custom-base-URL সরানোর সাথে ব্যবহারগুলোও গেছে।
- চ্যাট কলে Authorization হেডার ছিল না (`gatewayRequestIds` শুধু x-session-id ইত্যাদি) — Bearer সেশন টোকেন যোগ করা হয়েছে। `requestPayload.user` ছিল না — AW-র userId ওয়্যারিং যোগ করা হয়েছে (নিচে §৫ দেখুন)।
- `handleSignOut` শুধু টোস্ট দেখাত (লগআউট করত না) — আসল লগআউটে ওয়্যার করা হয়েছে। `clearAllClientCache` টোকেন মুছত না — এখন মুছে।
- বাংলা ৭৯ অক্ষর ২ জায়গায় (সার্চ-কীওয়ার্ড তালিকা) — `\u09xx` escape-এ বদলে ফাইল ASCII রাখা হয়েছে, আচরণ হুবহু এক।
- `fallbackAutonomousEngine` সৎ (বলে "No language model is connected yet… This page does not fabricate an AI response") — রাখা হয়েছে, ভুয়া AI নয়।

## ৩. যা বানানো হয়েছে

### (১) `GET /` — হোম পেজ (home.html থেকে)

- `public/index.html` — ২৯৪,৭০৫ অক্ষর, ১,৩১৭ লাইন। ল্যান্ডিং ডিজাইন রাখা হয়েছে; Login/Register মোডাল এখন আসল:
  - Login ফর্ম: একটাই API-key ফিল্ড (phone/password মোছা) → `POST /api/auth/verify` → সফল হলে সেশন টোকেন sessionStorage-এ, মোডাল বন্ধ, টপবার logged-in অবস্থা (Login বোতাম → "Open chat", Register বোতাম → "Log out")।
  - Register ফর্ম: name + gmail (contact) — password/confirmPassword মোছা → `POST /api/auth/register` → ২০১ pending বার্তা (চাবি দেখানো হয় না), ৪০৯ duplicate, ৪২৯ rate-limit।
  - বুট চেক `zcHomeCheckSession`: সংরক্ষিত টোকেন `POST /api/auth/session` দিয়ে যাচাই করে logged-in টপবার লাগায়।
- **Accept negotiation — JSON চুক্তি অক্ষত:** `Accept`-এ `text/html` থাকলে HTML, না থাকলে (curl-এর ডিফল্ট `*/*`, `application/json`, `text/plain` সহ) আগের JSON ইনডেক্সই ফেরে। এন্ডপয়েন্ট তালিকায় `GET / (home page, text/html)` যোগ হয়েছে।

### (২) `/chat` আপগ্রেড (chat.html নতুন base)

- `public/chat.html` — ১৫৬,০১৫ অক্ষর, ৩,২৪২ লাইন (সোর্স ৩,৩২৭ লাইন)। AW-র zc-chat.html পেজের বদলে এটাই এখন `/chat`। `GET /chat/project/:id`-ও একই পেজ দেয় (প্রজেক্ট id URL থেকে পড়ে)।
- ইউজার এরিয়া: লগইন করা ইউজার দেখায় (`POST /api/auth/session` থেকে, কখনো হার্ডকোড নাম নয়)। গেট ফর্ম একটাই API-key ফিল্ড → `POST /api/auth/verify` (চাবি একবার বিনিময় করে ২৪ ঘণ্টার টোকেন, চাবি সংরক্ষিত হয় না)।
- Settings — OpenAI-স্টাইল popup: "Signed in as" প্রোফাইল কার্ড (`sessionInfoBox`) + Export my data + Log out বোতাম; Sessions ট্যাব (লোকাল থ্রেড তালিকা + export), Storage ট্যাব, Settings ট্যাব। Base URL সারি এখন readonly গেটওয়ে origin + Verify; API Key সারি নেই; Model ID placeholder গেটওয়ে alias উদাহরণ।
- Session export — নতুন রুট `GET /api/chat/export` (অথ-গেটেড, চাবি ছাড়া ৪০১): নিজের সার্ভার-সাইড রো শুধু — দেখুন §৪। পেজের Export my data এই রুট ডাকে; Sessions ট্যাব লোকাল থ্রেড (localStorage) JSON ডাউনলোড করে — গেটওয়েতে থ্রেড/প্রজেক্ট/মেসেজের রো নেই, তাই সার্ভার থেকে আসা সম্ভব নয় (ডকে সৎ করে লেখা)।
- Canvas রাখা হয়েছে; file/photo/video আপলোড `POST /api/chat/upload`-এ ওয়্যার (সর্বোচ্চ ৪ attachment; ভিডিওর কোনো গেটওয়ে kind নেই — পেজ ভিডিও গেটওয়ে-আপলোড skip করে, কিন্তু inline ফ্রেম (keyframes → image_url) আগের মতোই চ্যাটে যায়)।
- Web search গেটওয়ে দিয়ে: `fetchLiveWebSearch` → `POST /api/input` ("search the web for …"); বাইরের সার্চ ট্যাব/`buildSearchEngineUrl` মোছা; history re-run গেটওয়ে সার্চ ব্যবহার করে। ব্রাউজার থেকে আর কোনো থার্ড-পার্টি fetch নেই।
- AW-র userId ওয়্যারিং রাখা হয়েছে: `?userId=` / Settings input / প্রতিটা চ্যাট কলে OpenAI `user` ফিল্ড — আর এখন তা সত্যি end-to-end (নিচে §৫)।
- মৃত বোতাম: একটাও হাতে রাখা হয়নি — BYOK/custom Base URL মোছা, বাইরের সার্চ ট্যাব মোছা, ভুয়া SignOut/লগআউট আসল করা হয়েছে, API-key vault মোছা। যা নেই তার তালিকা উপরে §২-এ।

### (৩) Connector options — Settings-এ নতুন Connectors ট্যাব

- এক জায়গা: Settings-এর Connectors ট্যাব (`tabContent-connectors`, `connectorList`)। তিন কানেক্টর (facebook-ads, messenger, whatsapp): স্ট্যাটাস connected/not, ফিল্ড শুধু "set"/"—" (সিক্রেট কখনো দেখানো হয় না), inline Connect/Disconnect ফর্ম AW-র ইউজার রুট ডাকে (`POST/GET/DELETE /api/connectors/:name/connect`)।
- লগইনের পর ইউজারের নিজের API key আছেই — প্যানেল গেটওয়ে API key চায় না।
- **ধরা পড়া আসল ভুল (টেস্টের আগে):** প্যানেল প্রথমে ফ্ল্যাট ফিল্ড পাঠাত, কিন্তু `lib/connectors/store.js saveConfig` চায় `{credentials: {...}, apiBase?}` (AW টেস্ট একই আকৃতি ব্যবহার করে)। স্ক্রিপ্টে `JSON.stringify({ credentials: values })` করে ঠিক করা হয়েছে।

### (৪) `/admin` — ছোঁয়া হয়নি

ফেজ AW-র 450.html অ্যাডাপ্টেশন যেমন ছিল তেমনই আছে। শেয়ার্ড পরিবর্তন লাগেনি।

## ৪. দুটো সেশন স্টোর — টেস্টে ধরা পড়া আসল সত্য

টেস্ট প্রথম রানে export খালি আসত (`sessions: []`)। কারণ গেটওয়েতে **দুটো আলাদা সেশন স্টোর** আছে:

1. **Auth সেশন** — DB টেবিল `sessions` (`token, user_id, created_at, expires_at, revoked`) — `modules/auth/auth.js issueSession` লেখে `POST /api/auth/verify`-তে। ওয়েব ইউজার শুধু এটাই পায়।
2. **Connect সেশন** — JSON ফাইল, `lib/session-registry.js readSessions()` — `/api/connect` বানায়। `GET /api/sessions` এটাই দেখায়।

Export প্রথমে শুধু (২) পড়ত — ওয়েব ইউজারের জন্য খালি। এখন export দুটোই ফেরে, আলাদা নামে:
- `sessions` — auth লগইন সেশন (টোকেন-মুক্ত আকৃতি `{userId, createdAt, expiresAt, revoked, active}` — টোকেনের কোনো অংশই বেরোয় না); অ্যাডমিন সব দেখে, ইউজার শুধু নিজের।
- `connectSessions` — connect রেজিস্ট্রি সেশন (strip + model-alias, `GET /api/sessions`-এর আকৃতি)।
- `agentMemory` — connect সেশনের agent-memory রো (LIMIT 50; সাধারণত খালি — best-effort join)।
- `connectors` — ইউজারের connector public স্ট্যাটাস (`listUserStatuses`)।

## ৫. `user` ফিল্ড সংশোধন — AW-র দাবি পেজ-শুধু ছিল

AW ডক বলেছিল প্রতিটা চ্যাট কলে `user` ফিল্ড যায়। টেস্টে ধরা পড়ল: পেজ পাঠাত, কিন্তু **গেটওয়ে তা প্রোভাইডারে পৌঁছে দিত না**। প্রোভাইডার স্তর তৈরি ছিল (`provider/index.js chatImpl` নেয় `user: opts.user`; `provider/openai.js buildBody` পাঠায় `if (params.user) body.user = params.user` — chat + chatStream দুটোতেই), শুধু `api.js`-র পথে হারিয়ে যেত। এখন end-to-end:

- `validateOpenaiParams` — নতুন `validateUserField`: `user` থাকলে string, খালি নয়, ≤ ২৫৬ অক্ষর; না হলে ৪০০। (OpenAI অর্থে এটা ক্লায়েন্টের end-user লেবেল — abuse-monitoring পরিচয়; অথ নয়, অথ-করা গেটওয়ে ইউজার আলাদা। ক্লায়েন্ট নিজের end-user id পাঠাতে পারে; গেটওয়ে তা override করে না।)
- `runChatLoop` — `callOpts.user` যোগ।
- পাঁচ call site (`handleChat`, stream, WS, webChatReply, mission) — `callModel`/`callModelStream` opts-এ `user` যোগ।
- `callProviderOnce` / `callProviderStreamOnce` — `chat()`/`chatStream()` প্যারামে `user` যোগ।

## ৬. প্রুফ

- নতুন `tests/test-phase-ax.js` — **৬৭/৬৭** (পোর্ট: টেস্ট ৫০৭৫, ক্যানড ৫১৮৯, স্টাব ৫১৯২ — AW-র সাথে সংঘর্ষ এড়াতে)। কভার: GET / negotiation (text/html / application/json / `*/*` / text/plain); register → approve → verify → session → logout → revoked টোকেন ৪০১; /chat নতুন পেজের মার্কার + পুরনো zc-chat-শুধু মার্কার নেই + BYOK/মৃত মার্কার নেই + সরাসরি সার্চ কল নেই; `/chat/project/:id` ২০০, খালি `/chat/project/` ৪০৪; export নিজের রো শুধু + ownership গার্ড + অথ ছাড়া ৪০১ + অ্যাডমিন সব দেখে; connector list/connect/call/৪০৩/disconnect + `enc:v1:` at rest; চ্যাট user ফিল্ড + upload id resolve/অচেনা id ৪০০/ভিডিও-আপলোড ৪১৫; `/api/input` সার্চ উত্তর।
- প্রথম রান ৬৫/৬৭ — ৫টা চেক ফেল + ১টা crash; সব ঠিক করা হয়েছে (উপরে §৪/§৫ + `isPublic`-এ `/chat/project/:id` যোগ + টেস্টের `APP_ROOT` ReferenceError + ২টা টেস্ট-প্রত্যাশা: খালি প্রজেক্ট পাথ অথ ছাড়া ৪০১ (গেটের স্বাভাবিক আচরণ) — অথসহ ৪০৪ ঠিক; ভিডিও-আপলোড ৪১৫, ৪০০ নয়)।
- নেগেটিভ কন্ট্রোল ৩টা (ব্যাকআপ নিয়ে revert → fail → restore, restore byte-identical যাচাই):
  - Accept গার্ড সরালে ৬২/৬৭ (৫টা হোম-HTML চেক ফেল)।
  - Export ownership সরালে ৬৪/৬৭ (৩টা ownership চেক ফেল)।
  - `user` forwarding সরালে ৬৬/৬৭ (provider-saw-user চেক ফেল)।
- ফুল স্যুট: **৩,৮৬২ assert, ০ fail** (কাউন্টার ৩,৫০৯ + static ১৫২ + AR ১০৫ + AV ৪৭ + AW ৪৯) — আগের ৩,৭৯৫ + AX ৬৭। লগ: `~/workspace/your_files/phase-ax-fullsuite-log.txt`।
- লাইভ বুট: start-all `LIVE_BOOT_STARTALL_OK` + সরাসরি `node api.js` `LIVE_BOOT_AX_DIRECT_OK` (health ২০০, GET / text/html ল্যান্ডিং)। লগ: `~/workspace/your_files/phase-ax-boot-log.txt`।
- Curl ট্রান্সক্রিপ্ট: `~/workspace/your_files/phase-ax-curl-log.txt` — ১১ ধাপ (GET / দুই Accept → register → approve → verify → /chat ২০০ → /chat/project/:id ২০০ → export ২০০ → user connector connect → customer call → chat user ফিল্ড) — সব ২০০/২০১, চাবি/টোকেন `<redacted>`।
- হিডেন চর: **৫৪** (বেসলাইন ৫৪; AX-ফাইলে ০)। কোডে বাংলা: **০ literal** (api.js + test ০; chat.html-এ ৫৬টা `\u09xx` escape — বাংলা সার্চ-কীওয়ার্ড, ASCII-তে লেখা, আচরণ হুবহু এক)।
- `api.js` ৪,৮১৩ → **৪,৯৩৩ লাইন**।
- পাজল নোট: নতুন টুকরো নেই (কোনো ফাংশন এক করা হয়নি)।
- গ্যাপ সংখ্যা বদলায়নি (৫২/৪০/১৭/২১/০/২) — ১৩২-আইটেম তালিকায় ফ্রন্টএন্ডের এন্ট্রি নেই।

## ৭. অফলাইন নির্ভরতা (সোর্স HTML-এর বাইরের CDN/ফন্ট)

- chat.html: **pdf.js CDN (cdnjs, ২ URL)** — PDF text extraction অফলাইনে ভেঙে যায় (টোস্ট দিয়ে জানায়, বাকি পেজ চলে) + **Google Fonts** (Inter, JetBrains Mono — না থাকলে system font)। এছাড়া কোনো বাইরের URL নেই।
- home.html: **Google Fonts** (Geist, Geist Mono, Material Symbols) + **~১৭টা `lh3.googleusercontent.com` ছবি** — অফলাইনে ছবি/ফন্ট ভাঙে, ফর্ম আর লেখা চলে।

## ৮. UNVERIFIED

- লাইভ ব্রাউজার রেন্ডার (`/` + `/chat`) — সাবএজেন্টের কাছে লাইভ-ব্রাউজার টুল নেই; পেজের HTML/JS শুধু কোড-যাচাই + `node --check` (৩টা inline script ব্লক) + HTTP ২০০।
- লাইভ Laravel app, লাইভ Meta আচরণ, Caddy/TLS, লাইভ মডেল উত্তর (মডেল সার্ভার এখনো down — Cloudflare 1033; চ্যাট ক্যানড প্রোভাইডার দিয়ে যাচাই)।
- লাইভ DuckDuckGo সার্চ (গেটওয়ে সার্চ পথ ক্যানড নয় — `/api/input` টেস্টে ক্যানড প্রোভাইডার উত্তর দিয়েছে, আসল DuckDuckGo নয়)।

## ৯. ভাইয়ার যা লাগবে (কোডের বাইরে)

- Meta app + টোকেন (facebook-ads `accessToken` + `adAccountId`; messenger Page `pageAccessToken` + `pageId` + `verifyToken` + `appSecret`; whatsapp Cloud API `accessToken` + `phoneNumberId` + `verifyToken` + `appSecret`) — Settings-এর Connectors ট্যাবে বসবে; webhook URL Meta-তে রেজিস্টার করতে হবে।
- Murubbi Drive ডকের plaintext চাবি encrypted store-এ সরিয়ে ডক থেকে মোছা — এখনো হয়নি (সকালের সিদ্ধান্তের প্রশ্নের উত্তর আসেনি)।
- Laravel app-এর চাবি শুধু Laravel backend `.env`-এ — কখনো ব্রাউজারে নয়।
- ৩৫৮টা stale GitHub ফাইল মোছার cleanup স্ক্রিপ্ট ভাইয়ার মেশিনে চালানো বাকি।

## ১০. ড্রিফট ঠিক (এই ফেজে পাওয়া)

- **AW STATUS লাইন:** ফেজ AW পুশ হয়েছে ২০২৬-১২-১১ ০৮:৪৩ (Zombie-Coder `8df9dd13`, zombie `38089e64`), কিন্তু `document/STATUS.md`-র AW এন্ট্রি আর fresh tree-র STATUS AW এন্ট্রি — দুটোতেই "পুশ হয়নি"/"Not pushed" লেখা ছিল। এই ফেজে দুটোই "পুশ হয়েছে"/"Pushed" করে ঠিক করা হয়েছে (D-28-ধরনের drift)।
- AW-র `user` ফিল্ডের দাবি (§৫) — পেজ-শুধু ছিল, এখন end-to-end।

## ফাইল

- `public/index.html` (নতুন — home.html থেকে), `public/chat.html` (নতুন base — chat.html থেকে), `api.js` (GET / negotiation, `/chat/project/:id`, `GET /api/chat/export`, `user` forwarding, `isPublic` প্রজেক্ট রুট)।
- `tests/test-phase-ax.js` (নতুন, ৬৭ চেক)।
- টুল (রানবুকের বাইরে, `~/workspace/tools/`): `ax-adapt.py` (অ্যাডাপ্টেশন স্ক্রিপ্ট — প্রতিটা replacement anchor assert করে), `ax-curl-transcript.js`, `ax-direct-boot-check.js`, `ax-nc.py`, `ax-user-sites.py`, `ax-bengali-check.py`।
- পুশের পথ: `~/workspace/phase-ax-push-paths.txt` (runbook) + `~/workspace/zombie-fresh-push-paths.txt` (fresh)।
- লগ: `~/workspace/your_files/phase-ax-test-log.txt`, `phase-ax-fullsuite-log.txt`, `phase-ax-boot-log.txt`, `phase-ax-curl-log.txt`, `phase-ax-hidden-chars.txt`।
- অডিও: `~/workspace/your_files/phase-ax-audio.mp3` + `phase-ax-audio-script.txt`।
