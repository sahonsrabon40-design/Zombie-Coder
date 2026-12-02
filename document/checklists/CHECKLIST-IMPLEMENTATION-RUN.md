# বাস্তবায়ন রান — চেকলিস্ট (ভাইয়ার নির্দেশ, ২০২৬-১১-৩০)

## লক্ষ্য (এক লাইনে)

ইউজারের কাছ থেকে ইনপুট নিয়ে মডেল প্রোভাইডারের কাছে রাউটিং করে এক্সিকিউশন চালিয়ে ইউজারকে ফেরত দেওয়া — এই পথটাই আমাদের লক্ষ্য।

## ডকুমেন্টের জায়গা (২০২৬-১২-০২-এর পুনর্বিন্যাস)

- সব ডকুমেন্ট `document/`-এর ভেতরে (ডক + রানবুক + রিপোর্ট) — রুটে শুধু `README.md`, এন্ট্রি (`api.js`, `start.js`, `start.sh`), কনফিগ (`package.json`), কোড ফোল্ডার (`lib/`, `modules/`, `provider/`, `transport/`, `external-mcp/`, `bridge/` — নতুন মডিউলগুলো এগুলোর ভেতরে, নাম অনুযায়ী), `tools/`, `scripts/`।
- ফেজের ডক: `document/phase/` (PHASE-X-*.md — ২৩টা, এক ফোল্ডারে)।
- অডিটের ধাপ: `document/audit/` (STEP-01 … STEP-15 + অডিট চেকলিস্ট)।
- চেকলিস্ট: `document/checklists/` (এই ফাইল, অ্যাডাপ্টার, মূল চেকলিস্ট)।
- মূল ডক: `document/`-এর গোড়ায় (STATUS.md, PLAN-V2-ARCHITECTURE.md, PUZZLE-NOTES.md, RUNBOOK.md, TEST-PLAN.md, RESEARCH-BD-AGENT-MARKET.md)।

## চেইন নিয়ম (ভাইয়ার কথা, ২০২৬-১১-৩০)

- সিরিয়াল ১, ২, ৩…১০ — কোনো ধাপে গ্যাপ দেওয়া যাবে না, চেইন ভাঙা যাবে না। ১, ৩, ৯, ১২ করলে সিরিয়াল মেলে না, পেছনেরগুলো ভুলে যাওয়া যায়।
- একটা ধাপ পাস করলে পরেরটায় অটোমেটিক শিফট — নো পারমিশন। ভাইয়াকে জিজ্ঞেস করে সজাগ থাকতে হবে না; সিদ্ধান্ত আমার (যেটা ভালো মনে হয়)।
- খেই হারানো যাবে না — তাই পরিকল্পনা দিয়ে ব্যাকগ্রাউন্ড জব বানানো আছে (নিচে দেখো)। অবস্থা থাকে এই চেকলিস্ট + STATUS.md + গোল ওয়ার্কস্পেসে, কোনো একটা রানে নয়।
- KD proxy = Caddy proxy — নিশ্চিত (ভাইয়া, ২০২৬-১১-৩০)।

## জব (ব্যাকগ্রাউন্ড, পরিকল্পনা দিয়ে)

- ক্রন `zombiebd-implementation-run` — প্রতি ২ ঘণ্টায় এক রান (৬ ঘণ্টা থেকে বদলানো ২০২৬-১১-৩০, ভাইয়ার “টাইম তোর মতো করে ম্যানেজ করিস”), মালিক গোল `zombiebd-audit-and-cleanup`।
- প্রতি রান: এই চেকলিস্ট + STATUS.md পড়ে পরের ধাপটা বাস্তবায়ন করে (এক রানে এক ধাপ, ছোট হলে ৩-৪টা), টেস্ট চালায়, STATUS + চেকলিস্ট আপডেট করে, ব্যাচে পুশ করে, রিপোর্ট দেয়।
- পুশের অনুমোদন কার্ড ভাইয়ার ট্যাপের অপেক্ষায় থাকলে রান আটকে থাকবে না — ফাইল জায়গায় থাকবে, STATUS-এ লিখবে, পরের রান সিঙ্ক রেকর্ড মিলিয়ে পুশ আবার করবে।
- লাইভ গেটে (কোলাব এন্ডপয়েন্ট) পৌঁছালে জব থামবে আর রিপোর্ট দেবে — এন্ডপয়েন্ট ছাড়া এগোবে না।

## ক্রম (একটার পর একটা, আলাদা অনুমতি ছাড়াই)

1. **ফেজ B ধাপ ৫ — মডেল মাস্কিং / নরমালাইজার** — ✅ শেষ (২০২৬-১১-৩০)। alias → আসল মডেল; এজেন্ট কখনো provider/model নাম দেখবে না; রেজল্যুশন সার্ভার-সাইডে (DB → ENV → fail)। সিদ্ধান্ত (আমার): মাস্কিং আগে — ফেজ B বন্ধ না করে C শুরু নয়, সিরিয়াল ভাঙা যাবে না। alias পড়ার মতো (যেমন `code-arch`), opaque নয় — ডিবাগে কাজে লাগে, প্রোভাইডার/মডেল নাম তাতে নেই। ৫ স্যুট PASS, আসল ৯ এজেন্টে সিড প্রমাণিত।
2. **ফেজ C — টুল ডিসপ্যাচার + কিওয়ার্ড টেবিল + স্যানিটাইজার শক্ত করা** — ✅ শেষ (২০২৬-১১-৩০)। এক সেশনে একটাই `dispatch_tool` স্কিমা (১,০৫৯ বাইট বনাম ক্যাটালগ ৭,২৮১), কিওয়ার্ডে auto-return, allowlist fail-closed; স্যানিটাইজারে ৮ ফাঁক বন্ধ (D5 ডিফল্ট বন্ধ, allowlist বাধ্যতামূলক)। টেস্ট ৫২/৫২ PASS। খোলা: বাংলা কিওয়ার্ড, `get_time`/`calculate` মরা নাম, `allowsTools`-এ unknown ⇒ allow।
3. **ফেজ D — মিশন বনাম সিঙ্গেল-এজেন্ট** — ধাপ ১ শেষ (২০২৬-১১-৩০): শেয়ার পার্সোনা পুল, রাউটার, debate-এর কঠিন বাজেট, line/path/test যাচাই। পাওয়া গেছে: HTTP "mission" আসলেই এক এজেন্ট (`handleMessage` case "mission" `executeSingleAgent` ডাকে, `multiAgent: true` কেউ পড়ে না — RB-04 এখনো সত্য); MCP `agent_mission` আসল মাল্টি-এজেন্ট (phase1/2/3)। ডিবেটে লুপ নেই (`rounds: 1` হার্ডকোড) কিন্তু বাজেটও নেই — ৯ এজেন্টে ৪৭ কল, কোথাও লেখা নেই। নতুন: `modules/mission/mission-router.js` — `routeSingle` (ট্রিগার-স্কোর, explicit id, general fallback কারণসহ), `selectMissionAgents` (ক্যাপ ৪, qa-tyrant combiner সবসময়), `estimateMissionCalls` (5N+2, ৪ এজেন্টে ২২ কল), `verifySingle` (৫ চেক + code-claim ৩ চেক + leak, ≥০.৬ pass)। টেস্ট ৪৯/৪৯ PASS (আসল ৯ পার্সোনা পুলে)। ধাপ ২ শেষ (২০২৬-১১-৩০): `modules/mission/mission-executor.js` — `dispatchMessage` একটাই এন্ট্রি (chat → single, mission → আসল মিশন, `multiAgent` ফ্ল্যাগ পড়াই হয় না), বাজেট চেক প্রথম কলের আগে (না মিললে ০ কল), phase1 → ডিবেট ১ + challenge ১ (নামকরা ধ্রুবক) → combiner চূড়ান্ত উত্তর, একটাই এজেন্ট-কল সীম `callAgent`, মডেল ইনজেক্ট করা (`runAgent`)। আসল খরচ 3N+1 (৪ এজেন্টে ১৩ কল), সিলিং 5N+2 অপরিবর্তিত। টেস্ট ৩৭/৩৭ PASS। পুশ হয়েছে: ধাপ ১+২ একসাথে, কমিট 8d8935be। বাকি (মাইগ্রেশন, ভাইয়ার রিপোতে): `case "mission"`-এ `executeMission` ডাকা, `multiAgent` ফ্ল্যাগ মুছা, বাজেট চেক মিশন শুরুর আগে।
4. **ফেজ E — ওয়েব ইন্টারপ্রেটার সীমানা + প্রতি-প্রজেক্ট working dir** — ধাপ ১ শেষ (২০২৬-১১-৩০): `modules/web/web-interpreter.js` — classify → route → delegate, একটাই এন্ট্রি `interpret`; চ্যানেল hard error, ফাইল-অনুরোধ hard error, project_create slug যাচাই + injected `createProject` (workingDir ফেরত না দিলে error), stream চাঙ্ক-ফ্রেম (বাফার নয়), কার্যকর allowlist শুধু `web_search` (`get_time`/`calculate` মরা নাম — ফেজ C-র প্রমাণ)। পাওয়া গেছে: zombiebd-তে `modules/chat-interpreter.js` আছেই (hard channel error, injected webSearch, untrusted context block, ক্যাপ ১০/৫/৪০০০), তিন দরজা এক পাইপলাইন (`handleMessage`) রিপোর নিজের পরিকল্পনাতেই লেখা; প্রজেক্ট ধারণা নেই (`createProject` ০ হিট), স্ট্রিমিং ইন্টেন্ট নেই, সীমানার static প্রমাণ নেই। টেস্ট ৭৩/৭৩ PASS (static সীমানা প্রমাণ সহ)। ভুল ধরা: "save this for later"-কে চ্যাট ধরেছিলাম — সেভ-অনুরোধই, hard error ঠিক (টেস্ট ঠিক, রেজেক্স নয়)। ধাপ ২ শেষ (২০২৬-১১-৩০, ম্যানুয়াল): `modules/web/working-dir.js` — `createWorkingDirManager({root, fs})`, কোরে require নেই, সব I/O injected seam-এ (৮ মেথড); createProject/resolveProject/resolvePath/readFile/writeFile/listProjects/listFiles/removeProject; সীমানা realpath-ওয়াক দিয়ে (লিংক+`..` physicalভাবে ধরা), প্রজেক্ট ডিরেক্টরি নিজের slot-এ আসল ডিরেক্টরি হতে হবে; লেখায় dangling-লিংক গেট + এক লেখায় ১৬ MB ক্যাপ (সিলেবাস সিলিং থেকে); ম্যানিফেস্ট ফাইল নেই (ফেজ I-এর বিষয়)। ফেজ C-তে UNVERIFIED থাকা symlink-escape আসল fs-এ যাচাই হয়েছে। টেস্ট ৮২/৮২ PASS। পুশ হয়েছে: ফেজ D ধাপ ১+২ + ফেজ E ধাপ ১ একসাথে, কমিট 5247c30c।
5. **ফেজ F — স্কিলস** — ✅ শেষ (২০২৬-১১-৩০, ম্যানুয়াল)। canonical JSON + YAML-frontmatter Markdown পার্সার (হাতে লেখা subset, ডিপেন্ডেন্সি নেই) + on-demand লোড — `modules/skills/skills.js`, কোরে require নেই, লোডার শুধু working-dir ম্যানেজারের readFile/listFiles ডাকে। "EML" = YAML frontmatter Markdown — এই ব্যাখ্যা ভাইয়ার সাথে আবার যাচাই হয়নি, সিদ্ধান্ত হিসেবে ডকে লেখা। টেস্ট ৮৫/৮৫ PASS। পুশ হয়েছে: কমিট 096c1898 (৭ ফাইল)।
6. **ফেজ G — কম্পাইলার** — ✅ শেষ (২০২৬-১১-৩০, ম্যানুয়াল)। `modules/compiler/compiler.js` — write → compile → report; একটাই এন্ট্রি `compile(project, relPath)`; রিপোর্ট `{project, file, ok, verdict, checks, errors, warnings}`; চেক read → size (১৬ MB সিলিং) → টাইপ-চেক (`.js` = node:vm new Script, `skills/*.md` = ফেজ F validator, বাকি "unsupported" ফেল)। কোরে require নেই; সীম `node-syntax-seam.js` একাই node:vm ছোঁয়। ESM import/export মিথ্যা ভুল নয় — `ESM_NOT_VERIFIED` (Node 24-এ ফ্ল্যাগ ছাড়া SourceTextModule নেই — পরীক্ষা করা)। লেখা কম্পাইলারের কাজ নয় (কলার লেখে, compile ডাকে, verdict দেখে "done" বলে)। টেস্ট ৮০/৮০ PASS। পুশ হয়েছে: কমিট be3e151e (৮ ফাইল)।
7. **ফেজ H — ক্লায়েন্ট ট্রাস্ট** — ✅ শেষ (২০২৬-১১-৩০, ম্যানুয়াল)। `modules/client-trust/client-trust.js` — ৫ বাধ্যতামূলক হেডার (content-type, x-zombiecoder-version, x-zombiecoder-server, nosniff, HSTS max-age≥৩১৫৩৬০০০) + leak চেক; ভার্সন চুক্তি `{server: semver, api: vN, build, capabilities: বন্ধ সেট}`; ACME ইন্টারফেস `checkCertStatus` (ডোমেইন, মেয়াদ ৩০/৭ দিন, autoRenew warning — ACME নিজে Caddy-র); হ্যান্ডশেক চেকলিস্ট `createTrustChecker` (probe → tls → cert-domain → cert-expiry → cert-trusted → http-version → headers → version-match → capabilities), fail-closed। কোরে require নেই; সীম `node-tls-probe.js` একাই node:http/node:https ছোঁয় (https-এ প্রথম চেষ্টা সার্ট দেখে, দ্বিতীয়টা বিশ্বাস মাপে)। টেস্ট ১৩৭/১৩৭ PASS — fake probe-এ পুরো হ্যান্ডশেক + আসল সীমে লোকাল HTTP আর openssl self-signed সার্টে লোকাল HTTPS (tls-internal আকৃতি, CERT_UNTRUSTED-এ ফেল)। খোলা: HTTPS সাফল্যের পথ যাচাই হয়নি — লাইভ গেট; Caddy ACME অবস্থা পড়ার সীম নেই। পুশ হয়েছে: কমিট 998283d7 (৮ ফাইল)।
8. **ফেজ I — পাথ** — ✅ শেষ (২০২৬-১১-৩০, ম্যানুয়াল)। `lib/paths/paths.js` — দুই রুট এক রেজলভার `createPathResolver({globalRoot, globalFs, workingDir})`: লজিক্যাল পাথ `global/<rel>` বা `project/<slug>/<rel>`, রুট ছাড়া পাথ error, গ্লোবাল read-only, ওভারল্যাপ গার্ড (lexical + realpath); গ্লোবাল সীমানা realpath-ওয়াক (আসল fs-এ সিমলিংক-escape যাচাই)। UDS ডিরেক্টরি ট্রান্সফার — PLAN-V2 §১১-র উত্তর: local (UDS) মোডে শুধু head + manifest যায়, কনটেন্ট বাইট ০ (মাপা); remote মোডে প্রতি ফাইলে এক ফ্রেম। ম্যানিফেস্ট JSON, পাথ দিয়ে সর্ট, `{path, size, hash}`; head ম্যানিফেস্ট থেকে বের হয়; যাচাই fail-closed (head/manifest/count/bytes/সর্ট/ইউনিক/সাইজ/হ্যাশ)। হ্যাশ সীম sha256 (`node-hash-seam.js`)। আসল UDS সকেট ট্রান্সপোর্ট বানানো হয়নি — লাইভ-গেট আইটেম। টেস্ট ৯৭/৯৭ PASS। পুশ হয়েছে: কমিট 257921bb (৮ ফাইল)।
9. **ফেজ J — প্ল্যানিং মডিউল** — ✅ শেষ (২০২৬-১১-৩০, ম্যানুয়াল)। `modules/planning/planning.js` — `createPlanner({pool, selectMissionAgents, budget})`, কোরে require নেই; `createPlan(goal, opts)` — derive (selector দিয়ে, এক এজেন্টে এক analysis সাবটাস্ক + combiner সাবটাস্ক সবার উপর নির্ভরশীল) বা explicit (validate, বিশ্বাস নয়); সাবটাস্ক `{id, title, owner, dependsOn, budget, kind, verify}`; fail-closed validation (খালি/ডুপ্লিকেট id/অচেনা owner/বাজেট নেই/অচেনা dependency/self-dependency/৪ এজেন্টের বেশি/সিলিংয়ের বেশি/cycle); `planGate`/`assertPlanned`/`guardedExecute` — গেট ছাড়া একটাও এজেন্ট কল নয় (UX-তে প্রমাণ: refused মিশনে ০ কল)। বাজেট: মোট 3N+1, সিলিং 5N+2 (ধ্রুবক router থেকে কপি — শেয়ার মডিউল বাকি)। verify নিয়ম: combiner → final-combine, কোড-ডোমেইন → code-claims, বাকি → evidence (ম্যাপিং সিদ্ধান্ত)। টেস্ট ১২৯/১২৯ PASS। পুশ হয়েছে: কমিট 59bb9b3b (৮ ফাইল)।
10. **ফেজ K — বিল্ড মডিউল** — ✅ শেষ (২০২৬-১২-০২, ম্যানুয়াল)। `modules/build/build.js` — `createBuilder({compiler, planGate, workingDir})`, কোরে require নেই; `build(plan, project, runSubtask)` — গেট আগে (অবৈধ প্ল্যানে ০ কল), একটার পর একটা (max concurrent ১), প্রতি সাবটাস্কে লেখো → ঘোষিত ফাইল compile → সব pass হলে পরেরটা; প্রথম ব্যর্থতাতেই থামে, পরের সাবটাস্কের বাজেট খরচ হয় না। ESM ফাঁক বন্ধ: `modules/build/node-check-seam.js` — `node --check` দিয়ে temp .mjs/.js ফাইলে আসল যাচাই (valid ESM পাস — vm সীমে একই ফাইল ESM_NOT_VERIFIED)। টেস্ট ৭৬/৭৬ PASS। পুশ হয়েছে: কমিট ad4ddc6f (৯ ফাইল) — রিমোট head যাচাই করা হয়েছে, সিঙ্ক রেকর্ডে যোগ করা হয়েছে (৩৩ এন্ট্রি)।
11. **যাচাই গেট (লাইভ, কোলাব)** — env পোর্ট থেকে OpenAI-compatible `/v1/chat/completions`: streaming + non-streaming + tool calling। এরপরই masking/normalizer “নিশ্চিত” বলে দাবি করা যাবে — তার আগে নয়।
12. **অ্যাডাপ্টার** — মূল সার্ভার ছোঁয়া যাবে না; OpenAI-compatible রেসপন্সকে adapter layer-এ প্রতি ক্লায়েন্টের সিগনেচারে বদলাবে। মূল সিস্টেম ভাঙা রেখে অ্যাডাপ্টার গুতাগুতি নয়।

## মানের নিয়ম (প্রতিটা ধাপে)

- কোডে বাংলা লিখবে না — ডকুমেন্ট বাংলায়, কোড ইংরেজিতে। (যাচাই: `python3 -c` দিয়ে lib/foundation/models/tools-এর সব .js+.py-তে `[\u0980-\u09FF]` গোনা — ০ হতে হবে। grep-এর `\x{...}` এই সিস্টেমে চলে না, ভরসা নয়। সংশোধন ২০২৬-১১-৩০: আগের “কোডে বাংলা ০টা” দাবি ভুল ছিল — চেক শুধু .js ধরেছিল, tools/*.py-তে বাংলা ছিল; সব ইংরেজি করা হয়েছে, সাথে scan-api-text.py-এর ভাঙা লাইনটাও ঠিক করা হয়েছে।)
- কোথাও ডেমো রাখবে না — ডেমো/placeholder/stub কোড নয়; টেস্টে synthetic fixture থাকতে পারে, সেটা টেস্ট ফাইলেই, স্পষ্ট নামে।
- হিডেন ওয়াটারমার্ক রাখবে না — প্রতিটা ব্যাচে `tools/check-hidden-chars.py` চালাবে। (স্থির ২৪ সন্দেহ — সবই স্ক্রিপ্টের নিজের homoglyph টেবিল, ভুল ধরা। চেকার নিজের রিপোর্ট আর `__pycache__` স্ক্যান করে না।)
- ক্লিন স্ট্রাকচার: একটা কাজ, একটা ফাংশন, একটা জায়গা; অপ্রয়োজনীয় কমেন্ট নয়; হার্ডকোড নয়; ডুপ্লিকেট সরাও।
- যা করেছি, ডকুমেন্টে সেটাই লিখব — ভুল হলে ভুলই লিখব, লুকাব না। ভুল হওয়া স্বাভাবিক; মিথ্যা বলা অন্যায়।
- ফাংশন টেস্ট + UX টেস্ট — দুটোই পাস না করলে “হয়েছে” বলা যাবে না।
- সংখ্যা কমলো কিনা আবার স্ক্যান করে প্রমাণ চাই (পাজল নোট)।

## গিটের নিয়ম

- একবারে অনুমতি: এই রান জুড়ে ধাপের পর ধাপ বাস্তবায়নের অনুমতি ভাইয়া একবারে দিয়েছেন (২০২৬-১১-৩০)।
- সোর্স একবারে আনা: রানের শুরুতে প্রয়োজনীয় সোর্স ফাইল (GitHub read-only) একবারে পড়ে নেওয়া; প্রতি ধাপে আবার আনা নয়।
- পুশ ব্যাচে: ৩-৪ ধাপ একসাথে, একবার পুশ। প্রতিটা পুশে অনুমোদন কার্ড আসবে — এটা রানটাইমের নিয়ম, বাদ দেওয়া যাবে না।
- শুধু Zombie-Coder রিপোতে কাজ — এখানে একমাত্র জম্বি কাজ করে।

## সীমানা (“চোখ বন্ধ” মানে এই সীমানার ভেতরে)

- zombiebd/adapter-এর নিজের কোড ক্লোন করা, চালানো, বা পুশ করা যাবে না — execution-risk সতর্কতা এখনো খোলা; এটার জন্য ভাইয়ার আলাদা স্পষ্ট অনুমতি লাগবে।
- আমাদের নিজের রেফারেন্স কোড (`lib/foundation/`, `provider/models/`, `tools/`) চালানো + টেস্ট করা যাবে — এটাই “টেস্ট চালাবি”।
- লাইভ যাচাই কোলাবে — ভাইয়া এন্ডপয়েন্ট দিলে, এক সেশনে ফেজ A+B একসাথে।

## স্ট্যান্ডার্ড নিয়ম (আগে লিপিবদ্ধ, এখানে সংক্ষেপে)

- SSOT, syllabus, UDS, gRPC, http/https, Caddy proxy (double template — ধাপ ২-এ ধরা), ৮০/৪৪৩ — স্ট্যান্ডার্ড নিয়মেই চলবে; যোগ-বিয়োগ যা লাগবে তা PLAN-V2 + ধাপের ডকে লেখা আছে।
- সেশন কনটেক্সট: `document/foundation/CONTEXT-BUDGET.md`-এর লেজার (persona + ethics + tool schema + SSOT + syllabus tail + input + history); ক্যাপ `lib/env.js` থেকে।
- প্রোভাইডার মাস্কিং: এজেন্ট alias দেখবে, আসল নাম নয়; রেজল্যুশন সার্ভার-সাইডে।
- টুল লজিক: একটা dispatcher টুল প্রতি সেশনে + কিওয়ার্ড টেবিল (auto-return) + স্যানিটাইজার (allowlist, fail-closed) — ফেজ C।
- লোকাল/ফ্রি বলে কিছু নেই (PLAN-V2 §১০) — প্রোভাইডারই প্রোভাইডার, মডেলই মডেল।

## খোলা প্রশ্ন — সব বন্ধ হয়েছে (২০২৬-১১-৩০)

1. মাস্কিং আগে নাকি ফেজ C আগে? — **সিদ্ধান্ত আমার: মাস্কিং আগে** (ফেজ B ধাপ ৫)। ভাইয়া বলেছেন উত্তর দেওয়ার জন্য সজাগ থাকতে হবে না — চেইন সিরিয়ালেই চলবে।
2. “KD proxy” বলতে Caddy proxy — **নিশ্চিত, ভাইয়া বলেছেন ঠিক বুঝেছি**।
3. মাস্কিং alias কেমন? — **পড়ার মতো** (যেমন `code-fast`)। সিদ্ধান্ত আমার: ডিবাগে কাজে লাগে, প্রোভাইডার/মডেল নাম তাতে নেই।
