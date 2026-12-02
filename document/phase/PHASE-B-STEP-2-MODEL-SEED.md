# ফেজ B ধাপ ২ — মডেল সিড মডিউল (ENV থেকে)

## ১ — আগে কী ছিল (যাচাই করা)
- `syncModelsToDb()` (api.js ১৪৬২-১৫৭৩): ENV লিস্ট থেকে models টেবিলে upsert করে (provider, name, api_model, provider_name, type, priority, updated_at; ON CONFLICT(provider, name) DO UPDATE)। disabled প্রোভাইডার আর খালি লিস্ট বাদ যায়।
- একই ফাংশনে **providers মিরর** (১৪৯৩-১৫৬৩): নতুন প্রোভাইডার INSERT (api_key খালি, source='env'); source='db' হলে শুধু models লিস্ট আপডেট (key/base URL কখনো ওভাররাইট নয়); source='env' হলে সব ফিল্ড আপডেট; .env থেকে চলে যাওয়া প্রোভাইডারের env রো মুছে যায়।
- **stale cleanup** (১৫৬৬): `DELETE FROM models WHERE updated_at < ? AND COALESCE(pinned,0) = 0` — pinned=1 রো “remote-registry seeds” হিসেবে বেঁচে থাকে।
- **ENV পার্সার:** `parseModelsEnv` (৮২৬): `name=>apiModel` পছন্দের, `name:apiModel` পুরনো; `parseCustomModelsEnv` (৮৭২): শুধু `=>` — কারণ মডেল ট্যাগে কোলন থাকে (qwen2:0.5b), কোলনে ভাঙলে ভুল মাস্ক হয়।
- `PROVIDER_CONFIG` (৮৯৭): বুটে ENV থেকে বানানো হয় — প্রতিটা প্রোভাইডারে name, baseUrl (resolveBaseUrl), key (placeholder `<...>`/`YOUR_`/`CHANGEME` হলে খালি — প্রোভাইডার বন্ধ), priority (unset → ৯৯৯), type, models।
- ENV চুক্তি (.env.example): প্রতিটা প্রোভাইডারে `_BASE`, `_API_KEY`, `_PRIORITY`, `_MODELS`। যেমন OPENCODE_PRIORITY=6, GROQ_PRIORITY=2, GEMINI_PRIORITY=3। MODELS ফরম্যাট: `"name:apiModel,name2:apiModel2"`।
- `syncEnvModelsToDb` (১৬০৪)-এর কমেন্ট (১৫৭৫-১৫৮০): “Env vars are the SINGLE SOURCE OF TRUTH” — .env বদলালে রিস্টার্ট ছাড়াই আবার সিঙ্ক করা যায়।
- **ব্যর্থতা চুপচাপ:** syncModelsToDb-র বাইরের try/catch WARN লগ দিয়ে `{ok:false}` দেয়; providers মিররের ভেতরের try/catch ব্যর্থ হলেও মডেল সিড চলতে থাকে — কেউ জানতে পারে না মিরর ভেঙেছে।

## ২ — যা বানানো হলো
- `provider/models/models-seed.js` — শুধু মডেল সিড (Node বিল্ট-ইন ছাড়া কিছু নয়; DB handle আর provider লিস্ট প্যারামিটার হিসেবে আসে):
  - `parseModelsEnv` / `parseCustomModelsEnv` — api.js-এর পার্সার, একই নিয়ম।
  - `seedModels({ db, providers })` — প্রতিটা প্রোভাইডারের মডেল upsert করে; খালি লিস্ট বাদ যায়; নাম/apiModel না থাকলে **জোরে ব্যর্থ হয়** (throw)।
  - stale রো মুছে ফেলে (`updated_at < now`, pinned=0); pinned রো **মুছে না, গুনে জানায়** (`pinnedKept`) — রিমোট সিডের পুরনো রো চুপচাপ মুছে ফেলা যাবে না, ওটা অ্যাডমিনের সিদ্ধান্ত।
  - ENV-তে কোনো মডেল না থাকলে `{ ok: false, reason: "no-models-in-env" }` — খালি সাফল্য নয়।
  - রিমোট ডাউনলোড নেই; হার্ডকোড প্রোভাইডার/মডেল নাম নেই।
- `provider/models/test-models-seed.js` — ইন-মেমোরি DB (db-schema.sql দিয়েই বানানো) দিয়ে টেস্ট, সব PASS: পার্সার ৪, সিড ৩ রো, দ্বিতীয় চালায় apiModel বদল + stale মুছে যাওয়া + pinned বেঁচে থাকা, খালি ENV-তে fail, db না থাকলে throw, নামহীন মডেলে throw।

## ৩ — সূক্ষ্ম জিনিস (টেস্টে ধরা পড়েছে)
- Stale নির্ণয় দেয়াল-ঘড়ির উপর নির্ভর করে (`updated_at < now`)। একই মিলিসেকেন্ডে দুবার সিঙ্ক করলে কিছুই stale হয় না — আসল কোডেও একই আচরণ। সিঙ্ক সাধারণত মিনিটের ব্যবধানে চলে, তাই বাস্তবে সমস্যা নয় — কিন্তু জানা থাকা দরকার।

## ৪ — বদলাতে হবে (প্রজেক্ট রিপোতে — ভাইয়ার অনুমোদন লাগবে)
- `parseModelsEnv` (৮২৬-৮৫১) + `parseCustomModelsEnv` (৮৭২-৮৮৭) api.js থেকে মুছে `models-seed.js` থেকে import করতে হবে — নাহলে পার্সার দুই জায়গায় থাকবে।
- `syncModelsToDb`-র মডেল অংশ (১৪৬৬-১৪৯২ + stale cleanup ১৫৬৪-১৫৬৭) `seedModels()` ডাক দিয়ে বদলাতে হবে।
- `ensureModelsRegistry` (৪৫৮৯-৪৫৯৬) মুছবে — একটাই-সিড সিদ্ধান্তে রিমোট ফলব্যাক নেই।
- **আলাদা থাকে (পরের ধাপ):** providers মিরর (১৪৯৩-১৫৬৩) — ওটা প্রোভাইডার কনফিগ (key/URL), মডেল নয়; আলাদা মডিউলে বের করতে হবে। api_key খালি INSERT + source='env' বনাম 'db' নিয়মটা সেখানেই থাকবে।

## ৫ — সংশোধন (ধাপ ৩-এ ধরা পড়েছে)
- ধাপ ২-এর প্রথম সংস্করণে দুটো ভুল ছিল: type কলামে `p.type` লেখা হয়েছিল (আসলে `modelKind` — "chat"/"other" লাগে), আর provider_name-এ `p.name` (আসলে `providerDisplayName` — UDS হলে "llama UDS" হয়)। দুটোই ঠিক করা হয়েছে (`models-seed.js`-এ ফাংশন যোগ + টেস্টে assertion)। বিস্তারিত ধাপ ৩-এর §২-এ।

## ৫ক — সংশোধন (ধাপ ৪-এ ধরা পড়েছে)
- ধাপ ২-এর extraction-এ আসল `syncModelsToDb`-এর লাইন ১৪৭৮ (`if (p.enabled === false) continue;`) বাদ পড়েছিল — বন্ধ প্রোভাইডারের মডেলও সিড হচ্ছিল। বুট টেস্টে ধরা পড়েছে (synced ৪, হওয়ার কথা ২)। ঠিক করা হয়েছে + টেস্টে বন্ধ-প্রোভাইডার কেস যোগ হয়েছে। বিস্তারিত ধাপ ৪-এর ফিক্স ২-এ।

## ৬ — খোলা (UNVERIFIED)
- OpenCode URL অসঙ্গতি এখনো UNVERIFIED (defaults zen/v1 বনাম .env.example inference/openai/v1) — সিড baseUrl নেয় কলারের কাছ থেকে, কোনোটাই হার্ডকোড করে না।
- CUSTOM_PROVIDER_N_* ENV-র পুরো চুক্তি (.env.example-এর ১২০ লাইনের পরে কী আছে) এই ধাপে পড়া হয়নি।
- লাইভ যাচাই UNVERIFIED — কোলাব এন্ডপয়েন্ট দিয়ে যাচাইয়ের ধাপে।
