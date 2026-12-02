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
- `lib/foundation/db-schema.sql` — নতুন DB-র লক্ষ্য স্কিমা: agents টেবিল (আগের ৯ কলাম + ৬ নতুন: domain, triggers, tools, forbidden, requires, provider) + নতুন `ethics_rules` টেবিল। models/providers টেবিল api.js-এর — আবার লেখা হয়নি।
- `lib/foundation/bootstrap-seed.js` — নিজস্ব মডিউল (Node বিল্ট-ইন শুধু: fs, path, node:sqlite; গ্লোবাল কিছু নয়)।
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
- `syncAgentPersonas` ফাংশনটি কোথায় সংজ্ঞায়িত (agentsModule-এর ভেতরে কোন ফাইলে) — এই ধাপে দেখা হয়নি; মুছে ফেলার সময় খুঁজে বের করতে হবে।
- রিমোট রেজিস্ট্রি (REGISTRY_REMOTE_URL) আসলে কী করে — লাইভ ছাড়া যাচাই হয়নি।

## ৭ — সংশোধন (ফেজ B ধাপ ৫-এ — মাস্কিং)

সিড যাচাই এখন `meta.modelReal === agent.model` (আগে `modelId` ছিল আসল নাম)। `modelId` এখন alias — সিড `assertUniqueAliases` দিয়ে ডুপ্লিকেট alias-এ ব্যর্থ হয়, আর agents টেবিলে `alias` কলামে লেখে (db-schema.sql + ensureColumns-এ যোগ)।

## ৬ — সংশোধন (ফেজ B ধাপ ৪-এ)

আগে `bootstrap-seed.js` শুধু CLI স্ক্রিপ্ট ছিল — require করলেই `main()` চলত, বুট থেকে ডাকা যেত না। এখন `seed({db, schemaPath, agentsDir, personasDir, ethicsPath})` এক্সপোর্ট করে — খোলা db হ্যান্ডেল নেয়, নিজে খোলে না, বন্ধও করে না। CLI আচরণ একই (`require.main === module` গার্ড; `node bootstrap-seed.js` চালিয়ে `{"ok": true, agents: 2, rules: 6}` — রিগ্রেশন টেস্টে প্রমাণ)। বুট ওয়্যারিং (`provider/models/boot-wiring.js`) এই `seed()`-কেই ডাকে।

## ৫ — সিদ্ধান্ত: একটাই ডাটাবেজ, একটাই সিড, লেগেসি নয় (ভাইয়ার কথা, ২০২৬-১১-৩০)
ভাইয়া ঠিক করেছেন: তোর ডাটাবেস আর পুরনো ডাটাবেস আলাদা নয় — একটাই সত্য, একটাই ডাটাবেজ। এখন ইঞ্জিনিয়ার তুই নিজে, তাই লেগেসি রাখার দরকার নেই — সময়ের বিবর্তনে লেগেসি গলার কাঁটা হবে। মাল্টিপল সিড রাখা যাবে না — একটাই, এক জায়গা থেকেই এজেন্টের ডেটা স্টোর হবে।

যাচাই করে দেখা গেছে মাল্টিপল সিড আসলে তিন-চারটা, দুটো নয় — বুটে (api.js ১৭৪৮২-১৭৫১৪) একের পর এক চলে:
1. `seedAgentsFromPersonas()` (৪৪০৪) — সিড-একবার, ১৭৫০২ থেকে ডাকা হয়।
2. `ensureAgentsRegistry()` (৪৫২৫) — “রিপেয়ার”: INSERT OR IGNORE + নাম সিঙ্ক + MODELS_DB সেন্টিনেল ঠিক করে; কিন্তু persona/expertise কখনো আপডেট করে না — ইচ্ছে করেই।
3. `syncAgentPersonas()` (১৭৫১৩ থেকে ডাকা হয়) — persona===expertise দুর্নীতি সারায়; অ্যাডমিন-এডিটেড পার্সোনা ছোঁয় না।
4. `seedRegistryFromRemote()` (৪৪৪৮) — REGISTRY_REMOTE_URL থেকে registry.seed.json ডাউনলোড; agents-empty (৪৫৮৬) আর models-empty (৪৫৯৫) দুই জায়গা থেকে ডাকা হয়।
- প্রতিটা ধাপ আগেরটার ফাঁক ভরতে যোগ হয়েছে — এটাই লেগেসির গলার কাঁটা। আর ১৭৫০০-১৭৫০১-এর কমেন্টে লেখা “PERSONAS.md থেকে সিড” — কিন্তু কোড সিড করে agent/*.js থেকে; কমেন্টটাও পুরনো।

### মুছে ফেলার তালিকা (প্রজেক্ট রিপোতে কোড বদল — ভাইয়ার অনুমোদন লাগবে)
- DELETE api.js ৪৩৯৯-৪৪৩৮: `seedAgentsFromPersonas` (+ হেডার কমেন্ট)।
- DELETE api.js ৪৪৪০-৪৫২৩: `REGISTRY_REMOTE_URL` const + `seedRegistryFromRemote`।
- DELETE api.js ৪৫২৫-৪৫৮৭: `ensureAgentsRegistry`।
- DELETE api.js ৪৫৮৯-৪৫৯৬: `ensureModelsRegistry` (মডেল সিড ENV থেকে — `syncEnvModelsToDb` ১৭৪৮৯-এ আগেই আছে; ফেজ B-তে মডেল সিডের নকশা হবে)।
- REPLACE বুট ১৭৪৯৮-১৭৫১৪: ওই চার ডাকের জায়গায় বুটস্ট্র্যাপ সিডের **একটাই** ডাক। ১৭৪৮৫-১৭৪৯৭ (initModelsDb, loadModelsFromDb, syncEnvModelsToDb, loadDisabledState, loadRuntimeConfig, loadUsageFromDb) থাকবে — ওগুলো লোড, সিড নয়।
- DELETE `syncAgentPersonas`-এর সংজ্ঞাও (জায়গা UNVERIFIED — খুঁজে মুছতে হবে)।

### আচরণের বদল — লুকানো নয়, স্পষ্ট করে বলা
- এখন অ্যাডমিন DB-তে পার্সোনা/মডেল বদলালে রিবুটেও থাকে (রিপেয়ার persona ছোঁয় না)। একটাই সিডে **ফাইল জিতবে** — বুটে upsert ফাইল থেকে সব লিখে দেবে, অ্যাডমিনের DB-এডিট মুছে যাবে। তাই অ্যাডমিন CRUD-কে ফাইলে লিখতে হবে, DB-তে নয়। এটাই “এক জায়গা” নিয়মের দাম — ভাইয়া জেনে সিদ্ধান্ত নিয়েছেন।
