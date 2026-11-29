# ফেজ A ধাপ ৩ — বুটস্ট্র্যাপ সিড + DB স্কিমা

## ১ — আগে কী ছিল (যাচাই করা)
api.js-এ ইতিমধ্যে “PHASE A” সিড আছে — `seedAgentsFromPersonas()` (লাইন ৪৪০৪), আর `agents` টেবিল (লাইন ১২৫৮: id, name, role, model, expertise, persona, enabled, priority, updated_at)। তার সমস্যা:
1. **সিড-একবার:** টেবিলে COUNT > 0 হলে ফিরে যায় — ফাইল বদলালেও DB আর আপডেট হয় না। পুরনো ডেটা চিরকাল থাকে।
2. **চুপচাপ বাদ:** প্রতিটা এজেন্ট try/catch-এ — ভাঙা ফাইল WARN লগ দিয়ে বাদ পড়ে, কেউ জানতে পারে না।
3. **মেটাডাটা কলাম নেই:** INSERT-এ মাত্র ৯ কলাম — domain/triggers/tools/forbidden/provider রাখার জায়গাই নেই।
4. **খালি মডেল:** মডেল না মিললে `resolveAgentModel(a, null) || ""` — খালি স্ট্রিং স্টোর হয় (NULL নয়)।
5. **api.js-এর ভেতরে:** ১৯ হাজার লাইনের মনোলিথে সিড লুকানো — আলাদা মডিউল নয়।
6. **রিমোট ফলব্যাক:** টেবিল খালি থাকলে `seedRegistryFromRemote()` — REGISTRY_REMOTE_URL থেকে registry.seed.json ডাউনলোড করে। বুটের সময় নেটওয়ার্ক নির্ভরতা — সিডের কাজ নয়, আলাদা ধাপ হিসেবে থাকা উচিত।

## ২ — যা বানানো হলো
- `phase-a/db-schema.sql` — নতুন DB-র লক্ষ্য স্কিমা: agents টেবিল (আগের ৯ কলাম + ৬ নতুন: domain, triggers, tools, forbidden, requires, provider) + নতুন `ethics_rules` টেবিল। models/providers টেবিল api.js-এর — আবার লেখা হয়নি।
- `phase-a/bootstrap-seed.js` — নিজস্ব মডিউল (Node বিল্ট-ইন শুধু: fs, path, node:sqlite; গ্লোবাল কিছু নয়)।
  - পাথ সব ENV থেকে (DB_PATH, AGENTS_DIR, PERSONAS_DIR, ETHICS_PATH, SCHEMA_PATH), ডিফল্ট নিজের __dirname থেকে — হার্ডকোড পাথ নয়।
  - প্রবাহ: ENV → জায়গা খুঁজো → DB খোলো → স্কিমা চালাও → পুরনো DB-তে নতুন কলাম যোগ করো (PRAGMA দেখে) → এজেন্ট ফাইল + পার্সোনা JSON পড়ে upsert করো → এথিক্স নিয়ম upsert করো।
  - **upsert, সিড-একবার নয়:** দ্বিতীয়বার চালালেও ৯-ই থাকে, ডুপ্লিকেট হয় না; ফাইল বদলালে DB-ও বদলায়।
  - **জোরে ব্যর্থ হয়:** পার্সোনা মেটাডাটা না থাকলে, মডেল না মিললে, persona টেক্সট না থাকলে — exit 1, স্পষ্ট বার্তা। চুপচাপ বাদ নয়।
  - provider NULL রাখে — রানটাইমে DB → ENV → ব্যর্থ নিয়মে মিলবে (ধাপ ১২)।

## ৩ — যাচাই (টেম্প DB-তে, আসল এজেন্ট ফাইল দিয়ে)
- চালানো ১: `{"ok": true, "agents": 9, "rules": 6}` — exit 0।
- চালানো ২: আবার ৯ এজেন্ট, ৬ নিয়ম — **idempotent**, ডুপ্লিকেট হয়নি।
- রিডব্যাক: agents টেবিলে ১৫ কলাম (৯ + ৬ নতুন); security-hero-র domain/triggers/forbidden ঠিক আছে, provider NULL।
- **ধাপ ২-এর সংশোধন:** ৬টা পার্সোনা JSON-এ priority null ছিল (UNVERIFIED) — সিড চালিয়ে ফাইল থেকে আসল মান পাওয়া গেছে: code-guru ১, bug-hunter ২, security-hero ৩, perf-wizard ৪, doc-king ৫, qa-tyrant ৬, team-heart ৭, cx-specialist ৮, ecommerce-analyst ৯ — **১-৯ সম্পূর্ণ ক্রম** (রাউটারের সাজানোর ক্রম)।
- ব্যর্থতার পরীক্ষা: PERSONAS_DIR না থাকলে `bootstrap-seed: PERSONAS_DIR not found` + exit 1।

## ৪ — খোলা (UNVERIFIED)
- `seedAgentsFromPersonas()` বুটে কোথা থেকে ডাকা হয় — এই ধাপে দেখা হয়নি।
- api.js থেকে পুরনো সিড মুছে নতুন মডিউল বসানো — প্রজেক্ট রিপোতে কোড বদল; আমার কাজ নয়, ভাইয়ার সিদ্ধান্ত লাগবে।
- রিমোট রেজিস্ট্রি (REGISTRY_REMOTE_URL) আসলে কী করে — লাইভ ছাড়া যাচাই হয়নি।
