# Zombie-Coder — Runbook

এই রিপোতে একমাত্র জম্বি (Muse) কাজ করে। আর কেউ কাজ করে না।

সোর্স প্রজেক্ট: `azurebluezone/zombiebd` — Mission Barisal
লক্ষ্য: ইউজারের কাছ থেকে ইনপুট নিয়ে মডেল প্রোভাইডারের কাছে রাউটিং করে এক্সিকিউশন চালিয়ে ইউজারকে ফেরত দেওয়া।

## এখন কোথায় আছি (২০২৬-১১-৩০)

- **অডিট শেষ (২০২৬-১১-২৯):** ৭টা বড় অসংগতি। সবচেয়ে জরুরি: সিকিউরিটি P0 — ইন্টারনেটে খুলে দিলে যে কেউ shell চালাতে পারবে। ইন্টারনেটে খুলো না।
- **টপ-টু-বটম ধাপ ১-১৫ শেষ:** বুট, বিল্ড, পোর্ট ৫০৫০, UDS, পার্সোনা, মেমরি, DB, টুল, সিলেবাস, ডুপ্লিকেট।
- **পরিকল্পনা v2/v2.1:** ফেজ A–K + বাংলাদেশ মার্কেট রিসার্চ প্রথম পাস।
- **ফেজ A শেষ:** শেয়ার এথিক্স + ৯ ডোমেইন পার্সোনা + বুটস্ট্র্যাপ সিড (একটাই DB, একটাই সিড, লেগেসি নয়)।
- **ফেজ B শেষ (ধাপ ১-৫):** মডেল কম্পোনেন্ট (fail, list[0] নেই) + ENV থেকে মডেল সিড + প্রোভাইডার মিরর + বুট ওয়্যারিং + মডেল মাস্কিং (alias, সার্ভার-সাইড রেজল্যুশন)।
- **ফেজ C শেষ:** টুল ডিসপ্যাচার (এক সেশনে একটাই `dispatch_tool` স্কিমা) + কিওয়ার্ড টেবিল + শক্ত স্যানিটাইজার। টেস্ট ৫২/৫২।
- **ফেজ D ধাপ ১ শেষ:** মিশন রাউটার (শেয়ার পুল, ট্রিগার-রাউট) + ডিবেট বাজেট (5N+2, সর্বোচ্চ ২২ কল) + সিঙ্গেল ভেরিফিকেশন (line/path/test)। টেস্ট ৪৯/৪৯। HTTP "mission" এখনো এক এজেন্ট (RB-04) — মাইগ্রেশন বাকি।
- **ফেজ D ধাপ ২ শেষ:** মিশন এক্সিকিউটর — একটাই এন্ট্রি `dispatchMessage`, বাজেট চেক প্রথম কলের আগে, আসল খরচ 3N+1। টেস্ট ৩৭/৩৭।
- **ফেজ E শেষ:** ওয়েব ইন্টারপ্রেটার সীমানা + working-dir ম্যানেজার (symlink-escape গেট, আসল fs-এ প্রমাণিত)। টেস্ট ৭৩/৭৩ + ৮২/৮২।
- **ফেজ F শেষ:** স্কিলস — canonical JSON + YAML-frontmatter Markdown পার্সার + on-demand লোড। টেস্ট ৮৫/৮৫।
- **ফেজ G শেষ:** কম্পাইলার — write → compile → report (`.js` = node:vm, `skills/*.md` = ফেজ F validator)। টেস্ট ৮০/৮০।
- **ফেজ H শেষ:** ক্লায়েন্ট ট্রাস্ট — ৫ বাধ্যতামূলক হেডার + leak চেক, ভার্সন চুক্তি, সার্ট-স্ট্যাটাস, হ্যান্ডশেক চেকলিস্ট। টেস্ট ১৩৭/১৩৭।
- **ফেজ I শেষ:** পাথ — দুই রুট এক রেজলভার + UDS ডিরেক্টরি ট্রান্সফার head/manifest (local-এ কনটেন্ট ০ বাইট)। টেস্ট ৯৭/৯৭।
- **ফেজ J শেষ:** প্ল্যানিং — ভাগ ছাড়া কাজ শুরু নয়, গেট ছাড়া ০ এজেন্ট কল। টেস্ট ১২৯/১২৯।
- **ফেজ K শেষ:** বিল্ড — একটা সাবটাস্ক একবারে (লেখো → টেস্ট → যাচাই → পরেরটা), প্রথম ব্যর্থতাতেই থামে; ESM ফাঁক বন্ধ (`node --check` সীম)। টেস্ট ৭৬/৭৬। ফেজ A–K শেষ — এরপর লাইভ গেট, তারপর অ্যাডাপ্টার।
- **নীতি:** লোকাল/ফ্রি বলে কিছু নেই — প্রোভাইডারই প্রোভাইডার, মডেলই মডেল (PLAN-V2 §১০)।
- **বাস্তবায়ন রান চলছে:** `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md` — ধাপের পর ধাপ, আলাদা অনুমতি ছাড়াই; তারপর অ্যাডাপ্টার (মূল সার্ভার ছোঁয়া যাবে না)।
- লাইভ সার্ভার চালানো হয়নি। টুল সংখ্যা ১০১/১৫৫ **UNVERIFIED**। লাইভ যাচাই কোলাবে — ভাইয়া এন্ডপয়েন্ট দিলে।

## কীভাবে ব্যবহার করবে

1. প্রথমে `document/RUNBOOK.md` পড়ো — P0 টেবিল আর অগ্রাধিকার।
2. একটা সমস্যা ঠিক করতে চাইলে তার `runbooks/RB-0X-*.md` ফাইলটা খোলো।
3. প্রতিটা ফাইলে আছে: প্রমাণ, মূল কারণ, ঠিক করার ধাপ, ফাংশন টেস্ট, UX টেস্ট।
4. ঠিক হয়েছে বলার আগে দুটো টেস্টই পাস করতে হবে — শুধু ফাংশন পাস করলেই হবে না।
5. বাস্তবায়নের ক্রম আর নিয়ম: `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md`।

## টেস্ট চালানো

```sh
node phase-b/test-boot-wiring.js
node phase-b/test-models-seed.js
node phase-b/test-provider-mirror.js
node phase-b/test-model-registry.js
node phase-c/test-tool-dispatcher.js
node phase-d/test-mission-router.js
node phase-d/test-mission-executor.js
node phase-e/test-web-interpreter.js
node phase-e/test-working-dir.js
node phase-f/test-skills.js
node phase-g/test-compiler.js
node phase-h/test-client-trust.js
node phase-i/test-paths.js
node phase-j/test-planning.js
node phase-k/test-build.js
```

সবগুলো Node built-ins দিয়ে চলে (Node 24)। কোনো ডেমো কোড নেই, কোডে বাংলা নেই, হিডেন চর ০টা (`tools/check-hidden-chars.py`)।

## ফাইল

- `document/RUNBOOK.md` — সূচি, P0 এক নজরে, কীভাবে টেস্ট করবে
- `document/TEST-PLAN.md` — সুনির্দিষ্ট টেস্ট পরিকল্পনা: ফাংশন + UX
- `document/STATUS.md` — কী হয়েছে, কী বাকি
- `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md` — বাস্তবায়ন রানের চেকলিস্ট আর নিয়ম
- `document/PLAN-V2-ARCHITECTURE.md` — পরিকল্পনা v2/v2.1, ফেজ A–K, নীতি §১০
- `document/PUZZLE-NOTES.md` — এক ফাংশন, সব জায়গায় (৫৮ টুকরো)
- `document/phase-a/` … `document/phase-k/` — প্রতি ফেজের ডকুমেন্ট (PHASE-X-*.md)
- `document/audit/` — ধাপ ১–১৫ (top-to-bottom অডিট) + অডিট চেকলিস্ট
- `document/checklists/` — সব চেকলিস্ট (বাস্তবায়ন রান, অ্যাডাপ্টার, মূল চেকলিস্ট)
- `phase-a/` — এথিক্স মডিউল, পার্সোনা JSON, বুটস্ট্র্যাপ সিড, DB স্কিমা, কনটেক্সট বাজেট
- `phase-b/` — মডেল রেজিস্ট্রি, মডেল সিড, প্রোভাইডার মিরর, বুট ওয়্যারিং + টেস্ট
- `phase-c/` — টুল ডিসপ্যাচার, স্যানিটাইজার, কিওয়ার্ড টেবিল + টেস্ট
- `phase-d/` — মিশন রাউটার, ডিবেট বাজেট, সিঙ্গেল ভেরিফিকেশন + টেস্ট
- `phase-e/` — ওয়েব ইন্টারপ্রেটার সীমানা (classify → route → delegate) + working-dir ম্যানেজার (প্রতি প্রজেক্ট এক ডিরেক্টরি, symlink-escape গেট) + টেস্ট
- `phase-f/` — স্কিলস: canonical JSON + YAML-frontmatter Markdown পার্সার + on-demand লোড (working-dir ম্যানেজারের সীমানা দিয়ে) + টেস্ট
- `phase-g/` — কম্পাইলার: write → compile → report (`.js` = node:vm সিনট্যাক্স, `skills/*.md` = ফেজ F validator, বাকি "unsupported" ফেল) + টেস্ট
- `phase-h/` — ক্লায়েন্ট ট্রাস্ট: ৫ বাধ্যতামূলক হেডার + leak চেক, ভার্সন চুক্তি, ACME সার্ট-স্ট্যাটাস চেক, হ্যান্ডশেক চেকলিস্ট (injected probe) + node:https probe সীম + টেস্ট
- `phase-i/` — পাথ: দুই রুট এক রেজলভার (গ্লোবাল read-only + working dir) + UDS ডিরেক্টরি ট্রান্সফার head/manifest (local-এ কনটেন্ট ০ বাইট) + টেস্ট
- `phase-j/` — প্ল্যানিং: ভাগ ছাড়া কাজ শুরু নয় — derive/explicit প্ল্যান, fail-closed validation, topo ক্রম, planGate/assertPlanned/guardedExecute (গেট ছাড়া ০ এজেন্ট কল) + টেস্ট
- `phase-k/` — বিল্ড: একটা সাবটাস্ক একবারে (লেখো → টেস্ট → যাচাই → পরেরটা), প্রথম ব্যর্থতাতেই থামে; ESM সিনট্যাক্স সীম (`node --check`, temp .mjs/.js) + টেস্ট
- `tools/` — স্ক্যান স্ক্রিপ্ট (টেক্সট-শুধু, কোড চালায় না)
- `runbooks/RB-01-api-monolith.md` — api.js ১৯,০৫৩ লাইন
- `runbooks/RB-02-provider-binding.md` — এজেন্ট বাইন্ডিং অদৃশ্য
- `runbooks/RB-03-tool-count.md` — টুল সংখ্যা ৩৬ / ১০১ / ১৫৫
- `runbooks/RB-04-mission-multiagent.md` — mission নামে এক এজেন্ট
- `runbooks/RB-05-tests.md` — টেস্ট রানার নেই
- `runbooks/RB-06-security-p0.md` — সিকিউরিটি P0
- `runbooks/RB-07-streaming-writefile.md` — স্ট্রিমিং fallback নেই, write_file যাচাই নেই

## নিয়ম

- সত্য পক্ষপাত ছাড়া বলতে হবে। না জানলে UNVERIFIED লিখতে হবে।
- ভুল করা অপরাধ না, মিথ্যা বলা অন্যায়। যা করেছি, ডকুমেন্টে সেটাই লিখব — ভুল হলে ভুলই লিখব।
- কারো হক নষ্ট করা যাবে না। শুধু সৎ, বৈধ কাজে ব্যবহার।
- কোডে বাংলা নয়, ডেমো নয়, হিডেন ওয়াটারমার্ক নয়, ক্লিন স্ট্রাকচার।
- zombiebd/adapter-এর নিজের কোড ক্লোন/চালানো/পুশ করা যাবে না — আলাদা স্পষ্ট অনুমতি ছাড়া।
