# ফেজ AV — Dual-Route Connectors: Facebook Ads + Messenger + WhatsApp

তারিখ: ২০২৬-১২-১১ (ভাইয়ার সরাসরি নির্দেশে — "তিনটাই একসাথে — Messenger-ও", ০৭:০৪)

## §১. ভাইয়ার আর্কিটেকচার সিদ্ধান্ত (হুবহু মানা হয়েছে)

1. **প্রতিটা কানেক্টরে দুটো রুট** — (১) ইউজার রুট, userId ধরে পাঠানো; (২) অ্যাডমিন রুট।
2. **অ্যাডমিন সম্পূর্ণ API-বেসড কানেক্ট** — টোকেন/অ্যাকাউন্ট অ্যাডমিন API দিয়ে বসানো হয়।
3. **কাস্টমারের জন্য একটাই এন্ডপয়েন্ট** — ই-কমার্সের কাস্টমাররা নিজের ওয়েবসাইটে কোনো চাবি রাখে না, কোনো API কানেক্ট করে না; userId দিয়ে গেটওয়ের একটা এন্ডপয়েন্টে ডাকলেই গেটওয়ে অ্যাডমিনের কানেকশন দিয়ে কাজ করে দেয়।
4. অ্যাডমিন প্যানেলের ধাঁচ: Drive-এর `murubbi/admin.html` ("Mission Barisal v3 — Admin Panel", same-origin API, `X-Admin-Token`, রুট `/api/admin/*` ধাঁচের)।

## §২. কী বানানো হয়েছে

নতুন মডিউল `lib/connectors/` (এক জায়গা, ছয় ফাইল):

| ফাইল | কাজ |
|---|---|
| `registry.js` | একটাই সত্য: ৩ কানেক্টরের সংজ্ঞা (credential field, customer action, admin-only action), `PLAINTEXT_FIELDS`, WhatsApp ২৪ ঘণ্টা জানালা (Meta-র নীতি-মান, কনফিগ নয়) |
| `store.js` | DB স্তর: `connector_configs` (চাবি `enc:v1:` AES-256-GCM — Phase Y-র `lib/secret-store.js`-ই, নতুন crypto নয়), `connector_events`, `connector_audit_log`; public status-এ সিক্রেট কখনো নেই |
| `graph.js` | একটাই Meta Graph API ক্লায়েন্ট (Node fetch, ১৫s timeout → ৫০৪, টোকেন query param — facebook-ads MCP-র মতোই; এরর থেকে টোকেন ছাঁটা) |
| `actions.js` | কাস্টমার এন্ডপয়েন্টের dispatcher — allowlist-এর বাইরে কিছু চলে না |
| `webhooks.js` | webhook verify + receive — HMAC-SHA256 timing-safe, raw body-তে যাচাই; শুধু গ্রহণ + সংরক্ষণ, auto-reply নেই |
| `connector-admin.js` | অ্যাডমিন রুট (admin-routes-এর ctx চুক্তি) |
| `index.js` | barrel + facebook-ads MCP বুট-ওয়ারিং |

DB টেবিল (`lib/foundation/db-schema.sql`-এ, বুটে `CREATE TABLE IF NOT EXISTS`):
`connector_configs` (name PK, credentials JSON, api_base, connected, updated_at),
`connector_events` (connector, direction, event_type, from_id, payload, received_at),
`connector_audit_log` (user_id, connector, action, ok, reason, created_at — প্যারাম/ফোন/টেক্সট/সিক্রেট কিছুই লগে নেই)।

Env SSOT (`lib/env.js` DEFAULTS + `.env.example` §১৬): `GRAPH_API_BASE=https://graph.facebook.com`,
`GRAPH_API_VERSION=v21.0` — Graph-এর base/version এক জায়গায়; কোডে হার্ডকোড নেই।

## §৩. রুট (দুটো করে, ভাইয়ার নিয়মে)

**অ্যাডমিন রুট (admin-only, Phase M অথ — Bearer/x-api-key, role admin):**
- `POST /api/admin/connectors/:name/connect` — body `{credentials: {...}, apiBase?}`; চাবি encrypt করে DB-তে, উত্তরে শুধু public status (connected + identifier field, সিক্রেট কখনো নয়)। অচেনা কানেক্টর ৪০৪, ফিল্ড কম থাকলে ৪০০ + missing তালিকা, অচেনা ফিল্ড ৪০০, non-admin ৪০৩।
- `GET /api/admin/connectors` — তিনটার স্ট্যাটাস (সিক্রেট ছাড়া)।
- `GET /api/admin/connectors/:name` — একটার স্ট্যাটাস।
- `DELETE /api/admin/connectors/:name/disconnect` — চাবি মুছে ফেলা (row delete)।
- `GET /api/admin/connectors/:name/events` — messenger/whatsapp-এর inbound ইভেন্ট (limit ৫০); facebook-ads-এ ৪০০ `events-not-supported`।

**কাস্টমারের একটাই এন্ডপয়েন্ট:** `POST /api/connectors/:connector/call` — body `{userId, action, params}`।
non-admin শুধু নিজের userId ব্যবহার করতে পারে (অন্যের id → ৪০৩ `userId-mismatch`); admin যেকোনো userId-তে পারে।
প্রতিটা কল audit-log-এ ওঠে (userId, connector, action, ok/fail — প্যারাম নেই)।

| কানেক্টর | কাস্টমার অ্যাকশন | নিয়ম |
|---|---|---|
| facebook-ads | `list_campaigns`, `insights` | পড়া শুধু; লেখা (create_campaign ইত্যাদি) অ্যাডমিন-শুধু → ৪০৩ `admin-only-action` |
| messenger | `send_message` {to PSID, text} | পেজ টোকেন দিয়ে `POST /me/messages` |
| whatsapp | `send_message` {to, text/template} | ২৪ ঘণ্টা জানালা: শেষ ২৪ ঘণ্টায় inbound না থাকলে ফ্রি-টেক্সট ৪০০ `outside-24h-window`; template চলবে |

**Webhook (Meta-র ডাক — গেটওয়ে চাবি ছাড়া, তাই public, কিন্তু Meta-অথ):**
- `GET /api/connectors/messenger/webhook` + `GET /api/connectors/whatsapp/webhook` — `hub.mode=subscribe` + stored `verifyToken` মিললে `hub.challenge` ফেরত, না মিললে ৪০৩।
- `POST .../webhook` — `X-Hub-Signature-256` HMAC যাচাই (stored `appSecret`, timing-safe, raw body); appSecret না থাকলে যাচাই অসম্ভব → ৪০৩ fail-closed। গৃহীত ইভেন্ট minimal আকারে DB-তে (sender id, message id, text) + ২০০।

## §৪. Facebook Ads MCP — আসলেই ওয়ার করা হয়েছে

আগে: `external-mcp/facebook-ads-mcp.js` (২৯ টুল, Graph v21) কোথাও require হতো না; `servers.example.json`-এ `enabled: false`।
এখন: অ্যাডমিন connect করলে গেটওয়ে stdio child spawn করে — `FB_ACCESS_TOKEN` শুধু child-এর env-এ (in-memory, ফাইলে/লগে কোথাও নয়) —
`external-mcp.js`-এ নতুন `connectStdioServer(name, script, env)` / `stopStdioServer(name)` export দিয়ে।
বুটেও একই ধাপ চলে (`bootConnect` — connected থাকলে child ফিরে আসে)। Disconnect করলে child তখনই থামে।
`servers.json`-এর এন্ট্রি disabled-ই থাকে — static ফাইল DB-র টোকেন বইতে পারে না; সত্যের উৎস অ্যাডমিন-কানেক্টেড store।
প্রমাণ: connect-এর পর `/api/config/mcp`-এ `facebook-ads` connected, tools ২৯; disconnect-এর পর তালিকা থেকে উধাও।

## §৫. সিদ্ধান্ত, যা নথিভুক্ত (না লুকিয়ে)

1. **অ্যাডমিন অথ: Phase M, X-Admin-Token নয়।** `murubbi/admin.html` `X-Admin-Token` হেডার পাঠায়, কিন্তু লাইভ গেটওয়ে ওই হেডারকে অ্যাডমিন অথ হিসেবে মানে না — ওটা শুধু `lib/admin-panel.js`-এর নিজের cookie-ফ্লোতে চলে, আর প্যানেল (`public/admin.html`) dead code (#৯০/#৯১ খোলা)। কানেক্টর অ্যাডমিন রুট তাই লাইভ Phase M গেট (Bearer/x-api-key + role admin) মানে — `lib/admin-routes.js`-এর মতোই। প্যানেলের সাথে মেলাতে হলে আলাদা সিদ্ধান্ত লাগবে (X-Admin-Token-কে মূল গেটে আনা, বা প্যানেলকে Phase M-এ আনা)।
2. **`modules/integrations.js` ওয়ার করা হয়নি।** ওটা Phase AR-তে REFERENCE-ONLY; ওর facebook/facebookAds বিল্ডার এখন `lib/connectors`-এর ডুপ্লিকেট হতো — দুটো চাবির পথ রাখা যাবে না। একটাই সত্য এখন `lib/connectors/registry.js` + `store.js`।
3. **WhatsApp: শুধু অফিসিয়াল Cloud API।** `whatsapp-web.js` (unofficial) কখনো নয় — নম্বর ব্যানের ঝুঁকি; দোকান মরবে।
4. **Graph base override (`apiBase`)** অ্যাডমিন-সেট — http(s) হতে হবে, userinfo থাকলে ৪০০। টেস্টে লোকাল stub-এ পয়েন্ট করাই এর কাজ; production-এ ডিফল্ট SSOT base।
5. **Messenger/WhatsApp-এ auto-reply নেই** — শুধু গ্রহণ + সংরক্ষণ। উত্তর দেওয়ার লজিক (cx-care দিয়ে) পরের ফেজের কাজ।

## §৬. ধরা ভুল (বানানোর সময়)

1. **রাউটিং গেট:** প্রথম রানে অ্যাডমিন কানেক্টর রুট ৪০৪ দিল — `api.js`-এর মাউন্ট `adminRoutes.isRoutingRoute` দিয়ে গেট করে, আর ওটা কানেক্টর পথ চিনত না। ঠিক: `isRoutingRoute`-এ `connectorAdmin.isRoutingRoute` delegate যোগ (handle-এর ভিতরে delegate যথেষ্ট ছিল না)।
2. **নেগেটিভ কন্ট্রোলের প্রমাণ:** (ক) WhatsApp জানালা-গার্ড বন্ধ করলে "outside 24h is 400" টেস্ট ফেল হয় (৪৬/৪৭); (খ) userId-mismatch গার্ড বন্ধ করলে "another user's id is 403" টেস্ট ফেল হয় (৪৬/৪৭)। দুটোই ফিরিয়ে আনার পর ৪৭/৪৭।

## §৭. যাচাই (প্রমাণ সহ)

- নতুন `tests/test-phase-av.js` **৪৭/৪৭** (PORT ৫০৭৩, লোকাল stub Graph API — লাইভ Meta কল শূন্য)।
  অথ ম্যাট্রিক্স, userId স্কোপ, জানালা-নিয়ম, webhook verify + signature, disconnect-পর ৫০১, MCP child ২৯ টুল,
  at-rest encryption (`enc:v1:`, plaintext নেই), audit-log-এ সিক্রেট নেই।
- ফুল স্যুট: কাউন্টার **৩,৪৪২ + ০ fail**; মোট **৩,৭৪৬ assert, ০ fail** (৩,৪৪২ + ১৫২ static + ১০৫ AR + ৪৭ AV)।
- লাইভ বুট: start-all `LIVE_BOOT_STARTALL_OK` + সরাসরি `node api.js` (`/health` ২০০, বুট লগে `connectors ok — facebook-ads not connected`)।
- curl ট্রান্সক্রিপ্ট: `~/workspace/your_files/phase-av-curl-log.txt` — admin connect → customer call → signed webhook → ২৪ ঘণ্টার ভিতরে text → events → messenger send → ads list_campaigns → `/api/config/mcp`-এ facebook-ads__ টুল; সব ২০০, উত্তরে সিক্রেট নেই।
- হিডেন চর ৫৪ (বেসলাইন ৫১; +৩ টেস্ট-রানের বাইনারি DB; AV-ফাইলে ০)। কোডে বাংলা ০ (১২ ফাইল)।
- `api.js` ৪,৬৫৫ → ৪,৭৫০ লাইন। পাজল নোটে নতুন টুকরো নেই — কোনো ফাংশন এক করা হয়নি।
- গ্যাপ চেক বদলায়নি (৫২/৪০/১৭/২১/০/২) — ১৩২ আইটেমের গ্যাপ তালিকায় কানেক্টর তিনটার কোনো এন্ট্রি নেই (facebook/messenger/whatsapp শব্দই নেই), তাই এই ফেজ নতুন কাজ, পুরনো গ্যাপের পুনর্গণনা নয়।

## §৮. UNVERIFIED (সৎভাবে)

- **লাইভ Meta আচরণ** — কোনো Meta app/token নেই, তাই Graph API-র লাইভ উত্তর, webhook-এর আসল Meta ডাক, টোকেনের মেয়াদ/permission — কিছুই যাচাই হয়নি। শুধু লোকাল stub-এ প্রমাণিত।
- **Murubbi প্রোভাইডার চারটা** (coarena, Groq, tokenrouter, cent-ai) — আগের টেস্টে Groq ৪০৩ (Cloudflare বট-চেক), বাকি তিনটা timeout (স্যান্ডবক্স নেটওয়ার্ক) — **মরা প্রমাণ হয়নি**; Gemini-ই শুধু ২০০ দিয়েছিল। এই ফেজে ওগুলো আবার টেস্ট করা হয়নি।
- **লাইভ মডেল সার্ভার** এখনো down (Cloudflare 1033, শেষ চেক ২০২৬-১২-১০ ১৯:০৫)।
- **Caddy/TLS, লাইভ DuckDuckGo, এডিটর MCP, অ্যাডমিন প্যানেল #৯০/#৯১, auto-SSOT #২৮** — আগের মতোই খোলা।

## §৯. এরপর ভাইয়ার যা লাগবে (কোডের বাইরে)

1. **Meta app + টোকেন** — প্রতিটা কানেক্টরের জন্য: facebook-ads-এ `accessToken` (user/system-user token) + `adAccountId`; messenger-এ Page `pageAccessToken` + `pageId` + `verifyToken` + `appSecret`; whatsapp-এ Cloud API `accessToken` + `phoneNumberId` + `verifyToken` + `appSecret`। এগুলো অ্যাডমিন API (`POST /api/admin/connectors/:name/connect`) দিয়ে বসাতে হবে — কোডে/ডকে চাবি বসানো যাবে না।
2. **Webhook URL Meta-তে বসানো** — `https://<gateway>/api/connectors/messenger/webhook` ও `.../whatsapp/webhook`, verify_token-সহ।
3. **চাবির ঘর বদলানো** — Murubbi ডকে লাইভ চাবি খোলা অক্ষরে আছে; ওগুলো গেটওয়ের encrypted store-এ (অ্যাডমিন API দিয়ে) সরিয়ে ডক থেকে মুছে ফেলা উচিত। এই ফেজে কোনো চাবি কোড/ডক/টেস্ট/লগে আনা হয়নি।

## §১০. পুশ

পুশ হয়নি — পুশ শুধু মেইন চ্যাটে, ভাইয়ার কথায়। পুশের পথ:
`~/workspace/phase-av-push-paths.txt` (runbook) ও `~/workspace/zombie-fresh-push-paths.txt` (fresh)।
