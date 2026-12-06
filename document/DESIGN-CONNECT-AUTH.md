# ডিজাইন — POST /api/connect-এর অথ (গ্যাপ #132)

> উদ্দেশ্য: পুরনো `/api/connect` আবার বানানোর আগে অথ ডিজাইন ঠিক করা। অথ ছাড়া ফেরালে এটা P0 — তাই ডিজাইন আগে, কোড পরে।
> তারিখ: ২০২৬-১২-০৪। আপডেট: ২০২৬-১২-০৪ (ভাইয়ার D1/D2/D3 উত্তর + D3 গবেষণা)। ভিত্তি: গ্যাপ সারি #132 (`document/FEATURE-GAP-CHECK.md:200`)। ফেজ T-র "পরের ডিজাইন সিদ্ধান্ত"-এর উত্তর।

## ১. এন্ডপয়েন্টটা কী

একটাই HTTP/JSON এন্ডপয়েন্টে ক্লায়েন্টের (ব্রাউজার, এডিটর, curl) সংযোগ + কাজ:

| অ্যাকশন | কাজ |
|---|---|
| `handshake` | পরিচয় দিয়ে সেশন নেওয়া — `session_id` ফেরত |
| `read_file` | সেশনের ওয়ার্কিং ডিরের ভেতরে ফাইল পড়া |
| `write_file` | সেশনের ওয়ার্কিং ডিরের ভেতরে ফাইল লেখা (অ্যাডমিন-শুধু) |
| `list_directory` | ডিরেক্টরি তালিকা |
| `info` | সেশন + ওয়ার্কিং ডিরের তথ্য |
| `mission` | বিদ্যমান mission রাউটারে পাঠানো (`handleMission`) — অ্যাডমিন-শুধু |
| `agent` / `chat` | বিদ্যমান চ্যাট লুপে পাঠানো (`runChatLoop`/`handleChat`) — অ্যাডমিন-শুধু |

টুকরো আছে: `read_file`/`write_file`/`list_directory` টুল ডিসপ্যাচার ক্যাটালগে আছে (`modules/tool-dispatcher/catalog-measured.json`), কিন্তু হ্যান্ডলার নেই। হ্যান্ডলারটাই বানাতে হবে। mission/agent-এর হ্যান্ডলার আছে — সেগুলো আবার বানানো যাবে না, বিদ্যমানটাই ডাকা হবে (সিদ্ধান্ত D2, ২০২৬-১২-০৪)।

## ২. পুরনো হ্যান্ডলারে কী হয়েছিল

পুরনো কোড: `~/workspace/zombiebd-copy/api.js:16848-17080` (শুধু রেফারেন্স — লাইভ কোড নয়, চালানো হয়নি)।

- প্রথমে ছিল "SECRET HANDSHAKE": `session_id` না দিলেই নতুন সেশন বানিয়ে দেওয়া হতো আর বলা হতো "You are now trusted as local client" — তারপর `read_file`, `write_file`, `list_dir`, এজেন্ট এন্ডপয়েন্ট সব একই সংযোগে খুলে যেত। কোনো গোপন কিছু ছিল না।
- নিজের কোডেই পুনরুৎপাদন লেখা আছে (ঐ ফাইলের কমেন্ট):
  - `{"action":"handshake","client":"evil"}` → `{"verified":true,"local":true}`
  - `{"action":"read_file","path":"<project>/.env"}` → সব চাবি (`OPENCODE_API_KEY=oc_sk_...`)
  - `{"action":"write_file","path":"/tmp/x"}` → লেখা হয়ে যেত
- পরে পুরনো কোডে জোড়া দেওয়া হয়েছিল: প্রতিটা অ্যাকশনে অ্যাডমিন ক্রেডেনশিয়াল + প্যানেল সেশন (`adminRouteAuthorized`) আর লুপব্যাক অরিজিন (`mcpOriginAllowed`) — ৪০১/৪০৩। কিন্তু আরেকটা ত্রুটি রয়ে গিয়েছিল: একটাই গ্লোবাল `mcpWorkingDir` — সব ক্লায়েন্টের `read_file`/`write_file` ওটার ওপরেই চলত, তাই একটা শত্রু পেজ ওয়ার্কিং ডির বদলে দিতে পারত (`api.js:14319-14320`-এর কমেন্ট)।

শিক্ষা: অথ ছাড়া সেশন বানানো যাবে না, আর ওয়ার্কিং ডির কখনো গ্লোবাল হবে না।

## ৩. ডিজাইন — সাত নিয়ম (সংশোধিত ২০২৬-১২-০৪)

**R1 — প্রতিটা অ্যাকশনে অথ (সংশোধিত ২০২৬-১২-০৪, সিদ্ধান্ত D1)।** `POST /api/connect`-এর প্রতিটা অ্যাকশন (হ্যান্ডশেক সহ) ফেজ M অথ দিয়ে যাবে: `state.auth.authenticate(req.headers)`। অথ ছাড়া → ৪০১, কখনো সেশন বানানো নয়। সিস্টেমের চোখে সবাই user; ভূমিকা `admin`/`user` দিয়ে পার্থক্য (`modules/auth/auth.js:59`)। সেশন বানাতে পারে user ও admin — উভয়েই। পড়ার অ্যাকশন (read_file, list_directory, info) যেকোনো অথ করা user করতে পারে। `write_file`, `mission`, `agent` — ভূমিকা `admin` ছাড়া ৪০৩ (fail-closed)।

**Keyless টেস্ট সেশন (D1-এর যন্ত্রাংশ, ২০২৬-১২-০৪)।** সার্ভার-সাইড env `CONNECT_REQUIRE_API_KEY`, ডিফল্ট `true` (fail-closed: চাবি লাগবে)। অপারেটর এটা `false` করলে নতুন সেশনে `keyless: true` স্টোর হয়, আর ঐ নির্দিষ্ট সেশন চাবি ছাড়া টেস্ট রিকোয়েস্টের উত্তর দিতে পারে। সেশন "জানে": আমার কাছে এই মান থাকলে চাবি ছাড়াও উত্তর দেব। এই ফ্ল্যাগ আসে শুধু সার্ভার-সাইড env থেকে — ক্লায়েন্টের ইনপুট থেকে কখনো নয়। env পরে বদলালে আগের সেশন বদলায় না (সেশনে স্টোর করা মানই সত্য)। ঝুঁকি সৎভাবে: এটা অপারেটরের opt-in, শুধু লোকাল টেস্টের জন্য — শেয়ার্ড/পাবলিক edge-এ কখনো নয় (ফেজ S-র no-internet-exposure সতর্কতা এখনো বহাল)। `keyless: true` সেশনেও `write_file`/`mission`/`agent` অ্যাডমিন-শুধুই থাকে — keyless মানে admin নয়।

**"act" ভূমিকা — UNVERIFIED।** ভাইয়া বলেছেন "role যদি act থাকে" — এর মানে তৃতীয় ভূমিকা হলে সেটা আলাদা সিদ্ধান্ত লাগবে; এখানে কোনো তৃতীয় ভূমিকা বানানো হয়নি। ভূমিকা `admin`/`user`-ই থাকে (`auth.js:59`)।

**R2 — অথ ছাড়া সেশন নয়।** `session_id` শুধু অথ করা ব্যবহারকারীর জন্য বানানো হবে, `clientId: user.id` দিয়ে সেশন রেজিস্ট্রিতে বাঁধা। মেয়াদ শেষ/ভুল `session_id` → ৪০১, কখনো নতুন সেশন দিয়ে "রিসেট" নয়। মেয়াদ: অথ সেশনের মতো ২৪ ঘণ্টা। লগে শুধু user id + session id — কনটেন্ট নয়।

**R3 — ওয়ার্কিং ডির পার-সেশন, প্রজেক্টের ভেতরে।** হ্যান্ডশেকে `project` স্লাগ দিতে হবে → `resolveProjectDir(slug)` (`api.js:350`); সেশনের `metadata.working_dir`-এ বাঁধা। ফাইল অ্যাকশন শুধু ঐ ডিরের ভেতরে — অ্যাবসোলিউট পাথ বাইরে গেলে ৪০৩, সিমলিংক পালানো ফেজ E-র নিয়মে বাতিল। গ্লোবাল ওয়ার্কিং ডির থাকবে না — পুরনো `mcpWorkingDir` প্যাটার্ন ফিরবে না। `set-working-dir`-এর মতোই সীমানা: `projectsRoot`-এর ভেতরে না হলে ৪০৩।

**R4 — সব অ্যাকশন (সংশোধিত ২০২৬-১২-০৪, সিদ্ধান্ত D2)।** `handshake`, `read_file`, `write_file`, `list_directory`, `info` + `mission` + `agent` — সবই। mission → `handleMission` (বিদ্যমান mission রাউটার, বাজেট/গার্ড/ডিবেট যেমন আছে তেমন); agent/chat → `runChatLoop`/`handleChat` (persona + context pack + মেমরি + SSOT যেমন আছে তেমন), সেশনের ওয়ার্কিং ডির দিয়ে। এক এন্ডপয়েন্টে অনেক অ্যাকশন — কিন্তু প্রতিটা অ্যাকশন বিদ্যমান হ্যান্ডলার ডাকে; লজিকের পুনরুৎপাদন নেই। (ভাইয়ার উপমা: ফুটবল যেখানে যাবে সেখানেই খেলা হয় — সার্ভার শুধু তার সার্ভিস দেয় না, যে যার মতো আসে, কোনো সুনির্দিষ্ট বাধ্যবাধকতা নেই।)

**R5 — উত্তরে গোপন কিছু নয়।** অ্যাবসোলিউট পাথ কখনো ফেরত নয় (স্লাগ/বেসনেম শুধু)। `.env`, `*.key`, ক্রেডেনশিয়াল ফাইল পড়া যাবে না — deny-list + লিক চেক (`hasLeak`)। আসল মডেলের নাম নয়, alias শুধু (ফেজ B-র নিয়ম)।

**R6 — সীমা।** বডি `MAX_BODY_SIZE` (১০ MiB) আগেই আছে; লেখার কনটেন্টে আলাদা ক্যাপ, পড়ায় সাইজ ক্যাপ। ফেজ N-র রেট-লিমিট লেজার এই রুটেও চলবে।

**R7 — সীমানা: তিন স্তর (সংশোধিত ২০২৬-১২-০৪, গবেষণা §৫ দেখো)।** (১) **Loopback bind ডিফল্ট** — গেটওয়ে `127.0.0.1`-এ বাঁধে (`BIND_HOST`); এই এন্ডপয়েন্ট অপারেটরের সিদ্ধান্ত + অথ ছাড়া `0.0.0.0`-এ বাঁধবে না। (২) **চাবিই সীমানা, অরিজিন নয়** — প্রতিটা রিকোয়েস্টে ফেজ M API key / সেশন লাগবে; Origin হেডার সীমানা নয় (curl দিয়ে জাল করা যায়, same-origin পেজের বিরুদ্ধে অকেজো; ব্রাউজার-আক্রমণকারীর মডেলে localhost নিজেই সীমানা নয়)। CORS reflect-any-origin নয় (ব্রিজে আগেই narrow CORS আছে; একই নিয়ম এখানে)। (৩) **মেশিন ছাড়লে TLS/proxy** — মেশিনের বাইরে যাওয়া ট্রাফিক Caddy (KD proxy) দিয়ে TLS + অথ সহ যাবে; plain HTTP-তে Basic/Bearer পথে পড়া যায়। Keyless টেস্ট সেশন গঠনগতভাবেই loopback-শুধু, মেয়াদ ২৪ ঘণ্টা। এন্ডপয়েন্ট কখনো অথ ছাড়া ইন্টারনেটে খোলা যাবে না (ফেজ S-র সতর্কতা এখনো বহাল)।

## ৪. সিদ্ধান্ত — ভাইয়ার উত্তর (২০২৬-১২-০৪)

| # | প্রশ্ন | উত্তর (২০২৬-১২-০৪) |
|---|---|---|
| D1 | কে সেশন বানাবে? | **user ও admin — উভয়েই।** সিস্টেমের চোখে সবাই user; ভূমিকা পার্থক্য করে। সার্ভার-সাইড env `CONNECT_REQUIRE_API_KEY` (ডিফল্ট `true`); `false` হলে নতুন সেশনে `keyless: true` স্টোর হয়, ঐ সেশন চাবি ছাড়া টেস্টের উত্তর দেয়। লেখা/mission/agent অ্যাডমিন-শুধুই থাকে। |
| D2 | অ্যাকশনের পরিসর? | **সব অ্যাকশন** — ফাইল + mission + agent। বিদ্যমান হ্যান্ডলার ডাকা হবে, নতুন করে লজিক লেখা হবে না। |
| D3 | অরিজিন/TLS/SSL? | **শুধু অরিজিন/হ্যান্ডশেক/TLS নয়** — জনপ্রিয় প্ল্যাটফর্মের গবেষণা করা হয়েছে (§৫); R7 তিন স্তরে সংশোধিত। ব্রিজের OS-এ ঢোকার পথ খোলা প্রশ্ন হিসেবে লেখা আছে (§৬)। |

## ৫. D3 গবেষণা — জনপ্রিয় প্ল্যাটফর্ম কী করে, আর কেন (২০২৬-১২-০৪)

প্রতিটা প্ল্যাটফর্ম একই তিন স্তরে গিয়ে ঠেকেছে — আর প্রতিটা স্তর আছে কারণ আগেরটা প্রকাশ্যে ব্যর্থ হয়েছে:

| প্ল্যাটফর্ম | কী করে (WHAT) | কেন (WHY) |
|---|---|---|
| **VS Code Remote/Tunnels** | রিমোটে কোনো listener-ই নেই। হোস্ট ও ক্লায়েন্ট দুজনেই OUT ডায়াল করে Microsoft Dev Tunnels রিলেতে (Azure); রিলের ভেতর দিয়ে SSH, end-to-end এনক্রিপশন। অথ = দুই প্রান্তে একই GitHub/Microsoft অ্যাকাউন্ট; জেনেরিক পোর্টে OAuth / tenant ACL / anonymous / ২৪ ঘণ্টার `X-Tunnel-Authorization` টোকেন। | ইনবাউন্ড সারফেস শূন্য — স্ক্যান করার মতো পোর্ট নেই, ফায়ারওয়াল বদলাতে হয় না; পরিচয় প্রমাণ হয় রিলের কাছে, লোকাল সকেটের কাছে নয়। আমাদের জন্য নোট করা বিকল্প: রিলে প্যাটার্নের সমতুল্য আমাদের কাছে Caddy edge + অথ টোকেন; রিলের জন্য বাইরের সার্ভিস লাগে, যা আমাদের নেই — প্যাটার্নটা ফেলে দেওয়া যাবে না, লেখা থাকল। |
| **Ollama** | লোকাল API `127.0.0.1:11434`-এ কোনো অথ নেই — ডকুমেন্টেশনে সরাসরি লেখা। `OLLAMA_ORIGINS` শুধু CORS, লগইন নয়। | একক ব্যবহারকারীর লোকাল টুল; loopback bind-ই অ্যাক্সেস কন্ট্রোল। ব্যর্থতা: `OLLAMA_HOST=0.0.0.0` এক ধাক্কায় সব সুরক্ষা খুলে দেয় (স্ক্যানে ৩১% পাবলিক 11434 উত্তর দিয়েছে; LLMjacking — অন্যের GPU, নিজের বিল)। CVE-2026-7482 "Bleeding Llama" (CVSS ৯.১): অথ ছাড়া এন্ডপয়েন্ট দিয়ে প্রসেস মেমরি (env var/API key সহ) বেরিয়ে যেত। শিক্ষা: loopback-শুধু ব্রাউজার-আক্রমণকারীর বিরুদ্ধে সীমানা নয়। |
| **llama.cpp server** | ডিফল্টে অথ নেই; `--api-key` / `--api-key-file` দিলে Bearer বা `X-Api-Key` (কোনো scope নেই, বদলাতে রিস্টার্ট, `/health` পাবলিক); ডিফল্টে `127.0.0.1`-এ বাঁধে; CORS tools/MCP চালু না থাকলে যেকোনো origin reflect করে (সার্ভার নিজেই লগে লেখে "no API key is set and CORS allows all origins")। | লোকাল dev টুল, অপারেটরই একমাত্র ব্যবহারকারী ধরা হয়; reflect-any আছে যাতে লোকাল web UI কনফিগ ছাড়াই চলে — সুবিধার বিনিময়ে ব্রাউজার-আক্রমণকারীর মডেল। Tools/MCP/agent ডিফল্টে বন্ধ, untrusted পরিবেশের জন্য নয় বলে চিহ্নিত; টুল Docker/Podman-এ চলতে পারে। |
| **OpenCode** | `serve`/`web` — API দিয়ে ফাইল পড়া, শেল চালানো, কনফিগ বদল, প্রোভাইডার ক্রেডেনশিয়াল সেট করা যায় = শেল অ্যাক্সেস হিসেবে ধরতে হয়। ডিফল্ট `127.0.0.1:4096`, অথ নেই। `OPENCODE_SERVER_PASSWORD` (HTTP Basic, user `opencode`)। | ডকুমেন্টেশন বলে পাসওয়ার্ড ছাড়া সার্ভার "unsecured"; সার্ভার মেশিন ছাড়লেই পাসওয়ার্ডই সীমানা। নেটওয়ার্ক পেরোলে সামনে TLS (plain HTTP-তে Basic পড়া যায়); `--cors` সরু রাখতে হয়। সতর্কবার্তা: CVE-2026-22812 (৮.৮) + CVE-2026-22813 (৯.৪), জানুয়ারি ২০২৬ — v1.0.216-এর আগে `0.0.0.0` + CORS `*` + অথ নেই → যেকোনো web পেজ `POST /session/{id}/shell` দিয়ে RCE করত; ~২২০,০০০ ইনস্ট্যান্স উন্মুক্ত ছিল। v1.0.216-এ ঠিক হয়েছে per-session auth token দিয়ে (প্রতিটা রিকোয়েস্টে টোকেন লাগবে, যা শুধু আসল প্রসেসই বানায়)। |
| **LM Studio** | সার্ভার `:1234`, ডিফল্টে `127.0.0.1`; অথ ডিফল্টে বন্ধ (0.4.0 থেকে "Require Authentication" + নামসহ টোকেন, অনুমতিসহ, Bearer)। "Serve on Local Network" / `--bind 0.0.0.0` করলে ডকুমেন্টেশন সতর্ক করে: loopback ছাড়া যেকোনো bind সার্ভারকে মেশিনের বাইরে খুলে দেয়, আগে অথ চালু করতে বলে। | loopback ডিফল্ট সীমানা; loopback ছাড়লেই টোকেন লাগবে; নামসহ টোকেনের অনুমতি থাকে, তাই ফাঁস হওয়া টোকেনকে সীমিত করা যায়। |

**সাধারণ প্যাটার্ন (কেন প্রতিটা স্তর আছে):** (১) **Loopback bind ডিফল্ট** — OS নেটওয়ার্ক স্ট্যাকই প্রথম সীমানা, খরচ শূন্য; যে প্ল্যাটফর্ম ভুলেছে, স্ক্যানে ধরা পড়েছে (Ollama ৩১%, OpenCode ২২০k)। (২) **গোপন টোকেন, অরিজিন নয়** — Origin curl দিয়ে জাল করা যায়, same-origin পেজের বিরুদ্ধে অকেজো; টোকেন সার্ভার প্রসেস স্টার্টআপে বানাবে, ক্লায়েন্টের কাছ থেকে নেওয়া যাবে না। (৩) **মেশিন ছাড়লে TLS/proxy** — plain HTTP-তে Bearer/Basic পথে পড়া যায়। (৪) **সরু CORS + বিপজ্জনক ফিচার ডিফল্টে বন্ধ** — reflect-any keyless localhost সার্ভারকে web-আক্রমণযোগ্য বানায়।

## ৬. ব্রিজ — OS-এ ঢোকার পথ (খোলা প্রশ্ন, ২০২৬-১২-০৪)

যাচাই করা হয়েছে (`bridge/local-llm-bridge.js` + `lib/bridge-upstreams.js` থেকে):

- **Spawn:** `spawnLlamaServer()` (লাইন ৬৫৫) — `spawn(llamaBin, args, {stdio})`, কোনো `env`/`uid`/`gid`/`cwd` অপশন নেই → চাইল্ড চলে ব্রিজ প্রসেসের UID-তে, আর পুরো environment inherit করে (প্রোভাইডার key env-তে থাকলে সেটাও)। কোনো স্যান্ডবক্স নেই, env allowlist নেই, রিসোর্স ক্যাপ নেই; exit-এর ৩ সেকেন্ড পর আবার spawn হয় (সীমাহীন)। চাইল্ড বাঁধে `--host localhost --port <internalPort> --no-webui`।
- **TCP:** `listen(CFG.port, BRIDGE_HOST || "127.0.0.1")` — ডিফল্ট loopback, env দিয়ে চওড়া করা যায়।
- **UDS:** opt-in (`BRIDGE_SOCKET`); `chmodSync(socket, CFG.socketMode)`, ডিফল্ট `0600` (লাইন ১৪৯) — শুধু owner-এর ফাইল-সীমানা।
- **CORS:** `allowedOrigin` শুধু অনুমোদিত origin reflect করে; ডিফল্ট loopback-শুধু; `"*"` দিলে any-origin ফেরে।
- **Upstream:** শুধু explicit `http(s)` URL; spawn করা llama-server-কে ধরা হয় `http://localhost:<internalPort>` দিয়ে। মেশিনের আর কিছু probe করা হয় না।

**খোলা (UNDEFINED — নীতি লেখা হয়নি):**

- Spawn করা চাইল্ড কী করতে পারবে — uid drop নেই, env allowlist নেই, রিসোর্স ক্যাপ নেই, কোন ফাইল/env পড়তে পারবে তার বিবৃতি নেই। চাইল্ড গেটওয়ের env পড়তে পারে (inherit করে) — এটা গ্রহণযোগ্য কি না, সিদ্ধান্ত হয়নি।
- দুটো UDS সকেট (গেটওয়ের একটাই inbound সকেট বনাম ব্রিজের opt-in সকেট): কে কোনটার মালিক, কে লিখতে পারবে, দুটোর মাঝের সীমানা লেখা নেই।
- সিদ্ধান্ত লাগবে (ফেজ V-র স্কোপ নয়): ব্রিজের OS-entry নীতি ঠিক করা — spawn করা চাইল্ডের env allowlist, uid/রিসোর্স সীমা, সকেটের মালিকানা — ব্রিজ loopback-এর বাইরে যাওয়ার আগে। এখানে লেখা থাকল, যাতে ভুলে না যাওয়া হয়।

## ৭. যাচাই বাকি (বাস্তবায়নের সময়) — ফেজ V-তে যাচাই হয়েছে (২০২৬-১২-০৪)

- বর্তমান কোডে `read_file`/`write_file` টুল ঠিক কোথায় পাথ রিজলভ করে — সেশনের ডির দিয়ে চলে কি না, বাস্তবায়নকারী যাচাই করবে (গ্লোবাল ডির থাকলে সেটা বদলাতে হবে)। — **যাচাই হয়েছে:** ফেজ E working-dir ম্যানেজার (`modules/web/working-dir.js` — `resolvePath`/`readFile`/`writeFile`/`listFiles`) স্লাগ দিয়ে চলে, realpath walk + dangling-link refusal সহ; গ্লোবাল ডির নেই, সেশনের working_dir-ই সীমানা।
- সেশন মেয়াদ: অথ সেশনের ২৪ ঘণ্টা না রেজিস্ট্রি সেশনের নিয়ম — বাস্তবায়নের সময় ঠিক করতে হবে। — **ঠিক হয়েছে:** রেজিস্ট্রি সেশন, ২৪ ঘণ্টা (`lib/session-registry.js` `SESSION_TTL_MS` ডিফল্ট — অথ সেশনের সমান)।
- Keyless ফ্ল্যাগ: env শুধু বুটে পড়া হবে (ক্লায়েন্টের রিকোয়েস্ট থেকে নয়); যাচাই করবে `CONNECT_REQUIRE_API_KEY=false` থাকলেও keyless সেশন admin অ্যাকশন করতে পারে না। — **যাচাই হয়েছে:** বুট ধাপ `connect`-এ `resolveSetting` দিয়ে একবার পড়া হয় (`state.connectRequireApiKey`); টেস্টে keyless-এ write/mission/agent ৪০৩, env `true` হলে keyless হ্যান্ডশেক ৪০১।
- WebSocket (#71) আর অ্যাডাপ্টার এই ডিজাইনের বাইরে — ওগুলো আলাদা ধাপ। — WebSocket ফেজ U-তে হয়ে গেছে; অ্যাডাপ্টার এখনো বাকি।

## ৮. উৎস

- পুরনো হ্যান্ডলার: `~/workspace/zombiebd-copy/api.js:16848-17080` (রেফারেন্স কপি; লাইভ নয়)
- গ্যাপ: `document/FEATURE-GAP-CHECK.md:200` (#132)
- অথ: `modules/auth/auth.js` (ভূমিকা `admin`/`user`; `requireAdmin`)
- ওয়ার্কিং ডির: `api.js:350` (`resolveProjectDir`); ফেজ P `set-working-dir`; ফেজ E সিমলিংক-পালানো বাতিল
- টুল: `modules/tool-dispatcher/catalog-measured.json`, `modules/tool-dispatcher/tool-dispatcher.js`
- ব্রিজ: `bridge/local-llm-bridge.js` (spawn ৬৫৫, CORS `allowedOrigin`, TCP ১১৭৪, UDS ১১৭৮-১১৯১, socketMode ১৪৯); `lib/bridge-upstreams.js`
- গবেষণা (২০২৬-১২-০৪, browser.search): VS Code Tunnels — https://code.visualstudio.com/docs/remote/tunnels, https://github.com/blitzdotdev/blitzos/blob/HEAD/plans/evidence/prior-art-ingress.md; Ollama — https://www.ssdnodes.com/learn/secure-your-ollama-api-endpoint, https://computebox.de/tutorials/securing-ollama-open-webui-bleeding-llama-cve-2026-7482-port-11434-and-an-auth-proxy-on-your-gpu-ser, https://zebrowski.dev/blog/fastapiOllama/fastapi-ollama-security; llama.cpp — https://blogs.novita.ai:443/llama-cpp-api-endpoints/, https://www.anchorterminal.com/tools/llama-cpp; OpenCode — https://guides.happier.dev/how-to-secure-an-opencode-server, https://github.com/pranava0x0/vibe-coding-security/blob/HEAD/advisories/2026-01-opencode-localhost-rce.md; LM Studio — https://vdf.ai/blog/is-lm-studio-safe/, https://pocketgrove.com/blog/lm-studio-server-local-network/, https://diylabhub.com/lm-studio-headless-server/

## ৯. বাস্তবায়ন — ফেজ V (২০২৬-১২-০৪ ২২:৫০)

ডিজাইন অনুযায়ীই বানানো হয়েছে (`document/phase/PHASE-V-CONNECT.md`): `handleConnect` (`api.js`, নতুন মডিউল নেই) — অথ প্রিসিডেন্স চাবি → keyless সেশন → ৪০১; `CONNECT_REQUIRE_API_KEY` বুটে একবার পড়া হয় (`state.connectRequireApiKey`, ডিফল্ট `true`); keyless ফ্ল্যাগ সেশন মেটাডাটায় (`metadata.keyless`); প্রতি হ্যান্ডশেকে নতুন সেশন id; mission → `handleMission`, agent/chat → `handleChat`/`runChatLoop` (লজিকের পুনরুৎপাদন নেই); রেট-লিমিট লেজার `connect` চাবিতে। টেস্ট ২৩/২৩ + ৬৫/৬৫ + ১৫/১৫; মোট ১,৭৬৮, ০ fail। গ্যাপ #১৩২ → COVERED-NEW (P1 এখন ০)। ব্রিজের OS-entry প্রশ্ন (§৬) খোলাই আছে — ফেজ V-র স্কোপ নয়।

