# ফেজ D ধাপ ১ — মিশন রাউটার + ডিবেট বাজেট + সিঙ্গেল ভেরিফিকেশন

## সোর্স (GitHub read-only, কোড চালানো হয়নি, ক্লোন নয়)

- কমিট: `04a586702368781c46767a14b49c995ca7c49d13` (zombiebd)
- পড়া: `api.js` (টেক্সট হিসেবে) — `executeMission` ১৫৭৯২, `phase1_initialResponse`
  ১৪১৫২, `phase2_intentCrossVerify` ১৪৪২০, `phase3_combinedOutput` ১৫১৮৯,
  `executeSingleAgent` ১৬৮২২, `crossVerifySingleAgent` ৩৫৮০৫,
  `handleMessage` ৩৬১২৩ (case "mission" ৩৬৩৩৮), `MCP_TOOLS` ১৭৭৪৩
  (`agent_mission` ১৭৮৭০, `agent_single` ১৭৮৮৬)।
- **লাইন-সংখ্যার অমিল (সৎ নোট):** অডিট ডক `docs/AUDIT-APIJS-2026-11-23.md`-এর
  লাইন নম্বর (যেমন executeMission ৮৭৮২, /api/mission ১৯২৪৩) এই কমিটের ফাইলের
  সাথে মেলে না — এই কমিটে ফাইল ৩৭,২৫৫ লাইন (browser.open-এ মাপা), অডিটের
  ১৯,০৫৪ নয়। অডিটের পর ফাইল বেড়েছে, নয়তো ফেচে লাইন গোনা আলাদা — UNVERIFIED।
  এই ডকের সব লাইন নম্বর এই কমিটের পড়া থেকে, অডিট ডক থেকে নয়।

## পাওয়া গেছে — যা আগে জানা ছিল না

### ১. RB-04 এখনো সত্য, তবে অর্ধেকটা: HTTP "mission" = এক এজেন্ট, MCP "mission" = আসল মাল্টি-এজেন্ট

- `handleMessage`-এর `case "mission"` (৩৬৩৩৮) `executeSingleAgent`-কে ডাকে,
  `params`-এ শুধু `multiAgent: true` যোগ করে। `executeSingleAgent` তার `stream`
  প্যারামিটার থেকে শুধু `surface` আর `allowPrivileged` পড়ে — `multiAgent`
  কোথাও পড়া হয় না। তাই HTTP/WebSocket-এ "mission" বললেও একটাই এজেন্ট উত্তর দেয়।
- MCP `agent_mission` (১৭৮৭০) আসল মাল্টি-এজেন্ট চালায়: `executeMission` →
  phase1 (সব এজেন্ট parallel) → phase2 (alignment + proof + debate + challenge)
  → phase3 (QA combine)। একই নাম, দুই আচরণ — এটাই RB-04।
- `case "chat"` আর `case "mission"`-এর কোড প্রায় একই (agentFn wrapper ×৪ —
  পাজল টুকরো ১): শুধু `multiAgent: true` বেশি।

### ২. মিশনে ডিবেট লুপ নেই, কিন্তু বাজেটও নেই

- phase2-তে `rounds: 1` হার্ডকোড — ডিবেট এক রাউন্ড, challenge একবার, re-proof
  একবার। অনন্ত লুপের ভয় নেই, কিন্তু কোনো নামকরা সীমাও নেই: এজেন্ট সংখ্যা N
  হলে মডেল কল সর্বোচ্চ **5N + 2** (phase1 N + intent ১ + alignment N + proof N
  + debate N + challenge ≤N + re-proof ≤N + phase3 ১)। ৯ এজেন্টে **৪৭ কল**,
  আর কোথাও সেটা লেখা নেই — কল বাজেট অদৃশ্য।
- `missionAgents` বাছাই `classifyInput`-এর `recommended_agents` দিয়ে; কম
  হলে কমপক্ষে ২টা রাখা হয়। `classifyInput`-এর ভেতরটা এই রানে পড়া হয়নি —
  শুধু কল সাইট থেকে চুক্তি জানা: `{type, recommended_agents,
  requires_web_search, requires_code, requires_testing, requires_project_scan}`।

### ৩. ভেরিফিকেশন তিন জায়গায় ছড়ানো, একই নিয়ম তিনভাবে

- `crossVerifySingleAgent` (৩৫৮০৫): self-consistency, evidence, references,
  goal length, code safety — স্কোর ≥ ০.৬-এ pass। শুধু `handleMessage`-এ চলে
  (chat + mission দুটোতেই, এক এজেন্টের উত্তরে)।
- `executeSingleAgent`-এর ভেতরে `verifyGoalOutput` (খালি/চিন্তা/পরিচয়-লিক/
  don't-know) — মডেল-ছাড়া চেক, কিন্তু `crossVerifySingleAgent`-এর সাথে
  সম্পর্ক নেই।
- `phase3_combinedOutput` (১৫১৮৯): code claim-এ file/path/line ref, completion
  claim-এ test evidence, unsupported claim প্যাটার্ন, model-identity leak —
  শুধু মিশনের QA ধাপে, সিঙ্গেলে নয়। অর্থাৎ সিঙ্গেল উত্তরে "it will work, trust
  me" লেখা থাকলে phase3-এর নিয়ম সেটা ধরবে না।
- `executeSingleAgent`-এ agent-to-agent call আছে (`parseAgentCalls` +
  `executeAgentCall`) — সিঙ্গেল এজেন্টও অন্য এজেন্ট ডাকতে পারে, সীমা ছাড়া
  (কল সংখ্যার ক্যাপ দেখা যায়নি — UNVERIFIED)।

### ৪. রাউটিং এখন `classifyInput` + `agentsModule.defaultAgentId`-এর উপর

- `handleMessage` (৩৬১৭৭): `agentId = msg.agent_id || defaultAgentId(AGENTS)` —
  ক্লায়েন্ট agent_id না দিলে ডিফল্ট এজেন্ট। পার্সোনার `triggers` (ফেজ A) দিয়ে
  রাউট করার কোনো কোড নেই — ডোমেইন মেটাডাটা থাকলেও রাউটার সেটা পড়ে না।

## নতুন মডিউল (`modules/mission/`)

### `mission-router.js`

- `routeSingle(input, pool, {agentId})` — শেয়ার পুল থেকে ঠিক একটা এজেন্ট।
  ট্রিগার স্কোর (মিলের সংখ্যা, তারপর লম্বা ট্রিগার, তারপর priority) — ফেজ C-র
  কিওয়ার্ড ম্যাচারের একই নিয়ম। explicit agent_id থাকলে সেটাই, অচেনা id-তে
  fail (`unknown-agent`) — অনুমান নয়। মিল না থাকলে general ডোমেইনের এজেন্ট
  (team-heart), কারণসহ (`no-trigger-match:general-fallback`) — চুপচাপ নয়।
- `selectMissionAgents(input, pool, {budget})` — ট্রিগার-মিলে এজেন্ট সেট,
  বাজেটে ক্যাপ। quality-রোলের এজেন্ট (qa-tyrant) সবসময় সেটে থাকে combiner/
  guard হিসেবে; না থাকলে সবচেয়ে কম স্কোরের ম্যাচের জায়গা নেয় (`dropped`-এ
  লেখা থাকে)। মিল কম হলে priority দিয়ে কমপক্ষে ২টা পূরণ করা হয় (বর্তমান
  কোডের "at least 2" নিয়ম)।
- `estimateMissionCalls(n)` / `checkMissionBudget(n, budget)` — 5N+2 সূত্র;
  ডিফল্ট বাজেট: সর্বোচ্চ ৪ এজেন্ট, ১ ডিবেট রাউন্ড, ১ challenge রাউন্ড, সর্বোচ্চ
  ২২ কল। ৯ এজেন্ট চাইলে `too-many-agents`-এ fail — শুরুই হবে না, মাঝপথে নয়।
- `verifySingle(content, input)` — মডেল-ছাড়া যাচাই, এক জায়গায়:
  `crossVerifySingleAgent`-এর ৫ চেক + phase3-এর ৩ code-claim চেক (path ref,
  line ref, test evidence) + unsupported-claim + model-leak। pass ≥ ০.৬
  (বর্তমান কোডের থ্রেশহোল্ড)। সিঙ্গেলে ডিবেট নেই — যাচাই আছে।
- `verifyCodeClaims(content)` — phase3-এর ৪ চেক আলাদা ফাংশনে: unsupported
  claim, file/path/line ছাড়া code claim, test evidence ছাড়া completion claim,
  model identity leak। মিশনের প্রতিটা এজেন্টের উত্তরে একই ফাংশন চালানো যাবে।

### `test-mission-router.js`

- পুল fixture: আসল ৯ পার্সোনা JSON (`lib/foundation/personas/`) — সিনথেটিক পার্সোনা
  নয়, রাউটিং আসল পুলেই প্রমাণিত।

## মাপা ফল (টেস্ট)

`modules/mission/test-mission-router.js` — **৪৯টা PASS, ০ fail**:

- রাউটিং: refactor+SOLID → code-guru, XSS+injection → security-hero,
  crash+stack trace → bug-hunter, tests+coverage → qa-tyrant,
  delivery+price → customer-experience-specialist, latency+memory →
  perf-wizard; মিল না থাকলে team-heart (কারণসহ); explicit id জেতে, অচেনা id fail।
- মিশন: বহু-ডোমেইন ইনপুটে bug-hunter + perf-wizard + security-hero +
  qa-tyrant (combiner), ক্যাপ ৪; ৯ এজেন্টে ৪৭ কল, ৪ এজেন্টে ২২ কল;
  ৯ এজেন্ট ডিফল্ট বাজেটে refuse; মিল না থাকলে priority ১+২ + combiner।
- ভেরিফিকেশন: path+line+test evidence-সহ উত্তর pass (সব চেক pass);
  "trust me, it will work" fail (unsupported + path/line/test তিনটেই fail);
  yes/no contradiction fail; খালি উত্তর fail; model leak (`running on gpt-4`)
  fail; `rm -rf /` + `mkfs` fail (code_safe); UNTESTED মার্কার সৎ — issue নেই।

## UX টেস্ট (ব্যবহারকারী/অপারেটর কী দেখে)

- রাউট সবসময় কারণসহ ফেরে (`trigger-match`, `explicit-agent`,
  `no-trigger-match:general-fallback`) — কেন এই এজেন্ট, ইউজার/লগ দেখতে পায়।
- মিশন প্ল্যানে এজেন্টের তালিকা + সর্বোচ্চ মডেল কল (২২) আগেই জানা যায় —
  ৪৭ কলের মিশন শুরু হওয়ার আগেই থামে, মাঝপথে বিল উঠে নয়।
- ভেরিফিকেশনের প্রতিটা চেক `detail`-সহ — কোন নিয়মে fail, লুকানো নয়।

## ভুল যা হয়েছে (লুকানো নয়)

1. **টেস্টের ইনপুটে ভুল ট্রিগার**: প্রথম মিশন-টেস্টে "leaks customer data"
   লিখেছিলাম — security-hero-র ট্রিগারে "leaks" নেই, perf-wizard-এর ট্রিগারে
   "slow" নেই, তাই দুজনেই মেলেনি। মডিউল ঠিক ছিল, টেস্টের ইনপুট ভুল ছিল।
   আসল ট্রিগার (`memory`, `vulnerability`) দিয়ে ঠিক করা হয়েছে।
2. **priority-fill-এর গোনায় ভুল**: "hello"-তে ২ এজেন্ট আশা করেছিলাম, কিন্তু
   combiner নিয়মে ৩টা হয় (priority ১+২ + qa-tyrant)। ডিজাইন ঠিক — combiner
   সবসময় থাকবে — টেস্টের আশা ভুল ছিল, ঠিক করা হয়েছে।

## মাইগ্রেশন তালিকা (zombiebd প্রজেক্ট রিপোতে, ভাইয়ার নিজের কাজ)

- `handleMessage`-এর `case "mission"`-এ `executeSingleAgent` + `multiAgent:
  true` তুলে `executeMission` ডাকতে হবে — নইলে HTTP "mission" এক এজেন্টই
  থাকবে। `multiAgent` ফ্ল্যাগ মুছতে হবে বা বাস্তবে ব্যবহার করতে হবে (অডিটের
  F1-এর একই কথা)।
- `classifyInput`-এর বদলে/পাশে `routeSingle` + `selectMissionAgents` বসাতে
  হবে — পার্সোনার `triggers` দিয়ে রাউট, অনুমান নয়।
- `selectMissionAgents`-এর বাজেট (`maxAgents: 4`, `maxCalls: 22`) মিশন শুরুর
  আগে চেক করতে হবে; `phase2`-র `rounds: 1` হার্ডকোডের জায়গায় নামকরা
  `MAX_DEBATE_ROUNDS` বসাতে হবে।
- `verifySingle` দিয়ে `crossVerifySingleAgent` + `verifyGoalOutput` +
  phase3-এর code-claim চেক এক করতে হবে — তিন জায়গার তিন নিয়ম এক ফাংশনে।
- `agentFn` wrapper ×৪ (পাজল টুকরো ১) — `runAgentViaAntiDote` এক ফাংশনে
  আনা এখনো বাকি।

## UNVERIFIED / সীমা

- লাইভ `POST /api/mission` — লাইভ কল ছাড়া HTTP mission-এর আচরণ যাচাই হয়নি
  (কোড-পড়া মাত্র)।
- `classifyInput`-এর ভেতরটা পড়া হয়নি — শুধু কল সাইটের চুক্তি জানা।
- `executeSingleAgent`-এর agent-to-agent call-এর ক্যাপ দেখা যায়নি।
- `verifyGoalOutput`-এর পুরো নিয়ম পড়া হয়নি (শুধু অডিট ডকের সারাংশ)।
- অডিট ডকের লাইন নম্বর বনাম এই কমিটের ফাইল — অমিলের কারণ যাচাই হয়নি।
- রাউটার শুধু ইংরেজি ট্রিগার মেলায় — বাংলা ইনপুটে মিলবে না (ফেজ C-র বাংলা
  কিওয়ার্ড ফাঁকের মতোই খোলা)।
