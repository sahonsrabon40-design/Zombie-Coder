# ফেজ X — Auto-Setup (গ্যাপ #১০)

**তারিখ:** ২০২৬-১২-০৫
**কাজ:** P2 গ্যাপ #১০ — `.missionbarisal/` + এডিটর কনফিগ (`version.json` / `mcp-config.json` / `vscode.json` / `jetbrains.json` / `editor-config.json`) তৈরি করা। P1 এখন ০ — গ্যাপ বাকি শুধু P2-র ১৭টা।

## পুরনো কোডে কী ছিল (রেফারেন্স — পুনরাবৃত্তি নয়)

- `zombiebd-copy/api.js:494–714` — `_MISSION_BARISAL_DIR` (`APP_ROOT`-এর নিচে `.missionbarisal`), `ensureDir` (~৪৯৮), `readJSONSafe` (~৫১৩), `writeJSONSafe` (~৫২২), `autoSetupConfig` (~৫৩৬), `printSetupReport` (~৬৫৬); মডিউল লোডের সময়েই চলত (~৭১৩: `const _setupResults = autoSetupConfig(); printSetupReport(_setupResults);`)।
- **গ্যাপ ডকের লাইন নম্বর stale:** গ্যাপ row-তে লেখা (১৯৫–৩৭৫) পুরনো; আসল auto-setup `api.js`-এর ৪৯৪–৭১৪ লাইনে। এই ফেজের কাজ ওই আসল কোড পড়েই করা হয়েছে, গ্যাপ ডকের নম্বর ধরে নয়।
- **কোনো রুট ছিল না:** পুরনো কোডে `/api/setup` বা ওই ধরনের কোনো রুট নেই (grep করে যাচাই করা) — তাই এই ফেজেও কোনো রুট বানানো হয়নি। সেটআপ শুধু বুটের কাজ; রি-রান লাগলে সার্ভার রিস্টার্টই পথ।
- পুরনো টেস্টে কনটেন্টের উদাহরণ: `mcp-architecture-check.js:373` — `mcp-config.json`-এর `endpoints.uds` আর `vscode.json`-এর `settings["mission-barisal.udsPath"]` UDS পাথের সমান হতে হবে; `provider-env-lock-check.js:343` — জেনারেট করা কনফিগ temp APP_ROOT-এর ভেতরেই থাকতে হবে।

## যেমন বানানো হয়েছে

**মডিউল** — `modules/auto-setup/auto-setup.js` (`createAutoSetup({ projectDir, identity, appUrl, port, udsPath, tools })` — রিপোর `createX` ফ্যাক্টরি নিয়মে, `modules/user-cache`-এর মতো):

- গ্যাপ row-র ৫টা নামই আছে, একই নামে: `autoSetupConfig()` / `ensureDir()` / `readJSONSafe()` / `writeJSONSafe()` / `printSetupReport()` — ফ্যাক্টরির রিটার্নে (বাউন্ড project dir ছাড়া `autoSetupConfig`/`printSetupReport`-এর মানে নেই বলে ওই দুটো শুধু ফ্যাক্টরিতেই; `ensureDir`/`readJSONSafe`/`writeJSONSafe` মডিউল-লেভেলেও export করা — পুরনো সিগনেচারেই)। সাথে `setupDir`, `SETUP_DIR_NAME`, `CONFIG_FILES`, `DEFAULT_TOOLS`।
- **কখন চলে:** বুটের `"paths"` ধাপের ঠিক পরেই নতুন `bootStep("setup", ...)`। শুধু APP_ROOT + identity লাগে বলে ওখানেই স্বাভাবিক জায়গা। বুটের বাকি ধাপের ক্রম বদলায়নি (env, paths, **setup**, db, seed, notes, auth, connect, health, pool, integrate, mcp, listen)।
- **কোথায় লেখে:** `resolveRuntimePaths(process.env).appRoot`-এর নিচে `.missionbarisal/` — env APP_ROOT জিতলে temp dir-এ, না হলে চেকআউটে। thin `api.js`-এর `APP_ROOT = __dirname` (লাইন ১৩৮) সেটআপে ব্যবহার করা হয়নি — ওটা env-কে উপেক্ষা করে, আর টেস্ট গেটওয়ে তাতে লাইভ রিপোর কনফিগ লিখে ফেলত। `"paths"` ধাপে এখন `paths.appRoot` সেট করা হয়, সেটআপ সেটাই নেয়।
- **Fail-closed:** `autoSetupConfig()` কখনো throw করে না — প্রতি ফাইলের ফলাফল একটা entry, একটা ফাইলের ব্যর্থতা অন্যটাকে থামায় না। বুট ধাপের চারপাশেও try/catch — অপ্রত্যাশিত কিছু হলে লগে `setup skipped` লিখে বুট চলতে থাকে।

## ডিজাইন সিদ্ধান্ত (কারণসহ)

1. **Idempotence — টাইমস্ট্যাম্প নেই, একই কনটেন্ট আর লেখা হয় না।** পুরনো কোড প্রতি বুটে `lastUpdated: new Date().toISOString()` বসিয়ে প্রতিটা ফাইল আবার লিখত — বাইট বদলাত প্রতি রানে। এখানে জেনারেট করা কনটেন্ট শুধু (identity, origin, socket, tools)-এর ফাংশন — কোনো টাইমস্ট্যাম্প নেই কোথাও — আর লেখার আগে সিরিয়ালাইজড কনটেন্ট মিলিয়ে দেখা হয়; একই হলে লেখাই হয় না (mtime-ও বদলায় না)। এটা `tests/test-app-root-check.js`-এর জন্য জরুরি: ওই গেট লাইভ `.missionbarisal/mcp-config.json` hash করে, টেস্ট রানে বদলালে ফেল করে।
2. **মার্জ — ইউজারেরটাই জেতে, তবে gateway-র মালিকানাধীন leaf refresh হয়।** বিদ্যমান ফাইল deep-merge হয় (existing wins; nested object-এ recurse, array/scalar পুরোটা existing-এর)। ইউজারের চাবি বাঁচে, মুছে যাওয়া ডিফল্ট চাবি আবার ভরে। ব্যতিক্রম — `OWNED_PATHS`: origin / socket / প্রোডাক্ট পরিচয় / টুল তালিকা gateway-র মালিকানাধীন deployment fact; পোর্ট বদলালে ওগুলো refresh না হলে ফাইল মিথ্যে বলত (লাইভে যাচাই: ৫০৯৯ পোর্টের টেস্ট রানে লেখা origin পরের ৫০৫০ বুটে নিজে থেকেই ৫০৫০ হয়েছে)। ইউজারের preference (`agentMode`, `autoConnect`, `timeout`, নিজের চাবি) কখনো refresh হয় না। এই নিয়ম টেস্টে ধরা পড়া আসল ভুল থেকে এসেছে — প্রথম সংস্করণে existing সবসময় জিতত, ফলে টেস্টের ৫০৯৯ origin চিরকাল আটকে থাকত।
3. **ভাঙা ফাইল — রিপোর্ট, কখনো overwrite নয়।** পুরনো কোড `readJSONSafe` দিয়ে ভাঙা ফাইলে `{}` fallback নিয়ে merged ডিফল্ট লিখে দিত — ইউজারের ডেটা মুছে যেত। এখানে ভাঙা/নন-object ফাইলে action `corrupt`, বাইট ছোঁয়া হয় না, বাকি ফাইলগুলো তবু চলে।
4. **Symlink escape — refuse।** ডিরেক্টরি বানিয়ে `realpath` দিয়ে যাচাই: `.missionbarisal` বাইরে কোথাও point করলে (symlink) পুরো সেটআপ refuse হয়, কোথাও কিছু লেখা হয় না। চেকটা Phase E-র `assertPathInside` (`lib/env.js`) দিয়ে।
5. **রুট নেই।** পুরনো কোডে ছিল না, কোনো consumer চায় না — তাই বানানো হয়নি।

## ফাইলের কনটেন্ট — পুরনো থেকে কী বাদ/বদল, কেন

- **version.json** — `version`/`name`/`description`/`author` এখন `identity.json` থেকে (product `ZombieCoder`, version `3.2.1` — `package.json`-ও ৩.২.১, মিল আছে); `compatibleEditors` আর `minEngineVersion: "18.0.0"` রাখা হয়েছে। **বাদ:** `build: "20260925"` (হার্ডকোড করা তারিখ — প্রতিদিন মিথ্যে), `lastUpdated` (প্রতি বুটে বাইট বদলাত — idempotence ভাঙত)।
- **mcp-config.json** — আকৃতি আগের মতো (`name` / `transport` / `endpoints` / `tools` / `timeout: 300000`), কিন্তু: (ক) `transport` এখন `{ type: "uds", socket: <udsPath> }` — পুরনো `{ type: "http", url: publicOrigin + "/mcp" }` বাদ, কারণ thin `api.js`-এ HTTP `/mcp` রুট নেই (ওটা অ্যাডাপ্টারের আলাদা সার্ভার, পোর্ট ৫৪০০ — এই ফেজের স্কোপ নয়); UDS-ই gateway-র canonical MCP ট্রান্সপোর্ট (`transport/uds-gateway.js`, mode `mcp`)। (খ) `tools` পুরনো ১৫টা থেকে কমিয়ে ৩টা — `["get_working_dir", "get_time", "calculate"]` — এগুলোই thin gateway-র MCP পথে আসলে চলে (`executeWsMcpTool`); `read_ssot`/`get_memory`/`agent_mission`/`agent_single`/`grep`/`glob` thin gateway-তে টুল হিসেবে নেই, আর `read_file`/`write_file`/`list_directory`/`terminal`/`delete_file`/`rename_file`/`set_working_dir` `/api/connect` অ্যাকশন বা dispatcher নাম — MCP টুল নয়। না-থাকা টুল লিখলে এডিটরকে মিথ্যে surface দেখানো হতো। আসল MCP catalog এলে কলার `opts.tools`-এ দেবে — মডিউলে হাতে নাম যোগ করা হবে না। (গ) নতুন `auth: { type: "bearer", header: "Authorization", keyEnv: "ADMIN_API_KEY" }` — স্কিম + env-var-এর নাম শুধু, মান কখনো নয় (চাবির নাম `.env.example`-এ ডকুমেন্টেড)।
- **vscode.json / jetbrains.json** — অপরিবর্তিত (`settings["mission-barisal.serverUrl" / "mission-barisal.udsPath" / "mission-barisal.agentMode"]`) — পুরনো টেস্টের চুক্তি (`udsPath` মিলতেই হবে) বজায় আছে।
- **editor-config.json** — অপরিবর্তিত (`global` + প্রতি-এডিটর transport তালিকা)।
- **সব ফাইলে:** কোনো সিক্রেট নেই, কোনো আসল মডেল নাম নেই (alias শুধু); পোর্ট/URL শুধু env থেকে (`APP_URL` থাকলে সেটা, না হলে `http://localhost:${PORT}`; `PORT` অবৈধ হলে `lib/env.js` DEFAULTS `5050`); UDS পাথ `collectUdsPaths(env, appRoot)[0]` না থাকলে `<root>/data/run/mcp.sock` (`DEFAULTS.UDS`)।

## টেস্ট

- `modules/auto-setup/test-auto-setup.js` (**৮৭/৮৭**) — ৫ ফাইল তৈরি + কনটেন্ট (version identity থেকে, UDS transport, auth-এ সিক্রেট নেই, `/mcp` http URL নেই); APP_URL/পোর্ট ফলব্যাক (ভুল APP_URL → localhost, out-of-range পোর্ট → ৫০৫০); idempotent রি-রান (দ্বিতীয় রানে সব `unchanged`, hash + mtime একই, নতুন ফ্যাক্টরি ইনস্ট্যান্সেও); ইউজার এডিট বাঁচে (`agentMode: single` + নিজের চাবি) আর মুছে যাওয়া ডিফল্ট চাবি ভরে; owned-refresh (পোর্ট ৫০৫০ → ৫০৯৯-এ origin/ws/serverUrl বদলায়, `agentMode` বাঁচে, পরের রানে স্থির); ভাঙা ফাইল (ভাঙা JSON + নন-object — রিপোর্ট, বাইট অপরিবর্তিত, বাকি ফাইল চলে); symlink escape (বাইরে কিছু লেখা হয় না, রিপোর্টে failed ৬); `ensureDir`/`readJSONSafe`/`writeJSONSafe` (identical লেখা skip করে mtime বদলায় না, circular মান fail-closed, ফাইলের নিচে ডিরেক্টরি বানাতে গেলে error); `printSetupReport` (counts ফেরত দেয়)।
- টেস্টে ধরা পড়া ভুল ৩টা: (১) `mkdirSync({recursive:true})` `/proc`-র নিচে এই sandbox-এ অনন্তকাল ঘোরে — টেস্টের probe বদলে ফাইলের নিচে ডিরেক্টরি বানানোর কেস করা হয়েছে (মডিউলের দোষ নয়, টেস্টের); (২) `ensureDir` ফাইল-পাথকে "আছে" বলে ছেড়ে দিত — এখন `statSync().isDirectory()` যাচাই করে; (৩) owned-path লেখায় `mission-barisal.serverUrl` ভেঙে যেত (একটা চাবির ভেতরে ডট) — key-path এখন array।
- `tests/test-phase-x.js` (**২৪/২৪**, PORT ৫০৫০, temp DATA_DIR + temp APP_ROOT) — লাইভ বুট health ok; ৫ ফাইল temp root-এ, version identity.json-এর সাথে মেলে; কনফিগ করা মার্কার মডেল নাম/সিক্রেট/টাইমস্ট্যাম্প কোথাও নেই; **দ্বিতীয় বুটে** ইউজার এডিট বাঁচে আর কোনো ফাইলের hash বদলায় না; **তৃতীয় বুটে** ভাঙা ফাইল থাকলেও বুট ok, ভাঙা ফাইল অপরিবর্তিত, `state.setup`-এ `corrupt` রিপোর্ট; লাইভ রিপোর `.missionbarisal` তিন বুটেই অপরিবর্তিত (hash ধরে যাচাই)।
- **পূর্ণ স্যুট: ১,৯৫৯ assert, ০ fail (৪১টা ফাইল — সব test-\*.js; আগের ১,৮৪৮ + ফেজ X-র ৮৭ + ২৪)।** গোনার নিয়ম আগের মতোই: প্রতি ফাইলের নিজের রিপোর্ট করা সংখ্যা + `provider/models/`-এর ৫টা counter-ছাড়া ফাইলের `assert.` কল (১৩৬টা, স্ট্যাটিক গোনা — ওই ৫টা `all pass` ছাপে, সংখ্যা নয়)। `tests/test-app-root-check.js` **৪/৪ PASS** — চার স্যুটের আগে-পরে লাইভ mcp-config hash একই (সাব-স্যুটগুলোর exit=1 আগের অবস্থা, গেটের ডকেই লেখা — গেট শুধু hash-এর মালিক)।
- লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, `/api/input` অথ ছাড়া ৪০১; বুট লগে `setup ok — 6 items, 0 failed`; লাইভ origin ৫০৯৯ → ৫০৫০ refresh হয়েছে; temp DATA_DIR মুছে ফেলা হয়েছে)।
- হিডেন চর ৪৯ (বেসলাইন; ফেজ X-র ফাইলে ০ — ৪৯টাই আগের ডকের Cyrillic homoglyph / variation selector)। কোডে বাংলা ০। `api.js` ২,৪৭৩ → ২,৫১৭ লাইন।

## গ্যাপ চেক

- #১০ → COVERED-NEW; COVERED-NEW ৩২ → ৩৩, GAP ১৮ → ১৭ (P0: ০, P1: ০, P2: ১৮ → ১৭)।
- পুশ হয়নি — পুশের পথ `~/workspace/phase-x-push-paths.txt`-এ।

## ইচ্ছে করে করা হয়নি / বাকি (UNVERIFIED সহ)

- **UDS listener thin `api.js`-এ বাঁধা হয় না।** `mcp-config.json` UDS socket পাথ লেখে (canonical পাথ, `DEFAULTS.UDS`), কিন্তু thin `api.js`-এ `createUdsGateway` কোথাও ডাকা হয় না (grep: `uds` শব্দটাই `api.js`-এ নেই) — MCP-over-UDS সার্ভার আসলে চলে না এখনো। লেগেসি `tests/uds-single-path-check.js` `api.js`-এ `udsGateway = createUdsGateway({` থাকা দাবি করে, অথচ নেই — ওই চেক গোনা স্যুটের বাইরে (৮৩টা `*-check.js` লেগেসি), তাই পূর্ণ স্যুট সবুজ। UDS listener বাঁধা আলাদা কাজ — এই ফেজে কনফিগের পাথটাই দেওয়া হয়েছে, সার্ভার বাঁধা হয়নি।
- **HTTP `/mcp` রুট নেই** (অ্যাডাপ্টারের আলাদা সার্ভার, পোর্ট ৫৪০০) — এডিটর HTTP-তে MCP চাইলে অ্যাডাপ্টার লাগবে; অ্যাডাপ্টার এই ফেজের স্কোপের বাইরে।
- **`start.js` CONFIG ALL-এর UDS fallback** (`tmpDir/mcp.sock`) আর `DEFAULTS.UDS` (`data/run/mcp.sock`) দুটো আলাদা ডিফল্ট — কনফিগে `DEFAULTS.UDS` ব্যবহার করা হয়েছে; `start.js`-এরটা এই ফেজে বদলানো হয়নি (UNVERIFIED: কোনটা canonical, সিদ্ধান্ত লাগবে)।
- `tests/test-app-root-check.js` শুধু `tests/*.js`-এর spawner স্ক্যান করে; `modules/*/test-*.js` in-process বুটে APP_ROOT সেট না করলে লাইভ `.missionbarisal` লেখে — idempotence-এর কারণে সেটা নিরাপদ, কিন্তু গেটের স্কোপের বাইরে।
