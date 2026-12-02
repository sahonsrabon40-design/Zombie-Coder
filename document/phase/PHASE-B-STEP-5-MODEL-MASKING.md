# ফেজ B ধাপ ৫ — মডেল মাস্কিং / নরমালাইজার

## নিয়ম

এজেন্ট alias দেখবে, আসল provider/model নাম কখনো দেখবে না। রেজল্যুশন সার্ভার-সাইডে — DB → ENV → fail, চুপচাপ ফলব্যাক নয়।

## কেন alias, কেন পড়ার মতো

- alias opaque (`m-001`) হলে লগে কিছু বোঝা যায় না — ডিবাগ মরে। পড়ার মতো alias (যেমন `code-arch`) ক্ষমতা বোঝায়, প্রোভাইডার/মডেল নাম লুকায়।
- একই আসল মডেল দুই এজেন্টে দুই alias পায় (যেমন code-guru আর perf-wizard — দুজনেই `nvidia/nemotron-3.5-bolt-e4b`, alias আলাদা) — এজেন্ট বুঝতেই পারে না তারা এক মডেল ভাগ করছে।

## alias টেবিল (৯ এজেন্ট, ৬ আসল মডেল)

| এজেন্ট | alias (এজেন্ট যা দেখে) | আসল মডেল (সার্ভার-সাইড) |
|---|---|---|
| bug-hunter | debug-reasoning | nvidia/nemotron-3-nano-omni-30b-a3b-reasoning |
| code-guru | code-arch | nvidia/nemotron-3.5-bolt-e4b |
| customer-experience-specialist | cx-care | minimaxai/minimax-m3.1-flash |
| doc-king | doc-scribe | google/gemma-4-31b-it |
| ecommerce-operations-analyst | ecom-ops | stepfun-ai/step-5-preview |
| perf-wizard | perf-tune | nvidia/nemotron-3.5-bolt-e4b |
| qa-tyrant | qa-gate | google/gemma-4-31b-it |
| security-hero | sec-guard | nvidia/nemotron-3.5-lightning-30b-a3b |
| team-heart | team-sync | minimaxai/minimax-m3.1-flash |

## স্তর (layering)

```
এজেন্ট দেখে: alias (যেমন code-arch)
      ↓  model-mask.resolveAlias({db, alias})
সার্ভার পায়: {provider, name, apiModel} (আসল)
      ↓  model-registry.resolveModel({served, preferred: name, ...})
কল হয়: আসল মডেলে, প্রোভাইডারের কাছে
```

- `lib/foundation/personas/*.json`: `modelId` এখন alias; `modelReal` আসল নাম (সার্ভার-সাইড)। স্কিমা বদলের নোট ধাপ ২-এর ডকে।
- `lib/foundation/bootstrap-seed.js`: যাচাই এখন `meta.modelReal === agent.model`; alias uniqueness `assertUniqueAliases` দিয়ে; agents টেবিলে `alias` কলাম (db-schema.sql-এ যোগ, ensureColumns-এও)।
- `provider/models/model-mask.js`:
  - `assertUniqueAliases(personas)` — alias না থাকলে বা ডুপ্লিকেট হলে throw।
  - `resolveAlias({db, alias})` — agents.alias → agents.model → models টেবিলে (provider, apiModel)। ফল: `{ok:true, provider, name, apiModel}` বা `{ok:false, reason}` — `unknown-alias` / `no-alias` / `model-not-seeded` / `ambiguous-model`। **ambiguous নিয়ম:** একই মডেল নাম দুই প্রোভাইডারে থাকলে fail — অনুমান করে একটা বেছে নেওয়া যাবে না। মডেল নাম প্রোভাইডার জুড়ে একটাই হতে হবে, নয়তো alias-এ প্রোভাইডার বাঁধতে হবে (এখনো সিদ্ধান্ত হয়নি)।
  - `checkLeak(text, realNames)` — assembled prompt-এ আসল নাম আছে কিনা স্ক্যান করে (case-insensitive substring); পেলে `{ok:false, leaked:[...]}`। সীমা: substring ম্যাচ — আসল নাম লম্বা qualified নাম বলে ভুল ধরা প্রায় হয় না; এটা গেট, প্রমাণ নয়।

## টেস্ট (Node, in-memory DB + CLI)

`provider/models/test-model-mask.js` — সব PASS:
- resolveAlias: জানা alias → provider+name+apiModel; অচেনা → unknown-alias; খালি → no-alias; মডেল সিড না থাকলে → model-not-seeded; দুই প্রোভাইডারে এক নাম → ambiguous-model; db না থাকলে throw।
- checkLeak: আসল নাম থাকলে (বড় হাতের হলেও) leaked; পরিষ্কার prompt → ok।
- assertUniqueAliases: ডুপ্লিকেট → throw, বার্তায় দুই এজেন্টের id।
- সিড ইন্টিগ্রেশন (CLI): ২ এজেন্ট → `{ok:true, agents:2, rules:6}`, agents.alias ঠিক আছে; ডুপ্লিকেট alias → exit ১, বার্তায় alias।
- আসল ৯ এজেন্ট (GitHub read-only থেকে আনা ফাইল + নতুন persona JSON): সিড → `{ok:true, agents:9, rules:6}`; ৯ alias ঠিকঠাক বসেছে, model কলামে আসল নাম।

সব স্যুট একসাথে: model-mask + boot-wiring + models-seed + provider-mirror + model-registry — সব PASS।

## মাইগ্রেশন তালিকা (zombiebd প্রজেক্ট রিপোতে, ভাইয়ার নিজের কাজ)

- persona JSON-এর `modelId` → alias, `modelReal` যোগ (এই রিপোতে করা হয়েছে)।
- `bootstrap-seed.js`-এর যাচাই + alias কলাম (এই রিপোতে করা হয়েছে)।
- prompt assembly-তে `checkLeak` ডাকতে হবে পাঠানোর আগে — api.js-এ ঠিক কোন জায়গায়, তা UNVERIFIED (callModel-এর ডাক ৯+৪ জায়গায় — একটা জায়গায় বসাতে হবে, নইলে গেট ফাঁকা থাকবে)।
- `resolveAlias` → `resolveModel` চেইন বসাতে হবে `usableAgentModel`-এর জায়গায়।

## UNVERIFIED

- এজেন্ট আর কোনো পথে আসল মডেল নাম দেখতে পায় কিনা (যেমন error বার্তায়, tools/list-এ) — পড়া হয়নি।
- prompt assembly-তে checkLeak বসানোর ঠিক জায়গা — api.js-এ যাচাই হয়নি।
- একই মডেল নাম দুই প্রোভাইডারে থাকলে alias-এ প্রোভাইডার বাঁধবে কিনা — সিদ্ধান্ত হয়নি (এখন fail)।
- লাইভ যাচাই (কোলাব) — লাইভ গেটে।
