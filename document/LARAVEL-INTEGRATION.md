# Laravel ইন্টিগ্রেশন — ZombieCoder Gateway

> এই ডকুমেন্টে শুধু সেই রুটগুলোই আছে যেগুলো কোডে যাচাই করা হয়েছে। পুরো রুটের তালিকা পেতে গেটওয়েতে `GET /` কল করুন — সেটাই লাইভ সত্য।

## ১. বেস URL ও অথ

- গেটওয়ে ডিফল্ট পোর্ট: `5050` (পরিবেশ ভেরিয়েবল `PORT`-ই একমাত্র পোর্ট)।
- সব API কল JSON (`Content-Type: application/json`), রেসপন্স JSON।
- অথের দুটি উপায় — দুটোই মূল গেট (main gate) মানে:
  - `Authorization: Bearer <session-token>` — সেশন টোকেন থাকলে এটাই জেতে।
  - `x-api-key: <api-key>` — API key (`zc_...` দিয়ে শুরু)।
- **`X-Admin-Token` মূল গেট মানে না** (ওটা শুধু পুরনো অ্যাডমিন-প্যানেল কুকি ফ্লোর)। Laravel থেকে ওই হেডার পাঠাবেন না — 401 আসবে।
- সেশন টোকেনের মেয়াদ **24 ঘণ্টা**। মেয়াদ শেষ হলে `session-expired` — আবার `POST /api/auth/verify` দিয়ে নতুন টোকেন নিন।

## ২. অ্যাডমিন টোকেন ফ্লো (Laravel যেভাবে অ্যাডমিন চিনবে)

আমাদের প্রজেক্ট থেকে অ্যাডমিনের API key (`zc_...`) Laravel-কে দেওয়া হয়। Laravel সেটা যাচাই করে:

```
POST /api/auth/verify
Body: {"api_key": "zc_..."}
→ 200 {"ok": true, "token": "sess_...", "expiresAt": 123, "user": {"id": "u_...", "name": "...", "role": "admin"}}
→ 401 {"error": "unauthorized", "reason": "bad-key"}
```

- `role === "admin"` হলে ওই সেশন দিয়ে অ্যাডমিন রুটগুলো চলবে।
- পরে যেকোনো সময় টোকেন যাচাই করতে: `GET /api/verify-session?token=sess_...` → `200 {"verified": true, "user": {...}}` (public রুট, অথ লাগে না)।
- লগআউট: `POST /api/auth/logout` (Bearer টোকেন দিয়ে) → সেশন বাতিল, `200 {"ok": true}`।
- নিজের বর্তমান সেশন দেখতে: `POST /api/auth/session` (auth আবশ্যক) → `200 {"ok": true, "user": {...}}`।

**নিয়ম:** অ্যাডমিনের API key কখনো ব্রাউজারে বা ফ্রন্টএন্ড JS-এ রাখবেন না — শুধু Laravel ব্যাকএন্ডে (`.env`-এ), সার্ভার-টু-সার্ভার কলে ব্যবহার করবেন।

## ৩. রিকোয়েস্ট-মেথড টেবিল

### ৩.১ অথ ও রেজিস্ট্রেশন

| Method | Path | Auth | Body | Success | Error |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | public | `{"name": "...", "contact": "mail@example.com"}` | 201 `{"ok": true, "registration": {"id": "reg_...", "status": "pending", ...}}` — চাবি এখানে আসে না | 400 `bad-name` / `bad-contact`; 409 `registration-pending` (একই contact-এ একটা pending থাকলে); 429 `registration-rate-limited` (IP-তে ঘণ্টায় ৫, contact-এ দিনে ৩) |
| GET | `/api/admin/registrations` | admin | — | 200 `{"ok": true, "registrations": [...]}` | 403 non-admin |
| POST | `/api/admin/registrations/:id/approve` | admin | `{}` | 200 `{"ok": true, "user": {...}, "apiKey": "zc_..."}` — চাবি **একবারই** দেখায়, DB-তে হ্যাশ থাকে | 404 `unknown-registration`; 409 `registration-decided` (আগেই approve/reject হয়ে গেলে দ্বিতীয় চাবি নেই) |
| POST | `/api/admin/registrations/:id/reject` | admin | `{}` | 200 `{"ok": true, "id": "...", "status": "rejected"}` | 404 / 409 (উপরে) |
| POST | `/api/auth/verify` | public | `{"api_key": "zc_..."}` | 200 `{"ok": true, "token": "sess_...", "expiresAt": ..., "user": {...}}` | 401 `bad-key` |
| GET | `/api/verify-session?token=...` | public | — | 200 `{"verified": true/false, "user": {...}|null}` | — |
| POST | `/api/auth/session` | auth | — | 200 `{"ok": true, "user": {...}}` | 401 |
| POST | `/api/auth/logout` | auth | — | 200 `{"ok": true}` | — |
| GET | `/api/admin/users` | admin | — | 200 `{"ok": true, "users": [...]}` | 403 |
| POST | `/api/admin/users` | admin | `{"name": "...", "role": "user"|"admin"}` | 201 `{"ok": true, "user": {...}, "apiKey": "zc_..."}` (একবারই) | 400 |
| PUT | `/api/admin/users/:id` | admin | `{"name"?,"role"?,"enabled"?}` | 200 | 404; 409 `last-admin` (শেষ অ্যাডমিন নিষ্ক্রিয়/মোছা যাবে না) |
| DELETE | `/api/admin/users/:id` | admin | — | 200 | 404; 409 `last-admin` |

### ৩.২ চ্যাট (OpenAI-সামঞ্জস্যপূর্ণ)

| Method | Path | Auth | Body | Success | Error |
|---|---|---|---|---|---|
| POST | `/v1/chat/completions` | auth | `{"model": "<alias>", "messages": [{"role": "user", "content": "..."}], "stream": false, "temperature": 0.7, "top_p": 0.9, "max_tokens": 100, "user": "<userId>"}` | 200 `{"id": "...", "object": "chat.completion", "created": ..., "model": "<alias>", "choices": [{"message": {"role": "assistant", "content": "..."}}], "usage": {...}}`; `stream: true` হলে SSE চাঙ্ক + শেষে `data: [DONE]` | 400 ভুল ইনপুট; 404 `model_not_found` (অজানা alias বা আসল মডেল নাম দিলে — আসল নাম কখনো চলে না, শুধু alias); 429; 502 প্রোভাইডার ব্যর্থ |
| POST | `/v1/completions` | auth | `{"model": "<alias>", "prompt": "..."}` | 200 legacy completion | 400 / 404 |
| POST | `/v1/embeddings` | auth | `{"model": "<alias>", "input": "..."}` | 200 `{"data": [{"embedding": [...]}]}` | 400 / 501 (মডেল না পারলে) |
| POST | `/v1/audio/transcriptions` | auth | multipart `file` + `model` | 200 (অডিও সার্ভিসে ম্যাপ করা মডেল থাকলে) | 501 (কোনো মডেল ম্যাপ করা না থাকলে — সার্ভিসের নামসহ জানায়) |
| POST | `/v1/audio/speech` | auth | `{"model": "<alias>", "input": "..."}` | 200 (ম্যাপ থাকলে) | 501 |
| POST | `/v1/video/generations` | auth | `{"model": "<alias>", "prompt": "..."}` | — | 501 সবসময় (এখনো কোনো ভিডিও মডেল ম্যাপ করা নেই) |
| GET | `/v1/models` | auth | — | 200 alias-শুধু তালিকা (আসল মডেল নাম কখনো বেরোয় না) | 401 |
| POST | `/v1/mission` | auth | `{"input": "...", "agents": [...]}` | 200 মিশন ফল (এজেন্টদের বিতর্ক/যাচাই শেষে) | 400 / 401 |
| POST | `/api/chat/upload` | auth | multipart, এক ফাইলে এক কল | 200 `{"ok": true, "id": "<sha256>", "sha256": "...", "name": "...", "mime": "...", "kind": "...", "bytes": ..., "ext": "...", "deduped": true|false}` | 400 / 404 `attachment_not_found` |
| GET | `/chat` | public | — | 200 HTML চ্যাট পাতা (userId সহ) | — |
| GET | `/admin` | public | — | 200 HTML অ্যাডমিন পাতা (শুধু খোলস — সব ফিচার API-তে) | — |

চ্যাটের `user` ফিল্ড: পাতাটা প্রত্যেক চ্যাট কলে `user: <userId>` পাঠায়; গেটওয়ে আসল userId অথ টোকেন থেকেই নেয় — `user` ফিল্ডটা অডিট/স্বচ্ছতার জন্য।

### ৩.৩ কানেক্টর (Facebook Ads / Messenger / WhatsApp)

| Method | Path | Auth | Body | Success | Error |
|---|---|---|---|---|---|
| POST | `/api/admin/connectors/:name/connect` | admin | `{"credentials": {...}, "apiBase": "https://graph.facebook.com"}` — `:name` = `facebook-ads`, `messenger`, `whatsapp` | 200 `{"ok": true, "connector": {"name": "...", "connected": true, ...}}` — চাবি/সিক্রেট রেসপন্সে আসে না | 404 অজানা কানেক্টর; 400 ফিল্ড missing/অজানা |
| GET | `/api/admin/connectors` | admin | — | 200 সব কানেক্টরের স্ট্যাটাস | 403 |
| GET | `/api/admin/connectors/:name` | admin | — | 200 এক কানেক্টরের স্ট্যাটাস | 404 |
| DELETE | `/api/admin/connectors/:name/disconnect` | admin | — | 200 | 404 |
| GET | `/api/admin/connectors/:name/events` | admin | — | 200 ইনবাউন্ড webhook ইভেন্ট (messenger/whatsapp) | 404 |
| POST | `/api/connectors/:name/connect` | auth (user, নিজেরটা) | `{"credentials": {...}}` | 200 নিজের কানেকশনের স্ট্যাটাস (চাবি ছাড়া) | 404 / 400 |
| GET | `/api/connectors` | auth (user) | — | 200 নিজের + শেয়ার্ড কানেকশনের স্ট্যাটাস | 401 |
| GET | `/api/connectors/:name` | auth (user) | — | 200 নিজের স্ট্যাটাস; না থাকলে শেয়ার্ড স্ট্যাটাস | 404 |
| DELETE | `/api/connectors/:name/disconnect` | auth (user, নিজেরটা) | — | 200 | 404 (নিজের কানেকশন না থাকলে — শেয়ার্ড মোছা যায় না) |
| POST | `/api/connectors/:connector/call` | auth | `{"userId": "<own-id>", "action": "send_message", "params": {"to": "...", "text": "..."}}` | 200 — **একটাই কাস্টমার এন্ডপয়েন্ট**: নিজের ক্রেডেনশিয়াল থাকলে সেটা, না থাকলে অ্যাডমিনের শেয়ার্ডটা | 400 `userId-required`; 403 `userId-mismatch` (অন্যের userId); 403 admin-only অ্যাকশন; 501 `connector-not-connected`; WhatsApp-এ 24h উইন্ডোর বাইরে ফ্রি টেক্সট 400 `outside-24h-window` (তখন template পাঠাতে হয়) |
| GET | `/api/connectors/messenger/webhook` | public (Meta) | `hub.mode=subscribe&hub.verify_token=...&hub.challenge=...` | challenge ফেরত | 403 ভুল verify_token |
| POST | `/api/connectors/messenger/webhook` | public (Meta, HMAC) | Meta ইভেন্ট + `X-Hub-Signature-256` | 200 (ইভেন্ট জমা হয়, অটো-রিপ্লাই নেই) | 403 ভুল সিগনেচার / appSecret না থাকলে |
| GET/POST | `/api/connectors/whatsapp/webhook` | public (Meta) | উপরের মতো | উপরের মতো | উপরের মতো |

ক্রেডেনশিয়াল ফিল্ড (connect-এ যা লাগে):
- `facebook-ads`: `accessToken`, `adAccountId`
- `messenger`: `pageAccessToken`, `pageId`, `verifyToken` (+ ঐচ্ছিক `appSecret`)
- `whatsapp`: `accessToken`, `phoneNumberId`, `verifyToken` (+ ঐচ্ছিক `appSecret`)

চাবি `enc:v1` AES-256-GCM-এ এনক্রিপ্ট হয়ে DB-তে থাকে; কোনো রেসপন্স/লগে আসে না।

### ৩.৪ অ্যাডমিন (অন্যান্য)

| Method | Path | Auth | কাজ |
|---|---|---|---|
| GET/POST | `/api/admin/agents` | admin | এজেন্ট তালিকা / persona+model আপডেট (DB-first — পরের চ্যাটেই কার্যকর) |
| GET/POST/DELETE | `/api/admin/providers`, `/api/admin/providers/:id` | admin | প্রোভাইডার save/test/sync/validate/delete/list |
| GET/POST | `/api/admin/models` | admin | মডেল তালিকা / enable-disable |
| GET/POST/DELETE | `/api/admin/services`, `/api/admin/services/:service/models` | admin | audio/video/image সার্ভিস-গ্রুপ ও ম্যাপিং |
| GET | `/api/admin/stats` | admin | ব্যবহার/রিকোয়েস্ট পরিসংখ্যান |
| GET | `/api/admin/session-log` | admin | সেশন লগ |
| GET | `/api/locks`, `/api/locks/stats`, `/api/locks/:date` | admin | লক লগ |
| GET | `/api/transports` | admin | ট্রান্সপোর্ট তালিকা |
| GET | `/api/pusher-config` | admin | Pusher/SSE কনফিগ |
| GET | `/api/config/mcp` | admin | MCP কনফিগ (টুল তালিকাসহ) |
| GET | `/api/config/origin` | admin | CORS allowlist |
| GET | `/api/admin/ssot-status` | admin | SSOT স্ট্যাটাস |
| GET | `/api/system` | admin | সিস্টেম তথ্য |
| GET | `/health` | public | `{"ok": true, "version": "...", "servedModels": ..., "agents": ...}` |
| GET | `/` | public | পুরো এন্ডপয়েন্ট তালিকা |
| POST | `/api/connect` | auth | সেশন তৈরি (read/write/list/info/mission/agent অ্যাকশন) |
| POST | `/api/input` | auth | ওয়েব চ্যাট (persona + context pack + টুলসহ) |
| GET | `/api/sessions`, `/api/sessions/search` | auth | নিজের সেশন / খোঁজ (অ্যাডমিন সব দেখে) |
| POST | `/mcp` | auth | MCP-over-HTTP (JSON-RPC 2.0) |
| GET | `/api/events` | auth | SSE ইভেন্ট স্ট্রিম |

## ৪. Laravel থেকে সাধারণ ফ্লো

```
1. ইউজার রেজিস্টার করতে চায়
   → POST /api/auth/register {name, contact}        → 201 pending
2. অ্যাডমিন অনুমোদন করে (আপনার অ্যাডমিন প্যানেল থেকে)
   → POST /api/admin/registrations/:id/approve      → 200 {user, apiKey} (চাবি একবারই দেখান)
3. ইউজার চ্যাট করে
   → POST /api/auth/verify {api_key}                → sess_ টোকেন (24h)
   → POST /v1/chat/completions (Bearer sess_)       → উত্তর
4. দোকানদার Messenger-এ মেসেজ পাঠাতে চায়
   → POST /api/connectors/messenger/call {userId, action: "send_message", params: {...}}
   (দোকানদারের নিজের কানেকশন থাকলে সেটা, না থাকলে গেটওয়ের শেয়ার্ডটা)
```

## ৫. এরর শেপ

- JSON রুট: `{"error": "code", "reason": "..."}` (বেশিরভাগ)।
- `/v1/*` রুট: OpenAI শেপ `{"error": {"message": "...", "type": "...", "param": ..., "code": "..."}}`।
- সাধারণ কোড: 400 ভুল ইনপুট, 401 অথ নেই/ভুল, 403 অধিকার নেই, 404 নেই, 409 দ্বন্দ্ব (ডুপ্লিকেট/ইতিমধ্যে সিদ্ধ), 429 রেট-লিমিট, 501 এখনো বানানো হয়নি, 502 প্রোভাইডার ব্যর্থ।

## ৬. যা এখনো যাচাই হয়নি (UNVERIFIED)

- লাইভ Laravel অ্যাপ দিয়ে ইন্টিগ্রেশন — এই ডক শুধু গেটওয়ের দিকের সত্য লেখে।
- লাইভ Meta আচরণ (টোকেন, webhook) — স্টাব দিয়ে যাচাই, আসল Meta অ্যাপ/টোকেন এখনো লাগবে।
- Caddy/TLS হ্যান্ডশেক — গেটওয়ে নিজে loopback-এ plain HTTP দেয়; বাইরের TLS Caddy-র কাজ, এই হোস্টে যাচাই হয়নি।
