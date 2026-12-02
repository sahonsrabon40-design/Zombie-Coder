# Phase M — Auth (P0 gaps #120–123)

**তারিখ:** ২০২৬-১২-০২
**ফাইল:** `modules/auth/auth.js`, `modules/auth/test-auth.js`,
`lib/foundation/db-schema.sql` (users + sessions টেবিল যোগ)
**টেস্ট:** ৩৮/৩৮ পাস

## যা ছিল না

users/auth-এর কিছুই ছিল না — `/v1` বিনা-অথে খোলা ছিল (আগের অডিটের
P0 সতর্কতা)।

## যা বানানো হয়েছে

- **স্কিমা** (`db-schema.sql`, `CREATE TABLE IF NOT EXISTS` — পুরনো DB-তেও
  পরের বুটে টেবিল তৈরি হয়):
  - `users` (id, name, api_key_hash, role, enabled, created_at,
    last_used_at) — key শুধু SHA-256 hash হিসেবে থাকে, plaintext কোথাও
    লেখা হয় না।
  - `sessions` (token, user_id, created_at, expires_at, revoked)।
- `createAuth({db, now, sessionTtlMs})` — DB আর ঘড়ি ইনজেক্ট করা, তাই
  টেস্ট in-memory DB + fake ঘড়িতে চলে।
  - `createUser({name, role})` → `{user, apiKey}` — key একবারই ফেরত যায়
    (`zc_` + ৬৪ hex)। role `admin`|`user`।
  - `seedAdminUser()` — users খালি থাকলে admin বানায়, key ফেরত দেয়;
    users থাকলে কিছু করে না (idempotent)।
  - `verifyApiKey(apiKey)` → `{ok, user}` — hash মিলিয়ে দেখে, disabled
    হলে `user-disabled`, সফলে `last_used_at` আপডেট করে।
  - `issueSession(userId, ttlMs)` → `{token, expiresAt}` (ডিফল্ট ২৪ ঘণ্টা)।
  - `verifySession(token)` → `{ok, user}` — bad-token / session-revoked /
    session-expired / user-disabled আলাদা করে বলে।
  - `revokeSession(token)` — logout; অজানা টোকেনেও ok (টোকেনটা মৃতই)।
  - `listUsers()` / `updateUser(id, {name, role, enabled})` /
    `deleteUser(id)` — users CRUD; ডিলিট করলে তার সেশনও মুছে যায়।
    তালিকায় hash কখনো ফেরত যায় না।
  - `readAuth(headers)` — `Authorization: Bearer <token>` (সেশন) বা
    `x-api-key` পড়ে; দুটো থাকলে Bearer জেতে।
  - `authenticate(headers)` — সেশন আগে, তারপর api key; না থাকলে
    `no-credentials`।

## ওয়্যারিং (thin api.js)

- বুট ধাপ `auth`: `seedAdminUser()` — প্রথম বুটে admin বানিয়ে key **একবার**
  বুট লগে ছাপে (`ADMIN_API_KEY=...`, "SAVE THIS KEY, it is shown once")।
  পরের বুটে users থাকলে আর ছাপে না।
- গার্ড: `GET /health` আর `GET /` পাবলিক; বাকি সব রুটে Bearer সেশন বা
  `x-api-key` লাগে — না থাকলে 401। `/api/admin/*` আর
  `POST /api/rate-limit/reset`-এ role `admin` লাগে — না হলে 403।
- নতুন রুট:
  - `POST /api/auth/verify` (পাবলিক) — `{api_key}` → `{token, expiresAt, user}`।
  - `POST /api/auth/session` — টোকেন যাচাই → `{ok, user}`।
  - `POST /api/auth/logout` — টোকেন বাতিল → `{ok: true}`।
  - `GET /api/admin/users`, `POST /api/admin/users` (201, key একবার ফেরত),
    `PUT /api/admin/users/:id`, `DELETE /api/admin/users/:id`।

## লাইভ প্রমাণ (২০২৬-১২-০২, PORT 5050, fresh DB)

- বুটে admin key একবার ছাপা হয়েছে; `/health` পাবলিক।
- key ছাড়া চ্যাট → 401, ভুল key → 401।
- `/api/auth/verify` দিয়ে টোকেন ইস্যু → টোকেন দিয়ে চ্যাট → 503
  `model-not-found` (auth পেরিয়ে হ্যান্ডলারে পৌঁছেছে, প্রোভাইডার নেই)।
- `/api/auth/session` → admin user ফেরত; logout → টোকেন মৃত → আবার 401।
- non-admin user দিয়ে `/api/admin/users` → 403।
- টেস্টের DB মুছে ফেলা হয়েছে — পরের আসল বুটে আবার fresh admin + key
  একবার ছাপা হবে। **প্রথম বুটের key সংরক্ষণ করতে হবে — আর দেখানো হবে না।**
