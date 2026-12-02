# ফেজ B ধাপ ৪ — বুটের তারের কাজ (সিড + মিরর ক্রম)

## যা পড়া হয়েছে (api.js, GitHub read-only)

বুট ব্লক ১৭৪৮২–১৭৫১৪, `initModelsDb` (১১৮৫–১৩৪০+), `loadModelsFromDb` (১৬৫৯–১৭০২), `refreshFreeModels` (২৮৮৫–২৮৯০), `loadDisabledState` (৩০০৪–৩০৩৪), `loadRuntimeConfig` (৪৪৫–৪৭৫), `loadUsageFromDb` (১২৫৩৮–১২৫৭৫), `normalizeProviderPriorities` (১৮৫৬–১৮৯৪)।

## পুরনো ক্রম (api.js ১৭৪৮৫–১৭৫১৪)

| লাইন | ডাক | কাজ |
|---|---|---|
| ১৭৪৮৫ | `initModelsDb()` | DB খোলে; না থাকলে DB_BOOTSTRAP=১ ছাড়া fatal |
| ১৭৪৮৬ | `loadModelsFromDb()` | DB-র models ক্যাশ PROVIDER_CONFIG-এ তোলে |
| ১৭৪৮৯ | `syncEnvModelsToDb()` | ENV আবার প্রয়োগ করে (env জেতে), models সিড + providers মিরর |
| ১৭৪৯২ | `loadDisabledState()` | অ্যাডমিনের on/off অবস্থা ফেরায় |
| ১৭৪৯৬ | `loadRuntimeConfig()` | settings.runtime_config ফেরায় |
| ১৭৪৯৭ | `loadUsageFromDb()` | STATS (model/agent/provider) ফেরায় |
| ১৭৪৯৮ | `ensureModelsRegistry()` | models খালি হলে রিমোট ডাউনলোড — মুছবে |
| ১৭৫০২ | `seedAgentsFromPersonas()` | সিড-একবার — মুছবে |
| ১৭৫০৮ | `ensureAgentsRegistry()` | রিপেয়ার — মুছবে |
| ১৭৫১২ | `syncAgentPersonas()` | persona===expertise সারানো — মুছবে |

গার্ড অসামঞ্জস্য: ১৭৪৮৫–১৭৪৯৭ `if (MODELS_DB)` গার্ডে, কিন্তু ১৭৪৯৮, ১৭৫০২, ১৭৫০৮ গার্ড ছাড়া — DB না থাকলে ভেতরে ভাঙবে।

## নতুন ক্রম (provider/models/boot-wiring.js — `boot()`)

1. **DB খোলা** — caller-এর কাজ (`initModelsDb`-এর নিয়ম): ফাইল না থাকলে DB_BOOTSTRAP=১ ছাড়া fatal, `PRAGMA quick_check` (ভাঙা DB সারানো হয় না, রিপোর্ট হয়), WAL + `synchronous = NORMAL`, `busy_timeout` (ডিফল্ট ৫০০০ ms)। `boot()` খোলা db হ্যান্ডেল নেয় — নিজে খোলে না।
2. **`loadModels(db)`** — `SELECT provider, name, api_model FROM models ORDER BY id ASC`। খালি থাকলে ঠিক আছে (সিড ভরবে) — প্রথম বুটে এটাই স্বাভাবিক।
3. **`loadDisabledState(db)`** — **ক্রম বদলানো হয়েছে (ফিক্স ১ দেখো)**। `settings.provider_disabled` (JSON) + `providers.enabled = 0` + `models.enabled = 0` পড়ে। পুরনো DB-তে টেবিল/কলাম না থাকলে চুপচাপ খালি ধরে — এটা সহনশীলতা, নীরব ব্যর্থতা নয় (সিডের ব্যর্থতা আলাদা, throw করে)।
4. **`normalizePriorities(db, providers)`** — priority দিয়ে সাজিয়ে ১..N আবার লেখে (DB-র models + providers দুই টেবিলেই)।
5. **`seedModels({db, providers})`** — ENV → models upsert; বন্ধ প্রোভাইডার বাদ (ফিক্স ২ দেখো)।
6. **`syncProviders({db, providers})`** — providers মিরর।
7. **`loadDbProviders({db})`** — source='db' রো caller-কে ফেরত (মেমোরিতে merge caller-এর কাজ)।
8. **`servedModels(providers)` + এজেন্ট সিড** — মডেল আগে, এজেন্ট পরে।

যেকোনো ধাপ throw করলে বুট সরাসরি ব্যর্থ হয় — WARN দিয়ে এগিয়ে যাওয়া নয়।

## একটাই সত্য — কে জেতে

| বিষয় | সত্যের উৎস |
|---|---|
| মডেল তালিকা | ENV (`.env` `_MODELS`) — DB শুধু ক্যাশ |
| প্রোভাইডার চাবি / base URL | DB (source='db' রো) — মিরর কখনো লেখে না |
| প্রোভাইডার on/off | `settings.provider_disabled` + `providers.enabled = 0` |
| মডেল on/off | `models.enabled` (upsert ছোঁয় না — মাইগ্রেশন কমেন্ট ১৩১২) |
| priority | normalize করা ১..N |
| এজেন্ট + এথিক্স | এজেন্ট ফাইল + persona JSON + ethics-rules.json |
| servedModels (api.js-এ এর নাম FREE_MODELS) | লাইভ রেজিস্ট্রি — **config ঢোকানোর ক্রমে, priority ক্রমে নয়** (২৮৮৫–২৮৯০) |

servedModels-এর ক্রমের কারণেই `loadModelsFromDb`-এর কমেন্ট (১৬৬২–১৬৬৩) বলে insertion order প্রথম মডেলটাকে স্থির রাখে (api.js-এ এর নাম FREE_MODELS[0])। priority দিয়ে সাজানো তালিকা চাইলে `liveModelCandidates()` (২৮৯৮) — দুটো আলাদা জিনিস, গুলিয়ে ফেললে চলবে না।

## ফিক্স ১ — বন্ধ অবস্থা মিররে মুছে যেত (ক্রমের বাগ)

পুরনো ক্রমে `loadDisabledState()` (১৭৪৯২) চলত `syncEnvModelsToDb()` (১৭৪৮৯)-এর **পরে**। মিররের `updateEnvProvider` লেখে `enabled = ?` — in-memory `p.enabled` দিয়ে, যেটা তখনো true (disabled পড়া হয়নি)। ফলে অ্যাডমিন `providers.enabled = 0` করলেও পরের বুটে মিরর সেটা ১ করে দিত — পড়ার আগেই মুছে যেত। টিকে থাকত শুধু `settings.provider_disabled` (মিরর settings টেবিল ছোঁয় না)। আর source='db' রো বাঁচত, কারণ `updateDbProvider` enabled ছোঁয় না।

নতুন ক্রমে disabled আগে পড়ে, `p.enabled = false` বসিয়ে, তারপর মিরর চলে — মিরর এখন সঠিক enabled লেখে।

**আচরণের বদল (জেনে রাখা):** বন্ধ env প্রোভাইডারের মডেল এখন DB ক্যাশ থেকে মুছে যায় (stale cleanup — সিডে upsert হয় না বলে পুরনো `updated_at` মুছে ফেলে)। ডেটা হারায় না — আবার চালু করলে ENV থেকে আবার সিড হয়। DB ক্যাশ, আর্কাইভ নয়।

## ফিক্স ২ — models-seed-এ enabled চেক ছিল না

ধাপ ২-এর extraction-এ আসল `syncModelsToDb`-এর লাইন ১৪৭৮ (`if (p.enabled === false) continue;`) বাদ পড়েছিল। বুট টেস্টেই ধরা পড়েছে: বন্ধ প্রোভাইডারের মডেলও সিড হচ্ছিল (synced ৪, হওয়ার কথা ২)। ঠিক করা হয়েছে + টেস্ট যোগ হয়েছে (ধাপ ২-এর ডক §৫-এ সংশোধনী নোট দেখো)।

## ব্যর্থতার নিয়ম

| পরিস্থিতি | আচরণ |
|---|---|
| DB ফাইল নেই, DB_BOOTSTRAP ≠ ১ | fatal (exit ৭৮) — নিজে থেকে DB বানায় না |
| DB ভাঙা (quick_check ≠ ok) | throw — সারানো হয় না |
| DB read ব্যর্থ (loadModels) | throw — পুরনো WARN-এ এগিয়ে যাওয়া বাদ |
| ENV-তে কোনো মডেল নেই | সিড ০ — বুট চলে, resolution পরে model-not-found দেয় |
| সব প্রোভাইডার বন্ধ | বুট চলে, servedModels খালি |
| সিড/মিরর/এজেন্ট ধাপে ভুল (নাম নেই, model mismatch) | throw + exit ১, বার্তাসহ |

## বুটের বাইরে যা রইল (boot-wiring.js-এ নেই)

- `loadRuntimeConfig` (৪৪৫): `settings.runtime_config` → sessionVerifyUrl, logLevel, antiDoteEnabled, allowedOrigins (DOMAIN_CFG.corsOrigins + verifier origin-এর সঙ্গে merge)। শুধু পড়া, সিড নয় — api.js-এই থাকবে।
- `loadUsageFromDb` (১২৫৩৮): model_stats/agent_stats/provider_stats + request_log গণনা → STATS। শুধু পড়া — api.js-এই থাকবে।
- `providerRegistry.setDatabase(MODELS_DB)` (১৩৩৪): টুল রেজিস্টার একই DB হ্যান্ডেল ভাগ করে — এটা বুটের অংশ, সিডের নয়।
- `settings` টেবিলের DDL নিশ্চিত হয়েছে (১৩৩৬–১৩৩৮): `key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER DEFAULT 0` — db-schema.sql-এ যোগ করা হয়েছে।

## ছোট পাওয়া — :3000 কমেন্টে

`loadRuntimeConfig`-এর কমেন্ট (৪৬০–৪৬১): "This keeps a local verifier on :3000 usable…" — listen পোর্ট নয়, verifier URL-এর উদাহরণ। তবু হার্ডকোড-পোর্ট নিয়মে কমেন্টেও লিটারাল পোর্ট থাকা উচিত নয় — "the configured verifier port" লেখা উচিত।

## মাইগ্রেশন তালিকা (zombiebd প্রজেক্ট রিপোতে, ভাইয়ার নিজের কাজ)

- বুট ব্লক ১৭৪৮৫–১৭৫১৪ → একটাই `boot({db, providers, agents})` ডাক।
- মুছবে: `ensureModelsRegistry` (৪৫৮৯), `seedAgentsFromPersonas` (৪৪০৪), `ensureAgentsRegistry` (৪৫২৫), `seedRegistryFromRemote` (৪৪৪৮), `syncAgentPersonas` (সংজ্ঞার জায়গা UNVERIFIED)।
- ভেতরে যাবে: `loadModelsFromDb` → `loadModels`, `syncEnvModelsToDb`-এর মডেল অংশ → `seedModels`, মিরর অংশ → `syncProviders`, `loadProvidersFromDb` → `loadDbProviders`, `normalizeProviderPriorities` → `normalizePriorities`, `refreshFreeModels` (api.js) → `servedModels` (নাম বদল — নীতি দেখো)।
- `providerKey` (১৭৪৬) থাকে — providerSecretStore লাগে, আলাদা ধাপ।

## টেস্ট (Node, in-memory DB)

`provider/models/test-boot-wiring.js` — সব PASS। সেটআপ: settings-এ opencode বন্ধ, custom1 DB রো (চাবি ENC-XXX, কাস্টম URL, models 'old')। প্রমাণ:

- modelsSeeded ২ (groq c + custom1 x); বন্ধ opencode-র a/b সিড হয়নি — ফিক্স ২-এর প্রমাণ।
- opencode রো `enabled = 0` (মিরর বন্ধ অবস্থা বাঁচিয়েছে) — ফিক্স ১-এর প্রমাণ।
- custom1-র চাবি/URL/নাম অপরিবর্তিত, models 'old' → 'x'।
- servedModels `["c", "x"]`; priorities ৬,২,৫ → ১,২,৩ (৩টা বদলেছে)।
- agentsSeeded ২, rulesSeeded ৬; loadModels রাউন্ড-ট্রিপ ২ রো।
- CLI রিগ্রেশন: `bootstrap-seed.js` একা চালিয়ে `{"ok": true, agents: 2, rules: 6}` — রিফ্যাক্টরে CLI ভাঙেনি।

সব স্যুট একসাথে: boot-wiring + models-seed + provider-mirror + model-registry — সব PASS।

## নাম বদল: FREE_MODELS → servedModels (ভাইয়ার নীতি, ২০২৬-১১-৩০)

“ফ্রি” বলে ক্যাটাগরি নেই — এই তালিকা আসলে লাইভ ক্যাটালগ যা দেয়, তার সব মডেল। তাই আমাদের মডিউলে নাম `servedModels`। api.js-এ নাম বদলের সারফেস: ভেরিয়েবল `FREE_MODELS` (২৮৭৪), ফাংশন `refreshFreeModels` (২৮৮৫), ডাক ৮ জায়গায় (১৬৪৪, ১৬৯৬, ২৩৩৬, ২৪২৬, ২৫২৭, ২৫৮৬, ২৮২৬, ২৮৬৫), কমেন্টে FREE_MODELS[0] (১৬৬৩, ২৯২২), পরিসংখ্যানে `FREE_MODELS.length` (১২২৭৫)। একই নীতিতে “Local LLM Bridge” (৯৯৬–১০০১) শুধু একটা প্রোভাইডার — নামে Bridge, ক্যাটাগরিতে নয়। বিস্তারিত নীতি PLAN-V2-এর §১০-এ।

## bootstrap-seed.js রিফ্যাক্টর (ফেজ A ধাপ ৩-এর ফাইল)

আগে ফাইলটা শুধু CLI স্ক্রিপ্ট ছিল — require করলেই main() চলত। এখন `seed({db, schemaPath, agentsDir, personasDir, ethicsPath})` এক্সপোর্ট করে (খোলা db হ্যান্ডেল নেয়, নিজে খোলে না, বন্ধও করে না); CLI আচরণ একই (`require.main === module` গার্ড)। ধাপ ৩-এর ডকে সংশোধনী নোট যোগ করা হয়েছে।

## UNVERIFIED

- `providerSecretStore` এনক্রিপশনের ভেতর — পড়া হয়নি (মিরর চাবি ছোঁয় না)।
- `callModel("")`-এর আচরণ — ধাপ ১ থেকে বাকি।
- লাইভ যাচাই (Colab) — ফেজ B শেষে একসাথে।
