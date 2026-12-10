# ফেজ AT — Service mapping + DB service groups (audio/video/image) + frontend upload test + zombie README in English

তারিখ: ২০২৬-১২-১১। নির্দেশ: ভাইয়ার সরাসরি সিদ্ধান্ত (২০২৬-১২-১১ ০০:৫৫) — (১) নতুন service-mapping ফাইল + ডেটাবেজ থেকে audio/video/image সার্ভিস গ্রুপ আলাদা করা; অডিও প্রসেস করা রুট শুধু সেই সার্ভিসে ম্যাপ করা মডেলই খুঁজবে, সেই প্যারামিটার দিয়ে; না পেলে উত্তরে সরাসরি বলবে; ভবিষ্যতে মডেল যোগ করে audio সার্ভিসে ম্যাপ করলেই কাজ করবে — কোড বদল লাগবে না। (২) সব clean-test, frontend থেকে upload-সহ, যাতে সঠিক রুট কাজ করে প্রমাণ হয়। (৩) শুধু zombie প্রজেক্টে README পেশাদার ইংরেজিতে — পুরনো ZombieBD README যেমন ইংরেজিতে লেখা ছিল; ডেভেলপমেন্ট ফেজের বাংলা লেখা zombie রেপোতে থাকতে পারবে না, কারণ zombie হলো সম্পূর্ণ/পাবলিক মুখ। (৪) দুটোতেই পুশ — এই ফেজে প্রস্তুত, মেইন চ্যাটে ভাইয়ার tap-এ।

## ১. Service-mapping ফাইল — `lib/service-mapping.js` (২৯৭ লাইন, নতুন)

পথের যুক্তি: `lib/` — শেয়ার্ড ইনফ্রা; ম্যাপিং `api.js` (রুট), `provider/` (capabilities), `lib/admin-routes.js` (অ্যাডমিন) — তিন জায়গা থেকে পড়া হয়, তাই কোনো এক রুট বা প্রোভাইডার ফোল্ডারে নয়। এক ফাইল, এক সত্যের উৎস (single source of truth)।

ফ্রোজেন `SERVICES` — তিন সার্ভিস, প্রতিটির description + params (input/model/output) + seed নিয়ম:

| সার্ভিস | params | seed নিয়ম |
|---|---|---|
| `audio` | input: audio file (multipart) / model / voice; output: transcription / speech | কোনো মডেল নয় — DB-তে মডেলের audio/video capability flag নেই; অ্যাডমিন স্পষ্টভাবে ম্যাপ করে |
| `video` | input: prompt / model; output: video | কোনো মডেল নয় — একই কারণে |
| `image` | input: image_url / model; output: image understanding | `supports_media = 1` evidence থেকে — flag-যুক্ত মডেল seed হয় |

Export: `SERVICES`, `SERVICE_IDS`, `isService`, `ensureServiceTables`, `seedServiceGroups`, `syncServiceMappings`, `listServices`, `findServiceModels`, `isModelMapped`, `resolveServiceModel`, `mapModel`, `unmapModel`।

Resolution semantics (`resolveServiceModel`): সার্ভিস খালি → `{ok:false, reason:"no-service-model"}` — চাওয়া alias যাই হোক; সার্ভিসে মডেল আছে কিন্তু চাওয়া মডেল ম্যাপ করা নয় → `model-not-mapped` (৪০০); অচেনা alias → `unknown-model` (৪০৪); নইলে প্রথম ম্যাপ করা মডেল (বা চাওয়া ম্যাপ করা মডেল)।

## ২. DB স্কিমা — `lib/foundation/db-schema.sql`

দুটো টেবিল:

- `service_groups` — `service` PK, `description`, `params` JSON, `updated_at`
- `service_models` — `service`, `provider`, `model`, `source` (`'seed'`|`'admin'`), `created_at`, `updated_at`, PK(service, provider, model)

Migration নিয়ম (DB-first): বুট ধাপ `"services"` (`"seed"`-এর পরে) `seedServiceGroups(state.db)` ডাকে — তিন সার্ভিস insert + `syncServiceMappings` — seed row-ই শুধু reconcile করে; admin row কখনো মোছা হয় না, admin-এর mapping কখনো overwrite হয় না। `syncServiceMappings` `{added, removed}` ফেরায়।

অ্যাডমিন রুট (`lib/admin-routes.js`, admin-only — non-admin ৪০৩):

- `GET /api/admin/services` — সার্ভিস + ম্যাপিং তালিকা
- `POST /api/admin/services/:service/models` — body `{provider, model}` — ৪০৪ unknown-service / model-not-served
- `DELETE /api/admin/services/:service/models` — একই body

একটা ভুল ধরা পড়ে ঠিক করা হয়েছে: প্রথম এডিটে হ্যান্ডলার ব্লক ভুল করে `isRoutingRoute`-এর ভেতরে পড়েছিল — ধরা পড়ে `handle()`-এ সরানো হয়েছে; `node --check` পাস।

## ৩. রুট ওয়্যারিং — সার্ভিস অনুযায়ী

### audio — `POST /v1/audio/transcriptions` + `POST /v1/audio/speech`

পুরনো `findAudioProvider()` মোছা। নতুন হেল্পার `resolveServiceRoute(service, modelAlias)` + `serviceModelAlias(raw, contentType)` (JSON body বা multipart "model" text field থেকে alias)। দুটো রুটই raw body পড়ে service lookup দিয়ে উত্তর দেয়:

- খালি সার্ভিস → ৫০১, সার্ভিসের নাম ধরে — "no model is mapped to the audio service"
- ম্যাপ করা আছে কিন্তু অ্যাডাপ্টার নেই → ৫০১ "audio transcription/speech is not implemented for this provider" (ভান করা হয়নি — ক্যানড প্রোভাইডার দিয়ে অডিও বানানো হয়নি)

### video — `POST /v1/video/generations` (নতুন রুট)

একই প্যাটার্ন, fail-closed। `video` সার্ভিসে শূন্য মডেল ম্যাপ করা, কোনো ভিডিও প্রসেসিং বানানো হয়নি — যেকোনো ভিডিও অনুরোধ ৫০১, সার্ভিসের নাম ধরে।

### image — মিডিয়া গেট এখন service-group lookup

`callModel` আর `callProviderStreamOnce`-এর মিডিয়া গেট এখন `isModelMapped(state.db, "image", provider, model)` — সরাসরি `supports_media` কুয়েরি নয়। `provider/index.js` `capabilitiesFor` আর `provider/models/model-registry.js` `capabilitiesFor`-এর media-ও একই lookup। `supports_media` flag এখন শুধু mapping-এ খাওয়ানো evidence, গেটের bypass নয়।

একটা ভুল ধরা পড়ে ঠিক করা হয়েছে: `provider/index.js`-এ `custom` require ভুল করে replace হয়ে গিয়েছিল (add-এর বদলে) — ফিরিয়ে আনা হয়েছে; AS টেস্ট ৩৯ fail থেকে আবার সবুজ।

অন্যান্য: `GET /` এন্ডপয়েন্ট তালিকায় video + admin service রুট যোগ; `capabilities` import-এর মরা destructure মোছা। `node --check api.js` পাস।

### Future-model নিয়ম — গঠন দিয়েই ধরে

মডেল যোগ + সার্ভিসে ম্যাপ (seed ফাইল বা অ্যাডমিন রুট) → রুট কোড বদল ছাড়াই খুঁজে পায়। প্রমাণ: `tests/test-phase-at.js` (c) — দ্বিতীয় মডেল ম্যাপ করলে audio রুট সেটাই খুঁজে পায়।

## ৪. টেস্ট — প্রমাণ

### নতুন প্রুফ টেস্ট — `tests/test-phase-at.js` (পোর্ট ৫০৭২/৫১৮৬, ক্যানড প্রোভাইডার, a–f)

- বুটে তিন খালি সার্ভিস seed হয়
- খালি-সার্ভিস ৫০১ (JSON, multipart, চাওয়া alias, অচেনা alias, alias ছাড়া)
- অ্যাডমিন map/unmap + future-model নিয়ম (দ্বিতীয় মডেল ম্যাপ → রুট কোড বদল ছাড়াই খুঁজে পায়)
- image সার্ভিস — evidence দিয়ে আর অ্যাডমিন ম্যাপিং দিয়ে
- frontend-আকৃতির FormData upload
- `GET /` নতুন এন্ডপয়েন্ট তালিকায় দেখায়

Alias→model তথ্য (টেস্ট যার ওপর নির্ভর করে): team-sync → `minimaxai/minimax-m3.1-flash`; code-arch → `nvidia/nemotron-3.5-bolt-e4b`।

**চালানো হয়েছে ২০২৬-১২-১১: ৪২/৪২, প্রথম রানেই।**

### পুরনো টেস্ট আপডেট

- `tests/test-phase-as.js` মিডিয়া সেকশন — এখন `supports_media` flag সেট/মোছার পর `syncServiceMappings(state.db)` ডাকে (evidence→mapping→gate); পুনরায় যাচাই **৭১/৭১**।
- `provider/models/test-model-registry.js` — Phase AT assertion যোগ (mapping media on/off করে; flag + sync seed row খাওয়ায়; flag মোছা + sync row মোছে); fixture-এ আসল স্কিমার `enabled` কলাম যোগ (mapModel-এ enabled model row লাগে)।

### ফুল স্যুট — ২০২৬-১২-১১

`bash tools/run-all-tests.sh` (সরাসরি চালালে Permission denied, exit 126 — `bash` দিয়ে চালাতে হয়)। **৩,৬৪২ assert, ০ fail, ৬৭ ফাইল OK** — ৩,৩৮৫ counter + ১৫২ static + ১০৫ AR। Static গোনার নিয়ম: পাঁচ counter-less `provider/models/` ফাইলে `grep -c "assert\."` = ১৫২ (AS ছিল ১৪৩; +৯ AT assertion — ৫ capabilitiesFor/map/unmap + ২ sync + ২ capabilitiesFor)। সম্পূর্ণ লগ: `~/workspace/your_files/phase-at-test-log.txt`।

### লাইভ বুট — ২০২৬-১২-১১

start-all চেক `LIVE_BOOT_STARTALL_OK` (health ২০০, trust হেডার, models alias-only, chat ২০০ alias)। প্রথম চেষ্টায় `timeout 25 node api.js` একই exec-এ মারা গিয়েছিল SIGTERM-এ ৬৪৫ms-এ (exec-টাই মরেছিল, সার্ভার নয়); detached ব্যাকগ্রাউন্ড প্রসেস + PID kill দিয়ে পুনরায় — direct বুট কাজ করে: health ২০০, `GET /` `/v1/video/generations` + `/api/admin/services/*` তালিকায় দেখায়। সম্মিলিত লগ (৪৯ লাইন): `~/workspace/your_files/phase-at-boot-log.txt`। ৫০৫০–৫০৫২-এ কোনো stray listener নেই।

### Frontend-shape টেস্ট — `tools/frontend-shape-check-at.js`

আলাদা Node প্রসেস, global fetch + FormData (ব্রাউজার frontend ঠিক যা পাঠায়) — গেটওয়ে পোর্ট ৫০৭৩, ক্যানড প্রোভাইডার ৫১৮৭, fresh temp DATA_DIR; লগ argv[2] পাথে। **২০২৬-১২-১১: ৭/৭ চেক পাস** — services list ২০০, FormData text upload ২০০, attachment-সহ chat ২০০, transcriptions খালি-সার্ভিস ৫০১, admin map ২০০, transcriptions ম্যাপ-করা মডেল ৫০১ (অ্যাডাপ্টার), video ৫০১। ট্রান্সক্রিপ্ট: `~/workspace/your_files/phase-at-frontend-log.txt`।

### HTML upload টেস্ট পেজ — `~/workspace/your_files/at-frontend-upload-test/at-frontend-upload-test.html`

standalone পেজ (artifact দিয়ে বানানো — সরাসরি `muse.write`-এ নতুন HTML ফাইল বানানো যায় না, ফাইল প্রিভিউ স্ক্রিপ্ট ব্লক করে; রুট `artifact.create_web_static` + `artifact.export`)। Artifact slug `at-frontend-upload-test`; builder যাচাই করেছে (desktop + mobile, overflow নেই, console error নেই)। configurable gateway URL (ডিফল্ট http://127.0.0.1:5050), x-api-key ফিল্ড, optional model alias (ডিফল্ট team-sync), file picker + drag-and-drop, বোতাম: Upload (multipart /api/chat/upload), Transcribe (multipart file+model /v1/audio/transcriptions), Speech (JSON /v1/audio/speech), Video (JSON /v1/video/generations), List services (GET /api/admin/services); method, পূর্ণ URL, status, elapsed, request summary, raw response text, copy + clear; CORS নোট — `tools/frontend-shape-check-at.js`-কে no-browser প্রমাণ হিসেবে দেখায়।

সীমা (সৎ নোট): audit sandbox-এ কোনো গেটওয়ে চলে না, তাই builder-এর probe-এ Upload (ফাইল ছাড়া) 'no file' এন্ট্রি দিয়েছে, List services-এ GET এন্ট্রি পূর্ণ URL-সহ `http://127.0.0.1:5050/api/admin/services` দেখিয়েছে, 'no response' status + CORS/gateway-down ব্যাখ্যা — লাইভ 2xx multipart round-trip সেখানে যাচাই হয়নি; সেটা মেইন এজেন্টের চূড়ান্ত visual প্রমাণ। Speech body `{input, voice, model}`, video body `{prompt, model}`।

### হিডেন চর + কোডে বাংলা — ২০২৬-১২-১১

- হিডেন চর: `.verify/` মুছে প্রথমে; `python3 tools/check-hidden-chars.py --root. --out /tmp/phase-at-hidden-chars.txt` → ৫১০ ফাইল, **৫৪ suspect, বেসলাইন ৫১; AT-বদলানো ফাইলে ০**। বাড়তি ৩টা টেস্ট-রানের বাইনারি DB (`data/models.db`, `models.db-shm`, `models.db-wal`); বাকি সব জানা false positive (আগে থেকে থাকা ডক, চেকারের নিজের homoglyph টেবিল, `skills/skills.db`)।
- কোডে বাংলা: AT-বদলানো ১০ ফাইলে ০ (Python regex `[\u0980-\u09FF]`): `lib/service-mapping.js`, `api.js`, `provider/index.js`, `provider/models/model-registry.js`, `lib/admin-routes.js`, `tests/test-phase-as.js`, `provider/models/test-model-registry.js`, `tests/test-phase-at.js`, `tools/frontend-shape-check-at.js`, `lib/foundation/db-schema.sql`।
- `node --check` বদলানো ৯ JS ফাইলে পাস।

### টেস্ট ফাইলে বাংলা — সম্পূর্ণ তালিকা (লুকানো হয়নি)

AT কোনো বাংলা যোগ করেনি। রানবুক + fresh tree — দুটোতেই একটাই জায়গায় বাংলা আছে, আগে থেকে:

- `tests/test-phase-ap.js` — ৯ বাংলা অক্ষর — D-28 গার্ডের assertion string literal: README কখনো "পুশ হয়নি" দাবি করে না (fresh tree-তে একই গার্ড আরও বিস্তৃত — README-তে "পুশ হয়নি" কোথাও নেই)। এটা লজিক বা আইডেন্টিফায়ার নয়, শুধু assertion string।

## ৫. zombie README পেশাদার ইংরেজিতে (fresh tree ONLY)

`~/workspace/zombie-fresh/README.md` — ৬২০ লাইন, ৩,৩২৭ শব্দ, ২৩,৯৯৫ বাইট, **০ বাংলা অক্ষর**, "পুশ হয়নি" নেই (D-28 গার্ড এটা দাবি করে)। একই যাচাই করা A-to-Z কাঠামো, একই কমান্ড, একই যাচাই করা সংখ্যা (স্যুট ৩,৬৪২, ৬৭ ফাইল; api.js ৪,৬৫৫ লাইন), একই UNVERIFIED চিহ্ন (Caddy install/validate + TLS via Caddy, লাইভ-মডেল উত্তর, লাইভ DuckDuckGo, এডিটর MCP connect), একই skills.db নোট + import কমান্ড। পুরনো zombiebd README কপি করা হয়নি (তার read আগেই safety check-এ ফেল করেছিল; যাচাই করা কাজ থেকে লেখা)।

বাংলা মূল থেকে সংশোধন: MCP সেকশন ঠিক করা হয়েছে (AS থেকে POST /mcp লাইভ; HTTP/UDS-এ এডিটর connect UNVERIFIED; WS MCP-ই কাজের পথ); verify সেকশন এখন `tools/live-boot-check-startall.js` ব্যবহার করে (বাংলা README-তে পুরনো AR চেকের নাম ছিল); নতুন "Service groups" সেকশন (audio/video/image টেবিল, নিয়ম, admin map/unmap curl, future-model নিয়ম) + নতুন "Audio and video (service groups)" + "File upload" curl সেকশন; মিডিয়া গেট এখন image-service mapping হিসেবে বর্ণনা করা (`supports_media` evidence থেকে seed হয়)।

fresh tree-র `document/`-ও পেশাদার ইংরেজিতে অনুবাদ করা হয়েছে — একই তথ্য, zombie রেপোর ডকে বাংলা ০:

- `document/INDEX.md` (৬২ লাইন) — গ্যাপ ৫২/৪০/১৭/২১/০/২, api.js ৪,৬৫৫ লাইন, স্যুট ৩,৬৪২ / ৬৭ ফাইল, মাপা per-folder ফাইল সংখ্যা, দুটো stale count-এর সংশোধন নোট।
- `document/RUNBOOK.md` (১৬৫ লাইন) — একই ১২ সেকশন; §১০ AT state-এ আপডেট (api.js ৪,৬৫৫, স্যুট ৩,৬৪২, শেষ পুশ Zombie-Coder `8a8beff3` sync ৭৮ — ফেজ AS; ফেজ AT এই tree-তে আছে, এখনো পুশ হয়নি; মডেল সার্ভার ২০২৬-১২-০৭ থেকে down)।
- `document/STATUS.md` (১০১ লাইন) — বাংলা ১০৮-লাইন মূলের প্রতিটি এন্ট্রি, একই ক্রমে (মাঝে ভুল জায়গায় থাকা "## UNVERIFIED" সেকশনে Phase O এন্ট্রি-সহ, শেষে ২০২৬-১২-১১-এর AT এন্ট্রি, state পুশ হয়নি)। অনুবাদে একটা ফিক্স: Phase R এন্ট্রিতে উদ্ধৃত ৪ বাংলা অক্ষর ("tray"-এর বাংলা শব্দ) বর্ণনা দিয়ে বদলানো হয়েছে — ফাইলে এখন বাংলা ০।
- `document/FEATURE-GAP-CHECK.md` (২৭১ লাইন) — header/intro, progress টেবিল, remaining-gaps প্যারাগ্রাফ (AT নোট-সহ: AT পুরনো-ফিচার gap row বদলায় না, সংখ্যা ৫২/৪০/১৭/২১/০/২ থাকে), baseline, status-meanings টেবিল, মূল টেবিলের ১–১৩২ সব row, GAP LIST, summary, ৫ লাইন, extra notes + AT নোট। Summary টেবিলের stale সংখ্যা ঠিক করা হয়েছে (৪৯/৩৭/২৬/১৮ → ৫২/৪০/১৭/২১/০/২) — Phase AN থেকে stale ছিল, progress প্যারাগ্রাফে আগেই সঠিক সংখ্যা ছিল।

Divergence নোট: runbook কপিগুলো বাংলা-ই থাকে — fresh tree এখন ইংরেজি, runbook বাংলা। দুটোর মধ্যে পার্থক্য ইচ্ছাকৃত।

Fresh-tree sync: AT-র ১০ ফাইল runbook থেকে `~/workspace/zombie-fresh/`-এ কপি করা হয়েছে; `diff -rq` শুধু ইচ্ছাকৃত পার্থক্য দেখায় (runbook-only docs/.zombie/.zombiecoder, README/INDEX/RUNBOOK/STATUS ডিজাইন অনুযায়ী আলাদা, আর জানা D-28 divergence `tests/test-phase-ap.js`-এ — fresh ফর্ম গার্ড করে README কখনো কোনো ফেজ unpushed দাবি করে না, runbook-এর AO-only চেকের চেয়ে বিস্তৃত; backport দরকার নেই, নোট করা আছে)। Fresh-tree ফাইল সংখ্যা `find <dir> -type f` দিয়ে মাপা: agent ১০, deploy ৫, external-mcp ১৩, external-tools ১, lib ৪১, modules ৯১, normalizer ২, provider ২৯, public ২, scripts ২৮, skills ৩, tests ৫৯, tools ৪২, transport ৯, universal-adapter ৯; মোট ৩৫৬ ফাইল (৩৫৫ pushable + `skills.db` বাদ)। বাংলা INDEX-এ দুটো stale count ছিল (lib ৪১ লেখা ছিল service-mapping আসার আগে — ৪০ হওয়া উচিত ছিল; tools ৪০ লেখা ছিল frontend-shape check আসার আগে — ৪১ হওয়া উচিত ছিল); ইংরেজি INDEX সেগুলো ঠিক করে।

Fresh-tree pristine যাচাই: `/tmp/zombie-fresh-verify`-তে কপি (`.env` নেই, `data/` নেই); ফুল স্যুট ৩,৩৮৫ counter, ০ fail; start-all বুট `LIVE_BOOT_STARTALL_OK`। লগ: `~/workspace/your_files/zombie-fresh-at-test-log.txt`, `~/workspace/your_files/zombie-fresh-at-boot-log.txt`।

## ৬. বদলানো ফাইল (১০টা)

| ফাইল | বদল |
|---|---|
| `lib/service-mapping.js` | নতুন — ২৯৭ লাইন, SERVICES + resolver + admin helpers |
| `lib/foundation/db-schema.sql` | `service_groups` + `service_models` টেবিল |
| `api.js` | ৪,৫৮৫ → ৪,৬৫৫ লাইন (+৭০) — require, বুট ধাপ `services`, মিডিয়া গেট, audio/video রুট, `GET /` তালিকা |
| `provider/index.js` | `capabilitiesFor` media → `isModelMapped`; `custom` require ফিরিয়ে আনা (ভুল ধরে ঠিক) |
| `provider/models/model-registry.js` | `capabilitiesFor` media → `isModelMapped` |
| `lib/admin-routes.js` | GET/POST/DELETE `/api/admin/services/*` (admin-only) |
| `tests/test-phase-as.js` | মিডিয়া সেকশনে `syncServiceMappings` |
| `provider/models/test-model-registry.js` | AT assertion + fixture-এ `enabled` কলাম |
| `tests/test-phase-at.js` | নতুন — ৪২/৪২ |
| `tools/frontend-shape-check-at.js` | নতুন — ৭/৭ frontend-shape চেক |

## ৭. গ্যাপ চেক — বদলায়নি

COVERED-NEW ৫২, WIRED-COPIED ৪০, PRESENT-NOT-WIRED ১৭, PARTIAL ২১, GAP ০, DROPPED ২ (মোট ১৩২)। AT পুরনো-ফিচার gap row বদলায় না — service groups নতুন capability routing, পুরনো api.js-এর row নয়।

## ৮. পুশ প্রস্তুতি (পুশ হয়নি)

- Runbook manifest: `~/workspace/phase-at-push-paths.txt` (NUL-separated, ঠিক এক trailing NUL, সব পাথ যাচাই করা)
- Fresh manifest: `~/workspace/zombie-fresh-push-paths.txt` (একই ফরম্যাট; প্রত্যাশা ৩৫৫ পাথ: AS-এর ৩৫২ + ৩ নতুন AT ফাইল — `lib/service-mapping.js`, `tests/test-phase-at.js`, `tools/frontend-shape-check-at.js`)
- পুশ শুধু মেইন চ্যাটে, ভাইয়ার tap-এ। এই ফেজে কোনো পুশ হয়নি।

## ৯. UNVERIFIED / খোলা

- লাইভ অডিও/ভিডিও — কোনো অডিও/ভিডিও-সক্ষম প্রোভাইডার/অ্যাডাপ্টার নেই; মডেল সার্ভার down (Cloudflare 1033, শেষ চেক ২০২৬-১২-১০ ১৯:০৫)। অডিও রুট ম্যাপ-করা মডেলেও ৫০১ দেয় (অ্যাডাপ্টার নেই) — এটা ডিজাইন, ভান নয়।
- Caddy install/validate + TLS via Caddy, লাইভ-মডেল উত্তর, লাইভ DuckDuckGo, এডিটর MCP connect — এই হোস্টে যাচাই করা যায় না।
- লাইভ 2xx multipart round-trip ব্রাউজারে — HTML পেজ তৈরি, মেইন এজেন্টের চূড়ান্ত visual প্রমাণ বাকি।
- `caps.stream` enforce হয় না (জানা গ্যাপ); অ্যাডমিন প্যানেল #৯০/#৯১ (Phase M rework লাগবে); auto-SSOT #২৮; UDS bind-vs-remove; skills.db `zombie`-তে বাদ (বাইনারি — UTF-8-only push route)।
- ৩৫৫ stale ফাইল cleanup (ভাইয়ার মেশিনে চালানো বাকি) + ব্রিজের ৩টা ফাইল আলাদা করে মুছতে হবে (৩৫৫ → ৩৫৮)।
