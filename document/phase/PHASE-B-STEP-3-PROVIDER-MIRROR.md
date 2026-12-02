# ফেজ B ধাপ ৩ — প্রোভাইডার মিরর মডিউল

## ১ — আগে কী ছিল (যাচাই করা)
- মিররের লেখার দিক (`syncModelsToDb`-র ভেতরে, api.js ১৪৯৩-১৫৬৩): নতুন প্রোভাইডার INSERT হয় api_key খালি + source='env' দিয়ে; source='db' হলে শুধু models লিস্ট আপডেট হয় (key/base URL কখনো ওভাররাইট নয়); source='env' হলে সব ফিল্ড আপডেট হয়; .env থেকে চলে যাওয়া প্রোভাইডারের env রো মুছে যায়। মিরর ভাঙলে WARN লগ — মডেল সিড চলতে থাকে, কেউ জানতে পারে না।
- মিররের পড়ার দিক (`loadProvidersFromDb`, ১৭৭৬-১৮৫২): `SELECT * FROM providers ORDER BY priority ASC, id ASC`। **গুরুত্বপূর্ণ:** `if (row.source === "env") continue;` (১৭৯১) — মিরর রো পড়া হয় না, কারণ মিররকে DB কনফিগ হিসেবে লাগালে প্রতিটা বিল্ট-ইন “custom” হয়ে যেত আর ডাইনামিক মডেল লিস্ট জমে যেত। তাই env মিরর **শুধু লেখার জন্য**; শুধু source='db' রো (অ্যাডমিনের বানানো) মেমোরিতে ওঠে — `custom: true`, `source: "db"` হয়ে (১৮৩৯-১৮৪০)।
- DB প্রোভাইডারে বাজেট নব (`PROVIDER_<ID>_MAX_PROMPT_CHARS` / `_MAX_TOKENS` / `_MAX_TOOLS` / `_CONTEXT_WINDOW` + `_EXTRA_BODY`, ১৮০৪-১৮০৯) — env prefix দিয়ে, স্কিমা না বাড়িয়ে।
- চাবি খোঁজার ক্রম (`providerKey`, ১৭৪৬-১৭৬৫): **DB প্রথম, env দ্বিতীয়, কিছু না তৃতীয়** — DB-র চাবি `providerSecretStore.decryptSecret` দিয়ে খোলে; খুলতে না পারলে WARN। মিরর কখনো চাবি লেখে না (INSERT-এ api_key '')।
- `providerRequiresKey` (১৭৩৪): স্পষ্ট flag জেতে; socketPath → false; llamacpp → false; loopback URL → false; নাহলে true — অচেনা টাইপ পাবলিক URL-এ চাবি চায়, যাতে ৪০১-এর বদলে সৎ ৪০৪ আসে।
- `isLoopbackUrl` (১৭১৮) `lib/net.js`-এর `isLoopbackHost` ব্যবহার করে — ওই ফাইলের হেডারে লেখা আছে, আগের কপিগুলো 127.0.0.1 মিস করত বলে গেটওয়ে নিজেকেই প্রক্সি করতে পারত। একটাই সংজ্ঞা: localhost, 127.0.0.1, ::1, [::1], 0:0:0:0:0:0:0:1 + পুরো 127/8 ব্লক।
- `serializeModelList` (১৮৯৬): `"name"` বা `"name=>apiModel"`, কমা দিয়ে জোড়া — `parseCustomModelsEnv` দিয়ে রাউন্ড-ট্রিপ করে।
- ছোট ভুল: `PROVIDERS_DB_LOADED` লগে count = সব রো (১৮৪৮-১৮৫০), যদিও env রো বাদ যায় — লগে সংখ্যা বেশি দেখায়।

## ২ — ধাপ ২-এর সংশোধন (নিজের ভুল ধরা)
- ধাপ ২-এর `models-seed.js` দুই জায়গায় ভুল ছিল — টেস্টে ধরা পড়েছে, কোড ঠিক করা হয়েছে:
  1. **type কলাম:** আমি `p.type || "openai"` লিখেছিলাম। আসলে `modelKind(p, m)` লাগে — "chat" বা "other"। api.js-এর কমেন্টে (১৯০৭-১৯০৯) লেখা আছে, প্রোভাইডার টাইপ লিখলে পেজে ০ চ্যাট মডেল দেখাত।
  2. **provider_name:** আমি `p.name || p.id` লিখেছিলাম। আসলে `providerDisplayName(id, p)` লাগে — UDS হলে "llama UDS" বা "<base> UDS"।
- দুটো ফাংশনই `models-seed.js`-এ আনা হয়েছে, টেস্টে assertion যোগ করা হয়েছে (embedding মডেল → "other", llama.sock → "llama UDS")।
- `/llama/i` চেকটা নাম-ভিত্তিক অনুমান (হার্ডকোডের কাছাকাছি) — আচরণ একই রাখা হয়েছে, তবে পাজল নোটে রাখা হলো।

## ৩ — যা বানানো হলো
- `provider/models/provider-mirror.js` — চাবি ছোঁয় না (প্লেইনটেক্সট key প্যারামিটারই নেয় না):
  - `serializeModelList` — api.js-এর নিয়ম, একই।
  - `isLoopbackHost` / `isLoopbackUrl` — lib/net.js-এর নিয়ম, একই সেট। (দুই জায়গায় থাকার ঝুঁকি: lib/net.js বদলালে এটাও বদলাতে হবে — পাজল নোটে রাখা।)
  - `providerRequiresKey` — api.js-এর নিয়ম, একই।
  - `syncProviders({ db, providers })` — INSERT (api_key '') / env রো আপডেট / db রো-র শুধু models আপডেট / stale env রো মুছে ফেলা। ফেরত দেয় `{ ok, inserted, updatedEnv, updatedDb, staleDeleted }`। ব্যর্থ হলে throw করে — চুপচাপ WARN নয়, কলার সিদ্ধান্ত নেবে।
  - `loadDbProviders({ db })` — priority ক্রমে পড়ে, env রো বাদ দেয়, api_key ফেরত দেয় না (`hasKey` বুলিয়ান দেয়), models পার্স করে দেয়।
- `provider/models/test-provider-mirror.js` — সব PASS: সিরিয়ালাইজ রাউন্ড-ট্রিপ, loopback, requiresKey ৬ কেস, মিরর (নতুন INSERT, env আপডেট, db রো-র key/URL/নাম অক্ষত, stale env মুছে যাওয়া, stale db রো বেঁচে থাকা), পড়ায় শুধু db রো + hasKey।

## ৪ — বদলাতে হবে (প্রজেক্ট রিপোতে — ভাইয়ার অনুমোদন লাগবে)
- `syncModelsToDb`-র providers ব্লক (১৪৯৩-১৫৬৩) → `syncProviders()` ডাক।
- `loadProvidersFromDb` (১৭৭৬-১৮৫২) → `loadDbProviders()` + কলারের মার্জ (Object.assign, বাজেট নব, custom টাইপ জোর) — মার্জটা কলারেই থাকে, মডিউলে নয়।
- `serializeModelList` (১৮৯৬), `providerRequiresKey` (১৭৩৪), `isLoopbackUrl` (১৭১৮), `providerDisplayName` (১৭০৮), `modelKind` (১৯১০) — মডিউল থেকে import করতে হবে।
- `providerKey` (১৭৪৬) থাকে — providerSecretStore + MODELS_DB গ্লোবাল লাগে, আলাদা ধাপের কাজ।
- `PROVIDERS_DB_LOADED` লগের count ঠিক করতে হবে — শুধু লাগানো রো গুনতে হবে, সব রো নয়।

## ৫ — খোলা (UNVERIFIED)
- `providerSecretStore` (চাবির এনক্রিপশন) পড়া হয়নি — মিরর চাবি ছোঁয় না বলে এই ধাপে দরকার পড়েনি।
- CUSTOM_PROVIDER_N_* ENV-র পুরো চুক্তি (.env.example-এর ১২০ লাইনের পরে কী আছে) এখনো পড়া হয়নি।
- বুটের তারের কাজ (Phase A সিড + Phase B মডেল সিড + মিরর — কোন ক্রমে ডাকবে) পরের ধাপ।
- লাইভ যাচাই UNVERIFIED — কোলাব এন্ডপয়েন্ট দিয়ে যাচাইয়ের ধাপে।
