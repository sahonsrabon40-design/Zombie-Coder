# ফেজ AN — GET /api/admin/ssot-status (#১২৪)

- তারিখ: ২০২৬-১২-০৯
- অবস্থা: শেষ, পুশ হয়নি
- গ্যাপ: #১২৪ `GET /api/admin/ssot-status` → COVERED-NEW (COVERED-NEW ৪৮ → ৪৯, GAP ১ → ০, DROPPED ১; যোগফল ৪৯+৩৭+২৭+১৮+০+১ = ১৩২) — **এটাই শেষ গ্যাপ; আর কোনো GAP বাকি নেই**
- টেস্ট: ইউনিট ৪১/৪১ নতুন (`modules/ssot-status/test-ssot-status.js`) + e2e ৬৪/৬৪ (`tests/test-phase-an.js`); ফুল স্যুট ৩,২০০ assert, ০ fail (৬৭টা ফাইল)
- লাইভ বুট: `LIVE_BOOT_AN_OK`
- লগ: `~/workspace/your_files/phase-an-test-log.txt` (পুরো স্যুট — SUM ৩,০৬৪ + ১৩৬ static = ৩,২০০, ০ fail) + `~/workspace/your_files/phase-an-boot-log.txt` (`LIVE_BOOT_AN_OK`)
- হিডেন চর ৪৯ (বেসলাইন; ফেজ AN-র ফাইলে ০); কোডে বাংলা ০
- `api.js` ৩,৩৮৯ → ৩,৪৫২ লাইন

## পুরনো রুট আসলে কী করত

পুরনো কোডে `GET /api/admin/ssot-status` ছিল
(`zombiebd-copy/api.js:16513` — \"Check SSOT auto-generation
status\")। admin-গেট ছিল (`adminRouteAuthorized` — না হলে ৪০১)।
একটাই গ্লোবাল SSOT দেখত (`.zombie/SSOT.md`, cwd থেকে)। ফেরত
দিত:

- `ssot` — `{exists, path, size, modified, lines, hasProjectName,
  hasStructure}`
- `autoGenerate: true`
- `scanDir: path.resolve(".")`

দুটো সমস্যা ছিল। প্রথম, `path` আর `scanDir` — **দুটো absolute
পাথ** রেসপন্সে বেরিয়ে যেত (M4 লিক নিয়মে নিষিদ্ধ)। দ্বিতীয়,
`autoGenerate: true` ছিল দাবি, প্রমাণ নয় — ফাইল থাকলেই ধরে
নেওয়া হতো auto-generation চলে। গ্যাপ row-র ভাষায়: \"SSOT
স্ট্যাটাস এন্ডপয়েন্ট নেই (SSOT ফাইল লজিক আছে, স্ট্যাটাস চেক
নেই)\" — ফাইল পড়ার লজিক (`readSSOT`) ছিল, কিন্তু তার অবস্থা
জানার কোনো রুট ছিল না।

## কী বানানো হয়েছে

**নতুন মডিউল `modules/ssot-status/ssot-status.js` — স্ট্যাটাস
বর্ণনা, SSOT লজিকের ডুপ্লিকেট নয়:** মডিউল SSOT পড়ে না, তৈরি
করে না, স্ক্যান করে না — শুধু যা আছে তার অবস্থা বর্ণনা করে।
দুটো ফাংশন:

- `describeProjectSsot(projectDir, slug)` — এক প্রজেক্টের SSOT
  ফাইল: `exists/size/modified/lines/chars/hash/
  has_project_name/has_structure/truncated`। পুরনো ফিল্ডের অর্থ
  হুবহু (has_project_name: `Project:` বা `#` আছে; has_structure:
  `structure`/`Structure` আছে), সাথে দুটো যোগ: `hash` — `GET
  /api/ssot`-এর fingerprint-এর একই short hash (এক উৎস, দুই রুট
  একমত — e2e-তে হুবহু মেলানো হয়েছে), আর `chars`। প্রজেক্টের
  নাম slug দিয়ে, পাথ দিয়ে নয় — fingerprint-এর absolute `dir`
  কখনো বেরোয় না। ফাইল না থাকলে `exists: false`, `size/
  modified/lines: null`, `hash: "missing"` — বানানো সংখ্যা নয়।
  পড়া `readTextCached` দিয়ে (bounded, cached — `/api/ssot`-এর
  একই রিডার), hash `workspaceFingerprint` থেকে — SSOT লজিকের
  নতুন কপি কোথাও নেই।
- `describeSsotGateway(opts)` — গেটওয়ে-স্তরের অবস্থা: `auto_ssot`
  (`status: "partial"`, `auto_generate: false`, `missing:
  ["scanProject", "buildTree", "generateSSOT", "refreshSSOT"]`,
  `present: ["readSSOT"]`), `context_pack` (layer 1, `budget_chars`
  — লাইভ `context_budget_ssot` runtime মান, ডিফল্ট ২৫০০ —
  `SSOT_BUDGET` context-pack থেকেই নেওয়া, নিজের কপি নয়),
  `file` (`{dir: ".zombie", name: "SSOT.md"}` — relative নাম
  শুধু, absolute পাথ নয়)।

**সত্যটা:** auto-SSOT (#২৮) এখনো PARTIAL — চার ফাংশন
(`scanProject`/`buildTree`/`generateSSOT`/`refreshSSOT`) গেটওয়েতে
কোথাও নেই (grep দিয়ে যাচাই করা)। তাই রুট `autoGenerate: true`
বলতে পারে না — বলে `partial` আর অনুপস্থিত চারটার নাম। যা আছে
তা-ও বলে: পড়ার দিক (`readSSOT`, context-pack layer 1) আর তার
বাজেট। স্ট্যাটাস রুট কাজ ভান করার জায়গা নয় — যা নেই, তা নেই
বলাই এর কাজ।

**thin `api.js` রুট — `GET /api/admin/ssot-status` (admin-only):**
`GET /api/config/mcp`-এর পরে। `requireAdmin()` (চাবি ছাড়া ৪০১,
non-admin ৪০৩ `admin-role-required`) — পুরনো রুটও admin-গেট
ছিল, আর কোন প্রজেক্টের truth ফাইল আছে সেটা অপারেটর-স্টেট,
`/api/config/mcp` আর `/api/transports`-এর একই শ্রেণি। `?project=
<slug>` দিলে সেই প্রজেক্টের স্ট্যাটাস (অচেনা slug ৪০৪
`project-not-found` — ঠিক `/api/ssot`-এর মতো); না দিলে শুধু
গেটওয়ে-স্তর (`project: null`, `ssot: null`)। context-pack বুটে
না থাকলে ৫০৩ (`context-pack-unavailable`) — বানানো স্ট্যাটাস
নয়। উত্তর `{ok, generated_at, project, ssot, auto_ssot,
context_pack, file, read_only}` — SSOT-র কনটেন্ট কখনো ফেরে না,
শুধু তার অবস্থা। `GET /`-এ রুট তালিকাভুক্ত। নতুন SSOT key নেই
(`context_budget_ssot` ফেজ T থেকে আছে)।

**ইচ্ছে করে করা হয়নি:** refresh/regenerate — POST এই পাথে ৪০৪
(ফল-থ্রু)। auto-SSOT-র অনুপস্থিত চার ফাংশন ছাড়া refresh বানানো
মানে ভান করা; refresh লাগলে সেটা ভাইয়ার সিদ্ধান্ত — স্ট্যাটাস
রুটে মিউটেশন মেশানো হয়নি। পুরনো `scanDir` আনা হয়নি (absolute
পাথ), পুরনো গ্লোবাল-এক-SSOT আকৃতিও নয় (গেটওয়ে multi-project —
স্ট্যাটাস পার-প্রজেক্ট)।

## টেস্টে যা প্রমাণ হয়েছে

- ইউনিট `modules/ssot-status/test-ssot-status.js` ৪১/৪১ — SSOT-সহ
  প্রজেক্ট (size/lines/chars/hash fingerprint-এর সাথে হুবহু,
  দুই মার্কার true), মার্কার-ছাড়া SSOT (দুটোই false, hash
  `missing` নয়), SSOT-ছাড়া প্রজেক্ট (exists false, nulls,
  hash `missing`), অস্তিত্বহীন ডিরেক্টরি (crash নয়), গেটওয়ে
  বর্ণনা (partial/false/চার নাম/শুধু readSSOT, ডিফল্ট বাজেট
  ২৫০০, runtime বাজেট ১০০০ মানা হয়, নেগেটিভ বাজেটে ডিফল্ট),
  কোনো বডিতে temp পাথ নেই।
- e2e `tests/test-phase-an.js` ৬৪/৬৪ (PORT ৫০৫০, fresh DATA_DIR,
  ক্যানড প্রোভাইডার) — ৪০১/৪০৩ ম্যাট্রিক্স; গেটওয়ে-স্তর
  (partial/false/চার নাম/readSSOT/বাজেট ২৫০০/file `.zombie/
  SSOT.md`); `POST /api/config`-এ `context_budget_ssot` ১০০০
  করলে পরের GET-এ বাজেট ১০০০ — বাজেট লাইভ মান, কপি নয়;
  পার-প্রজেক্ট স্ট্যাটাস (size/lines/chars/hash — hash আর chars
  `/api/ssot` fingerprint-এর সাথে হুবহু); অচেনা প্রজেক্ট ৪০৪;
  খালি প্রজেক্টে exists false + nulls; POST ৪০৪-এর পর স্ট্যাটাস
  অপরিবর্তিত; body-তে temp পাথ/DATA_DIR/working-dir/আসল মডেল
  নাম/`key`/`path` ফিল্ড নেই; `GET /` রুট তালিকাভুক্ত করে।
- লাইভ বুট `tools/live-boot-check-an.js` — `LIVE_BOOT_AN_OK`
  (health ২০০, চাবি ছাড়া ৪০১, non-admin ৪০৩, admin ২০০ —
  partial + চার নাম + SSOT exists/size/lines/hash, লিক নেই)।
- ফুল স্যুট ৩,২০০ assert, ০ fail (৬৭টা ফাইল; আগের ৩,০৯৫ + ৪১
  + ৬৪) — লগ `~/workspace/your_files/phase-an-test-log.txt`
  (SUM ৩,০৬৪ + ১৩৬ static)।

## করা হয়নি / UNVERIFIED

- Auto-SSOT #২৮ এখনো PARTIAL — এই রুট শুধু তার অবস্থা জানায়,
  auto-generation বানায় না। `scanProject`/`buildTree`/
  `generateSSOT`/`refreshSSOT` বানানো এই ফেজের স্কোপ নয়।
- Refresh/regenerate এন্ডপয়েন্ট নেই — ভাইয়ার সিদ্ধান্তের অপেক্ষায়
  (উপরে দেখুন)।
- UDS bind-vs-remove সিদ্ধান্ত এখনো খোলা (২০২৬-১২-০৫ থেকে)।
- আসল ব্রাউজার থেকে রুট চেক হয়নি।
- ৫০৩ শাখা (`context-pack-unavailable`) e2e-তে প্রমাণ হয়নি —
  context-pack বুটে সবসময় থাকে।
- পুরনো `tests/admin-chat-e2e-check.js` এই পরিবেশে চালানো যায়নি
  (`ADMIN_TOKEN` + লাইভ Ollama লাগে)।
- `/api/admin/stats` এখনো raw `request_log` ফেরত দেয় (আসল মডেল
  নাম সহ — ফেজ Y ডকের অ্যাডমিন-ব্যতিক্রম অনুযায়ী, এই ফেজ
  সিদ্ধান্ত নেয়নি)।
- `MCPClientManager`-এর `_saveConfig()` token-সহ `mcp-clients.json`-এ
  লেখে (আগের আচরণ, এই ফেজ বদলায়নি)।
