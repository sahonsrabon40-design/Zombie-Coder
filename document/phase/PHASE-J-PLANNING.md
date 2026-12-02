# ফেজ J — প্ল্যানিং মডিউল: ভাগ ছাড়া কাজ শুরু নয়

## যা পাওয়া গেছে (ফেজ D-র আকৃতি)

- ফেজ D-র executor (`modules/mission/mission-executor.js`) কাঁচা ইনপুট থেকে সরাসরি
  মিশন চালায়: `selectMissionAgents` দিয়ে এজেন্ট বাছে, বাজেট চেক করে,
  phase1 → debate → challenge → combine। কাজ ভাগ করার কোনো ধাপ নেই —
  সাবটাস্ক বলে কিছু নেই, মালিক বলে কিছু নেই, ক্রম বলে কিছু নেই।
- বাজেটের আকৃতি জানা: সিলিং 5N+2 (`estimateMissionCalls`), আসল খরচ
  3N+1 (৪ এজেন্টে ১৩ কল)। এই সংখ্যাগুলোই প্ল্যানের বাজেট-নিয়মের ভিত্তি।
- PLAN-V2 §৭ (ভাইয়ার কথা): “প্ল্যানিং মডিউল: টাস্ককে ক্রমিক সাবটাস্কে
  ভাগ করে, প্রতিটার মালিক আর যাচাইয়ের নিয়ম ঠিক করে। ভাগ ছাড়া কোনো
  কাজ শুরু হবে না।”

## নতুন মডিউল

- `modules/planning/planning.js` — `createPlanner({ pool, selectMissionAgents, budget })`
  (কোরে require নেই, সব seam injected):
  - `createPlan(goal, opts)` — একটাই এন্ট্রি। `opts.subtasks` না দিলে
    selector দিয়ে derive করে; দিলে validate করে (কলারের দেওয়া
    তালিকা কখনো বিশ্বাস করা হয় না)।
  - সাবটাস্ক: `{ id, title, owner, dependsOn, budget, kind, verify }`।
    owner ৯ পার্সোনা id-র একটা — পুলের বাইরে নাম চলে না।
  - `validateSubtasks` — fail-closed: খালি প্ল্যান, ডুপ্লিকেট id,
    অচেনা owner, বাজেট নেই/০/ভগ্নাংশ, অচেনা dependency, self-dependency,
    ৪ এজেন্টের বেশি, মোট বাজেট সিলিংয়ের বেশি — সব `valid: false` +
    কারণসহ ফেরত, চুপচাপ চালানোর মতো প্ল্যান নয়।
  - `orderSubtasks` — Kahn's algorithm, টাই-ব্রেক ইনপুট-ক্রমে —
    একই ইনপুটে একই ক্রম, কোনো অনুমান নয়। cycle ধরা পড়লে
    `circular-dependency` কারণে বাকি id-গুলোসহ ফেল।
  - `planGate(plan)` — executor ডাকার আগে এই একটাই চেক: `valid: true`
    + `reasons: []` + কমপক্ষে একটা সাবটাস্ক। বাকি সব refuse।
  - `assertPlanned(plan)` — গেটের throw-করা রূপ (fail-fast)।
  - `guardedExecute(plan, execute)` — গেট পাস না করলে `execute`
    একবারও ডাকা হয় না — তাই প্ল্যান ছাড়া একটাও এজেন্ট কল হতে পারে না।
    executor-এর ওয়্যারিং হবে: `guardedExecute(plan, () => dispatchMessage(...))`।

## Derive-এর আকৃতি (একটা গোল → সাবটাস্ক)

- selector-এর এজেন্ট-তালিকা থেকে প্রতি এজেন্টে একটা analysis সাবটাস্ক
  (বাজেট ৩ — phase1 + debate + challenge), তারপর একটা combine
  সাবটাস্ক (বাজেট ১ — phase3), মালিক combiner, সব analysis-এর উপর
  নির্ভরশীল। N এজেন্টে মোট 3N+1, সিলিং 5N+2-র ভেতরে।
- যাচাইয়ের নিয়ম প্রতি সাবটাস্কে: combiner → `final-combine`;
  domain কোডের হলে (`architecture`, `debugging`, `performance`,
  `security`) → `code-claims` (ফেজ D-র path/line/test নিয়ম);
  বাকি সব → `evidence` (প্রমাণ ছাড়া দাবি নয় — শেয়ার এথিক্স)।
  এই ম্যাপিং একটা সিদ্ধান্ত, নিচে খোলা আইটেম দেখো।

## সিদ্ধান্ত (ডকে লেখা, লুকানো নয়)

- Trigger-স্কোরিং planner-এ কপি করা হয়নি — selector injected, একটাই
  জায়গায় স্কোরিংয়ের নিয়ম। Planner selector-এর আউটপুট আকৃতির উপর
  নির্ভর করে (`agents`, `combiner`, `ok`, `reason`)।
- বাজেট ধ্রুবক (5N+2, সর্বোচ্চ ৪ এজেন্ট, ২২ কল) router থেকে কপি করা —
  শেয়ার বাজেট মডিউল এখনো নেই (পাজল টুকরো ৫২)। টেস্ট সংখ্যাগুলো
  router-এর সাথে মিলিয়ে পিন করে।
- Selector না থাকলে / throw করলে derive ফেল করে (`selection-failed`) —
  নিজে স্কোরিং বানিয়ে অনুমান করা হয় না।
- এক মালিকের explicit প্ল্যান বৈধ — planner মিশন-আকৃতি জোর করে না।
  কিন্তু maxAgents ১-এর planner দিয়ে derive করা যায় না (router-এর
  ন্যূনতম ২ এজেন্ট) — সেটাও `selection-failed`, চুপচাপ নয়।
- `verify` কলার দিলে সেটাই থাকে (ডিফল্ট দিয়ে ওভাররাইট নয়)।
- ফেজ K-র কাজ এখানে নয়: সাবটাস্ক একটা একটা করে চালানো, আর
  executor-এর `dispatchMessage`-এ গেট বসানো — বিল্ড মডিউলের ওয়্যারিং।

## ভুল ধরা (টেস্টে, কোডে নয়)

- আমার টেস্টে ধরা ছিল architecture গোলে ৩টা সাবটাস্ক (২ analysis +
  combine) — আসলে selector ৩ এজেন্ট ফেরত দেয় (২ ভরা + combiner
  জোর করে ঢোকানো), তাই ৪টা সাবটাস্ক, মোট বাজেট ১০, সিলিং ১৭।
  কোড ঠিক ছিল, টেস্টের প্রত্যাশা ভুল ছিল — টেস্ট ঠিক করা হয়েছে।

## যাচাই

- নতুন স্যুট ১২৯/১২৯ PASS (static প্রমাণ: কোরে require নেই, বাংলা ০;
  factory validation; আসল ৯ পার্সোনা + আসল selector দিয়ে derived
  প্ল্যান; explicit validation-এর প্রতিটা fail-closed কারণ; গেট;
  আসল executor + গোনা stub দিয়ে UX — refused মিশনে ০ এজেন্ট কল,
  planned মিশনে callsUsed ১০ ≤ সিলিং ১৭)।
- আগের স্যুট আবার PASS (C ৫২, D1 ৪৯, D2 ৩৭, E1 ৭৩, E2 ৮২, F ৮৫,
  G ৮০, H ১৩৭, I ৯৭, B-র ৫ স্যুট)। ফেজ A-র এখনো টেস্ট ফাইল নেই —
  খোলা আইটেম (পাজল টুকরো ৩৮)।
- কোডে বাংলা ০ (Python regex), হিডেন চর স্থির ২৪ (১১৭ ফাইল স্ক্যান)।
- README-তে ফেজ I-র বুলেটই ছিল না (ডক drift, এই ধাপে ধরা) — ফেজ I +
  ফেজ J দুটোর বুলেটই এই পুশে যোগ করা হয়েছে।

## খোলা আইটেম

- `CODE_DOMAINS` ম্যাপিং আমার সিদ্ধান্ত — ভাইয়া অন্যরকম চাইলে
  (যেমন documentation-ও code-claims) এক জায়গায় বদলাতে হবে।
- executor-এ গেট বসানো বাকি — ফেজ K-র ওয়্যারিং (এই ধাপে executor
  ছোঁয়া হয়নি, ইচ্ছে করেই)।
- শেয়ার বাজেট মডিউল নেই (টুকরো ৫২), শেয়ার errors মডিউল নেই
  (টুকরো ৫৩ — `PlanningError` + `fail` এখন ৬ষ্ঠ কপি)।
