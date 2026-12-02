# ফেজ B ধাপ ১ — মডেল কম্পোনেন্ট (রেজিস্ট্রি + রেজল্যুশন + ক্যাপাবিলিটি)

## ১ — আগে কী ছিল (যাচাই করা)
- `lib/model-choice.js` (২৫ লাইন, পুরোটা পড়া): `chooseUsableModel(preferred, envModel, candidates)` — পছন্দেরটা থাকলে সেটা, ENV-টা থাকলে সেটা, নাহলে `list[0]`, নাহলে `""` (লাইন ২২)।
- `pickUtilityModel()` (api.js ২৯২৪): UTILITY_MODEL থাকলে সেটা, নাহলে `candidates[0]`, নাহলে `""` (লাইন ২৯২৮) — **দ্বিতীয় list[0]**।
- `provider/index.js` `supports()` (৮৯-১১১): DB না থাকলে deny, কোয়েরি ব্যর্থ হলে deny — কিন্তু রো না থাকলে `return true` (লাইন ১০৩), NULL হলে `return true` (লাইন ১০৫), অচেনা mode হলে `return true` (লাইন ৯৮)।
- মাইগ্রেশন কমেন্টে (api.js ১৩২২-১৩২৩) লেখাই আছে: “supports_tools / supports_media / supports_stream (NULL ⇒ unknown ⇒ ALLOW — never hardcode model names)” — ALLOW নিয়মটা কমেন্টে খোদাই করা।
- `provider/capabilities.js`: DEFAULTS — stream true, tools true, media false; `forConfig` মার্জ করে (config > adapter > defaults)। বেস true বলে, DB ভেটোই একমাত্র ব্রেক।
- `providerModelStates` (api.js ১৯২৪): row/NULL হলে `supportsTools: null` দেয় — অ্যাডমিন প্যানেল unknown-কে null হিসেবেই দেখায়। তাই allow-তে বদলানো শুধু `supports()`-এর কাজ, প্যানেলের নয়।
- `liveModelCandidates()` (২৮৯৮): লাইভ ক্যাটালগ — enabled প্রোভাইডার, priority ক্রমে, dedupe, `resolveProvider(name)` মিললে তবেই।
- `usableAgentModel()` (২৯৩৬): `chooseUsableModel(configured, process.env.AGENT_MODEL, liveModelCandidates())`; না মিললে AGENT_MODEL_FALLBACK লগ করে। কমেন্টে (২৯৩১-২৯৩৫) লেখা: এজেন্ট fallback নেবে, কিন্তু proxy ক্লায়েন্ট নাম ধরে মডেল চাইলে “সৎ error” পাবে — **এজেন্ট আর ক্লায়েন্টের জন্য দুই নিয়ম**।
- `syncEnvModelsToDb()` (১৬০৪): ENV-ই মডেলের উৎস (OPENCODE_MODELS, GROQ_MODELS, GEMINI_MODELS, OLLAMA_MODELS, OLLAMA_CLOUD_MODELS, BRIDGE_MODELS, CUSTOM_PROVIDER_N_*) — “Re-read env vars (single source of truth)” (১৬১১)। আর `loadModelsFromDb()` (১৬৫৯)-এর কমেন্টে লেখা “DB wins over env” (১৬৫৭) — **কমেন্টে বিরোধ**: বুটের ক্রমে (১৭৪৮৬-তে DB লোড, ১৭৪৮৯-তে ENV আবার প্রয়োগ) ENV-ই জেতে, কিন্তু কমেন্ট দুটো উল্টো কথা বলে।

## ২ — নকশার দ্বন্দ্ব (লুকানো নয়)
- `model-choice.js`-এর কমেন্ট (লাইন ২-৭) বলে: প্রোভাইডার উঠে গেলে/কি মেয়াদোত্তীর্ণ হলে এজেন্টকে “যা লাইভ ক্যাটালগ দিতে পারে” তাই দিয়ে **চালিয়ে যেতে হবে**, নাম না মিললে ব্যর্থ হওয়া যাবে না।
- ভাইয়ার কঠিন নিয়ম বলে: DB → ENV → **সরাসরি ব্যর্থ** — চুপচাপ অন্য মডেল নয়।
- সিদ্ধান্ত (ভাইয়ার নিয়ম জেতে): কম্পোনেন্ট `{ ok: false, reason: "model-not-found" }` ফেরত দেবে; **কলারকে** স্পষ্ট বার্তা দেখাতে হবে (“এজেন্ট X-এর মডেল পাওয়া যায়নি, ENV/DB-তে সেট করো”)। চুপচাপ চালিয়ে যাওয়া বন্ধ।
- একই নিয়ম capability-তে: অচেনা মানে deny — “DB ভেটো দেয়নি বলে allow” আর নয়।

## ৩ — যা বানানো হলো
- `provider/models/model-registry.js` — কম্পোনেন্ট (কোনো require নেই, DB handle প্যারামিটার হিসেবে আসে):
  - `resolveModel({ served, preferred, envModel })` — পছন্দেরটা → ENV-টা → `{ ok: false }`। list[0] নেই।
  - `resolveUtilityModel({ served, envModel })` — ENV-টা → `{ ok: false }`। candidates[0] নেই।
  - `supportsCapability({ db, providerId, modelName, mode })` — DB নেই / রো নেই / NULL / অচেনা mode / কোয়েরি ব্যর্থ → সব `false`। শুধু 1/true/"1" → `true`।
  - `capabilitiesFor({ base, db, providerId, modelName })` — বেস && supports (tools/media/stream)।
- `provider/models/test-model-registry.js` — ইন-মেমোরি DB দিয়ে ১৮টি assertion, সব PASS।
- `lib/foundation/db-schema.sql`-এ models টেবিল যোগ করা হয়েছে (কলাম: api.js ১২২১ + মাইগ্রেশন ১৩১৭-১৩২৮ অনুযায়ী — enabled, pinned, supports_tools/media/stream সহ)।

## ৪ — বদলাতে হবে (প্রজেক্ট রিপোতে — ভাইয়ার অনুমোদন লাগবে)
- `lib/model-choice.js` লাইন ২২: `return list.length ? list[0] : ""` → `return ""`। আর ফাইলের কমেন্ট (২-৭) বদলাতে হবে — “চালিয়ে যাও” দর্শন আর নয়।
- `provider/index.js` `supports()` লাইন ৯৮, ১০৩, ১০৫: `return true` → `return false`। মাইগ্রেশন কমেন্ট (api.js ১৩২২-১৩২৩) “ALLOW” → “DENY”।
- `pickUtilityModel()` (api.js ২৯২৮): `candidates[0]` বাদ — `resolveUtilityModel` দিয়ে বদলাতে হবে।
- **মাইগ্রেশন সারফেস:** `usableAgentModel()`-এর ডাক ৯ জায়গায় (৫৪০৬, ৭৩১১, ৭৬০০, ৭৭১০, ৮৬৪৮, ১১৮৬৮, ১৫৪৯৪, ১৫৫৬৮, ১৫৮২৪) — সব `callModel(usableAgentModel(...))`-এ যায়। `""` ফিরলে callModel কী করে — UNVERIFIED। প্রতিটা ডাকে `""` দেখে স্পষ্ট error দিতে হবে। `pickUtilityModel()`-এর ডাক ৪ জায়গায় (৭৪৩৩, ৭৪৬৭, ৭৫২৯, ৭৭৩৩)।
- কমেন্ট ঠিক করতে হবে: `loadModelsFromDb` (১৬৫৭) “DB wins over env” বনাম `syncEnvModelsToDb` (১৬১১) “env single source of truth” — ক্রম অনুযায়ী ENV জেতে, কমেন্ট এক করতে হবে।

## ৫ — মডেল সিড (ধাপ ২-এর কাজ)
- ENV-ই মডেলের উৎস — `syncEnvModelsToDb` আগেই আছে (api.js-এর ভেতরে)। রিমোট ফলব্যাক (`ensureModelsRegistry`) একটাই-সিড সিদ্ধান্তে মুছবে।
- ধাপ ২: ENV লিস্ট থেকে models টেবিলে upsert করা নিজস্ব মডিউল (`provider/models/models-seed.js`) — api.js-এর ভেতর থেকে বের করে আনা।
- OpenCode URL অসঙ্গতি (`.env.example`: inference/openai/v1 বনাম `provider/defaults.js`: zen/v1) এখনো UNVERIFIED — কম্পোনেন্ট endpoint DB/ENV থেকে নেয়, কোনোটাই হার্ডকোড করে না।

## ৬ — যাচাই
- Node টেস্ট **১৮/১৮ PASS** (ইন-মেমোরি DB): resolve ৫, utility ৩, supports ৮, capabilitiesFor ২।
- লাইভ যাচাই UNVERIFIED — কোলাব এন্ডপয়েন্ট দিয়ে যাচাইয়ের ধাপে।
