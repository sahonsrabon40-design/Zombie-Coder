# ফেজ Z — Agent-Call Parsing (#৩৯)

## সারাংশ

- মার্কার নীতি: ছোট মডেলের native tool-call লাগে না — মডেল উত্তরে `[CALL:agent-id] task [/CALL]` লিখলেই সিস্টেম মার্কারটা তুলে নামের এজেন্টকে টাস্কটা দেয়, আর মার্কারের জায়গায় ওই এজেন্টের উত্তর বসায়।
- নতুন মডিউল `modules/agent-call/agent-call.js` (`createAgentCaller` — `parseAgentCalls()`/`executeAgentCall()`/`stripMissionChatArtifacts()`/`resolveAgentCalls()` পুরনো নামেই) + `lib/env.js`-এ দুটো cap + thin `api.js`-এ একটা শেয়ার্ড হেল্পার (`resolveAgentCallsIn`) — চ্যাট (`runChatLoop`: handleChat/handleChatStream/streamWsChat) আর মিশন (`handleMission`-এর final) দুটোই ওটাই ডাকে, ওয়্যারিং ডুপ্লিকেট নেই।
- টেস্ট: unit ৭০/৭০ + `tests/test-phase-z.js` ৩১/৩১ (ক্যানড provider); যাচাই করা মোট ২,১৭৭ assert, ০ fail (৪৫টা ফাইল — সব test-*.js; আগের ২,০৭৬ + ৭০ + ৩১)। লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, servedModels ০, agents ৯; চ্যাট অথ ছাড়া ৪০১; temp DATA_DIR মুছে ফেলা হয়েছে)।

## মার্কার ফরম্যাট

```
[CALL:code-guru] TASK: what time is it in Dhaka? [/CALL]
```

- ট্যাগ case-insensitive (`[call:..]`/`[/call]` চলে); agent id case-sensitive — রেজিস্ট্রির সাথে হুবহু মিলতে হবে।
- Agent id charset `[A-Za-z0-9_-]` — হাইফেনসহ id (`code-guru`, `bug-hunter`) চলে।
- এক উত্তরে একাধিক কল document order-এ চলে; task trim হয়, ভেতরের newline থাকে।

## পার্সার — fail-closed, deterministic, eval নেই

- `parseAgentCalls(content)` → `{calls: [{targetAgent, task, fullMatch, start, end}], skipped: [{reason, snippet}]}`।
- ভাঙা মার্কার কখনো crash করে না, কখনো কল বানায় না — `skipped`-এ reason সহ রেকর্ড হয়: `unclosed-marker` (বন্ধ `[/CALL]` নেই), `empty-task`, `empty-agent` (`[CALL:]`), `bad-open-tag` (id-এর পর `]` নেই, যেমন `[CALL:code guru]`), `unmatched-close` (খোলা ছাড়া `[/CALL]`), `escaped-marker` (`\[CALL:` — পুরো মার্কার literal text থাকে), `not-a-string`।
- Nested মার্কার সাপোর্ট নেই: প্রথম `[/CALL]`-ই বাইরের কল বন্ধ করে, ভেতরের open tag task-এর literal text থাকে, পেছনের `[/CALL]` `unmatched-close` হয়। কলের RESULT-এ মার্কার থাকলে depth loop সেটা ধরে (nesting দিয়ে নয়)।
- কোড ব্লকের ভেতরের মার্কারও পার্স হয় — code-block awareness নেই (ইচ্ছাকৃত, ডকে লেখা আছে)।

## এক্সিকিউটর — ফেজ C/L ডিসপ্যাচারের নিয়মেই

- শুধু রেজিস্ট্রির এজেন্ট (`findAgent` → `state.personas`) ডাকা যায়; অচেনা → `{success:false, reason:"unknown-agent"}` — এজেন্ট কখনো বানানো হয় না। নিজেকে ডাকা refuse (`self-call`)। খালি টাস্ক/টার্গেট/সোর্স → `empty-task`/`bad-target`/`bad-source`।
- টার্গেট কল `callModel` + `buildSystemPrompt` দিয়ে, mode `agent_call` + CRITICAL "complete ONLY the task" নির্দেশ (সোর্স এজেন্টের নামসহ)। সিস্টেম প্রম্পটে persona + context pack (প্রজেক্ট থাকলে) + CRITICAL লাইন।
- টুল: টার্গেট কল শুধু সেশনের অনুমোদিত টুল পায় — আর সেটা একটাই dispatcher টুল হিসেবে। কাঁচা builtin def (`{name, description, required, params}`) provider schema নয় — boundary validator সেটা সার্ভার ছাড়ার আগেই reject করে (টেস্টে ধরা পড়েছে: কাঁচা পাঠালে প্রতিটা delegated কল ফেল করত আর provider health ledger provider-কে down মার্ক করত, তারপর সব চ্যাট ৫০৩ হতো)। তাই dispatcher টুল + dispatch + execute থাকলে কল আসল টুল লুপ (`tool-loop.js`, দ্বিতীয় লুপ কোথাও নেই) দিয়ে চলে; না থাকলে একটাই মডেল কল, টুল ছাড়া। Privileged/file টুল কখনোই যায় না।
- উত্তর `{success:true, content, agent}` (agent = টার্গেটের নাম); খালি উত্তর → `empty-agent-answer`; provider ফেল → তার reason-ই ফেরে।

## Cap — পুরনো কোডে ছিল না, এখানে যোগ

- `AGENT_CALL_MAX_PER_TURN` (lib/env.js DEFAULTS, "3") — এক উত্তরে মোট এজেন্ট কল; `AGENT_CALL_MAX_DEPTH` ("2") — nested-মার্কার রাউন্ড। দুটোই env SSOT, কোথাও literal নেই।
- `resolveAgentCalls` চ্যাটার ছেঁটে (`stripMissionChatArtifacts`) পার্স করে, depth ধরে ধরে চালায়; ফেল করা কল মার্কার রেখে যায় (`calls`-এ `ok:false` + reason) আর পরের depth-এ আর retry হয় না; cap ছুঁলে থামে `agent-call-cap`, depth ফুরিয়ে মার্কার থাকলে `agent-call-depth-cap`, শেয়ার্ড counter ফুরালে `call-budget-exceeded`। কলের provider attempt `counter.callsUsed`-এ গোনা হয় (`callModel` বাড়ায়)।
- সফল কলের মার্কার বদলায় `\n\n[Reply from <agent name>]\n<content>` দিয়ে। উত্তরে `agentCalls: {calls, skipped, stopped}` ফিল্ড থাকে শুধু কিছু ঘটলে (কল/skip/stop) — পরিষ্কার উত্তরে ফিল্ড নেই।

## stripMissionChatArtifacts — সিদ্ধান্ত

- thin repo-তে ফাংশনটা কোথাও ছিল না (grep ০)। পুরনো কোডেরটা পড়ে (plain text) সীমিতভাবে পোর্ট করা হয়েছে: শুধু পুরো লাইনের generic মডেল-চ্যাটার বাদ যায় — `The user asked "..." which is Bengali for "..."`, `Since the user is asking in Bengali, I should answer in Bengali.`, `I need to check the agents' reports.`। ছেঁটার পর পার্স হয়, তাই ছাঁটা লাইনের ভেতরে মার্কার থাকলে সেটা হারায় (ডকে লেখা আছে)।
- ইচ্ছে করে পোর্ট করা হয়নি: মাঝ-টেক্সটের `Let me ...` মোছা (আসল কনটেন্ট মুছে যেতে পারে), হার্ডকোড এজেন্ট-নামের prefix regex (হার্ডকোড নাম no-hardcoding নিয়ম ভাঙে — নাম রেজিস্ট্রি থেকে আসে), বাংলা চ্যাটার প্যাটার্ন (কোডে বাংলা নিষেধ)।

## পুরনো কোড থেকে ইচ্ছাকৃত পার্থক্য

- **বাংলা স্ট্রিং নেই:** পুরনো `executeAgentCall` অচেনা এজেন্টে বাংলা উত্তর দিত, আর সফল/ব্যর্থ কলে বাংলা `[তথ্য প্রাপ্ত: ...]`/`[এজেন্ট কল ব্যর্থ: ...]` বসাত। এখানে reason সব fixed English code (`unknown-agent`, `self-call`, ...), replacement `[Reply from <name>]`।
- **ব্যর্থ কলে মার্কার থাকে:** পুরনো কোড ব্যর্থতায় মার্কারের জায়গায় বাংলা নোট বসাত; এখানে মার্কার যেমন আছে তেমনই থাকে, ব্যর্থতা `agentCalls.calls`-এ রেকর্ড হয়।
- **Depth + per-turn cap আছে:** পুরনো কোডে কোনো cap ছিল না — result-এ মার্কার থাকলে অসীম recursion হতে পারত। এখানে max ৩ কল, max ২ depth।
- **Hyphenated id চলে:** পুরনো regex `\w+` ছিল, তাই `code-guru`/`bug-hunter` কখনো মিলতই না। এখানে `[A-Za-z0-9_-]`।
- **ভাঙা মার্কার দেখা যায়:** পুরনো regex ভাঙা মার্কার চুপচাপ ফেলে দিত; এখানে `skipped`-এ reason থাকে।
- **টুল dispatcher দিয়ে যায়:** পুরনো কোড session tools সরাসরি `callModelWithTools`-এ দিত; thin gateway-এ কাঁচা builtin def boundary validator reject করে, তাই একটাই dispatcher টুল + আসল টুল লুপ।
- **Alias-only এক জায়গায়:** মডিউলের উত্তর কাঁচাই ফেরে; `api.js` resolved উত্তর আগের মতোই `sanitizeAnswer` দিয়ে ছেঁটে পাঠায় — আসল মডেল নাম ছেঁটার একটাই জায়গা।

## ওয়্যারিং

- `api.js` `resolveAgentCallsIn()` (একটাই হেল্পার) + `agentCallsField()`। চ্যাট: `runChatLoop`-এ `called.ok`-র পর — handleChat/handleChatStream/streamWsChat তিনটেই কভার। মিশন: `handleMission`-এ combiner-এর final-এ, mission counter শেয়ার্ড বাজেট, mission session + dispatcher টুল (surface `web-chat`)।
- চ্যাটের `agentCalls` `POST /v1/chat/completions` JSON উত্তরে আর `streamWsChat` রিটার্নে আসে; মিশনের `agentCalls` `/v1/mission` উত্তরে আসে। `finalIssues` resolved final-এর ওপরেই মাপা হয়।

## টেস্ট

- নতুন unit `modules/agent-call/test-agent-call.js` — ৭০/৭০ (valid/একাধিক/case-insensitive/হাইফেন id, malformed ৭ রকম + escaped + nested + non-string, strip ৭টা, executor: unknown/self/empty/bad-source/provider-fail/empty-answer/counter/টুল-লুপ পথ/dispatch ছাড়া পাস-থ্রু, resolve: replace/দুটো কল/ব্যর্থ মার্কার থাকে/retry নেই/cap/depth ১ বনাম ২/budget ফুরানো/চ্যাটার ছেঁটে পার্স)।
- নতুন e2e `tests/test-phase-z.js` — ৩১/৩১ (ক্যানড provider, PORT ৫০৫০ — চ্যাটে এক মার্কার → টার্গেট উত্তর, `[Reply from ...]`, alias-only, `callsUsed ≥ ২`; টার্গেটের dispatcher `get_time` কল → লুপ → উত্তর; ৪ মার্কারে cap ৩, চতুর্থ থাকে, `agent-call-cap`; অচেনা এজেন্টে মার্কার থাকে, `unknown-agent`; মিশনে combiner final-এর মার্কার একইভাবে resolve)।
- মোট যাচাই করা assert: **২,১৭৭, ০ fail (৪৫টা ফাইল — সব test-*.js; আগের ২,০৭৬ + unit ৭০ + e2e ৩১)**। গোনার নিয়ম আগের মতোই — `provider/models/`-এর ৫টা counter-ছাড়া ফাইলের ১৩৬ `assert.` স্ট্যাটিক গোনা; বাকি ফাইলগুলোর `passed=N failed=0` / `N TESTS: ... passed` আকৃতির লাইন গোনা হয়েছে।
- লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, servedModels ০, agents ৯; চ্যাট অথ ছাড়া ৪০১; temp DATA_DIR মুছে ফেলা হয়েছে)।

## করা হয়নি / UNVERIFIED

- **স্ট্রিমিংয়ে মার্কার আগেই চলে যায়:** `handleChatStream`/`streamWsChat`-এ টোকেন resolve-এর আগেই ক্লায়েন্টে যায়, তাই স্ট্রিমে মার্কার দেখা যায়; শুধু সংরক্ষিত/verify করা উত্তরেই মার্কার বদলায়। স্ট্রিমে মার্কার আটকাতে holdback/strip লাগবে — আলাদা কাজ।
- **কোড ব্লকের ভেতরের মার্কার পার্স হয়:** পার্সারের code-block awareness নেই — কোড উদাহরণে `[CALL:...]` থাকলে সত্যিকারের কল হয়ে যাবে। ছোট মডেলের উত্তরে এটা বিরল, তবে সীমা হিসেবে রেকর্ড থাকল।
- **Delegated কলে শুধু dispatcher টুল:** টার্গেট এজেন্ট `get_time`/`calculate` ছাড়া আর কিছু পায় না (web_search-ও নয় — `BUILTIN_TOOLS`-এ নেই); ফাইল/privileged টুল ইচ্ছে করেই নেই।
- **আসল provider-এর বিরুদ্ধে live প্রমাণ বাকি** (ক্যানড সার্ভার দিয়ে যাচাই হয়েছে; CUSTOM_PROVIDER_1_KEY সেট করা হয়নি, তাই `/v1/mission` live test খোলাই আছে)।
- **পাজল নোট নম্বর:** টাস্কে "piece 83" বলা ছিল, ফেজ Y-র টুকরো ৮২-র পর এটাই ৮৩ — মিলেছে।

## সাথে ঠিক করা অসংগতি

- **P2 লিস্টের stale হেডার:** `document/FEATURE-GAP-CHECK.md`-এর GAP LIST-এ #১০ (ফেজ X) আর #২০ (ফেজ Y) বানানো হয়ে গেলেও "বানাতে হবে" হিসেবে ১৮টা আইটেমেই ছিল, হেডারে "(মোট ১৮টি)"/"P2 — পরে (১৮টি)" আর সারাংশ টেবিলে GAP ১৮ লেখা ছিল। #৩৯-সহ তিনটেকেই done হিসেবে চিহ্নিত করা হয়েছে — হেডার (মোট ১৫টি)/P2 (১৫টি), সারাংশ টেবিল COVERED-NEW ৩২ → ৩৫, GAP ১৮ → ১৫ (P0: ০, P1: ০, P2: ১৫)।
- **কাঁচা builtin def boundary reject:** উপরে "টুল" অংশে লেখা আছে — টেস্টে ধরা পড়া আসল ভুল, ফিক্স করা হয়েছে (dispatcher টুল + আসল লুপ)।
- **ফেজ L শিরোনামের #৩৯ দাবি:** `modules/tool-loop/tool-loop.js`-এর হেডার আর `document/phase/PHASE-L-TOOL-LOOP.md`-এর শিরোনাম #৩৯-কে ফেজ L-র বলে দাবি করত, অথচ ফেজ L শুধু OpenAI `tool_calls` পার্সার বানিয়েছিল — মার্কার পার্সার ছিল না। দুটোতেই নোট যোগ করা হয়েছে: মার্কার পার্সার ফেজ Z-তে `modules/agent-call/`-এ।
