# ফেজ D ধাপ ২ — মিশন এক্সিকিউটর (ডিসপ্যাচ + বাজেট-আগে + একটাই এজেন্ট-কল)

## সোর্স (GitHub read-only নয় — ধাপ ১-এর পড়া থেকেই)

- ধাপ ১-এর পাওয়া (PHASE-D-STEP-1-MISSION-ROUTER.md): HTTP `case "mission"`
  `executeSingleAgent` + মরা `multiAgent: true` ডাকে; MCP `agent_mission`
  আসল মাল্টি-এজেন্ট; phase2-তে `rounds: 1` হার্ডকোড, বাজেট নেই; ভেরিফিকেশন
  তিন জায়গায়।
- এই ধাপে zombiebd-র কোড নতুন করে পড়া হয়নি — ধাপ ১-এর মাইগ্রেশন তালিকাই
  বাস্তবায়ন করা হয়েছে রেফারেন্সে। api.js-এ বসানো এখনো ভাইয়ার কাজ।

## নতুন মডিউল (`modules/mission/`)

### `mission-executor.js`

- `dispatchMessage(msg, pool, runAgent, opts)` — "chat" আর "mission"-এর
  একটাই এন্ট্রি। পুরনো কোডে দুটো প্রায়-একই case ব্লক ছিল; এখানে `msg.type`
  -ই পথ ঠিক করে। `msg.params.multiAgent` ইচ্ছে করেই পড়া হয় না — ফ্ল্যাগটা
  মরা ছিল (সেট হতো, কেউ পড়ত না); মাইগ্রেশনে সেটা মুছতে হবে, পথ type-এই
  ঠিক হবে। অচেনা type fail (`unknown-message-type`) — অনুমান নয়।
- `executeSingle(input, pool, runAgent)` — `routeSingle` → একটাই এজেন্ট কল
  → `verifySingle`। ডিবেট নেই, যাচাই আছে।
- `executeMission(input, pool, runAgent)` — বাজেট চেক **প্রথম কলের আগে**:
  না মিললে `over-call-budget`/`too-many-agents`-এ refuse, ০ কল। তারপর
  phase1 (প্রতি এজেন্ট ১ কল, উত্তরে `verifyCodeClaims`-এর issue সাথে থাকে)
  → phase2 (ডিবেট ১ রাউন্ড + challenge ১ রাউন্ড, নামকরা ধ্রুবক
  `MAX_DEBATE_ROUNDS` / `MAX_CHALLENGE_ROUNDS`) → phase3 (combiner =
  quality-রোল এজেন্ট, চূড়ান্ত উত্তর; তার দাবিও যাচাই করা হয়)।
- `callAgent(runAgent, agentId, messages, counter)` — **একটাই এজেন্ট-কল
  সীম**। পুরনো কোডের ৪টা agentFn wrapper-এর (পাজল টুকরো ১) বদলে এই
  রেফারেন্সে এজেন্ট ডাকার জায়গা একটাই; সিঙ্গেল আর মিশন দুই পথই এটা দিয়ে
  যায়। কল গোনে, `maxCalls` ছাড়ালে `call-budget-exceeded` — মাঝপথে
  থামে, বাজেট ছাড়ায় না।
- মডেল ইনজেক্ট করা হয়: `runAgent(agentId, messages) -> string`। এই ফাইল
  কখনো প্রোভাইডার ডাকে না; টেস্টে stub। আসল সার্ভারে runAgent-ই হবে
  provider কল + masking + streaming-এর জায়গা। খালি উত্তর fail-closed
  (`empty-agent-answer`)।

## ইচ্ছে করা বদল (বর্তমান কোড থেকে, কারণসহ)

- আলাদা intent / alignment / proof মডেল-কল নেই। রাউটিং deterministic
  (ট্রিগার, ধাপ ১) বলে intent কল দরকার নেই; alignment আর proof ডিবেট
  রাউন্ডের প্রম্পটে ঢোকানো। ফলে আসল খরচ সর্বোচ্চ **3N+1** (phase1 N +
  debate N + challenge N + combine ১), বাজেটের সিলিং 5N+2-এর ভেতরে।
  সিলিং বদলানো হয়নি — ধাপ ১-এর মাপাই বাজেটের সত্য।
- মাঝপথের কল-সিলিং এখন defense-in-depth: upfront চেক থাকায় স্বাভাবিক
  পথে সেটা ছোঁয়া যায় না (3N+1 < 5N+2)। তবু রাখা হয়েছে — runAgent বদলে
  গেলেও (যেমন ভবিষ্যতে re-proof রাউন্ড যোগ হলে) বাজেট ছাড়াবে না।
- বাজেট ফুরিয়ে মাঝপথে থামলে মিশন fail করে (`call-budget-exceeded`),
  আধা-উত্তর combine করে না — চুপচাপ আধা-কাজ “হয়েছে” বলা যাবে না।

## মাপা ফল (টেস্ট)

`modules/mission/test-mission-executor.js` — **৩৭টা PASS, ০ fail**:

- ডিসপ্যাচ: chat → code-guru, ঠিক ১ কল, verification-সহ pass; mission →
  ৪ এজেন্ট (bug-hunter + perf-wizard + security-hero + qa-tyrant),
  combiner qa-tyrant, কল ১৩টা (= 4+4+4+1), সিলিং ২২-এর ভেতরে।
- মরা ফ্ল্যাগ: `multiAgent: true` দিলেও এজেন্ট/কল/কল-ক্রম একই; chat-এ
  ফ্ল্যাগ দিলেও সিঙ্গেলই থাকে (১ কল)।
- বাজেট: maxCalls ১-এ মিশন refuse, ০ কল; `callAgent` সরাসরি পরীক্ষায়
  সিলিংয়ের পরের কল ব্লক, গোনা ২-এই থামে।
- fail-closed: খালি উত্তর দুই পথেই `empty-agent-answer`; অচেনা type
  fail; null msg / runAgent ছাড়া throw।

## UX টেস্ট (ব্যবহারকারী/অপারেটর কী দেখে)

- mission-এর ফলাফলে এজেন্ট তালিকা + combiner + `callsUsed`/`maxCalls`
  আগেই থাকে — ১৩ কলের মিশনে ২২-এর সিলিং দেখা যায়, বিল ওঠার আগে।
- refuse হলে কারণ (`over-call-budget`) + ০ কল — মিশন শুরুই হয়নি,
  মাঝপথে থামেনি।
- phase1-এর প্রতিটা উত্তরে `codeIssues` — কোন এজেন্টের দাবিতে প্রমাণ
  নেই, লুকানো নয়।

## ভুল যা হয়েছে (লুকানো নয়)

1. **টেস্টের আশা ভুল ছিল, মডিউল ঠিক ছিল**: ছোট বাজেটের (maxCalls ৬)
   টেস্টে মাঝপথে `call-budget-exceeded` আশা করেছিলাম — কিন্তু upfront
   চেক সেটা আগেই `over-call-budget`-এ refuse করে, ০ কল। এটাই সঠিক
   আচরণ; টেস্ট ঠিক করা হয়েছে — upfront refuse আলাদা, আর `callAgent`
   -এর সিলিং সরাসরি পরীক্ষা করা হয়েছে।
2. **অসম্পূর্ণ রাউন্ড গোনায় ভুল**: প্রথম সংস্করণে ডিবেট রাউন্ড মাঝপথে
   ভাঙলেও `debateRounds` বাড়ত — রিপোর্টে “১ রাউন্ড হয়েছে” দেখাত, আসলে
   হয়নি। ঠিক করা হয়েছে: শুধু সম্পূর্ণ রাউন্ডই গোনা হয়।

## মাইগ্রেশন তালিকা (zombiebd প্রজেক্ট রিপোতে, ভাইয়ার নিজের কাজ — এখনো বাকি)

- `handleMessage`-এর `case "mission"`-এ `executeSingleAgent` +
  `multiAgent: true` তুলে এই `dispatchMessage`/`executeMission`-এর
  আদলে বসাতে হবে; `multiAgent` ফ্ল্যাগ মুছতে হবে।
- `classifyInput`-এর বদলে/পাশে `routeSingle` + `selectMissionAgents`
  (ধাপ ১)।
- phase2-র `rounds: 1` হার্ডকোডের জায়গায় নামকরা ধ্রুবক +
  মিশন শুরুর আগে বাজেট চেক (এই ধাপের `executeMission`-এর আদলে)।
- `verifySingle` দিয়ে `crossVerifySingleAgent` + `verifyGoalOutput` +
  phase3 code-claim এক করা (ধাপ ১-এর টুকরো ২৭)।
- `agentFn` wrapper ×৪-কে একটাই `runAgentViaAntiDote`-এ আনা (টুকরো ১)
  — রেফারেন্সে একটাই `callAgent` সীম আছে, api.js-এ বসানো বাকি।

## UNVERIFIED / সীমা

- লাইভ `POST /api/mission` — এখনো লাইভ কল ছাড়া যাচাই হয়নি।
- রানটাইমে phase1 parallel চলে; রেফারেন্সে সিঙ্ক্রোনাস stub বলে
  sequential — সমান্তরালতার প্রমাণ টেস্টে নেই, শুধু কল-গোনা আছে।
- রাউটার শুধু ইংরেজি ট্রিগার মেলায় — বাংলা ইনপুটে মিলবে না (ধাপ ১-এর
  মতোই খোলা)।
