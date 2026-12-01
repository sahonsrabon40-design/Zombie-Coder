# Checklist — adapter (azurebluezone/adapter)

প্রথম টাস্ক। ভাইয়ার নির্দেশ: আমার মতো করে চেকলিস্ট বানাও, দায়িত্বশীলভাবে।
সোর্স: GitHub read-only দিয়ে পড়া, ক্লোন করে কোড চালানো হয়নি।
কমিট: 9987d19061ff03468f1822288c3b57d8d3057c34, 48 কমিট, 2026-11-05 তৈরি।
ইনটেন্ট: OpenCode-এর জন্য এজেন্ট প্যাক — ১০ এজেন্ট, SSOT + syllabus + memory, প্রমাণ ছাড়া PASS নয়।
নোট: অ্যাডাপ্টার নিজেকে “local-first” বলে; আমাদের নকশায় এই লেবেল নেই (PLAN-V2-এর নীতি §১০) — মডেলকে মডেল হিসেবেই দেখা হয়।

## ভালো যা — সত্যিই ভালো
- আসল টেস্ট রানার আছে: `test/`-এ ৫১টা `.test.ts`, `npm test` আছে। zombiebd-র মতো শুধু চেক-ফাইল নয়।
- `src/zombie/promptBudget.ts` + `test/promptBudget.test.ts`: প্রতিটা persona ৩২,০০০ বাইটের ভেতরে, shared rules ঠিক ১ বার — টেস্টে ধরা হয়।
- `src/zombie/context.ts`: bounded pack, SSOT/syllabus/memory ক্যাশ করে, home path `~` দিয়ে ঢাকে।
- `src/zombie/responseGate.ts`: নিজেই বলে structural প্রমাণ ছাড়া সত্য প্রমাণ করে না। সৎ স্বীকারোক্তি।
- `src/zombie/subagentEnvelope.ts`: envelope ছাড়া subagent নয় — intent, goal, files ১২, failures ৩, chars ৩০০০।

## P0 — এজেন্ট কনটেক্সট বাজেট: তিনটে বাজেট, একটা সত্য নেই
- প্রমাণ:
  - `src/zombie/context.ts`: `CONTEXT_LIMITS.total = 6400` অক্ষর (chars, টোকেন নয়)
  - `src/zombie/promptBudget.ts`: `budgetBytes = 32000` বাইট প্রতি persona
  - `src/zombie/focus.ts`: `FOCUS_LIMITS.contentBytes = 96_000`, `contentTotalBytes = 4_000_000` বাইট
  - `test/context.test.ts`: pack `<= 6400 + 64` অক্ষর — শুধু pack-টাই ধরা হয়, মোট prompt নয়
- মূল কারণ: pack, persona, focus — তিনটে আলাদা সময়ে আলাদা ইউনিটে (chars / bytes) লেখা। একটাও মডেলের টোকেন উইন্ডো জানে না।
- বাস্তব প্রভাব: persona ৩২KB + pack ৬.৪KB + focus ৪MB + টুল আউটপুট — ছোট মডেল (qwen3:0.6b, 1.7b) তো দূর, বড় মডেলেরও উইন্ডো ছাড়িয়ে যেতে পারে। বাংলা টোকেন ইংরেজির চেয়ে ৩-৪ গুণ বেশি লাগে, কিন্তু বাজেটে ভাষার পার্থক্য নেই।
- ঠিক করার ধাপ: একটাই বাজেট বানাও — মডেলের max tokens থেকে শুরু করে, persona + pack + focus + reserve ভাগ করে দাও। টোকেন গুনতে হবে, অক্ষর নয়।
- ফাংশন টেস্ট: একটা কলে মোট কত টোকেন/বাইট যায়, তা লগ করে দেখো। ছোট মডেলে ৪MB focus দিলে কী হয়, তা দেখো।
- UX টেস্ট: ছোট মডেলে লম্বা কাজে এজেন্ট মাঝপথে ভুলে যায় কিনা, নাকি থামে।

## P1 — এজেন্ট সংখ্যা ৯ না ১০?
- প্রমাণ: README বলে ১০ এজেন্ট। `src/roster.ts`: `ALL_SPECIALIST_IDS` ১০টা — ৯ persona + `build`। `src/zombie/context.ts`: `SSOT_FOCUS` ৯টা, `build` নেই। `test/context.test.ts`: seed SSOT-এ “9 all agents”, syllabus-এ ৯টা নাম।
- মূল কারণ: `build` হলো builtin কাজের এজেন্ট, persona নয় — কিন্তু গণনায় ঢুকে গেছে, focus-এ ঢোকেনি।
- বাস্তব প্রভাব: `build` ডিফল্ট focus পায় (৩টা সেকশন), বাকিরা ফিল্টার করা focus পায় — একই কাজে দুই আচরণ।
- ঠিক করার ধাপ: `build`-কে SSOT_FOCUS-এ স্পষ্ট করে লেখো, অথবা README-তে “৯ persona + ১ build” লেখো।

## P1 — Focus resolver বাজেট ফুঁড়ে দিতে পারে
- প্রমাণ: `focus.ts`: `files: 4000`, `depth: 8`, `contentFiles: 800`, `contentTotalBytes: 4_000_000`। `walk()` sync `readdirSync` — বড় প্রজেক্টে event loop আটকাবে। ক্যাশ একটাই, `CACHE_MS = 60_000`, root একটা — একসাথে দুই প্রজেক্ট খুললে ভুল ফাইল আসতে পারে।
- STOPWORDS-এ “file, code, fix, সমস্যা, ফাইল, কোড, কাজ” আছে — ব্যবহারকারীর আসল শব্দই বাদ পড়ে।
- ঠিক করার ধাপ: focus-কে context বাজেটের ভেতরে আনো, sync walk-কে async/বাউন্ডেড করো, ক্যাশ root-প্রতি করো।

## P1 — লুপ / নিজে নিজেকে তৈরি: বাঁধন আছে, কিন্তু গভীরতার সীমা নেই
- ভালো দিক: `MAX_PARALLEL_SPECIALISTS = 4`, `majnu` delegate করতে পারে না, চেয়ার (`manu`/`zombiecoder`) worker হয় না, নিজেকে নিজে ডাকে না।
- সমস্যা: envelope-এ depth / মোট turn / মোট টোকেনের সীমা নেই। `jarin → rashed → jarin` চক্রে কে থামাবে, তা envelope-এ লেখা নেই। `watchdog.ts` শুধু ফাইল রক্ষণাবেক্ষণ করে, লুপ দেখে না। `circuitBreaker.ts` আছে — কতবার, কতক্ষণে ট্রিপ করে, তা এই চেকে যাচাই হয়নি (UNVERIFIED)।
- ভাইয়ার প্রশ্নের উত্তর: হ্যাঁ, লুপ চালিয়ে দীর্ঘ সময় চলা সম্ভব, আর installer নিজে ফাইল লেখে — তাই depth + মোট বাজেট + “নিজেকে বদলানো যাবে না” — এই তিনটে নিয়ম না থাকলে নিজে নিজেকে তৈরি করার ঝুঁকি থাকে।
- ঠিক করার ধাপ: subagent depth (যেমন max 3), মোট টার্ন বাজেট, আর self-modify (নিজের plugin ফাইল বদলানো) নিষেধ — এই তিনটে envelope-এ ঢোকাও।
- ফাংশন টেস্ট: ইচ্ছে করে চক্র বানিয়ে দেখো — থামে কিনা, কত টার্নে থামে।
- UX টেস্ট: লুপে পড়লে ব্যবহারকারী বুঝতে পারে কিনা, নাকি শুধু ঘুরতেই থাকে।

## P1 — Response gate শুধু শেষ উত্তর ধরে, টুল কল ধরে না
- প্রমাণ: gate শুধু final answer গেট করে, tool/function call intermediate ধরে pass through করে। ভুল কোড লেখা টুল কল গেটের বাইরে।
- CLAIM_MARKERS regex — বাংলা/ইংরেজি সাফল্যের শব্দ ধরে। “done” বললে প্রমাণ লাগে, কিন্তু “সমস্যাটা X” বললে লাগে না — ভালো, কিন্তু regex-এ ফাঁক থাকবেই।
- ঠিক করার ধাপ: লেখার টুলে (native patch / MCP) আলাদা যাচাই যোগ করো — লেখার পর `node --check` / টেস্ট ছাড়া “লেখা হয়েছে” বলবে না।

## P2 — মেমরি: ১০ মেসেজ, ৮০ অক্ষর করে
- প্রমাণ: `memory.ts`: `KEEP_RECENT = 10`। `context.ts`: `memoryPerMessage: 80`, `memoryTotal: 1100`।
- মূল কারণ: ১০ × ৮০ = ৮০০, তবু total ১১০০ — হিসাব মেলে না। ৮০ অক্ষরে বাংলা বাক্য অর্ধেক কাটা পড়ে।
- ঠিক করার ধাপ: মেসেজ সংখ্যা আর অক্ষর — দুটোর যোগফল total-এর সাথে মেলাও। archive JSONL-এর retention সীমা লেখো (এই চেকে পাইনি — UNVERIFIED)।

## P2 — মডেল রাউটিং: ধীর মডেলের সীমা
- প্রমাণ: README §২.২: chat probe, tool probe, `<20 tok/s` হলে slow ধরা হয়। tok/s কীভাবে মাপা হয়, তা এই চেকে কোডে যাচাই হয়নি (UNVERIFIED)।
- Provider URL না থাকলে UI model ব্যবহার হয় — খরচ / গোপনীয়তার চমক আসতে পারে।

## P2 — ইনস্টল / সাপ্লাই চেইন
- প্রমাণ: `install.sh`, `bin/install.mjs` `~/.opencode` আর প্রজেক্টে লেখে। `scripts/integrity.mjs` আছে, TLS verify টুল আছে — কিন্তু এক-ক্লিক রিমোট ইনস্টলে checksum যাচাই হয় কিনা, এই চেকে দেখা হয়নি (UNVERIFIED)।
- License: GitHub-এ NOASSERTION, `package.json`-এ “SEE LICENSE IN LICENSE”, README-তে Local Freedom Non-Commercial। মডেলের উপরে বোরখা পরিয়ে ব্যবহার — বাণিজ্যিক ব্যবহার নিষেধ, তা ডকে স্পষ্ট রাখো।

## UNVERIFIED — যা বলিনি, কারণ যাচাই করিনি
- Circuit breaker কতবারে ট্রিপ করে
- tok/s মাপার পদ্ধতি
- Installer checksum যাচাই
- Memory archive retention সীমা
- লাইভ OpenCode-তে চালিয়ে দেখা — চালানো হয়নি

## পরের ধাপ (ক্রমে)
1. একটাই টোকেন বাজেট বানাও (P0)
2. `build`-এর focus স্পষ্ট করো (P1)
3. Subagent depth + মোট বাজেট যোগ করো (P1)
4. লেখার টুলে যাচাই যোগ করো (P1)
5. তারপর মেমরি আর রাউটিং (P2)
