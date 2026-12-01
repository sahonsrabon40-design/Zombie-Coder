# ধাপ ৯ — api.js ডুপ্লিকেট স্ক্যান

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়ে, `tools/scan-api-text.py` দিয়ে শুধু পরিসংখ্যান বের করা। ফাইল কোথাও সেভ করা হয়নি, JS কোড চালানো হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd)

## ১ — সংখ্যা
- লাইন: ১৯,০৫৪ (অডিটে ১৯,০৫৩ — ১ লাইন বেশি, সম্ভবত শেষ newline; নিজে গুনে দেখা)
- বাইট: ৬৭৬,৩০৯
- ফাংশন নাম (regex, top-level ধাঁচ): ৩১১
- ডুপ্লিকেট নাম: ৬টা — কিন্তু সব ডুপ্লিকেট এক রকম নয়, নিচে যাচাই করা আছে
- হিডেন চর: api.js-এ **০টা**
- মার্কার: `multiAgent` ৩ বার, `executeSingleAgent` ৯ বার, `stream` ২০৬ বার, `write_file` ১১ বার, `shutdown` ৫ বার, `require(` ৮৫ বার, `provider` ৮২৪ বার

## ২ — আসল ডুপ্লিকেট (যাচাই করা)
1. `agentFn` — ৪ বার (১০৩৭০, ১৮৫৭৫, ১৮৫৮৮, ১৮৬২১): সবই `executeSingleAgent` wrap করা closure, anti-dote-এ দেওয়ার জন্য। mission-এ শুধু `multiAgent: true` যোগ হয়, বাকি একই। একটা helper বানিয়ে ৪টাকে ১টা করতে হবে।
2. `publicOrigin` — ২ বার (৫৪৮, ১৩১৫৫): একদম একই লাইন — `(DOMAIN_CFG.appUrl || http://localhost:${PORT})` + wsOrigin। একটা helper-এ নিতে হবে।
3. `walk` — ২ বার (১০১৫৮, ১০২০০): পাশাপাশি দুই টুল case-এ (search আর glob) — দুটোই readdirSync, depth > ৮, node_modules/.git বাদ। একটা shared walk helper দরকার।

## ৩ — ভুল ধরা (ডুপ্লিকেট নয়)
- `h` — ৭ বার: `const h = (req && req.headers) || {}` — আলাদা ফাংশনের ভেতরে local variable, একই নাম বারবার। ডুপ্লিকেট নয়, কিন্তু নামটা খারাপ — `headers` লিখলে পড়তে সহজ হতো।
- `content`, `url` — আলাদা scope-এ local const, ডুপ্লিকেট নয়।

## ৪ — multiAgent: অডিটের কথা এখনো ঠিক
- `multiAgent` মাত্র ৩ বার — mission case-এ (১৮৫৯২) `multiAgent: true` দিয়ে `executeSingleAgent`-ই ডাকা হয়। “mission = এক এজেন্ট” — এখনো ঠিক। competition case বলে “Competition routing not yet implemented via unified handler”।

## ৫ — হার্ডকোড URL api.js-এ
- distinct URL ১৩টা। এর মধ্যে: `http://localhost:3000/mcp`, `http://localhost:3000/api/admin/tools`, `http://localhost:3000`, `https://b.zombiecoder.my.id/mcp`, `http://localhost/v1/chat/completions`, `https://lite.duckduckgo.com/lite/?q=`।
- `localhost:3000` — PORT ৫০৫০-এর সাথে মেলে না (ধাপ ২, ৭)। লাইন ৫৪৮-এর কমেন্ট বলে “no port or scheme is written by hand” — কিন্তু ৩০০০ লেখা আছে। এটা অসংগতি, রাখা যাবে না।
- `https://evil.example` — সম্ভবত নেগেটিভ টেস্ট/উদাহরণ, আলাদা করে দেখতে হবে (UNVERIFIED)।

## ৬ — কী করণীয় (একটা করে)
1. `agentFn` → এক helper, params দিয়ে mission/default আলাদা করো
2. `publicOrigin` + wsOrigin → এক helper
3. `walk` → এক shared helper, দুই টুলেই ব্যবহার করো
4. `localhost:3000` URL-গুলো → `lib/env.js` / `provider/defaults.js` থেকে নাও
5. তারপর আবার স্ক্যান চালাও — ডুপ্লিকেট নাম ৬ থেকে কমে কিনা দেখো

## ফাংশন + UX টেস্ট (করতে হবে)
- প্রতিটা helper বদলের পর: ওই টুল/রাউট আগের মতো কাজ করে কিনা
- ব্যবহারকারী: mission চালালে আগের মতো এক এজেন্টই উত্তর দেয় কিনা (আচরণ বদলাবে না — শুধু কোড পরিষ্কার হবে)

## সীমা
- এই স্ক্যান শুধু নামের মিল + লাইন দেখে — scope আর আচরণ হাতে যাচাই করা হয়েছে, উপরের ৩টা ছাড়া বাকি ৩১১টার scope যাচাই হয়নি।
- `tools/find-duplicates.py` দিয়ে modules/ বনাম api.js — এখনো চালানো হয়নি, কারণ ক্লোন নেই। সেটা ধাপ ১০।
