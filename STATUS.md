# Status

- 2026-11-29: অডিট শেষ। ৭টা বড় অসংগতি চিহ্নিত।
- 2026-11-29: রানবুক তৈরি, Zombie-Coder রিমোটে পুশ করা হয়েছে।
- 2026-11-30: CHECKLIST.md + tools/find-duplicates.py তৈরি, টেস্ট করা হয়েছে (সিনথেটিক নমুনায়)।
- কোনো কোড ফিক্স এখনো করা হয়নি — এই রিপোতে শুধু রানবুক আর ডকুমেন্ট।
- P0 সিকিউরিটি (RB-06) এখনো খোলা — ইন্টারনেটে খুলবে না।
- ক্লোন পুশ বাকি: /tmp/zombiebd এখন নেই (ephemeral)। পুরো ক্লোন আবার এনে পুশ করতে সিস্টেমের ঝুঁকি-সতর্কতা অনুযায়ী ভাইয়ার স্পষ্ট অনুমতি লাগবে।
- 2026-11-30: adapter চেক শেষ — CHECKLIST-ADAPTER.md। P0: কনটেক্সট বাজেট তিনটে, একটা সত্য নেই (৬৪০০ অক্ষর / ৩২০০০ বাইট / ৪MB focus)। ক্লোন নয়, GitHub read-only দিয়ে পড়া।
- 2026-11-30: টপ-টু-বটম চেকলিস্ট — CHECKLIST-ZOMBIEBD-TOP-TO-BOTTOM.md + tools/check-hidden-chars.py। নিজের ১৪টা ফাইলে হিডেন চর ০টা। মাঝখান দিয়ে কিছু নয়, ধাপে ধাপে।
- 2026-11-30: ধাপ ১ শেষ — STEP-01-REAL-FLOW.md। zero-width-guard নিজের রিপোতেই আছে, তবে .zombiecoder/docs/data বাদ, homoglyph নেই। বুট: start.sh → start.js → build → dist/api.js, প্রতিবার rebuild, manifest না থাকলে fail। PORT ৩০০০/৫০৫০ অমিল এখনো UNVERIFIED।
- 2026-11-30: ধাপ ২ শেষ — STEP-02-BUILD-NETWORK.md। PORT-এর সত্য ৫০৫০ (lib/env.js), start.sh-এর ৩০০০ শুধু দেখানো ফলব্যাক। Caddy ৮০/৪৪৩, tls internal, admin edge-এ ৪০৪। UDS এক সকেটে MCP + OpenAI, প্রথম বাইটে প্রোটোকল ঠিক হয়। টেমপ্লেট দুইটা — ডুপ্লিকেট। UDS overhead মাপা হয়নি।
- 2026-11-30: ধাপ ৩-৬ একসাথে শেষ — STEP-03/04/05/06। persona-তে provider নেই, security-hero-র কমেন্ট আর মডেল মেলে না, capability unknown ⇒ allow। মেমরি SQLite-তে, WAL, retention ১৪ দিন/৫০MB। DB-তে JSON array — ১NF ভাঙে, ইচ্ছে করেই। টুল: ৩৬ documented, ১৩১ live — ১০১/১৫৫ পুরনো। সিলেবাস একটাই, append-only, duplicate-safe, ১৬MB পর্যন্ত।
- 2026-11-30: ধাপ ৭-৮ শেষ — STEP-07/08। কঠিন নিয়ম: হার্ডকোড নয়, অসংগতি নয়। OpenCode URL দুইটা (.env.example inference/openai/v1 বনাম defaults.js zen/v1), PORT/টেমপ্লেট/edge অসংগতি তালিকায়। P0 এখনো খোলা — ইন্টারনেটে খুলবে না।
- 2026-11-30: ধাপ ৯ শেষ — STEP-09-API-DUPLICATES.md। api.js ১৯,০৫৪ লাইন, ৩১১ ফাংশন নাম, আসল ডুপ্লিকেট ৩টা: agentFn ৪ বার, publicOrigin ২ বার, walk ২ বার। h/content/url ডুপ্লিকেট নয়। localhost:3000 হার্ডকোড আছে, হিডেন চর ০টা। ফাইল সেভ না করে, কোড না চালিয়ে স্ক্যান করা।
- 2026-11-30: সংশোধন (ধাপ ১১): :3000 live কোডে নেই, ৭ বারই কমেন্ট/উদাহরণে — তবু ডক-অসংগতি, ঠিক করতে হবে।
- 2026-11-30: ধাপ ১০-১২ শেষ — STEP-10/11/12 + PUZZLE-NOTES.md। মডিউল বনাম api.js নামে মিল ১টা (done — ভুল ধরা, ডুপ্লিকেট নয়)। api.js ৬২টা মডিউল import করে। পোর্ট: env-ই একমাত্র, লঙ্ঘন start.sh-এর ৩০০০ আর কমেন্টে ৩০০০। মডেল: chooseUsableModel-এর list[0] চুপচাপ ফলব্যাক — নিয়ম ভাঙে, ENV-এ না থাকলে ব্যর্থ হতে হবে। নতুন নিয়ম: পোর্ট env-ই একমাত্র; DB → এজেন্ট ফাইল / ENV → ব্যর্থ; ডুপ্লিকেট সরাতেই হবে; পাজল নোট চালু।
- 2026-11-30: ধাপ ১৩-১৫ শেষ — STEP-13/14/15। আচরণের ডুপ্লিকেট: admin গার্ড ×১৮, খালি catch ×৪৩, jsonResponse ×৯২, log ×১৮৮। মরা import সন্দেহ ৪টা (estimateTokens, expandEnv, getAgentById, listAgentIds) — হাতে যাচাই বাকি। MCP রিটার্ন ×৬৯, isError মাত্র ×২। DB: MODELS_DB.prepare ×৮৩ — এক accessor দরকার। পাজল নোট এখন ১৪ টুকরো।

## UNVERIFIED

- টুল সংখ্যা ১০১ / ১৫৫ — লাইভে গোনা হয়নি।
- লাইভ সার্ভার আচরণ — চালানো হয়নি।
