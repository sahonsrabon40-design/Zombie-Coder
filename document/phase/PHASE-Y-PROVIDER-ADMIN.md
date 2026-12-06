# ফেজ Y — Provider Admin (গ্যাপ #২০)

- তারিখ: ২০২৬-১২-০৫
- স্কোপ: provider save/test/sync/validate/delete + admin list — পুরনো `api.js` ২০৭৮–২৬১৯ লাইনের ফিচার, thin gateway-এ নতুন করে বানানো।
- পুশ হয়নি — পুশের পথ `~/workspace/phase-y-push-paths.txt`-এ।

## কী বানানো হয়েছে

নতুন মডিউল `provider/provider-admin/provider-admin.js` (`createProviderAdmin({db, health, probeModels, now})`):

- `listProviders()` — `providers` টেবিলের মার্জ করা ভিউ (env-মিরর + DB row) + health snapshot + প্রতি row-তে `hasKey`/`keySource`। চাবি কখনো ফেরত দেয় না, লগেও লেখে না।
- `saveProvider(body)` — পুরনো validation (id regex, type set, custom_N ⇒ openai, baseUrl-or-socketPath, URL http/https পার্স হতে হবে)। `apiKey` দিলে LIVE probe করে (`/v1/models` ইত্যাদি) তারপর persist করে; ফেল করলে ৪০০, এরর টেক্সটে চাবি থাকে না। চাবি AES-256-GCM (`enc:v1:`) দিয়ে `lib/secret-store.js`-এ encrypt করে; নতুন চাবি না দিলে পুরনো চাবি বাঁচে, `clearKey` মুছে দেয়। Explicit priority holder-কে সরায় (swap), তারপর `normalizePriorities` দিয়ে ১..N renumber। envDisabled থাকলে off-ই থাকে। save-এর পর provider-এর model `models` টেবিলে mirror হয়, আর `state.served` refresh হয় — তাই চ্যাট restart ছাড়াই চলে।
- `testProvider(body)` — body-র config দিয়ে probe করে, না থাকলে saved DB row (decrypt করা চাবি) থেকে নেয়। persist শুধু `persist:true` AND row আছে AND `source='db'` হলে। ফলাফল health ledger-এ লেখে (ok → `markSuccess`, fail → `markFailure`)। ফিরতি `{ok, id, count, models, persisted, ms}`; ফেল করলে ৫০২, safe এরর (চাবি নেই, Authorization হেডার নেই, raw upstream body নেই — strip করা হয়)।
- `syncProviders(body)` — এক provider (`b.id`) বা সব `source='db'` provider; disabled skip করে; প্রতিটার live model list probe করে reconcile + persist করে, stale model row prune করে। ফিরতি `{ok, changed, results}`। ENV-ও আবার পড়া হয় (api রুটে `syncProviders` from provider-mirror + `buildEnvProviders` — বুটের seed ধাপের একই list)।
- `deleteProvider(id)` — DB row না থাকলে ৪০৪; `source != 'db'` হলে ৪০০ ("environment-defined; edit .env"); builtin id হলে ৪০০ ("cannot be deleted; disable it instead")। **Delete নিয়ম: provider-এর row-এর সাথে তার models row-ও মোছা হয়** — মোছা provider কিছু serve করে না, আর stale models row থাকলে চ্যাট সেদিকে route হতো। custom_N মুছে গেলে env-এ define থাকলে env mirror থেকে ফিরে আসে।
- `validateProvider(body)` — কোনো live call নেই। চেক: id format, type, baseUrl parse (http/https) বা socketPath, models list-এর shape, `requiresKey` বনাম চাবির উপস্থিতি (loopback/llamacpp ⇒ চাবি optional — `providerRequiresKey` অনুযায়ী)। ফিরতি `{ok, errors[]}`।
- `providerSummary(id, row)` — শুধু সেই ফিল্ডগুলোই যা thin gateway সৎভাবে ভরতে পারে: id, name, type, baseUrl, socketPath, priority, enabled, envDisabled, models count, modelList, source, hasKey, keySource, requiresKey, status/lastProbeAt/lastSuccessAt/lastFailureAt/healthy (health ledger থেকে)। বাদ দেওয়া হয়েছে: requests/errors/success_pct/last_used/last_error (এই মডিউলে ওয়্যার করা per-provider stat store নেই), capabilities আর modelStates (model toggle-এর স্কোপ, #২০-র নয়)।

রুট (api.js-এ সরাসরি, ফেজ T ধাঁচে, admin-only — ফেজ M auth; non-admin → ৪০৩, চাবি ছাড়া → ৪০১):

- `GET /api/admin/providers` (list)
- `POST /api/admin/providers` `{action: "save"|"test"|"sync"|"validate"}` — অচেনা action → ৪০০
- `DELETE /api/admin/providers/:id`
- `GET /`-এর রুট লিস্টে তিনটে রুট যোগ করা হয়েছে।

## মার্জ নিয়ম (merge rule)

- বুটের "seed" ধাপ এখন runtime list বানায় env providers + DB row মার্জ করে: **env wins** — env যে id define করে, DB row সেই id-র জন্য shadowed হয়, দুবার আসে না; DB-only id আসে DB row থেকে (DB priority order-এ)।
- মার্জ `boot()`-এর আগেই হয় — কারণ `boot()` এই list থেকে models seed করে, আর `seedModels` stale model row prune করে। মার্জ পরে হলে DB-তে save করা provider-এর model প্রতিটা restart-এ মুছে যেত।
- Env list এক জায়গায় বানানো হয় — `buildEnvProviders(env)` (provider-admin-এ); বুটের seed ধাপ আর admin sync রুট দুজনেই সেটাই ডাকে। api.js-র পুরনো `PROVIDER_IDS` কনস্ট্যান্ট মুছে গেছে (BUILTINS-এর ডুপ্লিকেট ছিল)।
- `configForId` DB fallback: env-এ না থাকা id-র জন্য `providers` টেবিলের row পড়ে (চাবি decrypt করে, কখনো লগ করে না); env সবসময় আগে জেতে (builtin + env custom_N আগেই return করে)। DB fail করলে খালি config ফেরত দেয় (fail-closed), throw নয়।
- `lib/secret-store.js` ওয়্যার করা হয়েছে: api.js-র "db" বুট ধাপে `secretStore.configure(path.join(dataDir, ".provider-keys.key"))` — টেস্টে fresh temp DATA_DIR বলে কোনো key ফাইল শেয়ার হয় না।

## মাস্কিং সীমানা (masking boundary)

- Admin-only response-এ upstream model id থাকতে পারে (অপারেটরকে manage করতে দেখতেই হবে — পুরনো admin প্যানেল আর Step 3 admin-only-surface সীমানার মতোই)।
- সেই model id কখনো non-admin response, log, বা public `/v1/models`-এ যায় না (`/v1/models` alias শুধু)।
- চাবি কোথাও যায় না — কোনো response, log, এরর টেক্সট নয়। Save/test/sync-এর probe এরর `safeError` দিয়ে redact করা হয় (চাবির exact substring `[redacted]` হয়, ৫০০ অক্ষরে cap)।

## lib/admin-routes.js সিদ্ধান্ত

- `lib/admin-routes.js`-এ provider ব্লকগুলো (GET list, POST toggle/test/sync/save, DELETE) ছিল dangling dead code: ওরা `ctx.PROVIDER_CONFIG`, `ctx.providerSummary`, `ctx.testProviderFromAdmin`, `ctx.syncProvidersFromAdmin`, `ctx.saveProviderFromAdmin`, `ctx.deleteProviderFromAdmin`, `ctx.persistProviderDisabled`, `ctx.normalizeProviderPriorities`, `ctx.refreshFreeModels` ডাকত — thin gateway-এর কোনো caller এই ctx কখনো দেয়নি (api.js/start.js/lib/modules/provider কোথাও `admin-routes.js` require করে না)। ১৭-ফিল্ডের ctx adapter-এর আকৃতিই ভুল — তাই `handle()` ওয়্যার করার চেষ্টা করা হয়নি; রুট সরাসরি api.js-এ বানানো হয়েছে (ফেজ T ধাঁচে)।
- শুধু dangling provider ব্লকগুলো সরানো হয়েছে; পুরো ফাইল মোছা হয়নি (agents + models ব্লক আগের মতোই আছে)। `isRoutingRoute` থেকে provider রুটগুলো সরানো হয়েছে। জায়গায় একটা কমেন্ট আছে, নতুন মডিউল + api.js রুটের দিকে ইশারা করে।
- ওই ব্লকগুলোর env-lock নীতি (env-disabled provider reopen করা যাবে না) নতুন মডিউলের save পথে বেঁচে আছে (envDisabled হলে `enabled` false-ই থাকে)। toggle action ইচ্ছে করে বানানো হয়নি — #২০-র স্কোপের বাইরে (নিচে "করা হয়নি" দেখুন)।
- **লেগেসি চেক ভাঙা — সৎ রেকর্ড:** `tests/provider-panel-ops-check.js` আর `tests/provider-env-lock-check.js` ফেজ Y-র আগেই ফেল করছিল (বেসলাইন: panel-ops ৪ পাস / ২ ফেল, env-lock ৮ পাস / ৪ ফেল)। কারণ: ওরা পুরনো monolith-এর আচরণ pin করে — api.js-এ `nextCustomProviderId`/`testProviderFromAdmin` ইত্যাদি (thin rewrite-এর পর নেই), `/health`-এ `healthy: true` ফিল্ড (thin `/health`-এ নেই), `dist/manifest.json` freshness (dist নেই)। ফেজ Y-র পর: panel-ops ৩ পাস / ৩ ফেল, env-lock ৭ পাস / ৫ ফেল — প্রতিটায় একটা করে লাইন গেছে, কারণ ওই দুটো লাইন `lib/admin-routes.js`-এর সরানো provider ব্লকের text pin করত (`action === "test"` + `testProviderFromAdmin`, আর `provider.envDisabled === true`)। কাজটা api.js-এ আছে (test/sync অ্যাকশন `POST /api/admin/providers`-এ; envDisabled নীতি save-এ), শুধু চেক দুটো মৃত ফাইলটাকেই খুঁজছে — ওরা গোনা স্যুটের বাইরের `*-check.js` ফাইল, আগেই ফেল করছিল।

## Probe timeout

- অ্যাডাপ্টারগুলোর `listModels` ২০s hardcode করে, `cfg.timeout` মানে না (openai/ollama/gemini/llamacpp সবাই — পড়ে যাচাই করা)। তাই default prober `PROVIDER_ADMIN_PROBE_TIMEOUT_MS` (lib/env.js DEFAULTS, ১৫০০০) `Promise.race` দিয়ে enforce করে। Race শুধু অপেক্ষা থামায় — অ্যাডাপ্টারের নিজের রিকোয়েস্ট তার ২০s পর্যন্ত চলতে পারে; timeout-এর পর কোনো response ব্যবহার করা হয় না।

## পুরনো কোড থেকে ইচ্ছাকৃত পার্থক্য

- **Save-এ builtin id refuse করা হয়** (৪০০ `ENV_DEFINED`): পুরনো কোড builtin edit করতে দিত (in-memory config-ই বদলে যেত), কিন্তু thin gateway-এ `configForId` env-কে আগে resolve করে — builtin-এর DB row কখনো কার্যকর হতো না, তাই save নেওয়া মিথ্যে হতো। একই নিয়ম env-defined custom_N-এর ক্ষেত্রেও।
- **Sync-এ pinned model row prune করা হয় না** (`COALESCE(pinned,0)=0` শুধু): পুরনো sync prune pinned-ও মুছত; pin-এর মানেই "sync পেরিয়ে থাকবে"।
- **Models mirror-এ `seedModels` ব্যবহার করা হয়নি:** ওটা সব provider-এর stale row একসাথে মোছে — এক provider-এর জন্য ডাকলে বাকিদের model মুছে যেত। বদলে scoped mirror (`mirrorProviderModels` — শুধু ওই provider-এর upsert + prune)।
- **Socket-only provider-এ baseUrl placeholder:** পুরনো কোডের মতোই `http://localhost` — transport-এর URL parse লাগে, host socket-ই বহন করে।

## টেস্ট

- নতুন unit `provider/provider-admin/test-provider-admin.js` — ৭০/৭০ (save validation এরর, চাবি কোনো output/log-এ নেই, injected prober-এ test success/failure/timeout, sync, delete refusal (builtin/env/missing), validate এরর, priority swap, configForId DB fallback + env-wins, boot merge rule)।
- নতুন e2e `tests/test-phase-y.js` — ৪৭/৪৭ (ক্যানড provider, PORT ৫০৫০ — auth ৪০১/৪০৩, validate/test/save/sync/delete পুরো ফ্লো, restart ছাড়া চ্যাট, আসল restart-এর পরেও চ্যাট, delete-এর পর চ্যাট ৫০৩)।
- মোট যাচাই করা assert: **২,০৭৬, ০ fail (৪৩টা ফাইল — সব test-*.js; আগের ১,৯৫৯ + unit ৭০ + e2e ৪৭)**। গোনার নিয়ম আগের মতোই — `provider/models/`-এর ৫টা counter-ছাড়া ফাইলের ১৩৬ `assert.` স্ট্যাটিক গোনা; বাকি ১৬টা ফাইলের `N TESTS: ... passed` আকৃতির লাইনও গোনা হয়েছে।
- লাইভ বুট ok (PORT ৫০৫০, fresh DATA_DIR, key সেট করা হয়নি — health ok, servedModels ০, agents ৯; তিনটে নতুন রুটই অথ ছাড়া ৪০১; `GET /`-এর লিস্টে তিনটে রুট আছে; temp DATA_DIR মুছে ফেলা হয়েছে)।

## করা হয়নি / UNVERIFIED

- **"toggle" action নেই** — POST `{action: "toggle"}` এখন ৪০০। পুরনো প্যানেলের provider on/off সুইচ thin gateway-এ নেই; env-disabled reopen-এর ৪০৯ refusal-ও তাই নেই (তবে save-এ envDisabled off-ই থাকে)। আলাদা ফেজে লাগবে।
- **Disabled provider-এর models বুটে prune হয়:** `seedModels`-এর global stale-delete disabled provider-এর (env হোক বা DB) model row মুছে দেয় — এটা আগে থেকেই ছিল (ফেজ Y আনেনি)। Re-enable করলে আবার sync লাগবে।
- **Probe timeout-এ socket cancel হয় না:** `Promise.race` শুধু অপেক্ষা থামায়; অ্যাডাপ্টারের রিকোয়েস্ট নিজের ২০s deadline পর্যন্ত চলতে পারে (UNVERIFIED — abort handle অ্যাডাপ্টারে expose করা নেই)।
- **Health ledger in-memory:** restart-এ probe history মুছে যায় (আগের মতোই)।
- **লাইভ DuckDuckGo-র মতোই, আসল provider-এর বিরুদ্ধে live probe প্রমাণ বাকি** (ক্যানড সার্ভার দিয়ে যাচাই হয়েছে; CUSTOM_PROVIDER_1_KEY সেট করা হয়নি, তাই `/v1/mission` live test খোলাই আছে)।
- **পাজল নোট নম্বর:** টাস্কে "piece 81" বলা ছিল, কিন্তু ফেজ X আগেই টুকরো ৮১ নিয়েছে — তাই ফেজ Y-র টুকরো ৮২।
