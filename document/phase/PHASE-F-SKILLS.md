# ফেজ F — স্কিলস: canonical JSON + frontmatter parser + on-demand লোড

## পাওয়া গেছে (GitHub read-only নয় — পরিকল্পনা + আগের ধাপ থেকে)

- PLAN-V2 §১০: স্কিলের সত্য একটাই — canonical JSON (নাম, ট্রিগার, ধাপ, টুল, সীমা)। তার উপর অ্যাডাপ্টার: YAML-frontmatter Markdown পড়ে JSON বানায়, JSON সরাসরি পড়ে। স্কিল লোড হবে on-demand — ট্রিগার মিললে, সব স্কিল একসাথে নয়।
- ভাইয়ার শব্দ ছিল "EML" — পরিকল্পনায় লেখা ব্যাখ্যা: YAML frontmatter সহ Markdown (Claude Code-এর SKILL.md, Cursor-এর .mdc)। **এই ব্যাখ্যা ভাইয়ার সাথে আবার যাচাই করা হয়নি** — এই ধাপে সেটা সিদ্ধান্ত হিসেবে নেওয়া হয়েছে, সত্য হিসেবে নয়। ভাইয়া অন্য ফরম্যাট বুঝিয়ে থাকলে parser-এর frontmatter অংশ বদলাতে হবে, canonical ফর্ম বদলাবে না।
- ফেজ E ধাপ ২-র ম্যানেজার: স্কিল ফাইল থাকে প্রজেক্টের working dir-এ (`skills/<name>.md`), সীমানা ম্যানেজারের — এই ধাপে পাথ-চেক নতুন করে লেখা হয়নি।
- zombiebd-তে স্কিল কীভাবে থাকে, সেটা এই ধাপে আবার পড়া হয়নি — পরিকল্পনার দাবি (সিলেবাস = ডায়েরি, SSOT = খাতা) থেকেই কাজ হয়েছে; স্কিল ফাইলের আসল ফরম্যাট লাইভ যাচাই গেটের বিষয়।

## নতুন: `modules/skills/skills.js`

- `parseFrontmatter(text)` — হাতে লেখা YAML-subset পার্সার, কোনো ডিপেন্ডেন্সি নেই। পারে: `key: scalar` (plain / single-quoted / double-quoted), `key: [a, b]` flow list, `key:` + `- item` block list (০ বা ২ স্পেস indent), full-line কমেন্ট, plain scalar-এ trailing ` #` কমেন্ট। পারে না (ইচ্ছে করে) — nested map, tab, anchor/alias, tag: সব hard error। ডুপ্লিকেট key, চাবি ছাড়া list item, scalar-ও-না list-ও-না এমন key — সব hard error। অচেনা key-ও error — `descripton` টাইপো চুপচাপ হারাবে না।
- `parseSkillText(text, fileName)` — ফাইল `---` দিয়ে শুরু হতেই হবে, বন্ধ `---` থাকতেই হবে; frontmatter ছাড়া ফাইল স্কিল নয়, body-only পড়া হয় না। body-ই `instructions`। `tools` হলো `toolsAllowed`-এর alias; দুটো একসাথে দিলে error।
- `validateSkill(skill)` — canonical ফর্ম, fail-closed। আবশ্যিক: `name` (slug, ফাইলের নামের সাথে মিলতেই হবে), `description` (খালি নয়), `version` (`x.y.z`), `instructions` (খালি নয়)। ঐচ্ছিক তালিকা (`triggers`, `steps`, `toolsAllowed`, `inputs`, `outputs`, `limits`) না থাকলে `[]` — এটা সংজ্ঞায়িত normalization, আবশ্যিক ডেটার অনুমান নয়। থাকলে array of non-empty string হতেই হবে। অচেনা ফিল্ড error।
- `createSkillLoader({ workingDir })` — ম্যানেজারের `readFile`/`listFiles` ছাড়া আর কিছু ডাকে না। `loadSkill(project, name)` একটাই স্কিল পড়ে, canonical ফর্ম দেয়। `listSkills(project)` শুধু নাম দেয় (sorted), ফাইল parse করে না; `skills/` ডিরেক্টরি না থাকলে `[]`, আসল ব্যর্থতা propagate করে। কোরে কোনো `require` নেই — static টেস্টে প্রমাণ।
- সীমা (নিজের সিদ্ধান্ত, লুকানো নয়): স্কিল ফাইল সর্বোচ্চ ১ MB, description ২০০০ অক্ষর, instructions ২৫৬ KB, প্রতি তালিকায় ২০০ আইটেম, আইটেম ৫০০ অক্ষর।

## সিদ্ধান্ত (লেখা থাকল)

- ডিস্কই উৎস — কোনো স্কিল রেজিস্ট্রি/DB নেই। ফাইলে বদলালে পরের লোডেই নতুনটা আসে, পুরনো ক্যাশ নেই।
- ট্রিগার ম্যাচিং লোডারের কাজ নয় — কলার (রাউটার/ইন্টারপ্রেটার) নাম ধরে ডাকে। লোডার কখনো সব স্কিল স্ক্যান করে একটা বেছে নেয় না।
- শেয়ার/গ্লোবাল স্কিল এই ধাপে নেই — গ্লোবাল রুট ফেজ I-এর (পাথ) বিষয়।
- নামের নিয়ম: প্রজেক্ট নাম ম্যানেজারের মতো normalize হয় (trim + lowercase), কিন্তু স্কিল নাম exact — ফাইলের নামই পরিচয়, uppercase reject হয়।

## ভুল ধরা

- টেস্টে `interp.PROJECT_NAME_RE` ধরতে গিয়ে ধরা পড়ল — web-interpreter ওই রেজেক্স export-ই করে না। slug-sync টেস্ট আচরণ দিয়ে লেখা হয়েছে (একই ইনপুটে দুই মডিউল একই সিদ্ধান্ত নেয় কিনা), রেজেক্সের source মেলানো শুধু working-dir-এর সাথে।
- টেস্টে `version: 2`-কে frontmatter error ভেবেছিলাম — ভুল: পার্সার সংখ্যা হিসেবে parse করে, reject করে validation। টেস্ট ঠিক করা হয়েছে, কোড নয়।
- টেস্টে WorkingDirError-এর `code` চেক করতে `assert.rejects(..., /ZC_WORKING_DIR/)` লিখেছিলাম — রেজেক্স মেসেজের সাথে মেলে, code-এর সাথে নয়। predicate দিয়ে ঠিক করা হয়েছে।
- আগের ধাপের দাবি যাচাই করতে গিয়ে ধরা পড়ল: ফেজ A ধাপ ২-র "Node টেস্ট ৯/৯ PASS"-এর কোনো টেস্ট ফাইল রিপোতে নেই — দাবিটা আর চালিয়ে যাচাই করা যায় না। এই ধাপের কাজ নয় বলে ফাইল বানানো হয়নি; খোলা আইটেম হিসেবে লেখা থাকল (পাজল টুকরো ৩৮)।

## টেস্ট — ৮৫/৮৫ PASS

- Static: কোরে require নেই, fs মডিউল নেই।
- পার্সার: scalar/quote/escape/কমেন্ট/সংখ্যা, flow list, block list (মিশ্র indent), CRLF, BOM, ডুপ্লিকেট key, অচেনা key, nested map, tab, চাবি ছাড়া item, খালি item।
- ভ্যালিডেশন: minimal ফর্ম, অচেনা ফিল্ড, uppercase নাম, লম্বা নাম, খালি description/instructions, খারাপ version, খারাপ list item।
- লোডার (fake ম্যানেজার): লোড, অনুপস্থিত ফাইল, ভাঙা ফাইল, নামের অমিল, তালিকা (sorted, .txt/খারাপ নাম বাদ), খালি ডিরেক্টরি, আসল ব্যর্থতা propagate।
- লোডার (আসল ম্যানেজার, temp root): ম্যানেজার দিয়ে লেখা স্কিল লোড হয়; `skills/`-কে বাইরের ডিরেক্টরির symlink বানালে লোড refuse হয় — সীমানা ম্যানেজারের, প্রমাণিত; ১ MB-র বেশি ফাইল refuse।
- UX: ইন্টারপ্রেটারের `project_create` → ম্যানেজার → লোডার — নতুন প্রজেক্টে লেখা স্কিল on-demand লোড হয়, তালিকায় শুধু নিজের স্কিল।
- আগের স্যুট আবার PASS: E1 ৭৩/৭৩, E2 ৮২/৮২, D1 ৪৯/৪৯, D2 ৩৭/৩৭, C ৫২/৫২, B-র ৫ স্যুট সব PASS। ফেজ A-র টেস্ট ফাইল নেই (উপরে দেখো) — পুনঃযাচাই হয়নি।
- কোডে বাংলা ০ (Python regex), হিডেন চর স্থির ২৪ (চেকারের নিজের টেবিল), স্ক্যান ১০২ ফাইল।

## খোলা আইটেম

- "EML" ব্যাখ্যা (YAML frontmatter Markdown) ভাইয়ার সাথে যাচাই বাকি — ভুল হলে parser-এর frontmatter অংশ বদলাবে।
- `listSkills`-এ ENOENT শনাক্ত করা হয় error মেসেজের লেখা দিয়ে — ম্যানেজারের কোনো `exists()` নেই, typed error নেই (পাজল টুকরো ৩৭)।
- লেখার পথ নেই — canonical JSON থেকে `.md` ফিরিয়ে লেখা (write-back অ্যাডাপ্টার) বানানো হয়নি; PLAN-V2-তে অ্যাডাপ্টার হিসেবে উল্লেখ আছে।
- `toolsAllowed`-এর নামগুলো ক্যাটালগের সাথে মেলানো হয় না — ক্যাটালগ-চেক কলারের কাজ, লোডারের নয়।
- ফেজ A-র ৯/৯ টেস্ট ফাইল অনুপস্থিত (পাজল টুকরো ৩৮)।
- slug নিয়ম এখন তিন জায়গায় (টুকরো ৩৬) — শেয়ার validators মডিউল এখন তিন দিক থেকে দাবি করছে।
- ডক drift: পুশের সময় CHECKLIST-এর ফেজ F লাইনে কমিটের জায়গায় "(পুশের পর বসবে)" লেখা ছিল; কমিট (096c1898) পরে স্থানীয় ফাইলে বসানো হয়েছে — রিমোটের কপিতে এখনো placeholder লেখা আছে, পরের পুশে (ফেজ G) ঠিক হয়ে যাবে।
