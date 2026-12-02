# ধাপ ৩ — লিক ফিক্স (External-Origin Leak Fixes)

## সারাংশ

ধাপ ৩ = অডিটের ১৭টা ফাইন্ডিং ঠিক করা (২০২৬-১২-০২, ম্যানুয়াল, ভাইয়ার "ধাপ থ্রি শুরু কর" নির্দেশে)।

**একটাই নিয়ম:** alias ছাড়া আসল নাম কখনো সার্ভারের বাইরে যায় না। আসল নাম (`modelReal` / `models.name` / `api_model`) সার্ভারের ভেতরে থাকে; ক্লায়েন্ট শুধু alias (`modelId`) দেখে। H1 + H2 + M5 এই এক নিয়মের তিনটে মুখ।

## কী ঠিক হয়েছে (১৫টা কোড ফিক্স + ২টা নোট)

| # | জায়গা | কী লিক হতো | ফিক্স |
|---|---|---|---|
| H1 | `GET /v1/models` | আসল মডেল নাম (`id` + `api_model`) | শুধু alias ফেরত দেয়, `api_model` ফিল্ড নেই; alias নেই এমন মডেল তালিকায় আসে না |
| H2 | `GET /api/agents` | প্রতি এজেন্টের আসল মডেল | `stripAgent` এখন persona-র `modelId` (alias) ফেরত দেয়; alias না থাকলে ফিল্ড বাদ |
| H3 | `GET /health` (public) | প্রোভাইডার `lastError` (প্রোভাইডারের লেখা) | `publicHealthReport()` — lastError ছাড়া; admin-রা `/api/admin/rate-limits`-এ পুরোটা দেখে |
| H4 | `GET /api/sessions` + `/{id}` | অন্য ক্লায়েন্টের IP + `metadata.working_dir` + user agent + device + OS + editor version | `stripSession()` — allowlist (id, client_id, editor, model, provider, messages, status, created_at, expires_at); IP + metadata পুরো বাদ |
| M1 | 503 (chat/mission) | প্রোভাইডার এরর হুবহু (JSON সহ) | `publicReason()` — শুধু আমাদের ফিক্সড কোড (model-not-found, no-healthy-provider, provider-failed…); বাকি সব → `provider-failed` |
| M2 | mission 200 `phases.phase2.stopped` | প্রোভাইডার এরর | `callModel`-এর ম্যাপিংয়েই ঠিক হয় (`stopped = called.reason`, যা এখন ফিক্সড কোড) |
| M3 | `GET /api/ssot` | fingerprint-এ absolute project dir | `fingerprint.dir` = project slug (পাথ সার্ভারের ভেতরে) |
| M4 | `GET /api/sessions` store stats | `archive_dir` (absolute path) | store stats-এ `archive_dir` নেই |
| M5 | চ্যাট/মিশনের উত্তর | মডেলের উত্তর হুবহু — আসল নাম থাকলে লিক | `sanitizeAnswer()` — `checkLeak()` দিয়ে ধরে (সার্ভার লগে লেখে) + `stripRealNames()` দিয়ে alias বসায় |
| M6 | `GET /identity` | মালিকের ব্যক্তিগত Gmail | non-admin-রা `contact.email` ছাড়া identity পায়; admin-রা পুরোটা |
| L1 | outer 500 + `/api/agents` 500 | `e.message` (পাথ থাকতে পারে) | ফিক্সড কোড (`internal-error` / `agents-unavailable`); বিস্তারিত সার্ভার লগে |
| L4 | চ্যাট 200 `model` ফিল্ড | non-loop পাথে আসল নাম (এখন unreachable, তবু) | `model` = alias (loop পাথে আগেই undefined ছিল) |
| L5 | `MODEL_LEAK_RE` | শুধু ৬টা ফ্যামিলি চেনে (gemma/qwen/nemotron/V41 মিস) | `verifySingle`/`verifyCodeClaims`-এ optional `realNames` প্যারামিটার (api.js models টেবিল থেকে দেয়) |
| L7 | `hasLeak()` | কোথাও ডাকা হতো না | `client-trust.js` থেকে export + `sendJson`-এ সব এরর রেসপন্সে চেক (হিট হলে সার্ভার লগ) |
| — | `/api/normalize-list` | `state.served` = আসল নাম (অডিটে ধরা পড়েনি, ধাপ ৩-এ ধরা পড়েছে) | alias তালিকা ফেরত দেয় (`servedAliases()`) |
| — | `/api/rate-limit` | `healthReport()`-এর lastError (authed ইউজার দেখত) | `publicHealthReport()` ব্যবহার করে |

## ইচ্ছে করে করা হয়নি

- **L6 `public/admin.html`** — মৃত কোড (thin api.js-এ static রুট নেই, সার্ভ হয় না)। মুছিনি: এটা অ্যাডমিন প্যানেলের (#৯০/#৯১) HTML; প্যানেল ওয়্যার করার সময় Phase M auth-এ আপডেট হবে। এখন কোনো লাইভ লিক নেই।
- **L2/L3** — admin-only রুট (`/api/admin/agents-status`, `/api/domain`); সীমানা ঠিক, ফিক্স লাগে না।

## নতুন ফাংশন (কোথায় কী)

- `provider/models/model-mask.js`: `stripRealNames(text, realToAlias)` — আসল নাম → alias (বা `[model]`)।
- `provider/provider-health/provider-health.js`: `publicHealthReport()` — lastError ছাড়া রিপোর্ট।
- `modules/client-trust/client-trust.js`: `hasLeak` এখন export করা হয়।
- `modules/mission/mission-router.js`: `verifyCodeClaims(text, realNames?)`, `verifySingle(content, input, realNames?)` — আসল নামের চেক।
- `api.js`: `agentAlias()`, `modelAlias()`, `servedAliases()`, `publicReason()` (+ `SAFE_REASONS`), `stripSession()`, `realModelNames()`, `realToAliasMap()`, `sanitizeAnswer()`; `sendJson`-এ hasLeak চেক; `callModel`-এ `publicReason(lastError)`; `handleChat`/`handleMission`-এ sanitize + alias; রুটগুলোতে উপরের ফিক্স।

## টেস্ট

- **নতুন:** `tests/test-leak-fixes.js` — **৩৫/৩৫**। আসল সার্ভার বুট করে (PORT ৫১০০, temp DATA_DIR), ক্যানড প্রোভাইডার (লোকাল HTTP সার্ভার, OpenAI-এর মতো উত্তর দেয়) + আসল মডেল `nvidia/nemotron-3.5-bolt-e4b` (alias `code-arch`) দিয়ে end-to-end: H1/H2/H3/H4/M1/M3/M4/M5/M6/L4 সব HTTP-তে প্রমাণিত। M2 `callModel`-এর ম্যাপিং দিয়েই প্রমাণিত (phase2.stopped একই reason পড়ে)।
- **ইউনিট:** `stripRealNames` (model-mask), `publicHealthReport` (provider-health, ২৬→২৯), realNames দিয়ে `verifySingle`/`verifyCodeClaims` (mission-router, ৪৯→৫২), `hasLeak` (client-trust, ১৩৭→১৪১)।
- **মোট:** **১,০৮১ টেস্ট, ০ fail** (নামসহ) + ৫টা মডেল স্যুট all pass।
- **টেস্টে ধরা পড়া আসল সমস্যা:** H3-র টেস্ট `markFailure` দিয়ে প্রোভাইডার down করে, তারপর M1/M5-র চ্যাট টেস্ট `no-healthy-provider` পেত (cooldown ৬০s)। ফিক্স: চ্যাট টেস্টের আগে `markSuccess` দিয়ে প্রোভাইডার reset — এটা টেস্টের সমস্যা, কোডের নয়।
- **লাইভ বুট:** PORT ৫০৫০, fresh DB, health ok, servedModels ১, agents ৯।

## যা খোলা আছে

- L6 (`public/admin.html`) — অ্যাডমিন প্যানেল ওয়্যার করার সময় Phase M auth-এ আপডেট হবে।
- পুরো মডেল উত্তর (লাইভ প্রোভাইডার দিয়ে) — এখনো `CUSTOM_PROVIDER_1_KEY` লাগবে (ভাইয়া নিজে `.env`-এ বসাবেন)।
- ফেজ P (streaming SSE + POST রুট) — পরের ধাপ, ভাইয়ার ট্যাপের অপেক্ষায়।
