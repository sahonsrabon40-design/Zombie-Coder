# Phase N — Provider Fallback + Health + Rate-Limit (P1 gaps #14, #15, #21, #77, #78, #127)

**তারিখ:** ২০২৬-১২-০২
**ফাইল:** `provider/provider-health/provider-health.js`, `provider/provider-health/test-provider-health.js`
**টেস্ট:** ২৬/২৬ পাস

## যা ছিল না

প্রথম প্রোভাইডার ফেল করলেই thin `api.js` 503 দিত — পরের প্রোভাইডারে
যাওয়ার লজিক ছিল না, health ledger ছিল না, ৪২৯ cooldown ছিল না।

## যা বানানো হয়েছে

- `resolveAllProviders(rows)` — একটা মডেল সার্ভ করে এমন সব প্রোভাইডার,
  priority ক্রমে: `[{provider, name, apiModel, priority}]`। DB row থেকে
  `api_model` নেয় (প্রতি-প্রোভাইডার), priority না থাকলে ৯৯।
- `createProviderHealth({now, cooldownMs})` — in-memory ledger (প্রতি
  প্রসেস); DB-তে প্রোভাইডার/মডেল row থাকে, এখানে তাদের লাইভ health থাকে।
  ঘড়ি ইনজেক্ট করা, তাই টেস্ট fake ঘড়িতে চলে।
  - `findNextProvider(candidates, tried)` — প্রথম candidate যা tried
    নয়, সুস্থ, আর rate-limited নয়; না থাকলে null।
  - `markSuccess(id)` — state `up`, failures ০, cooldown মুছে যায়।
  - `markFailure(id, error)` — state `down`, failures +১, lastError,
    cooldown = now + cooldownMs (ডিফল্ট ৬০ সেকেন্ড)।
  - `isHealthy(id)` — unknown → true (চেষ্টা করা হয়); `up` → true;
    `down` → cooldown পার হলে true (আবার চেষ্টা), না হলে false।
  - `getHealth(id)` / `healthReport()` — `{at, providers}`।
  - `setRateLimited(id, retryAfterMs)` / `isRateLimited(id)` /
    `getRateLimitState(id)` → `{limited, retryAfterMs}` /
    `checkRateLimit(id)` (একই চেকের পুরনো নাম) /
    `clearRateLimit(id)` / `resetRateLimits()` / `rateLimitReport()`।

## ওয়্যারিং (thin api.js `callModel` + রুট)

- `callModel` এখন মডেলের সব প্রোভাইডার row নিয়ে
  `resolveAllProviders` করে, তারপর `findNextProvider` দিয়ে একটা একটা
  করে চেষ্টা করে। সফল হলে `markSuccess`, ফেল করলে `markFailure` +
  ৪২৯ হলে `setRateLimited(60000)`। সব ফেল করলে শেষ error ফেরত যায়,
  সাথে `tried` তালিকা। কল-বাজেট মোট চেষ্টা (attempt) গোনে।
- `resolveAgentModel` আর প্রোভাইডার বাছে না — শুধু মডেলের নাম +
  apiModel ফেরত দেয়; প্রতি-প্রোভাইডার apiModel candidate row থেকে আসে।
- নতুন রুট:
  - `GET /api/rate-limit` — `{at, providers, rateLimits}`।
  - `POST /api/rate-limit/reset` (admin) — সব rate-limit মুছে যায়।
  - `GET /api/admin/rate-limits` (admin) — একই ভিউ।
  - `GET /health`-এ এখন `providers` ফিল্ড আছে (health ledger)।
- বোনাস (PRESENT-NOT-WIRED, গ্যাপ নয় — কোড ছিল, রুট ছিল না):
  - `GET /v1/models`, `GET /api/v0/models`, `GET /api/v1/models` —
    DB থেকে served মডেলের তালিকা (`{object: "list", data: [...]}`)।
  - `GET /api/version` — `{server, version, apiVersion: "v1"}`।
  - `POST /api/mission` — `/v1/mission`-এর alias (আগে 404 দিত)।

## জানা ফলো-আপ (সত্যভাবে)

- Health ledger in-memory — প্রসেস রিস্টার্ট হলে মুছে যায়। DB-তে
  পারসিস্ট করা (provider_stats.last_error — পুরনো টেস্ট
  `provider-health-honesty-check.js` যা আশা করে) usage tracking
  (gap #22) বানানোর সময় আসবে।
- **লাইভ ফলব্যাক প্রমাণ বাকি:** fallback-এর লাইভ পথ (এক প্রোভাইডার
  ফেল → পরেরটা চেষ্টা) এখনো চলেনি — প্রোভাইডার key
  (`CUSTOM_PROVIDER_1_KEY`) `.env`-এ নেই। ইউনিট টেস্ট (fake ঘড়ি)
  লজিক কভার করে; লাইভ প্রমাণ key বসালে।
