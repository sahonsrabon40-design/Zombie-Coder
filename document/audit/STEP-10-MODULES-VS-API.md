# ধাপ ১০ — মডিউল বনাম api.js: ডুপ্লিকেট কোথায়?

পদ্ধতি: GitHub read-only, `tools/compare-fns.py` — প্রতিটা মডিউলের ফাংশন নাম api.js-এর ৩১১ নামের সাথে মেলানো। ফাইল সেভ হয়নি, কোড চালানো হয়নি।

## ১ — ফল: নামে ডুপ্লিকেট প্রায় নেই
১০টা মডিউল যাচাই করা হয়েছে:
- modules/project-memory.js (২২ নাম), modules/syllabus.js (১০), modules/retention.js (১২), modules/edge-proxy.js (২২), lib/env.js (১৫), lib/model-choice.js (১), provider/index.js (১৬), provider/defaults.js (৪), transport/uds-gateway.js (১০), agent/index.js (৫)
- মোট মিল: **১টা** — `done` (uds-gateway বনাম api.js লাইন ১২৮২২)
- `done` যাচাই: api.js-এ `const done = (value) => {...}` — একটা ফাংশনের ভেতরে local callback; uds-gateway-এর `done` আলাদা scope-এর আলাদা কাজ। **ডুপ্লিকেট নয়**, সাধারণ নামের কাকতাল।

## ২ — api.js মডিউলগুলোকে import করে
api.js-এ `require(` ৮৫ বার, local পাথ ৬২টা — প্রতিটা একবার করে:
- `./modules/project-memory`, `./modules/syllabus`, `./modules/retention` (ধাপ ৪-৬-এর মডিউল), `./provider`, `./provider/defaults`, `./lib/env`, `./lib/model-choice`, `./transport/uds-gateway` (২ বার require)
- অর্থাৎ api.js মডিউলের কাজ নিজে আবার লেখে না — নামে ডুপ্লিকেট নেই, এটা ভালো খবর।

## ৩ — আসল ডুপ্লিকেট ভেতরে, নামে নয়
- ধাপ ৯-এর ৩টা (agentFn ×৪, publicOrigin ×২, walk ×২) — এগুলো api.js-এর ভেতরেই, মডিউলে নয়।
- `node:sqlite` api.js-এ ৩ বার require — DB সরাসরি api.js-এও খোলা হয়, আবার মডিউলেও। একটা DB accessor-এ নামানো যায় কিনা — পাজল নোটে রাখা হলো।
- ৬২টা require-র মধ্যে কোনটা আসলে ব্যবহার হয়, কোনটা মরা import — এই চেকে দেখা হয়নি (UNVERIFIED)।

## ৪ — সীমা
- নামের মিল দেখা হয়েছে, আচরণের মিল দেখা হয়নি — একই কাজ দুই নামে থাকলে ধরা পড়বে না। সেটা ধাপ ১৩-এর কাজ।
- modules/ পুরো তালিকা দেখা হয়নি (directory listing টুল অনুমতি দেয়নি) — আরও মডিউল থাকতে পারে।

## ফাংশন + UX টেস্ট (করতে হবে)
- কোনো নাম বদলালে: ওই মডিউল import করা সব জায়গা আগের মতো কাজ করে কিনা
- ব্যবহারকারী: মেমরি/সিলেবাস/edge আগের মতো কাজ করে কিনা
