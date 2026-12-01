# ফেজ E ধাপ ২ — working-dir ম্যানেজার

**তারিখ:** ২০২৬-১১-৩০
**নিয়ম:** ওয়েব পাতলা থাকবে (PLAN-V2 §৫) — ইন্টারপ্রেটার পাথ বানায় না, delegate-কে দেয়। প্রজেক্ট তৈরি হলে তার নিজের working directory হবে, অন্য প্রজেক্টের ফাইল ছোঁবে না।

## ধাপ ১ যা ঠিক করে গেছে

- `interpret`-এর `project_create` — নাম slug হতে হবে, injected `createProject({name})` ডাকে, delegate `workingDir` না দিলে hard error। ইন্টারপ্রেটার নিজে পাথ বানায় না।
- zombiebd-তে প্রজেক্ট ধারণা নেই (`createProject` ০ হিট) — ম্যানেজারটাই অনুপস্থিত অংশ।

## নতুন (রেফারেন্স কোড, আমাদের রিপো)

- `work/phase-e/working-dir.js` — `createWorkingDirManager({ root, fs })`:
  - **সীমানা, একটাই নিয়ম:** প্রতি প্রজেক্ট একটা আসল ডিরেক্টরি, রুটের নিচে নিজের slot-এ। প্রজেক্ট ডিরেক্টরি কখনো লিংক নয় — ভেতরের দিকে হলেও নয়, কারণ আরেক প্রজেক্টের দিকে লিংক দুই প্রজেক্টকে এক করে দেয়।
  - **createProject({name})** — slug যাচাই, আগে থাকলে hard error (overwrite/reuse নয়), `mkdir -p` দিয়ে বানায়, বানানোর পর realpath দিয়ে যাচাই করে slot-এই আছে কিনা। ফেরত `{ name, projectId, workingDir }` — ধাপ ১-এর চুক্তি অনুযায়ী। `workingDir` লেখা পাথ (lexical), ভেতরে যাচাই হয় physical পাথ দিয়ে।
  - **resolveProject(slug)** — অচেনা slug-এ fail-closed (unknown project), লিংক করা প্রজেক্ট ডিরেক্টরি reject।
  - **resolvePath(slug, rel)** — সীমানার আসল কাজ। ধাপ: (১) slug যাচাই; (২) প্রজেক্ট ডিরেক্টরির physical পাথ slot-এই আছে কিনা; (৩) candidate পাথকে realpath দিয়ে ওপরের দিকে হেঁটে যাওয়া, যতক্ষণ না বিদ্যমান ancestor পাওয়া যায় — realpath লিংক আর `..` physicalভাবে মেটায়, তাই লিংক দিয়ে বাইরে যাওয়া বা লিংক+`..` ধরা পড়ে string match-এ নয়, filesystem-এর সত্যে; (৪) ancestor-এর নিচের অংশ (যা এখনো নেই) lexicalভাবে গুটিয়ে প্রজেক্ট floor-এর ভেতরে আছে কিনা; (৫) শেষে আবার containment চেক। `..` lexicalভাবে গুটানো হয় না — সেটাই ফাঁক হতো (লিংকের পর `..` physicalভাবে অন্য জায়গায় যায়)।
  - **readFile / writeFile(slug, rel, content)** — resolvePath দিয়ে যাওয়া, তারপর seam-এ পড়া/লেখা। লেখায় দুটো বাড়তি গেট: (ক) শেষ অংশ dangling লিংক হলে লেখা নয় — realpath dangling লিংক দেখতে পায় না, আর লেখা দিলে টার্গেট বাইরে তৈরি হতো; lstat দিয়ে ধরা হয়; (খ) এক লেখায় সর্বোচ্চ ১৬ MB — অডিটের সিলেবাস সিলিং (ধাপ ৬) থেকে নেওয়া, নতুন সংখ্যা নয়। লেখার আগে parent ডিরেক্টরি বানানো হয় (যাচাই করা পাথের ভেতরে)।
  - **listProjects()** — রুটের নিচে slug নামের আসল ডিরেক্টরি (সর্টেড); লিংক আর ফাইল গোনা হয় না। **রেজিস্ট্রি ডিস্কই** — আলাদা রেজিস্ট্রি নেই, তাই drift-এর প্রশ্ন নেই; বদলে রুট ম্যানেজারের — ওখানে অন্য জিনিস রাখা যাবে না (নিচে ভুল ধরা দেখো)।
  - **listFiles(slug, rel)** — ডিরেক্টরি না হলে error; **removeProject(slug)** — লিংক করা প্রজেক্ট ডিরেক্টরি মুছতে অস্বীকার, দ্বিতীয়বার মুছলে unknown project।
  - **seam** — injected `fs` অবজেক্ট, ৮ মেথড: mkdir, realpath, lstat, stat, readFile, writeFile, readdir, rm। কোরে কোনো require নেই (static টেস্টে প্রমাণ: `require(`, `fs.`, `fetch(`, `child_process`, `process.env`, URL — সব নেই)। production seam `work/phase-e/node-fs-seam.js` — node:fs/promises-এর পাতলা মোড়ক, নিজের কোনো নীতি নেই।
- `work/phase-e/test-working-dir.js` — **৮২/৮২ PASS**: static সীমানা প্রমাণ + fake in-memory seam (কোর যেকোনো seam-এ চলে) + আসল temp root-এ symlink-escape-এর রিয়েল টেস্ট + UX (আসল web-interpreter-এর createProject delegate হিসেবে ম্যানেজার)।

## Symlink-escape — ফেজ C-তে যা UNVERIFIED ছিল, এখানে যাচাই হয়েছে

ফেজ C-র স্যানিটাইজার path-escape-এ পুরোটা fail করত, কিন্তু symlink দিয়ে escape যাচাই হয়নি। এখানে আসল filesystem-এ প্রমাণ: বাইরের দিকে লিংক (resolve/read/write/list — চারটেই refuse), sibling প্রজেক্টের দিকে লিংক (refuse), লিংক+`..` (refuse — physical `..` ধরার প্রমাণ), dangling লিংক দিয়ে লেখা (refuse, আর বাইরে কিছু তৈরি হয়নি — assert দিয়ে দেখা), প্রজেক্ট ডিরেক্টরি নিজেই লিংক (resolve/remove refuse, list-এ ওঠে না)। প্রজেক্টের ভেতরের লিংক চলে — সেটা দিয়ে লেখা আসল ফাইলে গিয়ে পড়ে (round-trip টেস্ট)।

## ভুল ধরা (এই ধাপে)

- **Fake seam-এ symlink টেস্ট প্রথমে ভুল প্রত্যাশা করেছিল:** লিংকের টার্গেট fake-এ না থাকায় লিংকটা dangling ছিল, আর resolvePath dangling লিংক ধরে না — ধরার কথা writeFile-এর lstat চেকের। টেস্ট ঠিক করা হয়েছে (fake-এ `/outside` সিড করা), কোড নয়। এটাই ডিজাইনের প্রমাণ: resolvePath বিদ্যমান prefix যাচাই করে, dangling লিংক writeFile-এর গেটে ধরা পড়ে।
- **listProjects টেস্টে সেটআপের দূষণ:** deepRoot টেস্ট `root/nested/` বানিয়েছিল, আর `nested` নিজেই valid slug বলে প্রজেক্টের তালিকায় উঠে এসেছিল। কোড ঠিক ছিল — ডিস্কই রেজিস্ট্রি, তাই root-এর নিচের যেকোনো slug-ডিরেক্টরি প্রজেক্ট। টেস্টে deepRoot আলাদা temp ডিরে সরানো হয়েছে, আর নিয়মটা ডকে লেখা হলো: রুট ম্যানেজারের, ওখানে অন্য জিনিস রাখা যাবে না।

## ডিজাইন সিদ্ধান্ত (লেখা থাকল)

- **ম্যানিফেস্ট ফাইল নেই।** working dir-এ কী থাকে: এজেন্টের লেখা working ফাইল (resolvePath/writeFile দিয়ে) আর প্রতি-প্রজেক্ট SSOT/syllabus state — যাদের ফরম্যাট অন্যত্র ঠিক হয়েছে (document/phase-a CONTEXT-BUDGET লেজার; সিলেবাস append-only, ১৬ MB সিলিং)। ম্যানেজার সীমানার মালিক, কনটেন্টের নয়; ভেতরের layout চাপায় না। UDS হেড/ম্যানিফেস্ট প্রশ্ন ফেজ I-এর — সেখানে ম্যানিফেস্ট লাগলে এই ডিরেক্টরিগুলোকে reference করবে, নতুন করে সংজ্ঞা দেবে না।
- **slug নিয়ম দুই জায়গায় আছে** (web-interpreter-এর validateProjectName আর এখানকার validateSlug) — এক লাইনের রেজেক্স, টেস্টে দুই জায়গায় একই কেস। শেয়ার validators মডিউল হলে এক করা হবে (পাজল টুকরো ৩৩)।
- **চেক-তারপর-ব্যবহারের সীমা লুকানো নয়:** যাচাই call-এর সময় হয়; যাচাইয়ের পর কেউ লিংক বসালে সেটা host-লেভেল race — একই ডিজাইনের সীমা সব check-then-use-এই আছে। এক প্রজেক্টে এক লেখক ধরে নেওয়া হয়েছে (পাজল টুকরো ৩৫)।
- **প্রতি-প্রজেক্ট মোট ডিস্ক কোটা নেই** — শুধু এক লেখায় ১৬ MB ক্যাপ। মোট কোটা খোলা প্রশ্ন হিসেবে থাকল।

## খোলা (পরের ধাপে)

- ফেজ I-এর সাথে মিল: গ্লোবাল (read-only, শেয়ার্ড) বনাম working dir (প্রতি প্রজেক্ট, read-write) রুট নিয়ম; UDS হেড/ম্যানিফেস্ট।
- `get_time`/`calculate` মরা নাম — ফেজ C-র খোলা পয়েন্টই, এই ধাপের নয়।
- লাইভ যাচাই হয়নি — লাইভ গেটে (কোলাব এন্ডপয়েন্ট) দেখতে হবে।
