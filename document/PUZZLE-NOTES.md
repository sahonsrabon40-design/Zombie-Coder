# পাজল নোট — এক ফাংশন, সব জায়গায়

ভাইয়ার কথা: রিপোর্ট শেষে সবকিছুকে পাজলের মতো দেখতে হবে — কোন ফাংশন একাধিকবার ব্যবহার হচ্ছে, যেটাকে একটা ফাংশন করে সব জায়গায় ব্যবহার করা যায়, কিভাবে অপটিমাইজ করা যায়। যাচাই পর্বে এগুলো নোট রাখা হচ্ছে।

> জীবন্ত ফাইল — প্রতিটা ধাপে নতুন টুকরো যোগ হবে। “ঠিক হয়েছে” মানে কোডে ঠিক হয়েছে, শুধু নোটে নয়।

## টুকরো ১ — agentFn ×৪ (api.js: ১০৩৭০, ১৮৫৭৫, ১৮৫৮৮, ১৮৬২১)
- একই wrapper: `executeSingleAgent` + anti-dote। mission-এ শুধু `multiAgent: true` বেশি।
- এক করতে হবে: `runAgentViaAntiDote(agentId, messages, params, sessionId)` — একটাই ফাংশন, ৪ জায়গায় ডাকো।
- অবস্থা: রেফারেন্সে এক করা হয়েছে (ফেজ D ধাপ ২) — `callAgent` একটাই এজেন্ট-কল সীম, সিঙ্গেল+মিশন দুই পথই এটা দিয়ে যায়; api.js-এ বসানো বাকি

## টুকরো ২ — publicOrigin + wsOrigin ×২ (api.js: ৫৪৮, ১৩১৫৫)
- একদম একই দুই লাইন।
- এক করতে হবে: `originPair()` — publicOrigin + wsOrigin একসাথে ফেরত।
- অবস্থা: নোট

## টুকরো ৩ — walk ×২ (api.js: ১০১৫৮, ১০২০০)
- search আর glob — দুটোই readdirSync, depth > ৮, node_modules/.git বাদ।
- এক করতে হবে: `walkDir(dir, depth, visitor)` — shared helper।
- অবস্থা: নোট

## টুকরো ৪ — h = req.headers ×৭ (api.js)
- `const h = (req && req.headers) || {}` — ৭ বার, আলাদা scope।
- ডুপ্লিকেট নয়, কিন্তু একটা helper `headersOf(req)` হলে পড়তে সহজ, ভুল কমবে।
- অবস্থা: নোট

## টুকরো ৫ — chooseUsableModel-এর list[0] ফলব্যাক
- চুপচাপ প্রথম মডেলে চলে যায় — ভাইয়ার নিয়মে নিষেধ। `""` ফেরত + caller-এ স্পষ্ট ব্যর্থতা।
- অবস্থা: নোট (ধাপ ১২)

## টুকরো ৬ — node:sqlite require ×৩, MODELS_DB.prepare ×৮৩ (api.js)
- DB সরাসরি api.js-এও খোলা হয়, মডিউলেও। একটা DB accessor-এ নামানো যায় কিনা দেখতে হবে।
- অবস্থা: **যাচাই হয়েছে** (ধাপ ১৫) — ৮৩ জায়গায় ছড়ানো SQL, এক accessor দরকার।

## টুকরো ৭ — ৬২টা require, কোনটা মরা import?
- api.js ৬২টা local মডিউল import করে। কোনটা আসলে ব্যবহার হয়, কোনটা নয় — যাচাই হয়নি।
- অবস্থা: **যাচাই হয়েছে** (ধাপ ১৪) — মরা সন্দেহ ৪টা (estimateTokens, expandEnv, getAgentById, listAgentIds), হালকা ব্যবহার ১৬টা।

## টুকরো ১০ — admin গার্ড ব্লক ×১৮ (api.js)
- `if (!adminRouteAuthorized(req)) { jsonResponse(401/403); return; }` — ১৮ বার একই ব্লক।
- এক করতে হবে: `requireAdmin(req, res)`।
- অবস্থা: যাচাই হয়েছে (ধাপ ১৩)

## টুকরো ১১ — MCP text return ×৬৯, isError মাত্র ×২
- `return { content: [{ type: "text", text: … }] }` — ৬৯ বার।
- এক করতে হবে: `textResult(text)` + `errorResult(text)`; ভুলে isError দিতে হবে।
- অবস্থা: যাচাই হয়েছে (ধাপ ১৫)

## টুকরো ১২ — খালি catch {} ×৪৩
- নীরবে গিলে ফেলা error — কোনো log নেই। প্রতিটায় কারণ লিখতে হবে।
- অবস্থা: যাচাই হয়েছে (ধাপ ১৩)

## টুকরো ১৩ — jsonResponse ×৯২, log ব্লক ×৮
- `jsonResponse(res, N, {` ৯২ বার — `jsonError(res, code, msg)` helper। log-এর method/url/status/elapsed ব্লক ৮ বার — `requestLog` helper।
- অবস্থা: যাচাই হয়েছে (ধাপ ১৩)

## টুকরো ১৯ — প্রোভাইডার মিরর + লুপব্যাক নিয়ম দুই জায়গা
- মিরর লেখা/পড়া `syncModelsToDb` + `loadProvidersFromDb`-এর ভেতরে; `serializeModelList` + `providerRequiresKey` + `isLoopbackUrl` api.js-এ।
- এক করতে হবে: একটাই `provider-mirror.js` (লেখা + পড়া, চাবি ছোঁয় না)।
- `isLoopbackHost` নিয়ম এখন lib/net.js + provider-mirror.js — দুই জায়গায়। আসল এক করতে হলে মডিউলকে lib/net.js require করতে হবে।
- `/llama/i` নাম-চেক (providerDisplayName) — নাম দিয়ে অনুমান, হার্ডকোডের কাছাকাছি।
- অবস্থা: যাচাই হয়েছে (ফেজ B ধাপ ৩)

## টুকরো ১৮ — মডেল সিড api.js-এর ভেতরে + পার্সার ×২ জায়গা
- `syncModelsToDb` (api.js:1462) + `parseModelsEnv` (826) + `parseCustomModelsEnv` (872) — সব api.js-এর ভেতরে; রিমোট ফলব্যাক আলাদা।
- এক করতে হবে: একটাই `models-seed.js` (ENV → DB upsert), পার্সার এক জায়গায় (work/models/models-seed.js)।
- অবস্থা: যাচাই হয়েছে (ফেজ B ধাপ ২)

## টুকরো ১৭ — list[0] ×২ + supports allow ×৩
- `chooseUsableModel` (model-choice.js:22) আর `pickUtilityModel` (api.js:2928) — দুজনেই প্রথমটা তুলে নেয়।
- `supports()` (provider/index.js:98, 103, 105) — অচেনা মানে allow।
- এক করতে হবে: একটাই `resolveModel` + fail-closed `supportsCapability` (work/models/model-registry.js)।
- অবস্থা: যাচাই হয়েছে (ফেজ B ধাপ ১)

## টুকরো ১৬ — সিড-একবার (api.js:4404) + রিমোট রেজিস্ট্রি
- `seedAgentsFromPersonas()` শুধু খালি টেবিলে সিড করে, আর কখনো আপডেট করে না; ভাঙা এজেন্ট চুপচাপ বাদ পড়ে।
- এক করতে হবে: একটাই বুটস্ট্র্যাপ-সিড মডিউল, upsert দিয়ে — ফাইল বদলালে DB বদলাবে (work/foundation/bootstrap-seed.js)।
- এজেন্ট ডেটা ৩ জায়গায় (agent/*.js, DB, .zombiecoder/agents/*.md) — ফাইল সিডের উৎস, DB রানটাইমের একমাত্র উৎস।
- অবস্থা: যাচাই হয়েছে (ফেজ A ধাপ ৩)

## টুকরো ১৫ — “প্রমাণ ছাড়া দাবি নয়” ×৫-৬ (৯ পার্সোনা)
- bug-hunter, code-guru, perf-wizard, qa-tyrant, security-hero (+ team-heart: proof-first) — এক নিয়ম, ৫-৬ ভাবে লেখা।
- এক করতে হবে: শেয়ার এথিক্স মডিউলের নিয়ম ১ (ETHICS-MODULE-SPEC.md)।
- অবস্থা: যাচাই হয়েছে (ফেজ A ধাপ ১)

## টুকরো ১৪ — ছোট normalize প্যাটার্ন
- `String(… || "")` ×৮৬, `Array.isArray(` ×৫১, `.slice(0, …)` ×১০৬, `JSON.parse` ×৬১ / `stringify` ×৮৭।
- একটা `safeStr` / `safeArr` helper-এ আনা যায় কিনা — এখনো ঠিক হয়নি, শুধু নোট।
- অবস্থা: নোট

## টুকরো ৮ — URL বানানো তিন জায়গায়
- publicOrigin (api.js), bridgeBase + resolveBaseUrl (provider/defaults.js) — একটা URL builder-এ আনা যায় কিনা।
- অবস্থা: নোট, যাচাই বাকি

## টুকরো ৯ — auth চেক চার রকম
- adminAuthorized, adminRouteAuthorized, mcpAuthFromHeaders, mcpAdminTokenOk — একটা auth helper-এ আনা যায় কিনা।
- অবস্থা: নোট, যাচাই বাকি

## টুকরো ২০ — বুটের ক্রম: সিড + মিরর + disabled তিন জায়গা
- বুটে loadModelsFromDb + syncEnvModelsToDb + loadDisabledState + ensureModelsRegistry + ৩ এজেন্ট সিড — সব api.js-এর ভেতরে, ক্রমটাই বাগের উৎস (disabled মিররের পরে পড়ায় মুছে যেত)।
- এক করতে হবে: একটাই `boot()` (work/models/boot-wiring.js) — load → disabled → normalize → seed → mirror → db-লোড → servedModels → agents।
- `loadRuntimeConfig` + `loadUsageFromDb` শুধু পড়া — বুট ওয়্যারিংয়ে নেই, api.js-এই থাকবে।
- অবস্থা: যাচাই হয়েছে (ফেজ B ধাপ ৪)

## টুকরো ২১ — FREE_MODELS + লোকাল/ফ্রি লেবেল
- api.js-এ `FREE_MODELS` (২৮৭৪) + `refreshFreeModels` (২৮৮৫, ডাক ৮ জায়গায়) — “ফ্রি” বলে ক্যাটাগরি, আসলে লাইভ ক্যাটালগের সব মডেলের তালিকা। “Local LLM Bridge” (৯৯৬) — “লোকাল” বলে ক্যাটাগরি, আসলে একটা প্রোভাইডার।
- এক করতে হবে: একটাই `servedModels` (work/models/boot-wiring.js) — লাইভ ক্যাটালগ যা দেয়, তাই। প্রোভাইডারই প্রোভাইডার, মডেলই মডেল (PLAN-V2-এর নীতি §১০)।
- অবস্থা: যাচাই হয়েছে (ফেজ B ধাপ ৪-এর পরের সংশোধন)

## টুকরো ২২ — মাস্কিং: alias এক জায়গায়, আসল নাম সার্ভারে
- এজেন্ট ফাইলে আসল মডেল নাম, persona JSON-এ আসল নাম (modelId), DB-তে আসল নাম — তিন জায়গায় আসল নাম, মাস্কিং কোথাও নেই।
- এক করতে হবে: একটাই alias (persona JSON-এর modelId) + একটাই `resolveAlias` (work/models/model-mask.js) + prompt-এ `checkLeak` গেট।
- অবস্থা: যাচাই হয়েছে (ফেজ B ধাপ ৫)

## টুকরো ২৩ — কিওয়ার্ড স্কোরিং তিন জায়গায়
- `scoreTool` (lib/tool-budget.js: intent স্কোর — নামে ৫, বর্ণনায় ১, পুরো নাম +২০),
  `searchToolCatalog` স্কোরিং (api.js:5039 — নামে ২, বর্ণনায় ১), আর কিওয়ার্ড
  টেবিল (work/tool-dispatcher/keywords.json + matchKeywords) — তিনটেই “ইউজারের কথায় কোন টুল”
  বের করে, তিন রকম নিয়মে।
- এক করতে হবে: একটাই কিওয়ার্ড টেবিল + একটাই ম্যাচার — dispatcher-এর ভেতরে।
  budget ranking আর lazy discovery তখন লাগে কি না, ফেজ D-র আগে ঠিক করতে হবে।
- অবস্থা: যাচাই হয়েছে (ফেজ C)

## টুকরো ২৪ — capability গেট দুই রকম
- `allowsTools` (provider/tools.js) — row না থাকলে / NULL হলে `return true`
  (unknown ⇒ allow)। `supportsCapability` (work/models/model-registry.js) — fail-closed।
- এক করতে হবে: একটাই গেট, fail-closed — `allowsTools`-কে `supportsCapability`-এর
  নিয়মে আনা।
- অবস্থা: যাচাই হয়েছে (ফেজ C)

## টুকরো ২৫ — টুল সংখ্যা আর মরা নাম
- `MCP_TOOLS` ২৮ এন্ট্রি (api.js:9099) বনাম ডকুমেন্টের ২৬ core — ২-এর অমিল;
  `WEB_CHAT_TOOLS`-এ `get_time`/`calculate` ক্যাটালগে নেই।
- এক করতে হবে: সংখ্যা ঠিক করা (২৮ লেখা বা ২টা সরানো) + মরা নাম allowlist থেকে
  সরানো বা টুল হিসেবে যোগ করা।
- অবস্থা: যাচাই হয়েছে (ফেজ C)

## টুকরো ২৬ — agentFn wrapper ×৪ + mission/single একই পথ (api.js: ৩৬৩১৪, ৩৬৩৪০, ৩৬৪০৬, +২০২৭১)
- `handleMessage`-এর chat/mission/default — তিনটেই `executeSingleAgent` ডাকে,
  শুধু mission-এ `multiAgent: true` বেশি (কেউ পড়ে না)। MCP `agent_mission`
  আলাদা পথে `executeMission` ডাকে।
- এক করতে হবে: একটাই রাউট — `routeSingle` / `selectMissionAgents`
  (work/mission/mission-router.js) — mission হলে `executeMission`, single হলে
  `executeSingleAgent`, ফ্ল্যাগ দিয়ে নয়, রাউট দিয়ে।
- অবস্থা: রেফারেন্সে এক করা হয়েছে (ফেজ D ধাপ ২) — `dispatchMessage` একটাই
  এন্ট্রি, mission → `executeMission`, chat → `executeSingle`, `multiAgent`
  ফ্ল্যাগ পড়াই হয় না; api.js-এ বসানো বাকি

## টুকরো ২৭ — ভেরিফিকেশন তিন জায়গায়, একই নিয়ম তিনভাবে
- `crossVerifySingleAgent` (৩৫৮০৫) + `verifyGoalOutput` (executeSingleAgent-এ)
  + phase3-এর code-claim চেক (১৫২২৯–১৫৩৯৪) — তিনটেই “প্রমাণ আছে কি” দেখে,
  তিন রকম নিয়মে। সিঙ্গেল উত্তরে phase3-এর নিয়ম চলে না।
- এক করতে হবে: একটাই `verifySingle` (work/mission/mission-router.js) — ৫ চেক +
  code-claim ৩ চেক + leak, ≥০.৬ pass।
- অবস্থা: রেফারেন্সে এক করা হয়েছে (ফেজ D ধাপ ১+২) — ধাপ ২-এর এক্সিকিউটর
  সিঙ্গেল পথে `verifySingle` আর মিশনের প্রতি উত্তরে `verifyCodeClaims`
  চালায়; api.js-এ বসানো বাকি

## টুকরো ২৮ — ডিবেট বাজেট: 5N+2, কোথাও লেখা নেই
- phase2-তে `rounds: 1` হার্ডকোড — লুপ নেই, কিন্তু সীমাও নামকরা নয়।
  এজেন্ট N হলে সর্বোচ্চ 5N+2 মডেল কল (phase1 N + intent ১ + alignment N +
  proof N + debate N + challenge ≤N + re-proof ≤N + phase3 ১)। ৯ এজেন্টে ৪৭ কল।
- এক করতে হবে: একটাই `DEFAULT_BUDGET` (maxAgents ৪, ১ রাউন্ড, সর্বোচ্চ ২২ কল)
  + মিশন শুরুর আগে `checkMissionBudget` (work/mission/mission-router.js)।
- অবস্থা: রেফারেন্সে এক করা হয়েছে (ফেজ D ধাপ ১+২) — ধাপ ২-এর এক্সিকিউটর
  প্রথম কলের আগেই বাজেট চেক করে, ০ কলে refuse করে; api.js-এ বসানো বাকি

## টুকরো ৩০ — বাজেটের সিলিং (5N+2) বনাম আসল খরচ (3N+1)
- ধাপ ২-এর রেফারেন্সে intent/alignment/proof আলাদা মডেল-কল নেই (রাউটিং
  deterministic, alignment/proof ডিবেট প্রম্পটে) — আসল খরচ সর্বোচ্চ 3N+1,
  সিলিং 5N+2-এর ভেতরে। ৪ এজেন্টে মাপা ১৩ কল, সিলিং ২২।
- এক করতে হবে: সিলিংই বাজেটের সত্য থাকবে (ধাপ ১-এর মাপা) — আসল খরচ কম
  হলে সেটা লাভ, সিলিং কমানো নয়; ভবিষ্যতে re-proof রাউন্ড যোগ হলেও সিলিং
  না ছাড়ানোর গ্যারান্টি `callAgent`-এর মাঝপথের সিলিং দেবে।
- অবস্থা: যাচাই হয়েছে (ফেজ D ধাপ ২) — ৩৭ টেস্টে মাপা

## টুকরো ৩১ — তিন দরজা, এক পাইপলাইন — কিন্তু ইন্টারপ্রেটার রুটে নয়
- `/api/input`, `/v1/chat/completions`, `/api/mission` — তিন এন্ট্রি, একটাই `handleMessage()` পাইপলাইন হওয়ার কথা; রিপোর নিজের পরিকল্পনাতেই লেখা (docs/PLAN-2026-11-24-A2Z.md)। তবু রাউটিং/ক্লাসিফাই api.js-এর ভেতরে — ইন্টারপ্রেটার (`modules/chat-interpreter.js`) শুধু মেসেজ প্যাক বানায়।
- এক করতে হবে: একটাই `interpret` এন্ট্রি (work/web/web-interpreter.js) — classify → route → delegate; রুট শুধু HTTP → msg অনুবাদ করবে।
- অবস্থা: রেফারেন্সে এক করা হয়েছে (ফেজ E ধাপ ১) — ৭৩ টেস্টে মাপা; api.js-এ বসানো বাকি

## টুকরো ৩২ — প্রজেক্ট working dir: ওয়েবে ধারণাটাই নেই
- `createProject` ০ হিট — ওয়েব লেয়ারে প্রতি-প্রজেক্ট working directory বলে কিছু নেই; `modules/workspace-adapter.js` শুধু OpenCode প্লাগইনের seam।
- এক করতে হবে: working-dir ম্যানেজার (ফেজ E ধাপ ২) — নাম slug, রুটের ভেতরে থাকা, অন্য প্রজেক্ট না ছোঁয়া; ইন্টারপ্রেটার পাথ বানাবে না, delegate-কে দেবে।
- অবস্থা: যাচাই হয়েছে (ফেজ E ধাপ ২) — ৮২ টেস্টে মাপা; symlink-escape আসল fs-এ প্রমাণিত

## টুকরো ৩৩ — slug নিয়ম দুই জায়গায়
- web-interpreter-এর `validateProjectName` আর working-dir-এর `validateSlug` — একই নিয়ম (lowercase, slug রেজেক্স, সর্বোচ্চ ৬৪), দুই কপি।
- এক করতে হবে: একটাই শেয়ার validators মডিউল — দুই মডিউলই সেটা পড়বে। এখনো শুধু নোট — এক লাইনের রেজেক্স, টেস্টে দুই জায়গায় একই কেস ধরা আছে, তাই drift ধরা পড়বে।
- অবস্থা: নোট

## টুকরো ৩৪ — path-escape নিয়ম দুই জায়গায়, দুই প্রয়োগ
- ফেজ C-র স্যানিটাইজার টুল আর্গুমেন্টে path-escape দেখলে পুরোটা fail করে (string-লেভেল), আর ফেজ E ধাপ ২-র ম্যানেজার ডিস্কে realpath-ওয়াক দিয়ে সীমানা ধরে (filesystem-লেভেল)।
- এক করতে হবে: নিয়ম একটাই — "রুটের বাইরে নয়" — কিন্তু প্রয়োগের জায়গা দুটো থাকবেই (আর্গুমেন্ট যাচাই বনাম ডিস্ক যাচাই)। এক করার আগে ঠিক করতে হবে কোনটা সত্যের উৎস: ডিস্কের realpath-ই শেষ সত্য, string-চেক শুধু আগাম ফিল্টার।
- অবস্থা: নোট — symlink-escape এখানে যাচাই হয়েছে, স্যানিটাইজারের দিকটা ফেজ C-তেই আছে

## টুকরো ৩৫ — চেক-তারপর-ব্যবহার: যাচাইয়ের পর লিংক বসালে?
- `resolvePath` যাচাই করে call-এর সময়; যাচাইয়ের পর কেউ লিংক বসালে পরের লেখা সেই লিংক অনুসরণ করতে পারে — এক প্রজেক্টে এক লেখক ধরে নেওয়া হয়েছে।
- এক করতে হবে: লেখার সময় ফের যাচাই (openat2/RESOLVE_NO_SYMLINKS ধাঁচের, অথবা লেখার আগে-পরে lstat তুলনা) — Node বিল্ট-ইনে সরাসরি নেই, তাই host-লেভেল সীমা হিসেবে ডকে লেখা থাকল। এক প্রজেক্টে এক লেখক থাকলে ঝুঁকি নেই বললেই চলে।
- অবস্থা: নোট — সীমা ডকে লেখা আছে (ফেজ E ধাপ ২)

## টুকরো ২৯ — বিপজ্জনক-প্যাটার্ন তালিকা দুই জায়গায়
- work/tool-dispatcher ডিসপ্যাচারের শেল deny তালিকা (টুল আর্গুমেন্ট স্ক্যান করে) আর work/mission
  ভেরিফায়ারের `DANGEROUS_CODE_RES` (মডেলের উত্তরের কোড স্ক্যান করে) — একই
  ধারণা, দুই তালিকা।
- এক করতে হবে: একটাই শেয়ার deny তালিকা — ডিসপ্যাচার আর ভেরিফায়ার দুজনেই
  সেটা পড়বে। এখনো শুধু নোট — তালিকা দুটোর উদ্দেশ্য আলাদা (আর্গুমেন্ট বনাম
  উত্তরের লেখা), এক করার আগে সেটা ঠিক করতে হবে।
- অবস্থা: নোট

## টুকরো ৩৬ — slug নিয়ম এখন তিন জায়গায়
- টুকরো ৩৩ ছিল দুই জায়গা (interpreter + working-dir); ফেজ F-এ `validateSkillName` তৃতীয় কপি হলো — একই রেজেক্স, তিন ফাইল। টেস্টে তিন জায়গার আচরণ মেলানো আছে, তাই drift ধরা পড়বে — কিন্তু কপি বাড়ছে।
- এক করতে হবে: একটাই শেয়ার validators মডিউল — তিন মডিউলই সেটা পড়বে। এখন তিন দিক থেকে দাবি করছে।
- অবস্থা: নোট

## টুকরো ৩৭ — ম্যানেজারের exists() নেই, তাই ENOENT লেখা দিয়ে চেনা
- ফেজ F-র `listSkills` খালি `skills/` ডিরেক্টরি আর আসল ব্যর্থতা আলাদা করতে চায় — কিন্তু ম্যানেজারের কোনো `exists()` মেথড নেই, error-এ typed কোডও নেই (শুধু মেসেজে "ENOENT" লেখা থাকে)। তাই লোডার মেসেজের লেখা মিলিয়ে সিদ্ধান্ত নেয়।
- এক করতে হবে: ম্যানেজারে typed error (যেমন `code: "ZC_WORKING_DIR_NOT_FOUND"`) অথবা `exists()` — লোডার তখন লেখা না মিলিয়ে কোড দেখবে।
- অবস্থা: নোট — সীমা ফেজ F-র ডকে লেখা আছে

## টুকরো ৩৮ — ফেজ A-র ৯/৯ টেস্টের ফাইলই নেই
- ফেজ A ধাপ ২-র ডকে লেখা "Node টেস্ট ৯/৯ PASS" — কিন্তু রিপোতে `work/foundation/`-তে কোনো টেস্ট ফাইল নেই, কোথাও `test-ethics` নামে কিছু নেই। দাবিটা আর চালিয়ে যাচাই করা যায় না।
- এক করতে হবে: `work/foundation/ethics.js`-এর জন্য টেস্ট ফাইল লেখা (load/rulesFor/checkClaim/checkTool/checkSecrets — ডকে যা যা দাবি করা আছে), অথবা দাবিটা ডক থেকে সরানো। ফেজ F-র কাজ নয় বলে এখানে বানানো হয়নি।
- অবস্থা: নোট — ফেজ F-তে পুনঃযাচাইয়ের সময় ধরা পড়েছে

## টুকরো ৩৯ — স্কিল: পড়ার পথ আছে, লেখার পথ নেই
- ফেজ F শুধু পড়ে: frontmatter Markdown → canonical JSON। উল্টো পথ নেই — canonical JSON থেকে `.md` ফিরিয়ে লেখার অ্যাডাপ্টার বানানো হয়নি, যদিও PLAN-V2 §১০-এ "ক্লায়েন্টের ফরম্যাটে লিখেও দিতে পারে" লেখা আছে।
- এক করতে হবে: একটা `writeSkillText(skill)` — canonical → frontmatter Markdown, যাতে রাউন্ড-ট্রিপ (পড়ো → লেখো → আবার পড়ো) একই ফর্ম দেয়।
- অবস্থা: নোট

## টুকরো ৪০ — ১৬ MB সিলিং এখন দুই জায়গায়
- working-dir-এর write ক্যাপ (MAX_FILE_BYTES ১৬ MB, সিলেবাস সিলিং থেকে) আর কম্পাইলারের size চেক (MAX_FILE_BYTES ১৬ MB) — একই সংখ্যা, দুই ফাইল। সিলিং বদলালে দুই জায়গাই বদলাতে হবে, নইলে লেখা যাবে কিন্তু কম্পাইল ফেল করবে (বা উল্টো)।
- এক করতে হবে: একটাই শেয়ার সীমা-মডিউল (যেমন `limits.js`) — ম্যানেজার আর কম্পাইলার দুজনেই সেটা পড়বে।
- অবস্থা: নোট — ফেজ G-তে ধরা পড়েছে

## টুকরো ৪১ — shortError প্রতি মডিউলে কপি
- একই ৩-লাইনের `shortError` (মেসেজ ২০০ অক্ষরে কাটা) এখন working-dir, skills, compiler — তিন ফাইলে। সাথে `fail` হেল্পারটাও একই প্যাটার্ন।
- এক করতে হবে: একটাই শেয়ার errors মডিউল — সব মডিউল সেটা পড়বে, error ক্লাসগুলো (WorkingDirError/SkillError/CompilerError) এক জায়গায়।
- অবস্থা: নোট — ফেজ G-তে ধরা পড়েছে

## টুকরো ৪২ — ESM সিনট্যাক্স যাচাইয়ের পথ নেই
- কম্পাইলার `.js` যাচাই করে `new Script` দিয়ে — স্ক্রিপ্ট-শুধু। Node 24-এ ফ্ল্যাগ ছাড়া `vm.SourceTextModule` undefined (পরীক্ষা করা), তাই import/export থাকা ফাইল `ESM_NOT_VERIFIED` দিয়ে ফেল করে — যাচাই হয়নি, মিথ্যা ভুলও নয়।
- এক করতে হবে: মডিউল-সিনট্যাক্সের পথ — যেমন `node --check` দিয়ে .mjs কপি যাচাই — তবে সেটা প্রসেস-স্পোন আর temp ফাইল চায়, কম্পাইলারের সীমার বাইরে; ফেজ K-র (বিল্ড মডিউল) স্কোপ।
- অবস্থা: নোট — ফেজ G-তে ধরা পড়েছে, সীমা ডকে লেখা আছে

## টুকরো ৪৩ — স্কিল চেক পাথ-ভিত্তিক, কনটেন্ট-ভিত্তিক নয়
- কম্পাইলার শুধু `skills/*.md`-কে স্কিল হিসেবে চেক করে; একই কনটেন্ট প্রজেক্টের অন্য জায়গায় থাকলে "unsupported"। ফেজ F-র লোডারও শুধু `skills/<name>.md` পড়ে — দুই জায়গার নিয়ম এক, কিন্তু নিয়মটা পাথের ওপর, কনটেন্টের ওপর নয়।
- এক করতে হবে: সিদ্ধান্তটা যাচাই করা — স্কিল কি ফাইলের জায়গা দিয়ে চেনা উচিত, নাকি frontmatter থাকলেই স্কিল? বদলালে লোডার আর কম্পাইলার দুজনেই একসাথে বদলাতে হবে।
- অবস্থা: নোট — ফেজ G-তে ধরা পড়েছে

## টুকরো ৪৪ — fail/shortError এখন ৪ কপি (টুকরো ৪১-এর ধারাবাহিকতা)
- একই প্যাটার্ন (নিজের Error ক্লাস + `fail` + `shortError` ২০০ অক্ষরে কাটা) এখন working-dir, skills, compiler, client-trust — ৪ ফাইলে। টুকরো ৪১-এ ৩টা ছিল, ফেজ H-এ ৪র্থটা যোগ হলো।
- এক করতে হবে: একটাই শেয়ার errors মডিউল — সব মডিউল সেটা পড়বে, error ক্লাসগুলো এক জায়গায়।
- অবস্থা: নোট — ফেজ H-তে ধরা পড়েছে

## টুকরো ৪৫ — wildcard মেলে এক জায়গায়, অন্য জায়গায় নয়
- হ্যান্ডশেকের cert-domain চেক wildcard বোঝে (`domainMatches`: `*.example.com` এক লেবেল মেলে)। কিন্তু ACME `checkCertStatus`-এর ডোমেইন চেক exact match — wildcard সার্ট সেখানে ফেল করবে।
- এক করতে হবে: `checkCertStatus`-ও `domainMatches` দিয়ে মেলাক — একটাই ডোমেইন-মেলার নিয়ম, দুই জায়গায়।
- অবস্থা: নোট — ফেজ H-তে ধরা পড়েছে

## টুকরো ৪৬ — রিপোর্ট আকৃতি এখন দুই কপি
- `{ok, verdict, checks, errors, warnings}` + `checkEntry`/`finish` হেল্পার এখন compiler (`finish`/`check`) আর client-trust (`finishReport`/`checkEntry`) — দুই ফাইলে, একই আকৃতি, আলাদা নাম।
- এক করতে হবে: একটাই শেয়ার report বিল্ডার — সব রিপোর্ট-দেওয়া মডিউল সেটা ব্যবহার করবে।
- অবস্থা: নোট — ফেজ H-তে ধরা পড়েছে

## টুকরো ৪৭ — POSIX পাথ হেল্পার এখন দুই ফাইলে
- `splitParts`/`joinParts`/`parentOf`/`baseOf`/`isInside`/`collapseParts` এখন working-dir.js আর paths.js — দুই ফাইলে, একই কোড। paths.js কোরে require নেই বলে ম্যানেজার থেকে import করা যায় না।
- এক করতে হবে: একটাই শেয়ার path হেল্পার মডিউল — দুই কোর সেটা পড়বে। কোরের zero-require নিয়ম থাকলে হেল্পারকে injected seam হিসেবে দিতে হবে, নয়তো নিয়ম বদলাতে হবে।
- অবস্থা: নোট — ফেজ I-তে ধরা পড়েছে

## টুকরো ৪৮ — fail/shortError এখন ৫ কপি, error ক্লাস ২ রকম
- একই প্যাটার্ন (নিজের Error ক্লাস + `fail` + `shortError` ২০০ অক্ষরে কাটা) এখন working-dir, skills, compiler, client-trust, paths — ৫ ফাইলে। paths.js-এ আবার দ্বিতীয় ক্লাস `TransferError` + `failTransfer` — এক ফাইলে দুই error প্যাটার্ন।
- এক করতে হবে: একটাই শেয়ার errors মডিউল — সব মডিউল সেটা পড়বে, error ক্লাসগুলো এক জায়গায়।
- অবস্থা: নোট — ফেজ I-তে ধরা পড়েছে

## টুকরো ৪৯ — ১৬ MB সিলিং এখন তিন জায়গায়
- একই সংখ্যা (অডিটের সিলেবাস সিলিং থেকে) এখন working-dir.js (`MAX_FILE_BYTES`), compiler.js (size চেক), paths.js (ট্রান্সফার চেক) — তিন কপি।
- এক করতে হবে: একটাই শেয়ার limits মডিউল — সিলিং এক জায়গায়, সবাই সেটা পড়বে।
- অবস্থা: নোট — ফেজ I-তে ধরা পড়েছে

## টুকরো ৫০ — ম্যানিফেস্ট ওয়াক ফাইল চেনে error-মেসেজ দিয়ে
- `buildManifest` একটা এন্ট্রি ডিরেক্টরি কিনা বোঝে ম্যানেজারের listFiles-এর "not a directory" মেসেজ মিলিয়ে — ম্যানেজারে কোনো stat/isDirectory প্রোব নেই।
- এক করতে হবে: ম্যানেজারে একটা `stat` বা `isDirectory` প্রোব যোগ করা — মেসেজ-মেলানো ভঙ্গুর, ম্যানেজারের মেসেজ বদলালে ওয়াক ভাঙবে।
- অবস্থা: নোট — ফেজ I-তে ধরা পড়েছে

## টুকরো ৫১ — গ্লোবাল সীমানার ওয়াক ম্যানেজারের resolvePath-এর দ্বিতীয় কপি
- গ্লোবাল রুটের realpath-ওয়াক + lexical collapse এখন paths.js-এ, আর একই অ্যালগরিদম working-dir.js-এর resolvePath-এ — দুই জায়গায় একই সীমানা-যুক্তি।
- এক করতে হবে: একটাই শেয়ার boundary মডিউল — দুই রুটের সীমানা এক জায়গায়।
- অবস্থা: নোট — ফেজ I-তে ধরা পড়েছে

## টুকরো ৫২ — বাজেট ধ্রুবক এখন দুই ফাইলে
- একই সংখ্যা (সর্বোচ্চ ৪ এজেন্ট, সিলিং 5N+2, সর্বোচ্চ ২২ কল) এখন mission-router.js (`DEFAULT_BUDGET` + `estimateMissionCalls`) আর planning.js (`MAX_PLAN_AGENTS` / `MAX_PLAN_CALLS` / `CALLS_PER_AGENT` / `CALLS_BASE`) — দুই কপি।
- এক করতে হবে: একটাই শেয়ার budget মডিউল — সিলিং এক জায়গায়, রাউটার আর প্ল্যানার দুজনেই সেটা পড়বে।
- অবস্থা: নোট — ফেজ J-তে ধরা পড়েছে

## টুকরো ৫৩ — error ক্লাস + fail এখন ৬ কপি
- একই প্যাটার্ন (নিজের Error ক্লাস + `fail`) এখন working-dir, skills, compiler, client-trust, paths, planning — ৬ ফাইলে (টুকরো ৪৮-এ ৫টা ছিল)।
- এক করতে হবে: একটাই শেয়ার errors মডিউল — সব মডিউল সেটা পড়বে, error ক্লাসগুলো এক জায়গায়।
- অবস্থা: নোট — ফেজ J-তে ধরা পড়েছে

## টুকরো ৫৪ — verify-নিয়মের ডোমেইন ম্যাপিং একটা সিদ্ধান্ত
- `CODE_DOMAINS` (architecture/debugging/performance/security → code-claims, বাকি → evidence) planning.js-এ হার্ডকোড — ভাইয়ার মতামত ছাড়া বানানো অনুমান: documentation-ও কি কোড-দাবি যাচাই চায়? customer-experience-এর উত্তরে কি ফাইল/লাইন লাগে?
- এক করতে হবে: ম্যাপিংটা পার্সোনা JSON-এর ডেটা থেকে বের করা (যেমন domain-এর পাশে `producesCode: true/false`) — কোডে অনুমান নয়, ডেটায় সিদ্ধান্ত।
- অবস্থা: নোট — ফেজ J-তে ধরা পড়েছে

## টুকরো ৫৫ — দুই সিনট্যাক্স চেকার, এক কাজ
- `node-syntax-seam.js` (vm `new Script`) আর `node-check-seam.js` (`node --check`) — দুটোই .js যাচাই করে, শুধু ESM-এ আলাদা: vm বলে ESM_NOT_VERIFIED, node --check প্রমাণ করে। একই কাজ দুই জায়গায়।
- এক করতে হবে: একটাই চেকার, ভেতরে কনটেন্ট দেখে রুট করে (ESM → node --check .mjs, বাকি → vm) — অথবা vm সীম তুলে দিয়ে সব node --check-এ নেওয়া (temp ফাইল লাগে, ধীর — মাপতে হবে)।
- অবস্থা: নোট — ফেজ K-তে ধরা পড়েছে

## টুকরো ৫৬ — verify-নিয়মের ম্যাপিং নেই
- সাবটাস্কের `verify` (evidence / code-claims / final-combine) বিল্ড রিপোর্টে বয়ে যায়, কিন্তু কোনো চেকার সেটা পড়ে না — কম্পাইলার শুধু ফাইল-টাইপ দেখে যাচাই করে। নিয়মটা লেখা আছে, ডাকা হয় না।
- এক করতে হবে: verify → চেকার ম্যাপিং এক জায়গায় (code-claims → path/line/test প্রমাণের চেক, final-combine → সব সাবটাস্কের রিপোর্ট মিলিয়ে চেক)।
- অবস্থা: নোট — ফেজ K-তে ধরা পড়েছে

## টুকরো ৫৭ — ব্যর্থ সাবটাস্কে resume নেই
- বিল্ড ভাঙলে শুরু থেকে আবার চালাতে হয় — আগের সাবটাস্কগুলো আবার চলে (আবার লেখে, আবার যাচাই করে)। হ্যান্ডলার idempotent না হলে দ্বিতীয় রান প্রথম রানের মতো নয়।
- এক করতে হবে: বিল্ড রিপোর্ট থেকে resume — পাস করা সাবটাস্ক বাদ দিয়ে ভাঙা জায়গা থেকে শুরু।
- অবস্থা: নোট — ফেজ K-তে ধরা পড়েছে

## টুকরো ৫৮ — ক্রমের মালিকানা ভাগ করা
- planner সর্ট করে, বিল্ডার বিশ্বাস করে — কেউ হাতে বানানো প্ল্যান দিলে (orderSubtasks না ডেকে) বিল্ডার ভুল ক্রমেই চালাবে। টেস্টে পিন করা আচরণ, কিন্তু একই নিয়মের দুই রূপ দুই জায়গায়।
- এক করতে হবে: বিল্ড শুরুর আগে ক্রম যাচাই (orderSubtasks দিয়ে) বা build-এই সর্ট করা — এক জায়গায়।
- অবস্থা: নোট — ফেজ K-তে ধরা পড়েছে

## টুকরো ৫৯ — capability override: DB-র NULL-কে লুপে স্পষ্টভাবে allow করা
- provider `chat()` DB-র `supports_tools` দেখে টুল ফেলে দেয় — NULL (unknown) মানে deny। আমাদের মডেলগুলোর `supports_tools` এখনো NULL, তাই টুল-লুপ (ফেজ L) `capabilities: {tools: true}` স্পষ্টভাবে পাঠায়।
- যুক্তি ঠিক আছে (dispatcher টুল আমাদের নিজের একটাই নিয়ন্ত্রিত স্কিমা; লাইভ-গেট প্রমাণ করেছে served মডেল `tool_calls` দেয়) — কিন্তু নিয়মটা দুই জায়গায় ভাগ হয়ে গেল: DB বলে "অজানা ⇒ deny", লুপ বলে "এই ক্ষেত্রে allow"।
- এক করতে হবে: প্রতি-মডেল capability প্রোব করে DB-তে লেখা (আসল `tool_calls` প্রমাণ থেকে `supports_tools` সেট করা) — তখন override-এর দরকার পড়বে না, একটাই সত্য থাকবে।
- অবস্থা: নোট — ফেজ L-তে ধরা পড়েছে

## টুকরো ৬০ — health ledger in-memory, রিস্টার্টে মুছে যায়
- প্রোভাইডার health (up/down/cooldown) আর rate-limit স্টেট শুধু মেমরিতে — প্রসেস রিস্টার্ট হলে সব "unknown" হয়ে যায়, আগের ব্যর্থতার ইতিহাস হারায়।
- এক করতে হবে: usage tracking (gap #২২) বানানোর সময় health DB-তে পারসিস্ট করা (provider_stats.last_error — পুরনো টেস্ট যা আশা করে) — একই টেবিলে ট্র্যাক আর health, দুটো সত্য নয়।
- অবস্থা: নোট — ফেজ N-তে ধরা পড়েছে

## টুকরো ৬১ — BUILTIN_TOOLS অবজেক্টের অ্যারে, নামের নয়
- Phase L-এর `BUILTIN_TOOLS` = `[{name, description, required, params}, …]`; `tools-manifest.js` `classify()` নামের স্ট্রিং আশা করে। প্রথম সংস্করণে অবজেক্ট সরাসরি পাঠানোয় `name.includes` → TypeError → ৫০০।
- এক করতে হবে: টুলের নাম দেওয়ার একটাই accessor — `toolNames()` (builtin + external MCP) — যাতে রুট কখনো আকৃতি নিয়ে ভাবতে না হয়।
- অবস্থা: ঠিক হয়েছে (ফেজ O) — রুটে `.map(t => t.name)`; accessor বাকি

## টুকরো ৬২ — rename-পরবর্তী ভাঙা পাথ ৩টা (নীরবে)
- `external-mcp.js` FOLDER_DIR `"external mcp"` (ফোল্ডার rename-এর পর নেই), `normalizer/api-response.js` require `"../external tools/tool.js"` (try/catch-এ stub ফলব্যাক — ক্ষতিটা লুকিয়ে ছিল, টুল-কল এক্সট্রাকশন চুপচাপ বন্ধ), `mcp-client.js` ডুপ্লিকেট `getServerStatus` (দ্বিতীয়টা জেতে, প্রথমটা মৃত কোড)।
- এক করতে হবে: rename-এর পর পুরনো পাথ/নাম grep করে খোঁজা — বাধ্যতামূলক ধাপ; try/catch-এ stub ফলব্যাক থাকলে সেটা লগ করতে হবে, নইলে ক্ষতি চোখে পড়ে না।
- অবস্থা: ঠিক হয়েছে (ফেজ O) — ৩টাই; stub ফলব্যাকের লগ বাকি

## টুকরো ৬৩ — project-memory: read-এ write (migration + delete)
- `recent`/`search`/`find`/`archive` ভেতরে `ensureMigrated()` ডাকে — legacy `ctx_*.json` + `memory.json` SQLite-তে এনে legacy ফাইল **মুছে** দেয়। GET রুট থেকে ডাকলে পড়া = মুছে ফেলা।
- এক করতে হবে: read আর migrate আলাদা এন্ট্রি — `readState` (নিরাপদ) বনাম `migrateLegacy()` (স্পষ্ট, admin-triggered)।
- অবস্থা: নোট — ফেজ O-তে শুধু `readState` ওয়্যার হয়েছে; migrate-এর স্পষ্ট এন্ট্রি বাকি

## টুকরো ৬৪ — session-registry `getSession()` পড়তে গিয়ে purge করে
- `getSession(id)` ভেতরে `cleanExpired()` ডাকে — expired সেশন archive করে, ৭ দিনের পুরনো সেশন ডিরেক্টরি `rmSync` দিয়ে মুছে। লিস্ট পাথে ব্যবহার করলে GET = ডিলিট।
- এক করতে হবে: purge শুধু একটি স্পষ্ট জায়গায় (বুট/ক্রন) — read ফাংশন কখনো লিখবে না।
- অবস্থা: ঠিক হয়েছে (ফেজ O) — লিস্ট/একক রুট `readSessions()` (pure) ব্যবহার করে

## টুকরো ৬৫ — lib/admin-routes.js `handle()` মাউন্ট করা যায় না
- ১৭ ফিল্ডের `ctx` লাগে (providerSummary, refreshAgents, testProvider…, DISABLED_MODELS) — thin entry-তে নেই; auth মডেলও আলাদা (ADMIN_TOKEN + panel-session cookie বনাম Phase M)।
- এক করতে হবে: পুরনো admin রুটের জন্য ctx adapter বানানো, অথবা Phase M auth-এ নতুন করে লেখা — দুই auth মডেল একসাথে নয়।
- অবস্থা: নোট — ফেজ O-তে `/api/admin/agents-status` সরাসরি `modules/agents.js` দিয়ে দেওয়া হয়েছে; বাকি admin রুট (providers/models) বাকি

## টুকরো ৬৬ — identity.json কোথাও ছিল না
- `modules/system-identity.js` ১২ ফিল্ডের ফাইলকে single source of truth বলে, কিন্তু ফাইলটি রিপোতে ছিল না — staging কপিতেও নয়। অর্থাৎ identity মডিউলটি কখনো চালু হয়নি।
- এক করতে হবে: বুটে identity অনুপস্থিত থাকলে স্পষ্ট সতর্কতা (এখন `integrate` ধাপে লগে লেখে) — নীরবে null নয়।
- অবস্থা: ঠিক হয়েছে (ফেজ O) — ফাইল তৈরি, মান যাচাই করা তথ্য থেকে; ভাইয়া ঠিক করে নেবেন

## টুকরো ৬৭ — /api/mcp-remote আর /api/mcp-external একই রেজিস্ট্রি
- পুরনো dispatch দুটো আলাদা রুট দিয়েছিল, কিন্তু `external-mcp.js` একটাই রেজিস্ট্রি রাখে (`getStatus()`) — দুই রুট একই উত্তর দেয়।
- এক করতে হবে: দুটো রুট একটাই ফাংশন ডাকবে (এখন তাই করে) — ভবিষ্যতে আলাদা করতে হলে মডিউলেই আলাদা করতে হবে, রুটে নয়।
- অবস্থা: ঠিক হয়েছে (ফেজ O)

## টুকরো ৬৮ — loadAgents-এ fileAgents স্পষ্টভাবে পাঠাতে হয়
- `loadAgents({})` ডাকলে `fileAgents` ডিফল্ট `[]` — agent/*.js-এর এজেন্ট নীরবে বাদ পড়ে। caller-কে `loadAgentFiles` পাঠাতেই হবে, নইলে ফাইল-শুধু এজেন্ট হারায়।
- এক করতে হবে: `loadAgents` নিজে `agent/index.js` থেকে ফাইল এজেন্ট লোড করুক (ডিফল্ট), caller চাইলে override দেবে — নীরব বাদ নয়।
- অবস্থা: নোট — ফেজ O-তে caller পাঠাচ্ছে; ডিফল্ট লোড বাকি

## টুকরো ৬৯ — ফেজ নম্বর দিয়ে ফোল্ডার নয়, মডিউলের নাম দিয়ে
- `work/phase-a..o` ছিল বিল্ড-ক্রমের লেবেল (কোন ধাপে বানানো), মডিউলের পরিচয় নয়। ফেজ নম্বর দিয়ে সাজালে খুঁজতে হয় “কোন ফেজে কী ছিল” — নাম দিয়ে সাজালে নামেই বোঝা যায় (`auth` = auth, `tool-loop` = টুল লুপ)।
- এক করতে হবে: নাম দিয়ে সাজানো — এখন তাই। ফোল্ডারের নাম বদলানো যান্ত্রিক ছিল (mv + sed) কারণ মডিউলগুলো নিজের ফোল্ডারের নামের উপর নির্ভর করে না, শুধু পাথ ধরে ডাকে।
- অবস্থা: ঠিক হয়েছে (২০২৬-১২-০২ নাম বদল)

## টুকরো ৭০ — ফেজের ডক এক ফোল্ডারে
- ফেজের ডক (PHASE-X-*.md, ২৩টা) আগে `document/<মডিউল>/`-এ ছড়িয়ে ছিল — এখন সব এক ফোল্ডারে: `document/phase/` (ফ্ল্যাট)। মডিউলের ডক ফোল্ডারগুলো খালি হয়ে গেছে, মুছে ফেলা হয়েছে — শুধু `document/foundation/` আছে (ETHICS-MODULE-SPEC.md + CONTEXT-BUDGET.md — এগুলো মডিউলের ডক, ফেজের ডক নয়)।
- ফাইলের নাম এখনো PHASE-X-*.md — ঐতিহাসিক রেকর্ড (কোন ফেজে বানানো)। ফোল্ডার = বর্তমান পরিচয় (একটাই phase ফোল্ডার), ফাইল = ইতিহাস।
- এক করতে হবে: ফাইলের নাম বদলাতে হলে STATUS.md-এর সব রেফারেন্স একসাথে বদলাতে হবে, নইলে ভাঙবে — এখন নয়।
- অবস্থা: ঠিক হয়েছে (২০২৬-১২-০২ ধাপ ১ — phase ফোল্ডার)

## অপটিমাইজেশনের নীতি
1. একটা কাজ, একটা ফাংশন, একটা জায়গা।
2. নাম দিয়ে ডুপ্লিকেট ধরা যায় না — আচরণ দিয়ে ধরতে হয় (ধাপ ১০-এ নামে মিল ০, তবু ডুপ্লিকেট আছে)।
3. ফিক্সের পর আবার স্ক্যান — সংখ্যা কমলো কিনা প্রমাণ চাই।
