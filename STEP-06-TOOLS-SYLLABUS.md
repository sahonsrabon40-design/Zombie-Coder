# ধাপ ৬ — টুল + সিলেবাস/SSOT

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি। লাইভ টুল সংখ্যা গোনা হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd)

## ১ — টুল সংখ্যা: এবার সত্যিটা পরিষ্কার
- অডিটে ছিল ৩৬ / ১০১ / ১৫৫ — তিন সংখ্যা। `tools/tools-manifest.js` এখন ব্যাখ্যা দেয়:
  - ২৬ core — api.js-এ বানানো (files, shell, agents, db, web)
  - ১০ external shipped — ocr, screen-recorder, tts — মিলে ৩৬ (ডকুমেন্টের সংখ্যা)
  - ৯৫ pluggable — operator-এর যোগ করা third-party MCP (public-api, facebook-ads, combined) — ঐচ্ছিক
  - লাইভ registry বলেছিল ১৩১ — ৩৬ + ৯৫ = ১৩১। অর্থাৎ ১০১ আর ১৫৫ পুরনো সংখ্যা, এখনকার সত্য ৩৬ (documented) আর ১৩১ (live)।
- `CORE_TOOL_COUNT = 36` — ডকুমেন্ট এটাই বলে।
- `classify()`: নামে `__` না থাকলে core, থাকলে server prefix দেখে shipped/pluggable — অচেনা server-কে pluggable ধরে, core নয়।
- `manifest()`: documented_contract, expected_documented, docs_match, core/shipped/pluggable আলাদা করে দেয় — `/api/tools/manifest` admin panel-এ দেখায়।
- অমিল: pluggable server reachable না থাকলে tools/list থেকে চুপচাপ হারিয়ে যায় — “ভাঙা core” মনে হতে পারে, যদিও ডক বলে হারানো স্বাভাবিক।

## ২ — টুল কীভাবে তৈরি হয়
- `provider/tools.js` + `tools/tools-manifest.js` — capability DB থেকে আসে (ধাপ ৩)।
- টুল unauthenticated — P0 (অডিট) — এখনো ঠিক হয়নি, এই ধাপে শুধু গোনা হয়েছে।

## ৩ — সিলেবাস: একটাই, append-only, duplicate-safe
- `modules/syllabus.js` — একমাত্র implementation।
- একটাই syllabus: `.zombiecoder/syllabus.md` — OpenCode plugin-ও একই ফাইলে onboarding লেখে। পুরনো কপি `.zombiecoder/agents/syllabus.md` প্রথম connect-এ migrate হয়, তারপর আর লেখা হয় না।
- Append duplicate-safe: ১) একই entry key marker থাকলে skip, ২) excerpt আগেই থাকলে skip, ৩) fingerprint বদলে গেলে skip, ৪) নাহলে atomic append (tmp ফাইল + rename)।
- Entry-তে থাকে: user input, validated intent, আগের conversation-এর bounded excerpt (শেষ ৬ turn, প্রতিটা ২৪০ অক্ষর, মোট ৬০০)।
- `SYLLABUS_MAX_BYTES = 16 MB` — ফাইল ৫ MB ছাড়িয়ে যেতে পারে, পড়া যায় ১৬ MB পর্যন্ত — কিন্তু context pack-এ শুধু tail যায়। পুরনো lesson হারায় না, তবে prompt-এ আসে না।

## ৪ — SSOT
- SSOT ফাইল `.zombiecoder/SSOT.md` — কে লেখে, কখন লেখে, তা এই চেকে পুরো পড়া হয়নি (UNVERIFIED — `modules/`-এ SSOT লেখার কোড খুঁজতে হবে)।
- adapter-এর সাথে মিল: adapter-এও SSOT + syllabus + memory — একই ধারণা, দুই রিপোতে দুই implementation।

## ফাংশন + UX টেস্ট (করতে হবে)
- টুল: `/api/tools/manifest` — docs_match true কিনা, pluggable server বন্ধ করলে সংখ্যা কী হয়
- সিলেবাস: একই entry দুইবার দিলে ডুপ্লিকেট হয় কিনা, fingerprint বদলালে কী হয়
- ব্যবহারকারী: টুল হারিয়ে গেলে কী দেখে — “টুল নেই” বলে, নাকি চুপ থাকে

## পরের ধাপ
ধাপ ৭ — ডুপ্লিকেট টপ-টু-বটম: `tools/find-duplicates.py` চালিয়ে api.js বনাম modules।
