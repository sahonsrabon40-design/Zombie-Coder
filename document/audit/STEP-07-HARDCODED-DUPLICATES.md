# ধাপ ৭ — হার্ডকোড + ডুপ্লিকেট: কোনো হার্ডকোড নয়, কোনো অসংগতি নয়

ভাইয়ার কঠিন নিয়ম: হার্ডকোড করা যাবে না, অসংগতি রাখা যাবে না।
পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি।

## ১ — ভালো উদাহরণ: যেখানে হার্ডকোড নেই
- `lib/model-choice.js`: “Nothing in this file knows a provider or a model name” — caller candidate list দেয়, preferred → env → list[0] → ""। এটাই ঠিক প্যাটার্ন।
- `lib/env.js`: “Defaults live here and nowhere else” — সব পোর্ট/হোস্ট env থেকে, ডিফল্ট এক জায়গায়।
- `provider/defaults.js`: “One source of truth for the built-in provider endpoints” — আগে একই ৪টা URL api.js-এ আর provider/index.js-এ ছিল, আর মিলতো না: api.js Ollama-কে ৫০৫১ ধরতো, ডক বলে ১১৪৩৪, provider/index.js bridge-ই চিনতো না। defaults.js এটা ঠিক করেছে।

## ২ — হার্ডকোড যা এখনো আছে
- `agent/*.js`: প্রতিটা ফাইলে `model:` হার্ডকোড — যেমন security-hero: `nvidia/nemotron-3.5-lightning-30b-a3b`। DB-তে বদলানো যায়, কিন্তু ফাইলের নামটাই ডিফল্ট সত্য। provider ফিল্ড নেই বলে নামটাই একমাত্র পরিচয়।
- `provider/defaults.js` BUILTINS: opencode `https://opencode.ai/zen/v1`, groq, gemini, ollama `http://localhost:11434/v1` — এগুলো “একটাই সত্য” হিসেবে রাখা, কিন্তু এগুলোও হার্ডকোড URL — বদলাতে হলে কোড বদলাতে হয়। নিয়ম: URL বদলালে DB/env থেকে আসতে হবে, কোড থেকে নয়।
- `tools/tools-manifest.js`: `CORE_TOOL_COUNT = 36` — সংখ্যাটা হার্ডকোড, কিন্তু manifest() live গুনে `docs_match` দেয় — তাই সংখ্যাটা ধরা পড়ে।
- `lib/env.js` SIZE বাজেট: ১০MB, ২MB, ৬৪KB — এক টেবিলে, env-এ override করা যায় — এটা ঠিক আছে।

## ৩ — অসংগতি যা এখনো আছে (রাখা যাবে না — তাই তালিকা)
1. OpenCode URL: `.env.example` বলে `https://opencode.ai/inference/openai/v1`, `provider/defaults.js` বলে `https://opencode.ai/zen/v1` — দুটোই “সত্য” দাবি করে। কোনটা ঠিক, লাইভ probe ছাড়া বলা যাবে না (UNVERIFIED)।
2. PORT: `lib/env.js` ৫০৫০, `start.sh` দেখায় ৩০০০ (ধাপ ২) — সত্য একটা, দেখানো আরেকটা।
3. Caddyfile টেমপ্লেট দুইটা: `deploy/Caddyfile.template` আর `deploy/templates/Caddyfile.template` (ধাপ ২)।
4. Edge: `.env.example` বলে EDGE_PROVIDER=auto — Caddy না থাকলে nginx — কিন্তু ডক আর ধাপ ২-এ শুধু Caddy বলা হয়েছে।
5. টুল সংখ্যা: README ১০১, SPEC ১৫৫, manifest বলে ৩৬ documented / ১৩১ live (ধাপ ৬) — README/SPEC এখনো পুরনো।
6. Capability: DB না থাকলে deny, row না থাকলে allow (ধাপ ৩) — দুই নিয়ম উল্টো।
7. `SERVER_TYPE=development` ডিফল্ট (`.env.example`) — production-এও development দিয়ে শুরু হয়।
8. Agent count: zombiebd-তে ৯ persona, adapter-এ ৯ + build = ১০ — একই নামে দুই গণনা।

## ৪ — ঠিক করার নিয়ম (প্রতিটা ফিক্সে)
- একটা মান, একটা জায়গা: URL, পোর্ট, সংখ্যা — সব `lib/env.js` / `provider/defaults.js` / DB — একটায়।
- api.js-এ inline URL/মডেল/পোর্ট থাকলে মুছে import করো — ডুপ্লিকেট বাদ দাও।
- অসংগতি পেলেই তালিকায় লেখো, “পরে দেখবো” বলে রাখবে না।
- `tools/find-duplicates.py` চালাও — ফাংশন নামের ডুপ্লিকেট (ধাপ ১-এর স্ক্রিপ্ট)। api.js পুরোটা (১৯,০৫৩ লাইন) এই চেকে স্ক্যান করা হয়নি — ক্লোন ছাড়া সম্ভব নয় (UNVERIFIED)।

## ফাংশন + UX টেস্ট (করতে হবে)
- OpenCode URL: দুই URL-এই probe চালিয়ে কোনটা কাজ করে, তা দেখো
- প্রতিটা hardcoded মান বদলে দেখো — এক জায়গায় বদলালে সব জায়গায় বদলায় কিনা
