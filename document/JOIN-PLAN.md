# জোড়া লাগানোর পরিকল্পনা — zombiebd কপি + আমাদের মডিউল (ভাইয়ার নির্দেশ, ২০২৬-১২-০২)

## অবস্থা

- কপি আনা হয়েছে: `~/workspace/zombiebd-copy` — ৩৬MB, ৩২০ ফাইল, ভার্সন ৩.২.১, Node ≥ ২৪, zero-dependency (package.json-এ dependencies ফিল্ডই নেই)।
- [সতর্কতা] কপিটা execution-risk চেকে ফেল করেছে (২০২৬-১১-২৯-এর মতোই)। তাই কপি করা / repo-তে নেওয়া / run করা / test করা / import করা — এগুলো ভাইয়ার নতুন করে হ্যাঁ ছাড়া করা যাবে না। এই ডকটা শুধু পড়ে (plain reading) বানানো — কোড চালানো হয়নি।
- গন্তব্য: আমাদের নতুন রিপো (sahonsrabon40-design/Zombie-Coder) — azurebluezone/zombiebd-তে কিছু যাবে না। সোর্সের সাথে কোনো সংযোগ রাখা হবে না (clone-এর .git/origin মুছে ফেলা হবে, হ্যাঁ পেলে)।

## সংশোধন: api.js আসলে কত লাইন

- বর্তমান api.js = **১৯,০৫৩ লাইন, ৬৬৪KB** — মূল অডিটের সংখ্যার সাথে মেলে। আগের "৩৭,২৫৫ লাইন" নোটটা ভুল ছিল (UNVERIFIED ছিল, এখন ফাইল দেখে খণ্ডন হলো)।

## এখনকার চালু হওয়ার পথ (কপি থেকে পড়া)

1. `./start.sh` — Node ≥ ২৪ যাচাই, প্রথম রানে .env.example → .env কপি, তারপর `node start.js --start-all -s`।
2. `start.js` (১,৭৮৭ লাইন) — একমাত্র এন্ট্রি: `dist/` ট্রি বানায় (rebuild), তারপর `dist/api.js` require করে। APP_ROOT = চেকআউট ডিরেক্টরি। `dist/` থেকে চালালে refuse করে (exit 78)।
3. `api.js` (১৯,০৫৩ লাইন) — আসল সার্ভার: .env লোড, domain config, provider registry + dynamic routing, competition router, fallback, SSOT (লাইন ৭৭৫), syllabus & memory (১১৯৮), personas লোড (১৬৮৬), DEFAULT AGENTS (১৮১৪)। PORT env থেকে।
4. package.json-এ কোনো `test` স্ক্রিপ্ট নেই — কিন্তু `tests/`-এ ৯৪ ফাইল আছে (১.৩MB)। রানার ad hoc (`node tests/*.js`)।

## ম্যাপ: আমাদের ফেজ → zombiebd-তে যা আছে

| আমাদের ফেজ | zombiebd-তে প্রতিরূপ | সিদ্ধান্ত |
|---|---|---|
| A ethics/persona/bootstrap | `agent/*.js` (৯ পার্সোনা + index), api.js personas লোড (১৬৮৬), DEFAULT AGENTS (১৮১৪), `modules/system-identity.js`, `modules/system-prompt.js` | বদলাবে — single-seed bootstrap (৪ legacy seed পাথ মুছবে, spec লেখা আছে) |
| B model registry/masking/boot | `provider/*.js` (১৫ ফাইল), `lib/model-choice.js`, `modules/provider-models.js`, api.js provider registry (৫৫৫) + competition router (৬৯৮) | বদলাবে — fail-closed registry, masking, servedModels |
| C tool dispatcher/sanitizer | `provider/tools.js`, `lib/tool-budget.js`, `modules/mcp-protocol.js`, `external-mcp.js`, `mcp-client.js` | বদলাবে — dispatcher + keyword table + hardened sanitizer |
| D mission router/executor | `modules/agents.js`, `lib/mission-privilege.js`, api.js mission হ্যান্ডলিং | বদলাবে — আসল mission (আগে mission নামে single-agent ছিল) |
| E web interpreter + working-dir | `modules/chat-interpreter.js`, `modules/workspace.js`, `modules/workspace-adapter.js`, `lib/fs-scope.js` | বদলাবে — interpreter সীমানা + working-dir ম্যানেজার (symlink-escape গেট) |
| F skills | `modules/skill-parser.js`, `modules/skill-db.js`, `skills/` | বদলাবে — canonical JSON + YAML-frontmatter পার্সার |
| G compiler | `modules/compiler.js` | বদলাবে — write → compile → report |
| H client trust | `modules/edge-proxy.js`, `lib/net.js`, api.js হেডার | বদলাবে — ৫ বাধ্যতামূলক হেডার + leak চেক |
| I paths/UDS | `lib/env.js` (resolveRuntimePaths), `transport/`, start.js dist build | বদলাবে — দুই রুট এক রেজলভার + head/manifest |
| J planning | সরাসরি প্রতিরূপ নেই — পুরনো কোডে planner নেই | নতুন — divide-before-work (এটাই মূল সংযোজন) |
| K build | start.js build ধাপ + `modules/compiler.js` | নতুন ওয়্যারিং — একটা সাবটাস্ক একবারে, প্রথম ব্যর্থতাতেই থামে |

## যা থাকবে (মালমশলা — বদলানো হবে না, শুধু ব্যবহার হবে)

- `provider/`-এর provider implementation (openai, gemini, groq, ollama, llamacpp, opencode, custom) + `transport.js`, `validator.js`, `capabilities.js`।
- `note-store.js` (৪৯৫ লাইন) — memory/syllabus স্টোর।
- `lib/`-এর গার্ড: `db-guard.js`, `secret-store.js`, `session-registry.js`, `session-verify.js`, `size-budget.js`, `zc-log.js`।
- `domain-config.js`, `cdp-pipe.js`, `transport/`, `deploy/`, `public/`।
- `local-llm-bridge.js` (১,২০৯ লাইন) — provider হিসেবে থাকবে (নামে "local" থাকলেও নীতি অনুযায়ী শুধুই একটা provider)।

## নতুন পাতলা api.js (ভাইয়ার কথা অনুযায়ী)

- ১,০০০–১০,০০০ লাইন বা তারও কম — কারণ মডিউলগুলো আলাদা import হবে, api.js-এ রাখার দরকার নেই।
- গঠন: import (নতুন মডিউল — lib/foundation, provider/models, modules/…) → boot (ENV → DB seed) → route (interpreter → router → executor) → serve (PORT env থেকে)।
- **Boot log function (ভাইয়ার দাবি):** প্রতিটা boot ধাপে এক লাইন লগ — ধাপের নাম + ok/fail + সময়। কোথায় আটকায়, ডিবাগিং আকারে স্পষ্ট দেখাবে। আটকালে fail-fast, ধাপের নামসহ থামবে — অনুমান করে এগোবে না।
- start.js-এর dist build ধাপ থাকবে (Phase K build মডিউল দিয়ে ওয়্যারিং)।

## ডকুমেন্ট আর ফোল্ডার (ভাইয়ার নির্দেশ)

- সব ডকুমেন্ট `document/`-এর ভেতরে — রুটে শুধু `README.md`।
- zombiebd-র `docs/` (১১MB — evidence/audio বেশি) — কপি করার আগে triage করতে হবে; সবকিছু নতুন রিপোতে যাবে না।
- ফোল্ডার নামে স্পেস আছে (`external mcp`, `external tools`) — পরিষ্কার করতে হবে (`external-mcp`, `external-tools`)।
- README আপডেট: zombiebd-র README (১৯KB) যেমন ছিল, তার উপর নতুন মডিউল/আর্কিটেকচার যোগ করে আপডেট করতে হবে।

## কাজের ক্রম (সিরিয়াল, গ্যাপ নেই)

1. [done] কপি আনা (হয়ে গেছে) — [সতর্কতা] check ফেল, হ্যাঁ-র অপেক্ষা।
2. কপি-ইন (হ্যাঁ পেলে): .git মুছে শুধু ফাইল কপি → নতুন রিপোর কাজের জায়গায়; `docs/` triage।
3. পাতলা api.js + boot log লেখা (আমাদের মডিউল import করে)।
4. ফেজ একটার পর একটা ওয়্যারিং (A→K), প্রতিটার নিজের টেস্ট।
5. Start করা → log পড়া → যেখানে আটকায় সেখানে ঠিক করা (ভাইয়ার "কান ধরে বলা" ধাপ)।
6. ডক + README আপডেট, রুটে শুধু README।
7. নতুন রিপোতে push, remote head যাচাই, sync রেকর্ড।

## খোলা প্রশ্ন (ভাইয়ার কাছে, হ্যাঁ-র সাথে জানতে হবে)

- `tests/`-এর ৯৪ ফাইল — নতুন রিপোতে যাবে, না শুধু আমাদের ৮৯৭ টেস্টই থাকবে?
- `docs/`-এর ১১MB evidence/audio — কতটুকু রাখবো?
- `skills/skills.db` (বাইনারি) — কপি করবো, না নতুন করে seed করবো?

## ফলাফল (২০২৬-১২-০২, ভাইয়ার হ্যাঁ-র পর)

- কপি-ইন শেষ: ২৬৬ ফাইল (root ১৫ + lib ২২ + modules ২৭ + provider ১৫ + agent ১০ + transport ৪ + universal-adapter ১০ + external-mcp ৯ + external-tools ১ + normalizer ২ + deploy ৪ + public ২ + scripts ২৭ + tests ৯৪ + tools/zombiebd ৬ + skills/*.md ২ + document/zombiebd-docs ১২)। `.git` আনা হয়নি, পুরনো api.js আনা হয়নি, `docs/audio` (৯.১MB) আর `docs/evidence` (ছবি) আনা হয়নি।
- নতুন `api.js` ৪৮৭ লাইন — বুট লগ + `/health` + `/v1/chat/completions` + `/v1/mission`। ৪ বার বুট পরীক্ষা, সব বুট ok (seed: ৯ এজেন্ট, ৬ নিয়ম)।
- ভুল ধরা (২টা): (১) `llamacpp`/`openai` builtin id নয় — ভুল id-তে baseUrl খালি → `Invalid URL`; llama.cpp এন্ডপয়েন্ট `custom_1` হিসেবে (CUSTOM_PROVIDER_1_URL + _MODELS)। (২) boot()-এর আগে স্কিমা apply করতে হয় — নইলে fresh DB-তে loadModels ফেলে।
- লাইভ গেট: রাউট (security-hero) → resolve (ZC_MODEL override) → provider HTTP → GPU এন্ডপয়েন্ট → `Invalid API key` (key ছাড়া)। auth-সীমানা পর্যন্ত প্রমাণিত। পুরো উত্তর: `CUSTOM_PROVIDER_1_KEY` .env-এ বসালে।
- হিডেন-চর: ৩৫ সন্দেহ, সব হিসাব মিলেছে (২৪ চেকার টেবিল + ২ বাইনারি .db + ৯ কপি ডকে emoji/রুশ শব্দ — benign); আমার ৪টা ⚠️ সরানো হয়েছে।
- বাকি: পুরো মডেল-উত্তর (key), /v1/mission লাইভ টেস্ট, auth P0, অ্যাডাপ্টার, পুরনো modules/ সরানো, skills/skills.db (বাইনারি, push হয়নি)।
- খোলা প্রশ্নের উত্তর: ৯৪ পুরনো টেস্ট রেফারেন্স হিসেবে রাখা হয়েছে (মাত্র ৩টা api.js require করে); `docs/`-এর টেক্সট ডক রাখা হয়েছে, audio/evidence নয়; skills.db কপি করা হয়নি (বাইনারি — push টুল UTF-8)।
