# ফেজ AB — Emoji Strip (P2 গ্যাপ #৪৮)

## পুরনো কোডে যা ছিল

পুরনো কোডে `stripEmoji()` ছিল একটাই জায়গায় (`zombiebd-copy/api.js:4002`), আর ডাকা হতো ৫ জায়গায় — সবই **display/progress টেক্সট**, কখনো কনটেন্ট নয়:

- `api.js:7325` — agent-done snippet (`onProgress("agent-done", ...)`)
- `api.js:7464` — `"Verifying " + agent.name + "..."` (phase2 প্রগ্রেস)
- `api.js:7526` — `"Checking evidence: " + agent.name + "..."` (phase2 প্রগ্রেস)
- `api.js:14938` — SSE `pushLog` চাঙ্ক (১৫০ অক্ষরে কাটা)
- `api.js:14963` — SSE `pushOutput` চাঙ্ক (১৫০ অক্ষরে কাটা)

মডেলের উত্তর, ইউজার ইনপুট, স্টোর করা ডেটা — কোথাও strip চলত না। এই ফেজ সেই সীমানাই রাখে।

## পুরনো regex-এর আসল বাগ (ঠিক করা হয়েছে)

পুরনো regex-এ একটা রেঞ্জ ছিল `\u{24C2}-\u{1F251}` — U+24C2 থেকে U+1F251 পর্যন্ত। এই রেঞ্জের ভেতরে পড়ে CJK Unified Ideographs (U+4E00..U+9FFF) আর Hangul syllables (U+AC00..U+D7A3)। অর্থাৎ পুরনো `stripEmoji()` চাইনিজ/জাপানিজ/কোরিয়ান লেখা মুছে ফেলত — যাচাই করা: পুরনো regex-এ CJK স্ট্রিং আর Hangul স্ট্রিং দুটোই `""` হয়ে যায়। বাংলা নিরাপদ ছিল (U+0980..U+09FF রেঞ্জের বাইরে), কিন্তু CJK নয়।

আরও দুটো ঘাটতি ছিল: keycap combiner U+20E3 ধরা হতো না (`"1"` + VS16 + keycap থেকে শুধু VS16 যেত, combiner ঝুলে থাকত), আর text-presentation emoji (© ® ™ ℹ ‼ ⁉ ↔–↪) ধরা হতো না। উল্টো দিকে `\u{2300}-\u{23FF}` পুরোটা ধরা হতো — যার ভেতরে technical symbol (⌀ ⌃ ⌄) আছে, emoji নয়।

নতুন regex-এ ওই mega-range-এর বদলে শুধু `\u{24C2}` (enclosed-ideograph ব্লক এমনিতেই `\u{1F000}-\u{1FAFF}`-এর ভেতরে), সাথে `\u{20E3}`, tag রেঞ্জ `\u{E0020}-\u{E007F}` (England-এর মতো subdivision flag), আর text-presentation emoji। `\u{2300}-\u{23FF}` পুরোটা ইচ্ছে করে নেওয়া হয়নি — শুধু emoji সদস্যগুলো (⌚ ⌛ ⌨ ⏏ ⏩–⏳ ⏸–⏺) নেওয়া হয়েছে।

## যা বানানো হয়েছে

নতুন মডিউল `modules/emoji-strip/emoji-strip.js` — শুধু `stripEmoji()`:

- Pure, fail-closed: non-string ইনপুটে `""` (কলাররা `.slice()`/`.trim()` চেইন করে, তাই রিটার্ন সবসময় string); replace কখনো ফেল করলে ইনপুট অপরিবর্তিত ফেরত; lone surrogate (উঁচু/নিচু) ছোঁয়া হয় না, throw হয় না (`u`-flag regex lone surrogate-এ throw করে না — যাচাই করা; catch শুধু belt-and-braces)।
- শেষে `.trim()` (পুরনো কোডের মতো — display snippet)।
- Keycap-এ digit বাঁচে (`"1"` + VS16 + keycap → `"1"`): শুধু keycap presentation যায়, digit নয়।
- কোনো env key লাগেনি — pure ফাংশন, কনফিগ নেই।

## কোথায় চলে, কোথায় চলে না

**চলে (২ জায়গা — দুটোই diagnostic টেক্সট, ক্লায়েন্টে যায়):**

1. `modules/agent-call/agent-call.js` — `snippet()` (একটাই funnel — সব `skipped` ডায়াগনস্টিক এখান দিয়ে যায়)। ভাঙা `[CALL:]` মার্কারের snippet থেকে emoji যায়; মডেলের উত্তর অক্ষত থাকে।
2. `modules/mission/mission-router.js` — `verifyCodeClaims()`-এর দুটো answer-quoting issue (`unsupported claim: "..."` আর `model identity leak: "..."`)। real-name leak issue ছোঁয়া হয়নি — ওটা server identifier quote করে, উত্তরের টেক্সট নয়।

**চলে না (ইচ্ছে করে):** মডেলের উত্তর (চ্যাট/মিশন/stream — কোথাও নয়), ইউজার ইনপুট, ফাইল কনটেন্ট (`/api/connect` read_file), memory/SSOT/syllabus, web-search snippet (সার্চের প্রমাণ), টুল আউটপুট, সার্ভার লগ (পুরনো কোডও লগ strip করত না)।

**সৎ নোট:** `verifyCodeClaims`-এর quote আজ word-only — claim regex শুধু শব্দ মেলায় (`"trust me"`, `"it will work"`, `"powered by gpt"`), তাই quote-এ emoji আসতেই পারে না। ওই ওয়্যারিং belt-and-braces (ভবিষ্যতে regex বদলালে quote-ও পরিষ্কার থাকবে)। দেখা যায় এমন আচরণ বদল শুধু agent-call snippet পথে — e2e সেটাই প্রমাণ করে।

## টেস্ট

- Unit `modules/emoji-strip/test-emoji-strip.js`: **২৮/২৮** — plain/empty, single emoji, ZWJ family, skin tone, flag, keycap (digit বাঁচে), subdivision flag, lone surrogate (উঁচু/নিচু), non-string (null/undefined/number/object/array), CJK kept, Hangul kept, Bengali kept, plain arrow kept, technical symbol kept। সব emoji/CJK/Bengali `\u{...}` escape-এ লেখা — literal ZWJ/VS16 ফাইলে থাকলে hidden-chars চেক ধরত, literal Bengali থাকলে no-Bengali-in-code চেক ধরত।
- E2E `tests/test-phase-ab.js`: **২০/২০** (PORT ৫০৫০, ক্যানড প্রোভাইডার) — চ্যাটে ভাঙা `[CALL:]` মার্কারের snippet ঠিক `"[CALL:] do it [/CALL] done"` (emoji নেই), অথচ উত্তরেই 😀 আর 🎉 আছে; মিশনে phase1 উত্তরে 😀 আর ✅ আছে, `codeIssues`-এ emoji নেই, final-এ 😀 আছে, `finalIssues`-এ emoji নেই; verification details-এ emoji নেই।
- **যাচাই করা মোট ২,৩১৮ assert, ০ fail (৪৯টা ফাইল — সব test-*.js; আগের ২,২৭০ + ২৮ + ২০)।** গোনার নিয়ম আগের মতোই — `provider/models/`-এর ৫টা counter-ছাড়া ফাইলের ১৩৬ `assert.` স্ট্যাটিক গোনা (`tools/run-all-tests.sh`)।

লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, চ্যাট অথ ছাড়া ৪০১; temp DATA_DIR মুছে ফেলা হয়েছে)। হিডেন চর ৪৯ (বেসলাইন; ফেজ AB-র ফাইলে ০)। কোডে বাংলা ০। `api.js` বদলায়নি (২,৭৩৯ লাইন — strip দুটো মডিউলের ভেতরে ওয়্যার হয়েছে, api.js-এ নয়)।

## গ্যাপ চেক

#৪৮ → COVERED-NEW; COVERED-NEW ৩৬ → ৩৭, GAP ১৪ → ১৩ (P0: ০, P1: ০, P2: ১৪ → ১৩)। পাজল নোট এখন ৮৫ টুকরো। পুশ হয়নি — পুশের পথ `~/workspace/phase-ab-push-paths.txt`-এ। পরের ধাপ: #৬০ Locks (P2-র পরেরটা)।

## বাকি / UNVERIFIED

- Subdivision-flag ট্যাগ রেঞ্জ unit-এ প্রমাণিত (ফাইল-ভিত্তিক escape-এ); শেল দিয়ে ৫-digit `\u` escape পাঠালে ম্যাঙ্গেল হয় (পরীক্ষার সময় ধরা — `\uE0067` শেলে U+E006 + `"7"` হয়ে যায়) — তাই টেস্টে সবসময় brace escape।
- UDS সিদ্ধান্ত (bind নাকি mcp-config থেকে সরানো) এখনো ভাইয়ার হাতে; ব্রিজের OS-entry প্রশ্ন খোলাই আছে (ডিজাইন ডক §৬)।
