# ইনডেক্স — Zombie-Coder (মাস্টার সূচি)

> এক জায়গায় সবকিছু: ডকুমেন্ট (§১), মডিউল/প্যাচ রেজিস্ট্রি (§২), ফেজ টেবিল (§২-খ), GitHub-এর stale পাথ (§৩)।
> আপডেট: ২০২৬-১২-১০ (ফেজ AR — Batch 3 — wire-or-doc + drift + retention; এখন ১০৮)। লোকাল রুট clean — ডকুমেন্ট শুধু `README.md`; GitHub-এর পুরনো কপি §৩-এ।
> নিয়ম: পাথ যা আছে তাই লেখা। কোথাও "ডকে নেই" মানে সত্যিই ডকে নেই — অনুমান নয়। সংখ্যা সব গোনা (find/grep/GitHub listing দিয়ে)।

## §১ ডকুমেন্ট (১০৮টা — এই INDEX.md সহ)

### document/ — গোড়া (১১টা)

- `document/INDEX.md` — এই ফাইল — মাস্টার সূচি (ধাপ ৫)।
- `document/DESIGN-CONNECT-AUTH.md` — ডিজাইন — POST /api/connect-এর অথ, গ্যাপ #132 (২০২৬-১২-০৪)।
- `document/FEATURE-GAP-CHECK.md` — ফিচার গ্যাপ চেক — পুরনো api.js বনাম নতুন মডিউল
- `document/JOIN-PLAN.md` — জোড়া লাগানোর পরিকল্পনা — zombiebd কপি + আমাদের মডিউল (ভাইয়ার নির্দেশ, ২০২৬-১২-০২)
- `document/PLAN-V2-ARCHITECTURE.md` — পরিকল্পনা v2 — ভাইয়ার মন্তব্য + আমার মতামত
- `document/PUZZLE-NOTES.md` — পাজল নোট — এক ফাংশন, সব জায়গায়
- `document/RESEARCH-BD-AGENT-MARKET.md` — বাংলাদেশ মার্কেট রিসার্চ — প্রথম পাস (২০২৬-১১-৩০)
- `document/RUNBOOK.md` — Runbook — zombiebd অডিট
- `document/STATUS.md` — Status
- `document/LARAVEL-INTEGRATION.md` — Laravel ইন্টিগ্রেশন — request-method টেবিল + admin token flow (ফেজ AW — শুধু যাচাই করা রুট, বানানো রুট নেই)
- `document/TEST-PLAN.md` — Test Plan — সুনির্দিষ্ট বিষয়ই টেস্ট করবে
- `document/hidden-chars-report.md` — hidden-chars চেকের রিপোর্ট (ফেজ AD-তে লিস্টে যোগ করা হয়েছে — ফাইল ডিস্কে ছিল, INDEX-এ ছিল না)

### document/audit/ — টপ-টু-বটম অডিট (১৬টা)

- `document/audit/CHECKLIST-ZOMBIEBD-TOP-TO-BOTTOM.md` — Checklist — zombiebd, টপ-টু-বটম (মাঝখান দিয়ে নয়)
- `document/audit/STEP-01-REAL-FLOW.md` — ধাপ ১ — বাস্তব ফ্লো: সিস্টেম রান করার পরে কী কী রান হয়
- `document/audit/STEP-02-BUILD-NETWORK.md` — ধাপ ২ — বিল্ড গভীরে, ৮০/৪৪৩, UDS/TCP
- `document/audit/STEP-03-PERSONA-PROVIDER.md` — ধাপ ৩ — এজেন্টের persona + প্রোভাইডার binding
- `document/audit/STEP-04-MEMORY.md` — ধাপ ৪ — মেমরি: কীভাবে তৈরি হয়
- `document/audit/STEP-05-DATABASE.md` — ধাপ ৫ — ডেটাবেস: টেবিল, কলাম, নরমালাইজেশন
- `document/audit/STEP-06-TOOLS-SYLLABUS.md` — ধাপ ৬ — টুল + সিলেবাস/SSOT
- `document/audit/STEP-07-HARDCODED-DUPLICATES.md` — ধাপ ৭ — হার্ডকোড + ডুপ্লিকেট: কোনো হার্ডকোড নয়, কোনো অসংগতি নয়
- `document/audit/STEP-08-SECURITY-OUTCOME.md` — ধাপ ৮ — সিকিউরিটি: আলাদা কাজ নয়, টপ-টু-বটমের ফল
- `document/audit/STEP-09-API-DUPLICATES.md` — ধাপ ৯ — api.js ডুপ্লিকেট স্ক্যান
- `document/audit/STEP-10-MODULES-VS-API.md` — ধাপ ১০ — মডিউল বনাম api.js: ডুপ্লিকেট কোথায়?
- `document/audit/STEP-11-PORT-SSOT.md` — ধাপ ১১ — পোর্ট: env-এর পোর্টই একমাত্র পোর্ট
- `document/audit/STEP-12-MODEL-AGENT-RESOLUTION.md` — ধাপ ১২ — মডেল/এজেন্ট রেজল্যুশন: DB → ফলব্যাক → না হলে ব্যর্থ
- `document/audit/STEP-13-BEHAVIOR-DUPLICATES.md` — ধাপ ১৩ — আচরণের ডুপ্লিকেট: নাম আলাদা, কাজ এক
- `document/audit/STEP-14-DEAD-IMPORTS.md` — ধাপ ১৪ — মরা import: require করা হয়েছে, ব্যবহার হয়নি
- `document/audit/STEP-15-MCP-SHAPES-DB.md` — ধাপ ১৫ — MCP রিটার্ন শেপ + DB অ্যাক্সেস: এক helper, এক জায়গা

### document/checklists/ (৩টা)

- `document/checklists/CHECKLIST-ADAPTER.md` — Checklist — adapter (azurebluezone/adapter)
- `document/checklists/CHECKLIST-IMPLEMENTATION-RUN.md` — বাস্তবায়ন রান — চেকলিস্ট (ভাইয়ার নির্দেশ, ২০২৬-১১-৩০)
- `document/checklists/CHECKLIST.md` — Checklist — api.js ভাঙা, ধাপে ধাপে

### document/foundation/ (২টা)

- `document/foundation/CONTEXT-BUDGET.md` — কনটেক্সট বাজেট — লেজার (ফেজ A ধাপ ২)
- `document/foundation/ETHICS-MODULE-SPEC.md` — শেয়ার এথিক্স মডিউল — নকশা (ফেজ A)

### document/phase/ — ফেজের ডক (৫৯টা)

- `document/phase/PHASE-A-STEP-1-ETHICS-EXTRACTION.md` — ফেজ A ধাপ ১ — ৯ এজেন্টের এথিক্স বের করা (বিসমিল্লাহ)
- `document/phase/PHASE-A-STEP-2-DOMAIN-METADATA.md` — ফেজ A ধাপ ২ — ডোমেইন মেটাডাটা + শেয়ার এথিক্স বাস্তবায়ন
- `document/phase/PHASE-A-STEP-3-BOOTSTRAP-SEED.md` — ফেজ A ধাপ ৩ — বুটস্ট্র্যাপ সিড + DB স্কিমা
- `document/phase/PHASE-B-STEP-1-MODEL-COMPONENT.md` — ফেজ B ধাপ ১ — মডেল কম্পোনেন্ট (রেজিস্ট্রি + রেজল্যুশন + ক্যাপাবিলিটি)
- `document/phase/PHASE-B-STEP-2-MODEL-SEED.md` — ফেজ B ধাপ ২ — মডেল সিড মডিউল (ENV থেকে)
- `document/phase/PHASE-B-STEP-3-PROVIDER-MIRROR.md` — ফেজ B ধাপ ৩ — প্রোভাইডার মিরর মডিউল
- `document/phase/PHASE-B-STEP-4-BOOT-WIRING.md` — ফেজ B ধাপ ৪ — বুটের তারের কাজ (সিড + মিরর ক্রম)
- `document/phase/PHASE-B-STEP-5-MODEL-MASKING.md` — ফেজ B ধাপ ৫ — মডেল মাস্কিং / নরমালাইজার
- `document/phase/PHASE-C-STEP-1-TOOL-DISPATCHER.md` — ফেজ C — টুল ডিসপ্যাচার + কিওয়ার্ড টেবিল + স্যানিটাইজার শক্ত করা
- `document/phase/PHASE-D-STEP-1-MISSION-ROUTER.md` — ফেজ D ধাপ ১ — মিশন রাউটার + ডিবেট বাজেট + সিঙ্গেল ভেরিফিকেশন
- `document/phase/PHASE-D-STEP-2-MISSION-EXECUTOR.md` — ফেজ D ধাপ ২ — মিশন এক্সিকিউটর (ডিসপ্যাচ + বাজেট-আগে + একটাই এজেন্ট-কল)
- `document/phase/PHASE-E-STEP-1-WEB-INTERPRETER.md` — ফেজ E ধাপ ১ — ওয়েব ইন্টারপ্রেটার সীমানা
- `document/phase/PHASE-E-STEP-2-WORKING-DIR.md` — ফেজ E ধাপ ২ — working-dir ম্যানেজার
- `document/phase/PHASE-F-SKILLS.md` — ফেজ F — স্কিলস: canonical JSON + frontmatter parser + on-demand লোড
- `document/phase/PHASE-G-COMPILER.md` — ফেজ G — কম্পাইলার (write → compile → report)
- `document/phase/PHASE-H-CLIENT-TRUST.md` — ফেজ H — ক্লায়েন্ট ট্রাস্ট (headers, version, ACME, handshake)
- `document/phase/PHASE-I-PATHS.md` — ফেজ I — পাথ: গ্লোবাল + working dir, UDS হেড/ম্যানিফেস্ট
- `document/phase/PHASE-J-PLANNING.md` — ফেজ J — প্ল্যানিং মডিউল: ভাগ ছাড়া কাজ শুরু নয়
- `document/phase/PHASE-K-BUILD.md` — ফেজ K — বিল্ড মডিউল: একটা সাবটাস্ক একবারে
- `document/phase/PHASE-L-TOOL-LOOP.md` — Phase L — Tool Execution Loop (P0 gap #23) + Agent-Call Parsing (P2 gap #39)
- `document/phase/PHASE-M-AUTH.md` — Phase M — Auth (P0 gaps #120–123)
- `document/phase/PHASE-N-PROVIDER-HEALTH.md` — Phase N — Provider Fallback + Health + Rate-Limit (P1 gaps #14, #15, #21, #77, #78, #127)
- `document/phase/PHASE-O-API-INTEGRATION.md` — Phase O — API Integration (read-only routes + POST /api/normalize)
- `document/phase/PHASE-P-STREAMING-POST-ROUTES.md` — ফেজ P — স্ট্রিমিং SSE + POST রুট
- `document/phase/PHASE-Q-USAGE-TRACKING.md` — ফেজ Q — Usage Tracking + Admin Observability
- `document/phase/PHASE-R-CONTEXT-PACK.md` — ফেজ R — Context Pack (ট্রে)
- `document/phase/PHASE-S-WEB-SEARCH.md` — ফেজ S — Real Web Search
- `document/phase/PHASE-T-ADMIN-MUTATIONS.md` — ফেজ T — Admin Mutations (config + mcp-remote add/remove)
- `document/phase/PHASE-U-WEBSOCKET.md` — ফেজ U — WebSocket (upgrade + message handling)
- `document/phase/PHASE-V-CONNECT.md` — ফেজ V — POST /api/connect (অথ প্রিসিডেন্স: চাবি → keyless সেশন → ৪০১)
- `document/phase/PHASE-W-CACHE.md` — ফেজ W — ক্রস-সেশন ইউজার ক্যাশ (ক্যাশ অর্ধেক; Git অর্ধেক #৪৫-এ থাকে)
- `document/phase/PHASE-X-AUTO-SETUP.md` — ফেজ X — Auto-Setup (`.missionbarisal/` + এডিটর কনফিগ — বুটের "paths" ধাপের পর, idempotent, ইউজার এডিট বাঁচে)
- `document/phase/PHASE-Y-PROVIDER-ADMIN.md` — ফেজ Y — Provider Admin (save/test/sync/validate/delete + admin list — `configForId` DB fallback, বুট seed মার্জ, toggle নেই)
- `document/phase/PHASE-Z-AGENT-CALL.md` — ফেজ Z — Agent-Call Parsing (`[CALL:agent-id]` মার্কার — fail-closed পার্সার, রেজিস্ট্রি-শুধু এক্সিকিউটর, cap ৩ কল / ২ depth, টুল dispatcher + আসল টুল লুপ)
- `document/phase/PHASE-AA-GIT-RUNTIME.md` — ফেজ AA — Git Runtime Download (`downloadFromGit()` + `POST /api/admin/git-sync` — fail-closed ডাউনলোড, SSRF গার্ড শেয়ার্ড, ডাউনলোড-আগে-লেখা-পরে; personas লেখা হয় না — UNVERIFIED)
- `document/phase/PHASE-AB-EMOJI-STRIP.md` — ফেজ AB — Emoji Strip (`stripEmoji()` — pure, fail-closed; পুরনো mega-range বাগ ঠিক — CJK/Hangul অক্ষত; agent-call snippet + mission verifyCodeClaims ওয়্যার — diagnostic টেক্সট শুধু)
- `document/phase/PHASE-AC-LOCKS.md` — ফেজ AC — Locks (লক লগ — `ensureLockDir()`/`writeLockLog()`/`readLockLogs()`/`getLockStats()` + `findStaleLocks()` — দৈনিক JSON ফাইল, stale-pending রিপোর্ট, ডুপ্লিকেট-pending refuse; সেশন-রেজিস্ট্রিতে ইনজেকশন)
- `document/phase/PHASE-AD-CORS.md` — ফেজ AD — CORS + origin allowlist (`createCors` — `isOriginAllowed`/`getCorsOrigin`/`mcpOriginGate`/`parseAllowedOrigins` — explicit allowlist, `*` কখনো নয়, loopback self-origin নিয়ম, preflight fail-closed; `CORS_ALLOWED_ORIGINS` SSOT; #৬১ R2T ভাইয়ার সিদ্ধান্তে DROPPED)
- `document/phase/VERIFY-E2E-2026-12-06.md` — VERIFY-E2E — পুরো গেটওয়ে end-to-end যাচাই (১২টা আইটেম: normalizer, tool, auth, verification, session/বাজেট, identity, metadata, execution, syllabus, SSOT, masking, OpenAI surface — প্রোব ১৪০/১৪০ + ফুল স্যুট ২,৫১৪ + বুট `LIVE_BOOT_VERIFY_OK`; ২টা ভুল ধরা পড়ে ঠিক: WS MCP on/off বাইপাস + সেশন system_identity খালি `{}`; OpenAI-রায়: আংশিক compatible)
- `document/phase/PHASE-AE-TRANSPORT-ADAPTER.md` — ফেজ AE — TransportAdapter (`createTransportAdapter` — TCP listener + WS upgrade origin গেট + opt-in UDS সকেট, একটাই `httpHandler`, কানেকশন রেজিস্ট্রি + `describe()`; `start.js` UDS পাথ cwd থেকে `__dirname`-এ ঠিক; WS সকেট leak ধরা পড়ে ঠিক — 101-র পর `socket.on("end")` destroy; ইউনিট ৬৭/৬৭ + e2e ৩৭/৩৭ + ফুল স্যুট ২,৬১৮ + বুট `LIVE_BOOT_AE_OK`)
- `document/phase/PHASE-AF-PUSHER-SSE.md` — ফেজ AF — Pusher/SSE push (`createPusher` — ইন-হাউস SSE; পুরনো Pusher.com ক্লায়েন্ট ইচ্ছে করে কপি করা হয়নি; একই ৫ ফাংশন নাম + চ্যানেল mission-barisal; অথ-করা সাবস্ক্রাইবার শুধু, মাস্কড পেলোড, ক্যাপ SSOT ১০০/৫০, disconnect-এ cleanup; `GET /api/events` + `handleMission` হুক; মরা `PUSHER_*` key + `hasPusher` মোছা; ইউনিট ৪৪/৪৪ + e2e ২৭/২৭ + ফুল স্যুট ২,৬৮৯ + বুট `LIVE_BOOT_AF_OK`)
- `document/phase/PHASE-AG-TRANSPORTS.md` — ফেজ AG — GET /api/transports (`describePublic()` — live TCP/WS/UDS অবস্থা + কানেকশন কাউন্ট byType, absolute পাথ ছাড়া; `GET /api/transports` admin-only + pusher `describe()`; পুরনো রুটের absolute পাথ/providers ব্লক/gRPC-stdio-HTTPS ইচ্ছে করে আনা হয়নি; ইউনিট ১০ নতুন + e2e ৩৭/৩৭ + ফুল স্যুট ২,৭৩৬ + বুট `LIVE_BOOT_AG_OK`)
- `document/phase/PHASE-AH-PUSHER-CONFIG.md` — ফেজ AH — GET /api/pusher-config (ইন-হাউস pusher কনফিগ — `transport: "sse"`, endpoint `/api/events`, চ্যানেল mission-barisal, ৪ ইভেন্ট নাম, ক্যাপ SSOT ১০০/৫০, keepAliveMs ৩০০০০, লাইভ subscriber কাউন্ট; `GET /api/pusher-config` admin-only + `describe()`-এ `keepAliveMs` যোগ; পুরনো Pusher.com key/cluster ইচ্ছে করে ফেরানো হয়নি; ইউনিট ৩ নতুন + e2e ৩৬/৩৬ + ফুল স্যুট ২,৭৭৫ + বুট `LIVE_BOOT_AH_OK`)
- `document/phase/PHASE-AI-SESSION-LOG.md` — ফেজ AI — GET /api/admin/session-log (ট্র্যাকারে `listSessionLog`/`listRecentRequests`/`countAgentCalls` + thin `api.js` রুট admin-only; উত্তর: sessions + recent (model alias-এ) + live `active` + `agent_calls` SUM; `?limit=` SSOT ১০০, খারাপ input ৪০০; পুরনো টেবিলের `user_agent` আর নেই; ইউনিট ১৯ নতুন + e2e ৩৬/৩৬ + ফুল স্যুট ২,৮৩০ + বুট `LIVE_BOOT_AI_OK`)
- `document/phase/PHASE-AJ-LOCKS.md` — ফেজ AJ — GET /api/locks (thin `api.js` রুট admin-only + `modules/locks/locks.js`-এ `sanitizeEntry` রিড-টাইম সিক্রেট-ফিল্টার; উত্তর তিন আকৃতি — base, stats, YYYY-MM-DD; model alias-এ + `error`/`input_preview`/string detail + stats-এর error স্ট্রিং মাস্ক; `?limit=` SSOT ৫০, খারাপ তারিখ ৪০০; পুরনো রুট অথ ছাড়াই চলত, সেটা ফেরানো হয়নি; ইউনিট ৬ নতুন + e2e ৬২/৬২ + ফুল স্যুট ২,৮৯৮ + বুট `LIVE_BOOT_AJ_OK`)
- `document/phase/PHASE-AK-SESSIONS-SEARCH.md` — ফেজ AK — GET /api/sessions/search (thin `api.js` রুট per-user স্কোপে + `modules/session-search/session-search.js`-এ pure ম্যাচার; উত্তর পুরনো আকৃতি + `total`/`limit`; model alias-এ + `?limit=` SSOT ৫০, ২০০ অক্ষরের বেশি `q` ৪০০; পুরনো রুট অথ ছাড়াই চলত, সেটা ফেরানো হয়নি; ইউনিট ২৭/২৭ নতুন + e2e ৫৭/৫৭ + ফুল স্যুট ২,৯৮২ + বুট `LIVE_BOOT_AK_OK`)
- `document/phase/PHASE-AL-CONFIG-ORIGIN.md` — ফেজ AL — GET /api/config/origin (thin `api.js` রুট admin-only + `modules/cors/cors.js`-এ `describe()` — live allowlist + APP_URL origin + refused + ৪ স্থির নিয়ম; উত্তর `{ok, generated_at, server, allowed, app_origin, refused, rules, source_key, read_only}`; পুরনো রুট public ছিল, কিন্তু তার body-তে allowlist ছিল না — allowlist অপারেটর কনফিগ বলে নতুন করে public করা হয়নি; read-only — POST ৪০৪, allowlist বুটে একবার পড়া হয়; নতুন SSOT key নেই; ইউনিট ১১ নতুন + e2e ৩৬/৩৬ + ফুল স্যুট ৩,০২৯ + বুট `LIVE_BOOT_AL_OK`)
- `document/phase/PHASE-AM-CONFIG-MCP.md` — ফেজ AM — GET /api/config/mcp (thin `api.js` রুট admin-only + `external-mcp/external-mcp.js`-এ `getStatus()` স্ক্রাব — stdio row url `"stdio"`, remote URL-এ userinfo নেই, token কখনো row-তে আসে না + `MCP_TIMEOUT_MS` export; উত্তর `{ok, generated_at, name, transport, endpoints, tools, timeout, servers, source_keys, read_only}`; পুরনো রুট public ছিল, কিন্তু তার body-তে লাইভ সার্ভার তালিকা ছিল না — সার্ভার তালিকা অপারেটর কনফিগ বলে নতুন করে public করা হয়নি; read-only — POST ৪০৪; বুট ফিক্স — `mcpConfigured` চেক `EXTERNAL_MCP_CONFIG` দেখত না; ইউনিট ১৫ নতুন + e2e ৫১/৫১ + ফুল স্যুট ৩,০৯৫ + বুট `LIVE_BOOT_AM_OK`)
- `document/phase/PHASE-AN-SSOT-STATUS.md` — ফেজ AN — GET /api/admin/ssot-status (thin `api.js` রুট admin-only + `modules/ssot-status/ssot-status.js`-এ `describeProjectSsot`/`describeSsotGateway` — স্ট্যাটাস বর্ণনা শুধু, SSOT লজিকের ডুপ্লিকেট নয়; উত্তর `{ok, generated_at, project, ssot, auto_ssot, context_pack, file, read_only}` — SSOT কনটেন্ট কখনো ফেরে না, শুধু অবস্থা; auto-SSOT PARTIAL সত্য — `auto_generate: false`, চার অনুপস্থিত ফাংশনের নাম; hash/chars `/api/ssot` fingerprint-এর সাথে হুবহু; পুরনো absolute পাথ (`path`/`scanDir`) আর ভান করা `autoGenerate: true` আনা হয়নি; refresh/regenerate বানানো হয়নি — ভাইয়ার সিদ্ধান্তের অপেক্ষায়; read-only — POST ৪০৪; নতুন SSOT key নেই; ইউনিট ৪১/৪১ নতুন + e2e ৬৪/৬৪ + ফুল স্যুট ৩,২০০ + বুট `LIVE_BOOT_AN_OK`) — **এটাই শেষ গ্যাপ; GAP ০**
- `document/phase/REVIEW-LINE-BY-LINE.md` — line-by-line রিভিউ — মার্জ করা রিপোর্ট (৫৭২ লাইন) — রিভিউয়ার A (api.js + lib/ + provider/) ৩০ ভুল (বড় ১৩, ছোট ১৭) + রিভিউয়ার B (modules/ + transport/, ৩৩ এলাকা) ৪৭ ভুল (বড় ১৬, ছোট ৩১) — মোট ৭৭টা ফাইন্ডিং; read-only, কোড বদলায়নি
- `document/phase/REVIEW-LINE-BY-LINE-API.md` — line-by-line রিভিউ — api.js + lib/ + provider/ অংশ (১৭১ লাইন)
- `document/phase/REVIEW-LINE-BY-LINE-MODULES.md` — line-by-line রিভিউ — modules/ + transport/ অংশ (৩৮২ লাইন)
- `document/phase/PHASE-AO-FIX-BATCH-1-SECURITY.md` — ফেজ AO — Fix Batch 1 Security (রিভিউয়ের ৫টা বড় নিরাপত্তা ফাইন্ডিং: F-01 মিশন final sanitize + A-3 সেশন ownership 404 + A-4 rebind refuse + A-5 stats alias + A-6 mcp-clients ছাঁটা আকৃতি; ৫টাই true positive — নেগেটিভ কন্ট্রোলে প্রমাণ; প্রুফ `tests/test-phase-ao.js` ৩৯/৩৯ + ফুল স্যুট ৩,২৪০ + বুট `LIVE_BOOT_AO_OK`; গ্যাপ চেক বদলায়নি)
- `document/phase/PHASE-AP-DB-FIRST-P0-P1-WIRING.md` — ফেজ AP — DB-first P0 + P1 wiring (ভাইয়ার অডিটের D-01–D-06, D-10, D-21, D-27, D-28; DB-first নিয়ম — ২০২৬-১১-৩০-এর "file wins" উল্টে গেল; D-05 শেষ admin গার্ড 409 + D-06 sendJson scrub-first + D-01/D-02 চ্যাটে `resolveAgent` DB-first + D-03 বুটে `syncAgentPersonas` + D-04 `lib/admin-routes.js` মাউন্ট + D-10 mcp-connections strip + D-21 trimText বাজেট ০ → `""` + D-27 startup-config alias + D-28 AO ডক drift ঠিক; প্রথম worker-এর ৪টা স্যুট ফেলের নির্ণয় (৩টা টেস্টের পুরনো আচরণ, ১টা কোডের regression); প্রুফ `tests/test-phase-ap.js` ৮৪/৮৪ + ফুল স্যুট ৩,৩৩৩ + বুট `LIVE_BOOT_AP_OK`; গ্যাপ চেক বদলায়নি)
- `document/phase/PHASE-AQ-MISSION-WASTE-BATCH-2.md` — ফেজ AQ — Batch 2 — mission waste + correctness (ভাইয়ার অডিটের D-12–D-20, ৯টা — সব true positive; মিশন দর্শন §১; D-12 debate/challenge উত্তর combiner-এ + D-13 `/v1/models` provider JOIN + D-14 `boundedHistory` + D-15 `trimMessages` choke point + D-16 seed prune scoped + D-17 ওয়েব চ্যাট shared `runChatLoop` + D-18 SSE validation আগে + D-19 একটাই `mission-executor` + D-20 NULL = deny; প্রুফ `tests/test-phase-aq.js` ৪১/৪১ + executor ৩৫/৩৫ + স্বতন্ত্র প্রোব ১৩/১৩ + ফুল স্যুট ৩,৩৭৫ + বুট `LIVE_BOOT_AQ_OK`; গ্যাপ চেক বদলায়নি)
- `document/phase/PHASE-AR-BATCH-3-WIRE-OR-DOC.md` — ফেজ AR — Batch 3 — wire-or-doc + drift + retention (ভাইয়ার অডিটের D-09, D-07, D-08, D-22, wire-or-doc, D-23, D-24, D-25, D-26, D-11, F16, storeModels — ১২টা; যাচাইয়ে D-24-র regression ধরে ঠিক করা — নতুন provider save-এ MAX+1; স্যুট ৩,৪৮৩ + বুট `LIVE_BOOT_AR_OK`; পুশ হয়েছে (`2606f27f`, ২০২৬-১২-১০))
- `document/phase/PHASE-AS-OPENAI-COMPLETE.md` — ফেজ AS — OpenAI-compatible completion surface + বাকি রুট (usage/created, sampling SSOT বাউন্ড + ৪০০, client model alias + ৪০৪, OpenAI এরর আকৃতি, OpenAI tool_calls + গেটওয়ে এক্সিকিউশন, media gate, tool_choice, অডিও ৫০১ fail-closed, `/v1/completions` + `/v1/embeddings`, `POST /mcp` গেটওয়ে-নেটিভ, `POST /api/chat/upload`; ধরা ৩টা আসল বাগ — OpenAI dialect media veto, embeddings-এ provider নেই, চালানো-হয়নি tool_calls; পুরনো ৮ টেস্ট ফাইল আপডেট — ৪৩ assert; প্রুফ `tests/test-phase-as.js` ৭১/৭১ + ফুল স্যুট ৩,৫৯১ + বুট `LIVE_BOOT_STARTALL_OK` + curl acceptance; গ্যাপ চেক COVERED-NEW ৫২, WIRED-COPIED ৪০, PRESENT-NOT-WIRED ১৭, PARTIAL ২১, GAP ০, DROPPED ২; পুশ হয়েছে (`8a8beff3`, ২০২৬-১২-১১))
- `document/phase/PHASE-AT-SERVICE-MAPPING.md` — ফেজ AT — Service mapping + DB service groups (audio/video/image) + frontend upload test + zombie README ইংরেজিতে (নতুন `lib/service-mapping.js` ২৯৭ লাইন + DB টেবিল `service_groups`/`service_models` + বুট ধাপ `services` + অ্যাডমিন রুট `GET/POST/DELETE /api/admin/services/*` + অডিও রুট শুধু audio-ম্যাপ মডেল খোঁজে + নতুন `POST /v1/video/generations` ৫০১ fail-closed + মিডিয়া গেট image-service lookup; future-model নিয়ম টেস্টে প্রমাণ; ধরা ২টা আসল ভুল — `provider/index.js`-এ `custom` require replace, অ্যাডমিন হ্যান্ডলার `isRoutingRoute`-তে; প্রুফ `tests/test-phase-at.js` ৪২/৪২ + frontend-shape ৭/৭ + HTML upload টেস্ট পেজ + ফুল স্যুট ৩,৬৪২ + বুট `LIVE_BOOT_STARTALL_OK`; zombie README ইংরেজি ৬২০ লাইন, ৩,৩২৭ শব্দ, বাংলা ০ + fresh `document/` চার ফাইল ইংরেজি; গ্যাপ চেক বদলায়নি; পুশ হয়েছে (`0c390f5c`, ২০২৬-১২-১১))
- `document/phase/PHASE-AU-BD-AGENTS.md` — ফেজ AU — BD market/ads জ্ঞান দুই এজেন্টে (ecom-ops + cx-care): 11 Dec 2026 research round (Ad Library, TikTok Creative Center, Google Transparency Center — লাইভ চেক) থেকে earbuds ~1,300 active BD ads, destination website > Messenger > WhatsApp, short video, 90+ দিন signal (প্রমাণ নয়), TikTok Top Ads-এ BD filter নেই, TikTok Shop BD-তে নেই, daraz ~3,000 / bKash ~600, ৳59 mystery box trust trap, COD 86.8%, CPM ~Tk 73 / CPC ~Tk 6 (benchmark, average নয়); চরিত্র — উষ্ণ কিন্তু দালালি নয়, অহংকারী নয়, প্রমাণ ছাড়া উত্তর নয়, scope সীমিত, ID-স্থিতিশীল; DB-পৌঁছানো — fresh DB-তে বুট seed, existing DB-তে অ্যাডমিন POST `/api/admin/agents` (sync কখনো overwrite করে না); ধরা ২টা জিনিস — ecom-ops persona-তে লুকানো বাংলা escape সরানো + `GET /api/admin/agents`-এ alias কলাম যোগ; প্রুফ `tests/test-phase-au.js` 57/57 (negative control: "TRUST TRAP" সরালে 4 ফেল) + ফুল স্যুট ৩,৬৯৯ + বুট `LIVE_BOOT_STARTALL_OK` + live-chat transcript; market-analysis টুল শুধু প্রস্তাব (§8), বানানো হয়নি; পুশ হয়েছে (`13a7db51`, ২০২৬-১২-১১))
- `document/phase/PHASE-AV-CONNECTORS.md` — ফেজ AV — Dual-Route Connectors (facebook-ads + messenger + whatsapp, তিনটাই একসাথে): ভাইয়ার আর্কিটেকচার — প্রতিটা কানেক্টরে দুটো রুট (userId-র ইউজার রুট + API-বেসড অ্যাডমিন রুট), কাস্টমারের জন্য একটাই এন্ডপয়েন্ট (`POST /api/connectors/:connector/call` — নিজের সাইটে চাবি/API নেই, গেটওয়ে অ্যাডমিনের কানেকশনে কাজ করে দেয়); `lib/connectors/` (registry/store/graph/actions/webhooks/connector-admin/index) + DB `connector_configs`/`connector_events`/`connector_audit_log` (চাবি `enc:v1:` AES-256-GCM, Phase Y-র secret-store); অ্যাকশন — ads পড়া শুধু, messenger পাঠানো, whatsapp ২৪ ঘণ্টা জানালা (বাইরে ৪০০, template চলবে); webhook verify + HMAC (appSecret না থাকলে ৪০৩), শুধু গ্রহণ + সংরক্ষণ; facebook-ads MCP আসলেই ওয়ার (connect-এ stdio child, টোকেন শুধু child env-এ, `/api/config/mcp`-এ ২৯ টুল); সিদ্ধান্ত — অ্যাডমিন অথ Phase M (X-Admin-Token নয়), integrations.js ওয়ার করা হয়নি (REFERENCE-ONLY), WhatsApp শুধু অফিসিয়াল Cloud API; প্রুফ `tests/test-phase-av.js` ৪৭/৪৭ (লোকাল stub, লাইভ Meta শূন্য; ২ নেগেটিভ কন্ট্রোল) + ফুল স্যুট ৩,৭৪৬ + বুট `LIVE_BOOT_STARTALL_OK` + curl ট্রান্সক্রিপ্ট; UNVERIFIED: লাইভ Meta, Murubbi চার প্রোভাইডার (মরা প্রমাণ হয়নি), মডেল সার্ভার down; পুশ হয়েছে (`3236ebdb`, ২০২৬-১২-১১)
- `document/phase/PHASE-AW-FRONTEND.md` — ফেজ AW — Frontend (/chat + /admin), Registration API, Laravel ইন্টিগ্রেশন ডক, MCP ইউজার connect: `GET /chat` (zc-chat.html থেকে — userId `?userId=` + Settings input, প্রতিটা চ্যাট কলে `user` ফিল্ড, personal default profile খালি, base same-origin, subtitle/small texts সরানো) + `GET /admin` (450.html থেকে, ৫৭ replacement — সব কল `/api/admin/*`-এ, authMode `x-api-key`, X-Admin-Token মূল গেটে চলে না, load/unload → enable/disable টোস্ট, memory probe/pointers/clear → নোট, log file → টোস্ট, live socket off, provider ফর্মে আসল API KEY পাসওয়ার্ড ফিল্ড) + Registration API (`POST /api/auth/register` {name, contact} → ২০১ pending, চাবি নেই; অ্যাডমিন approve → চাবি একবার, role সবসময় user; reject; সিদ্ধান্ত চূড়ান্ত ৪০৯; রেট-লিমিট IP ৫/ঘণ্টা, contact ৩/দিন, এক contact-এ এক pending) + `document/LARAVEL-INTEGRATION.md` (method টেবিল + admin token flow: admin key → `POST /api/auth/verify` → ২৪ ঘণ্টা session → Bearer; X-Admin-Token চলে না) + MCP ইউজার connect (`POST/GET/DELETE /api/connectors/:name/connect` — নিজের চাবি `enc:v1:`, user_id স্কোপ, shared fallback, অন্যের চাবি ৪০৩); ধরা ২টা আসল ভুল — `isRoutingRoute` approve/reject চিনত না (৪০৪) + AW টেস্টের ভুল encryption assertion; প্রুফ `tests/test-phase-aw.js` ৪৯/৪৯ (২ নেগেটিভ কন্ট্রোল: approval গেট সরালে ৪৭/৪৯, user-scoping গার্ড সরালে ৪৮/৪৯) + ফুল স্যুট ৩,৭৯৫ + বুট `LIVE_BOOT_STARTALL_OK` + সরাসরি `node api.js` + curl ট্রান্সক্রিপ্ট (সব ২০০, উত্তরে সিক্রেট নেই); হিডেন চর ৫৪ (AW-ফাইলে ০), কোডে বাংলা ০ (chat.html UI স্ট্রিংয়ে ১০০ অক্ষর বাংলা — fresh tree-তে ইংরেজি); `api.js` ৪,৭৫০ → ৪,৮১৩; UNVERIFIED: লাইভ Laravel app, লাইভ Meta, Caddy/TLS, /chat + /admin-এর লাইভ ব্রাউজার রেন্ডার; পুশ হয়েছে — ২০২৬-১২-১১ ০৮:৪৩, কমিট `8df9dd13`
- `document/phase/PHASE-AX-HOME-CHAT.md` — ফেজ AX — হোম পেজ + চ্যাট আপগ্রেড: `GET /` — `public/index.html` (home.html থেকে; Login → `POST /api/auth/verify`, Register → `POST /api/auth/register` ২০১ pending; Accept negotiation — text/html হলে HTML, না হলে JSON ইনডেক্স) + `/chat` — `public/chat.html` (chat.html নতুন base; ধারণা: Drive-এ `z.html` নেই, chat.html-ই সেই ফাইল; ইউজার এরিয়া লগইন করা ইউজার, Settings popup প্রোফাইল + Export my data + Log out, Canvas + আপলোড `POST /api/chat/upload`-এ, web search গেটওয়ে দিয়ে, API-key vault + হার্ডকোড প্রোফাইল + BYOK + বাইরের সার্চ মোছা) + Settings-এ Connectors ট্যাব (তিন কানেক্টর, AW ইউজার রুট, সিক্রেট দেখায় না) + `GET /chat/project/:id` + নতুন `GET /api/chat/export` (নিজের রো শুধু — `sessions` auth DB সেশন টোকেন-মুক্ত + `connectSessions` রেজিস্ট্রি + agentMemory + connector স্ট্যাটাস); ধরা আসল ভুল: AW-র `user` ফিল্ড পেজ-শুধু ছিল — এখন end-to-end (validate → runChatLoop → ৫ call site → provider) + connector প্যানেল `{credentials: {...}}` আকৃতি; প্রুফ `tests/test-phase-ax.js` ৬৭/৬৭ (৩ নেগেটিভ কন্ট্রোল) + ফুল স্যুট ৩,৮৬২ + বুট `LIVE_BOOT_STARTALL_OK` + সরাসরি `node api.js` `LIVE_BOOT_AX_DIRECT_OK` + curl ট্রান্সক্রিপ্ট ১১ ধাপ সব ২০০/২০১; হিডেন চর ৫৪ (AX-ফাইলে ০), কোডে বাংলা ০ literal; `api.js` ৪,৮১৩ → ৪,৯৩৩; UNVERIFIED: `/` + `/chat`-এর লাইভ ব্রাউজার রেন্ডার, লাইভ Laravel app, লাইভ Meta, Caddy/TLS, লাইভ মডেল উত্তর; পুশ হয়েছে (`7c44617d`, ২০২৬-১২-১১)
- `document/phase/PHASE-AY-FRONTEND-ADMIN.md` — ফেজ AY — ফ্রন্টএন্ড/অ্যাডমিন সম্পূর্ণকরণ: হোম Login/Registration/Chat + রোল রিডাইরেক্ট; ইমেইল+পাসওয়ার্ড লগইন (scrypt, rate limit) + ডিফল্ট অ্যাকাউন্ট create-if-missing seed (env SSOT, বুট/প্যানেল WARNING); Service Mapping UI multi-select; **নো-ম্যাপিং সৎ chat ফলব্যাক (AT থেকে বদল)**; ইউজার CRUD ইমেইল/পাসওয়ার্ডসহ; মডেল Test + Playground; Sync refresh + env probe base URL ঠিক; Agents ম্যাপিং পেজ; সার্ভার কথোপকথন প্রতি-ইউজার; অ্যাডমিন সেশন গ্রুপ; Connectors সেকশন + usage; প্রোভাইডার Test বাটন; `scripts/setup.sh`; প্রুফ ৯৬/৯৬ (২ নেগেটিভ কন্ট্রোল) + ফুল স্যুট ৩,৯৫৮ + বুট দুই পথে + curl ট্রান্সক্রিপ্ট; UNVERIFIED: লাইভ ব্রাউজার, setup ইনস্টল/TLS, লাইভ মডেল/Meta/Laravel; পুশ হয়েছে (`22b2f76f`, আপগ্রেড-বুট ফিক্স `d627c583`)
- `document/phase/PHASE-AZ-INSTALL-UPDATE.md` — ফেজ AZ — এক-কমান্ড ইনস্টল/আপডেট + README: `curl -fsSL .../scripts/install.sh | bash` clone+install, একই কমান্ডে update (`git pull --ff-only` বা টারবল বদলি, `.env`/`data/`/`logs/`/`cache/`/`locks/` কখনো overwrite নয়, `reset --hard` নয়, `--force` backup-reinstall); fallback — git→টারবল, curl→wget→python3, tar→python3, Node tarball checksum→package manager, Caddy package→user-local binary→gateway-only, ব্যস্ত পোর্ট জানানো (kill নয়); README দুই tree-তেই উপরে ইনস্টল/আপডেট + স্টার্ট-স্ক্রিপ্ট অপশন টেবিল + প্রথম লগইন/পোর্ট; প্রুফ `tests/test-install-script.js` ১৮/১৮ (লোকাল fixture, নেগেটিভ কন্ট্রোল) + ফুল স্যুট ৩,৯৭৬/০; UNVERIFIED: আসল প্যাকেজ ইনস্টল/Caddy TLS, লাইভ GitHub curl পথ; পুশ হয়নি — ম্যানিফেস্ট তৈরি
- `document/phase/STEP-3-LEAK-FIXES.md` — ধাপ ৩ — লিক ফিক্স (External-Origin Leak Fixes)
- `document/phase/STEP-4-FINAL-VERIFICATION.md` — ধাপ ৪ — ফাইনাল ভেরিফিকেশন (পুনর্গঠন শেষ)

### document/runbooks/ — পুরনো রানবুক (৭টা)

- `document/runbooks/RB-01-api-monolith.md` — RB-01 — api.js মনোলিথ
- `document/runbooks/RB-02-provider-binding.md` — RB-02 — Provider binding অদৃশ্য
- `document/runbooks/RB-03-tool-count.md` — RB-03 — টুল সংখ্যা ৩৬ / ১০১ / ১৫৫
- `document/runbooks/RB-04-mission-multiagent.md` — RB-04 — mission নামে এক এজেন্ট
- `document/runbooks/RB-05-tests.md` — RB-05 — টেস্ট রানার নেই
- `document/runbooks/RB-06-security-p0.md` — RB-06 — সিকিউরিটি P0
- `document/runbooks/RB-07-streaming-writefile.md` — RB-07 — স্ট্রিমিং fallback নেই, write_file যাচাই নেই

### document/zombiebd-docs/ — zombiebd-র কপি করা ডক (১১টা, অন্যের লেখা — ছোঁয়া হয়নি)

- `document/zombiebd-docs/ADR-001-APIJS-COMPOSITION-ROOT.md` — ADR-001 — api.js হবে COMPOSITION ROOT
- `document/zombiebd-docs/AGENT-PROVIDER-MATRIX.md` — Agent → provider matrix
- `document/zombiebd-docs/AUDIT-APIJS-2026-11-23.md` — api.js গভীর অডিট — ডুপ্লিকেট, মডিউল, ট্রান্সপোর্ট, পার্সোনা, কম্পাইলার ও সিলেবাস
- `document/zombiebd-docs/AUDIT-PROVIDERS-2026-11-19.md` — প্রোভাইডার ও MCP অডিট — ২০২৬-১১-১৯
- `document/zombiebd-docs/E2E-REPORT-2026-11-06.md` — Agent transport E2E proof
- `document/zombiebd-docs/EDGE-RUNTIME-SPEC.md` — EDGE-RUNTIME-SPEC
- `document/zombiebd-docs/GUIDEBOOK-2026-11-20.md` — GUIDEBOOK — জম্বি বিডি গেটওয়ে
- `document/zombiebd-docs/PLAN-2026-11-20.md` — করণীয় পরিকল্পনা — 2026-11-20
- `document/zombiebd-docs/PLAN-2026-11-24-A2Z.md` — A-to-Z বাস্তবায়ন পরিকল্পনা — ZombieCoder / Mission Barisal
- `document/zombiebd-docs/RUNBOOK-OPTIMIZATION-2026-11-19.md` — RUNBOOK — Single-Truth Optimization (2026-11-19)
- `document/zombiebd-docs/SURFACE-POLICY.md` — Surface policy

### document/hidden-chars-report.md (১টা)

- `document/hidden-chars-report.md` — Hidden-chars report — text read only, no code run (চেকার `tools/check-hidden-chars.py` বানায়; বেসলাইন ৪৯ — সব known false positive)

## §২ মডিউল/প্যাচ রেজিস্ট্রি — কোড কোথায়, কে বানিয়েছে, কী আমদানি করে

"আমদানি" = ফোল্ডারের non-test `.js` ফাইলগুলোর `require()` — grep দিয়ে গোনা, dedup করা। টেস্ট ফাইলের require এখানে নেই।
"ফেজ" = `document/phase/`-র ডকে উল্লেখ অনুযায়ী; "ডকে উল্লেখ নেই" মানে কোনো ফেজ ডকে ওই ফোল্ডারের ফাইলের পাথ নেই।

### রুট ফাইল

- `api.js` (৩,৬৪২ লাইন) — পাতলা এন্ট্রি: বুট + রুট + ওয়্যারিং। require ৫৭টা (৫৬ ইউনিক — ১টা dynamic `agent/<id>`): `agent/index`, `external-mcp/external-mcp`, `external-mcp/mcp-client`, `lib/domain-config`, `lib/env`, `lib/note-store`, `lib/secret-store`, `lib/session-registry`, `lib/size-budget`, `lib/system-info`, `modules/agent-call/agent-call`, `modules/agents`, `modules/anti-dote`, `modules/auth/auth`, `modules/auto-setup/auto-setup`, `modules/client-trust/client-trust`, `modules/config`, `modules/context-pack/context-pack`, `modules/cors/cors`, `modules/git-runtime/git-runtime`, `modules/locks/locks`, `modules/mission/mission-executor`, `modules/mission/mission-router`, `modules/project-memory`, `modules/pusher/pusher`, `modules/sessions`, `modules/syllabus`, `modules/system-identity`, `modules/tool-dispatcher/tool-dispatcher`, `modules/tool-loop/tool-loop`, `modules/usage-tracking/usage-tracking`, `modules/user-cache/user-cache`, `modules/web-search/web-search`, `modules/web/node-fs-seam`, `modules/web/web-interpreter`, `modules/web/working-dir`, `modules/workspace`, `modules/workspace-adapter`, `normalizer/index`, `package.json`, `provider/index`, `provider/models/boot-wiring`, `provider/models/model-mask`, `provider/models/model-registry`, `provider/models/provider-mirror`, `provider/provider-admin/provider-admin`, `provider/provider-health/provider-health`, `tools/zombiebd/tools-manifest`, `transport/transport-adapter`, `transport/uds-gateway`, `transport/websocket`, `fs`, `http`, `node:crypto`, `node:sqlite`, `path`।
- `start.js` / `start.sh` — লঞ্চার (এন্ট্রি; start.js রুট ধরে নিয়ে লেখা — সরাতে ভাইয়ার সায় লাগবে)।
- `.env.example` (২০১ লাইন, ১৫৯ key — ধাপ ৫-এ ৩৩৪ থেকে ট্রিম; ফেজ AF-এ `PUSHER_*` ৪ key মুছে `PUSHER_MAX_*` ২ key যোগ; AE-র গোনা (১৯৯/১৬০) তার আগের ফেজের ১ লাইন + ১ key বদল ধরেনি) — `cp .env.example .env`, তারপর key বসাও। `.env` কখনো কমিট হয় না।
- `identity.json` — পরিচয় (ZombieCoder, v3.2.1, owner Sahon Srabon) — ফেজ O-তে নতুন বানানো।
- `package.json` — নাম/ভার্সন/স্ক্রিপ্ট (Node ≥ 24, zero-dependency)।

### ফোল্ডার

| ফোল্ডার | কী করে | ফেজ (তৈরি / শেষ বদল) | আমদানি (non-test .js-র require) |
|---|---|---|---|
| `lib/` (২৭ js) | শেয়ার helper — env, net, session registry, fs-scope, tool-budget, secret-store, foundation (এথিক্স/পার্সোনা/সিড/স্কিমা), paths | তৈরি: ফেজ A (foundation) / শেষ বদল: ফেজ O | node:fs/path/crypto/os/http(s)/sqlite + `lib/env`, `lib/net` + `provider/models/model-mask.js` + `transport/uds-gateway` |
| `modules/` (৪৮ js) | ফিচার মডিউল — প্রতিটা নিজের ফোল্ডারে (auth, mission, web, skills, compiler, planning, build, tool-loop, context-pack, web-search, usage-tracking, config, client-trust, tool-dispatcher…) | তৈরি: ফেজ C / শেষ বদল: ফেজ T | node:fs/path/crypto/child_process/http(s)/sqlite/vm + `lib/env`, `lib/system-info`, `lib/text-integrity.js` + `modules/agents`, `modules/syllabus`, `modules/workspace(-adapter)`, `modules/mission/mission-router.js`, `modules/verify.js`, `modules/intent`, `modules/goals.js`, `modules/system-identity` + `tools/context-slimmer` |
| `provider/` (২০ js) | প্রোভাইডার লেয়ার — registry/seed/mirror/mask/boot-wiring, health/fallback, custom_N, ollama/groq/gemini/opencode | তৈরি: ফেজ A ধাপ ৩ / শেষ বদল: ফেজ P | node:fs/path/http/http2/https/url + `lib/env`, `lib/expand-env.js`, `lib/foundation/bootstrap-seed.js`, `lib/provider-timeout`, `lib/size-budget`, `lib/tool-budget.js`, `lib/zc-log` + `normalizer` + `provider/capabilities`, `provider/custom`, `provider/defaults`, `provider/gemini`, `provider/groq`, `provider/llamacpp`, `provider/ollama`, `provider/openai`, `provider/opencode`, `provider/tools`, `provider/transport`, `provider/validator`, `provider/schema-compile.js`, `provider/models/models-seed.js`, `provider/models/provider-mirror.js` |
| `external-mcp/` (১০ js) | বাইরের MCP সার্ভার — stdio/remote ক্লায়েন্ট, servers.json | তৈরি: ফেজ O / শেষ বদল: ফেজ T (add/remove + SSRF গার্ড) | node:child_process/dns/fs/http(s)/os/path/readline/url + `lib/env`, `lib/expand-env.js` + `external-mcp/mcp-client.js`, `external-mcp/mcp-stdio-client.js`, `external-mcp/stdio-transport.js` |
| `transport/` (৭ js) | UDS গেটওয়ে, cdp-pipe, protobuf, WebSocket | তৈরি: join-যুগ / শেষ বদল: ফেজ U (websocket.js + test-websocket.js) | node:child_process/crypto/fs/http/http2/net/os/path/readline + `transport/protobuf` + `transport/websocket` |
| `agent/` (১০ js) | ৯ এজেন্টের সংজ্ঞা + index (vm দিয়ে লোড) | ফেজ ডকে উল্লেখ নেই — join-যুগের এজেন্ট সংজ্ঞা | node:fs/path/vm (শুধু `agent/index.js`-এ; ৯ এজেন্ট ফাইলে require নেই) |
| `normalizer/` (২ js) | রেসপন্স নরমালাইজার | ফেজ O-তে উল্লেখ | `external-tools/tool.js`, `normalizer/index.js` |
| `universal-adapter/` (৯ js) | অ্যাডাপ্টার — মূল সার্ভার ছোঁয় না; মূল সিস্টেমের পর | ফেজ ডকে উল্লেখ নেই — join-যুগের অ্যাডাপ্টার | node:child_process/crypto/fs/http(s)/net/os/path/readline/url + `lib/zc-log` + `universal-adapter/circuit`, `universal-adapter/discover`, `universal-adapter/main-sync`, `universal-adapter/personas`, `universal-adapter/registry`, `universal-adapter/tls`, `universal-adapter/transport-http`, `universal-adapter/transport-stdio` |
| `deploy/` (০ js) | ডেপ্লয় স্ক্রিপ্ট (`install-edge.sh`) | ফেজ ডকে উল্লেখ নেই — join-যুগের ডেপ্লয় স্ক্রিপ্ট | — (js নেই) |
| `public/` (০ js) | অ্যাডমিন প্যানেল HTML (`admin.html`) | ধাপ ৩-এ উল্লেখ — মৃত কোড (L6: কোনো static রুট নেই; প্যানেল ওয়্যার হলে Phase M auth-এ আপডেট হবে) | — (js নেই) |
| `skills/` (০ js) | স্কিল ডেটা (`404__Not_Found.md`, `_instructions.md`) + `skills.db` (binary — লোকাল-শুধু, §৩ দেখো) | ফেজ ডকে উল্লেখ নেই — স্কিল ডেটা, লোডার পড়ে (ডকুমেন্ট নয়) | — (js নেই) |
| `scripts/` (১০ js) | ইনস্টলার/লঞ্চার/যাচাই স্ক্রিপ্ট (env-ensure, build, install, verify…) | ফেজ ডকে উল্লেখ নেই; ধাপ ২-এ `build.js`-র COPY_DIRS ঠিক হয়েছে (STATUS.md) | node:child_process/crypto/fs/https/os/path/sqlite + `lib/env` + `modules/data-prune.js`, `modules/edge-proxy` + `provider`, `provider/tools` |
| `tools/` (৮ js) | চেকার/স্ক্যানার স্ক্রিপ্ট (hidden-chars, duplicates, ethics-extract…) + `tools/zombiebd/` (sanitizer, manifest, sync) + লাইভ-বুট চেক (aa/ac/ad/ae/af/ag/verify) + e2e যাচাই প্রোব (`live-verify-e2e.js`) | তৈরি: ফেজ A ধাপ ১ / শেষ বদল: ফেজ AG | node:fs/path/sqlite + `tools/agent` |
| `tests/` (১১৫ js) | টেস্ট — ২৩টা `test-*.js` (গোনা স্যুটের অংশ; মোট ৫৮টা `test-*.js` রিপো-জুড়ে, ২,৭৩৬ assert, ০ fail) + ৮৩টা `*-check.js` (join-যুগের লেগেসি চেক — অনেকগুলো thin `api.js`-এর সাথে মেলে না, গোনা স্যুটের বাইরে) + ১০টা অন্যান্য (e2e/smoke/helper/`.test.js`) — `test-app-root-check.js` দুই গ্রুপেই আছে, তাই যোগফল ১১৬ দেখালেও ফাইল ১১৫টা | তৈরি: ফেজ O (`test-api-integration.js`) / শেষ বদল: ফেজ AG | `api.js`, `provider/`, `lib/`, `modules/` + node:assert/fs/http/path/sqlite… (ফাইলভেদে আলাদা — উপরের ফোল্ডারগুলো দেখো) |

**ধরা পড়া অসংগতি (ডকে সৎভাবে লেখা — ঠিক করা হয়নি, এই ধাপের কাজ নয়):**

- `modules/integrations.js`-এ `require("modules/modules/integrations.js")` — ওই পাথ রিপোতে নেই (`modules/modules/` ফোল্ডারই নেই); আর `api.js` ওই ফাইল require-ও করে না — মৃত ফাইল, মৃত require।
- ফেজ C-র ডকে `tools/tool-sanitizer.js` আর `tools/tools-manifest.js` লেখা — আসল ফাইল `tools/zombiebd/tool-sanitizer.js` আর `tools/zombiebd/tools-manifest.js` (`api.js` ওই পাথেই require করে)। ডকের পাথ stale।

## §২-খ ফেজ টেবিল — ফেজ A–U + ধাপ ১–৪

তারিখ STATUS.md থেকে। "ডকে উল্লেখিত ফাইল" = ফেজ ডকের লেখায় পাথ/ফাইলনাম হিসেবে যা আছে (backtick + bare নাম, রিপোতে মিলিয়ে যাচাই করা)। "আমদানি" = ওই ফেজের মূল নতুন মডিউল ফাইলের `require()` — যেখানে ফাইল চেনা যায়। কোনো ফেজ ডকেই ফাইলের তালিকা শূন্য নয় — তাই "ডকে ফাইলের তালিকা নেই" কোথাও লাগেনি।

| ফেজ | তারিখ | ডকে উল্লেখিত ফাইল (মূলগুলো) | আমদানি |
|---|---|---|---|
| A ধাপ ১ | ২০২৬-১১-৩০ | `tools/extract-ethics.py`, `tools/tool-sanitizer.js` (ডকের পাথ — আসলে `tools/zombiebd/tool-sanitizer.js`) | extract-ethics.py: Python (require নেই); tool-sanitizer.js: node:fs (lazy, ফাংশনের ভেতরে) |
| A ধাপ ২ | ২০২৬-১১-৩০ | `lib/foundation/ethics.js`, `lib/foundation/ethics-rules.json`, `document/foundation/CONTEXT-BUDGET.md` | ethics.js: node:fs, node:path |
| A ধাপ ৩ | ২০২৬-১১-৩০ | `lib/foundation/bootstrap-seed.js`, `lib/foundation/db-schema.sql`, `provider/models/boot-wiring.js`, `api.js` | bootstrap-seed.js: `provider/models/model-mask.js`, node:fs/sqlite/path |
| B ধাপ ১ | ২০২৬-১১-৩০ | `provider/models/model-registry.js`, `lib/model-choice.js`, `provider/capabilities.js`, `provider/defaults.js`, `provider/index.js`, `provider/models/models-seed.js`, `.env.example`, `api.js` | model-registry.js: (require নেই) |
| B ধাপ ২ | ২০২৬-১১-৩০ | `provider/models/models-seed.js`, `.env.example`, `api.js` | models-seed.js: node:path |
| B ধাপ ৩ | ২০২৬-১১-৩০ | `provider/models/provider-mirror.js`, `lib/net.js`, `.env.example`, `api.js` | provider-mirror.js: `provider/models/models-seed.js` |
| B ধাপ ৪ | ২০২৬-১১-৩০ | `provider/models/boot-wiring.js`, `api.js` | boot-wiring.js: `lib/foundation/bootstrap-seed.js`, `provider/models/models-seed.js`, `provider/models/provider-mirror.js` |
| B ধাপ ৫ | ২০২৬-১১-৩০ | `provider/models/model-mask.js`, `api.js` | model-mask.js: (require নেই) |
| C | ২০২৬-১১-৩০ | `modules/tool-dispatcher/tool-dispatcher.js`, `modules/tool-dispatcher/tool-sanitizer.js`, `modules/surface-policy.js`, `lib/tool-budget.js`, `provider/tools.js`, `tools/tool-sanitizer.js`, `tools/tools-manifest.js`, `api.js` — (ডকের `tools/` পাথ দুটো stale — আসলে `tools/zombiebd/`-তে) | tool-dispatcher.js: node:path; tool-sanitizer.js: node:path |
| D ধাপ ১ | ২০২৬-১১-৩০ | `modules/mission/mission-router.js`, `api.js` | mission-router.js: (require নেই) |
| D ধাপ ২ | ২০২৬-১১-৩০ | `modules/mission/mission-executor.js`, `api.js` | mission-executor.js: `modules/mission/mission-router.js` |
| E ধাপ ১ | ২০২৬-১১-৩০ | `modules/web/web-interpreter.js`, `modules/chat-interpreter.js`, `modules/surface-policy.js`, `api.js` | web-interpreter.js: (require নেই) |
| E ধাপ ২ | ২০২৬-১১-৩০ | `modules/web/working-dir.js`, `modules/web/node-fs-seam.js` | working-dir.js: (require নেই) |
| F | ২০২৬-১১-৩০ ২১:৫১ | `modules/skills/skills.js` | skills.js: (require নেই) |
| G | ২০২৬-১১-৩০ ২২:১৬ | `modules/compiler/compiler.js`, `modules/compiler/node-syntax-seam.js` | compiler.js: (require নেই); node-syntax-seam.js: node:vm |
| H | ২০২৬-১১-৩০ ২২:২৩ | `modules/client-trust/client-trust.js`, `modules/client-trust/node-tls-probe.js` | client-trust.js: (require নেই); node-tls-probe.js: node:http, node:https |
| I | ২০২৬-১১-৩০ ২২:৫৫ | `lib/paths/paths.js`, `lib/paths/node-hash-seam.js` | paths.js: (require নেই); node-hash-seam.js: node:crypto |
| J | ২০২৬-১১-৩০ ২৩:০১ | `modules/planning/planning.js`, `modules/mission/mission-executor.js` | planning.js: (require নেই) |
| K | ২০২৬-১২-০২ ০১:০৭ | `modules/build/build.js`, `modules/build/node-check-seam.js` | build.js: (require নেই); node-check-seam.js: node:child_process, node:fs/promises, node:os, node:path, node:util |
| L | ২০২৬-১২-০২ ০২:২০ | `modules/tool-loop/tool-loop.js`, `api.js` | tool-loop.js: (require নেই) |
| M | ২০২৬-১২-০২ ০২:২০ | `modules/auth/auth.js`, `lib/foundation/db-schema.sql`, `api.js` | auth.js: node:crypto |
| N | ২০২৬-১২-০২ ০২:২০ | `provider/provider-health/provider-health.js`, `api.js` | provider-health.js: (require নেই) |
| O | ২০২৬-১২-০২ ০৬:০৭ | ২১ রুট ওয়্যার (`api.js`) + `identity.json`; উল্লেখিত: `external-mcp/`, `lib/admin-routes.js`, `lib/domain-config.js`, `lib/session-registry.js`, `lib/session-verify.js`, `lib/system-info.js`, `modules/agents.js`, `modules/auth/auth.js`, `modules/config.js` | `api.js`-র ৪৫ ইউনিক require (উপরে §২-র রুট ফাইলে পূর্ণ তালিকা) |
| P | ২০২৬-১২-০২ ১৪:৩৯ | `api.js` (স্ট্রিমিং SSE + ৬ POST রুট), `provider/index.js` (`chatStream`) | provider `chatStream()` — স্ট্রিমিং সীম |
| Q | ২০২৬-১২-০২ ১৭:৪৬ | `modules/usage-tracking/usage-tracking.js`, `api.js` | usage-tracking.js: (require নেই) |
| R | ২০২৬-১২-০৩ ০৯:১৯ | `modules/context-pack/context-pack.js`, `api.js` | context-pack.js: `modules/syllabus`, `modules/workspace`, node:fs, node:path |
| S | ২০২৬-১২-০৩ ২০:২৬ | `modules/web-search/web-search.js`, `api.js` | web-search.js: (require নেই — Node 24 global fetch) |
| T | ২০২৬-১২-০৩ ২১:০২ | `modules/config.js`, `external-mcp/external-mcp.js`, `api.js` | config.js: (require নেই); external-mcp.js: `lib/expand-env.js`, `external-mcp/mcp-client.js`, `external-mcp/mcp-stdio-client.js`, node:dns, node:fs, node:path |
| U | ২০২৬-১২-০৪ ১৯:০৩ | `transport/websocket.js`, `transport/test-websocket.js`, `tests/test-phase-u.js`, `tests/transport-helpers.js`, `api.js` | websocket.js: node:crypto |
| ধাপ ১ | ২০২৬-১২-০২ ১৪:০০ | ফেজের ডক এক ফোল্ডারে — `document/phase/` (২৩টা PHASE-*.md তখন; এখন ৪১টা) | — (কোড ছোঁয়া হয়নি) |
| ধাপ ২ | ২০২৬-১২-০২ ১৪:১০ | `work/` → kind-ফোল্ডার (`lib/`, `modules/`, `provider/`, `tests/`); `tests/test-api-integration.js` | পাথ ঠিক — require টার্গেট একই, জায়গা বদল |
| ধাপ ৩ | ২০২৬-১২-০২ ১৪:১৭ | `api.js` + `provider/models/model-mask.js` (`stripRealNames`) + `provider/provider-health/provider-health.js` (`publicHealthReport`) + `modules/client-trust/client-trust.js` (`hasLeak`) | তিন ফাইলেই (require নেই) — helper ফাংশন, আমদানি নয় |
| ধাপ ৪ | ২০২৬-১২-০২ ১৬:০৩ | যাচাই মাত্র — `README.md`, `STATUS.md`, `document/phase/STEP-4-FINAL-VERIFICATION.md` | — (নতুন কোড নয়) |

## §৩ GitHub stale পাথ — GitHub-এ আছে, লোকালে নেই (২৮৫ ফাইল)

গোনা হয়েছে ২০২৬-১২-০৩-এ, head `6f78adda`-তে: GitHub-এর পুরো ট্রি হেঁটে (৮৩১ এন্ট্রি — ৭১১ ফাইল, ১২০ ডিরেক্টরি) লোকাল ট্রির (৪২৭ ফাইল) সাথে মিলিয়ে। লোকাল clean — রুটে ডকুমেন্ট শুধু `README.md`। নিচের ২৮৫টা শুধু GitHub-এ আছে — push-files টুল মুছতে পারে না বলে পুরনো কপি রয়ে গেছে।

**মোট: ২৮৫ = রুট ৫৫ + `document/` ৪৮ + `work/` ১২১ + `phase-a..k` ৫৪ + `runbooks/` ৭। `modules/`-এ stale ০টা, অন্য কোনো kind-ফোল্ডারেও stale ০টা।**

মোছা এখনো হয়নি — ভাইয়ার সিদ্ধান্তের অপেক্ষায়। `delete_file` এক ফাইলে এক কমিট + এক অনুমতি — ২৮৫টা একে একে মুছতে ২৮৫টা অনুমতি লাগবে; তাই মোছার রাস্তা (এক-এক করে, নাকি অন্য কোনো উপায়) ভাইয়াই ঠিক করবেন। এই ধাপে GitHub থেকে কিছু মোছা হয়নি।

### রুট — ৫৫টা ফাইল

পুরনো ডক (রুটে ছড়িয়ে ছিল — ধাপ ১-এ `document/`-এ গেছে) + পুরনো রুট কোড (cleanup-এ kind-ফোল্ডারে গেছে):

- `CHECKLIST-ADAPTER.md`, `CHECKLIST-IMPLEMENTATION-RUN.md`, `CHECKLIST-ZOMBIEBD-TOP-TO-BOTTOM.md`, `CHECKLIST.md`, `ETHICS-MODULE-SPEC.md`, `PLAN-V2-ARCHITECTURE.md`, `PUZZLE-NOTES.md`, `RESEARCH-BD-AGENT-MARKET.md`, `RUNBOOK.md`, `STATUS.md`, `TEST-PLAN.md`
- `PHASE-A-STEP-1-ETHICS-EXTRACTION.md`, `PHASE-A-STEP-2-DOMAIN-METADATA.md`, `PHASE-A-STEP-3-BOOTSTRAP-SEED.md`, `PHASE-B-STEP-1-MODEL-COMPONENT.md`, `PHASE-B-STEP-2-MODEL-SEED.md`, `PHASE-B-STEP-3-PROVIDER-MIRROR.md`, `PHASE-B-STEP-4-BOOT-WIRING.md`, `PHASE-B-STEP-5-MODEL-MASKING.md`, `PHASE-C-STEP-1-TOOL-DISPATCHER.md`, `PHASE-D-STEP-1-MISSION-ROUTER.md`, `PHASE-D-STEP-2-MISSION-EXECUTOR.md`, `PHASE-E-STEP-1-WEB-INTERPRETER.md`, `PHASE-E-STEP-2-WORKING-DIR.md`, `PHASE-F-SKILLS.md`, `PHASE-G-COMPILER.md`, `PHASE-H-CLIENT-TRUST.md`, `PHASE-I-PATHS.md`, `PHASE-J-PLANNING.md`, `PHASE-K-BUILD.md`
- `STEP-01-REAL-FLOW.md`, `STEP-02-BUILD-NETWORK.md`, `STEP-03-PERSONA-PROVIDER.md`, `STEP-04-MEMORY.md`, `STEP-05-DATABASE.md`, `STEP-06-TOOLS-SYLLABUS.md`, `STEP-07-HARDCODED-DUPLICATES.md`, `STEP-08-SECURITY-OUTCOME.md`, `STEP-09-API-DUPLICATES.md`, `STEP-10-MODULES-VS-API.md`, `STEP-11-PORT-SSOT.md`, `STEP-12-MODEL-AGENT-RESOLUTION.md`, `STEP-13-BEHAVIOR-DUPLICATES.md`, `STEP-14-DEAD-IMPORTS.md`, `STEP-15-MCP-SHAPES-DB.md`
- `cdp-pipe.js`, `domain-config.js`, `external-mcp.js`, `hidden-chars-report.md`, `install.sh`, `integrations.js`, `local-llm-bridge.js`, `mcp-client.js`, `mcp-stdio-client.js`, `note-store.js`

(রুটে GitHub-এ মোট ৬৩ ফাইল — ৫৫ stale + ৮ live: `README.md`, `.env.example`, `.gitignore`, `package.json`, `identity.json`, `api.js`, `start.js`, `start.sh`।)

### `document/` — ৪৮টা ফাইল

পুরনো ডক পাথ (rename/reorg-এর আগের জায়গা):

- `document/phase-a/` (৫টা): `CONTEXT-BUDGET.md`, `ETHICS-MODULE-SPEC.md`, `PHASE-A-STEP-1-ETHICS-EXTRACTION.md`, `PHASE-A-STEP-2-DOMAIN-METADATA.md`, `PHASE-A-STEP-3-BOOTSTRAP-SEED.md`
- `document/phase-b/` (৫টা): `PHASE-B-STEP-1-MODEL-COMPONENT.md`, `PHASE-B-STEP-2-MODEL-SEED.md`, `PHASE-B-STEP-3-PROVIDER-MIRROR.md`, `PHASE-B-STEP-4-BOOT-WIRING.md`, `PHASE-B-STEP-5-MODEL-MASKING.md`
- `document/phase-c/` (১টা): `PHASE-C-STEP-1-TOOL-DISPATCHER.md`
- `document/phase-d/` (২টা): `PHASE-D-STEP-1-MISSION-ROUTER.md`, `PHASE-D-STEP-2-MISSION-EXECUTOR.md`
- `document/phase-e/` (২টা): `PHASE-E-STEP-1-WEB-INTERPRETER.md`, `PHASE-E-STEP-2-WORKING-DIR.md`
- `document/phase-f/` (১টা): `PHASE-F-SKILLS.md`
- `document/phase-g/` (১টা): `PHASE-G-COMPILER.md`
- `document/phase-h/` (১টা): `PHASE-H-CLIENT-TRUST.md`
- `document/phase-i/` (১টা): `PHASE-I-PATHS.md`
- `document/phase-j/` (১টা): `PHASE-J-PLANNING.md`
- `document/phase-k/` (১টা): `PHASE-K-BUILD.md`
- `document/phase-l/` (১টা): `PHASE-L-TOOL-LOOP.md`
- `document/phase-m/` (১টা): `PHASE-M-AUTH.md`
- `document/phase-n/` (১টা): `PHASE-N-PROVIDER-HEALTH.md`
- `document/phase-o/` (১টা): `PHASE-O-API-INTEGRATION.md`
- `document/api-integration/PHASE-O-API-INTEGRATION.md` (১টা)
- `document/auth/PHASE-M-AUTH.md` (১টা)
- `document/build/PHASE-K-BUILD.md` (১টা)
- `document/client-trust/PHASE-H-CLIENT-TRUST.md` (১টা)
- `document/compiler/PHASE-G-COMPILER.md` (১টা)
- `document/foundation/` (৩টা): `PHASE-A-STEP-1-ETHICS-EXTRACTION.md`, `PHASE-A-STEP-2-DOMAIN-METADATA.md`, `PHASE-A-STEP-3-BOOTSTRAP-SEED.md`
- `document/mission/` (২টা): `PHASE-D-STEP-1-MISSION-ROUTER.md`, `PHASE-D-STEP-2-MISSION-EXECUTOR.md`
- `document/models/` (৫টা): `PHASE-B-STEP-1-MODEL-COMPONENT.md`, `PHASE-B-STEP-2-MODEL-SEED.md`, `PHASE-B-STEP-3-PROVIDER-MIRROR.md`, `PHASE-B-STEP-4-BOOT-WIRING.md`, `PHASE-B-STEP-5-MODEL-MASKING.md`
- `document/paths/PHASE-I-PATHS.md` (১টা)
- `document/planning/PHASE-J-PLANNING.md` (১টা)
- `document/provider-health/PHASE-N-PROVIDER-HEALTH.md` (১টা)
- `document/skills/PHASE-F-SKILLS.md` (১টা)
- `document/tool-dispatcher/PHASE-C-STEP-1-TOOL-DISPATCHER.md` (১টা)
- `document/tool-loop/PHASE-L-TOOL-LOOP.md` (১টা)
- `document/web/` (২টা): `PHASE-E-STEP-1-WEB-INTERPRETER.md`, `PHASE-E-STEP-2-WORKING-DIR.md`

### `work/` — ১২১টা ফাইল (সব সাবডিরেক্টরিতে; টপ-লেভেলে ০টা)

`work/` ফোল্ডারটাই ধাপ ২-এ মুছে গেছে (মডিউল kind-ফোল্ডারে গেছে) — GitHub-এ পুরো কপি রয়ে গেছে:

| সাবডিরেক্টরি | ফাইল | সাবডিরেক্টরি | ফাইল |
|---|---|---|---|
| `work/api-integration/` | ১ | `work/phase-a/` (personas সহ) | ১৪ |
| `work/auth/` | ২ | `work/phase-b/` | ১০ |
| `work/build/` | ৩ | `work/phase-c/` | ৫ |
| `work/client-trust/` | ৩ | `work/phase-d/` | ৪ |
| `work/compiler/` | ৩ | `work/phase-e/` | ৫ |
| `work/foundation/` (personas সহ) | ১৩ | `work/phase-f/` | ২ |
| `work/mission/` | ৪ | `work/phase-g/` | ৩ |
| `work/models/` | ১০ | `work/phase-h/` | ৩ |
| `work/paths/` | ৩ | `work/phase-i/` | ৩ |
| `work/planning/` | ২ | `work/phase-j/` | ২ |
| `work/provider-health/` | ২ | `work/phase-k/` | ৩ |
| `work/skills/` | ২ | `work/phase-l/` | ২ |
| `work/tool-dispatcher/` | ৫ | `work/phase-m/` | ২ |
| `work/tool-loop/` | ২ | `work/phase-n/` | ২ |
| `work/web/` | ৫ | `work/phase-o/` | ১ |

### `phase-a..k` (রুট) — ৫৪টা ফাইল

মডিউলের নামে rename-এর আগের ফোল্ডার (`work/phase-a..o` → মডিউল নামে — ওই rename-এর আগের কপি):

| ফোল্ডার | ফাইল | ফোল্ডার | ফাইল |
|---|---|---|---|
| `phase-a/` (personas সহ) | ১৪ | `phase-g/` | ৩ |
| `phase-b/` | ১০ | `phase-h/` | ৩ |
| `phase-c/` | ৫ | `phase-i/` | ৩ |
| `phase-d/` | ৪ | `phase-j/` | ২ |
| `phase-e/` | ৫ | `phase-k/` | ৩ |
| `phase-f/` | ২ | | |

### `runbooks/` — ৭টা ফাইল

`RB-01-api-monolith.md`, `RB-02-provider-binding.md`, `RB-03-tool-count.md`, `RB-04-mission-multiagent.md`, `RB-05-tests.md`, `RB-06-security-p0.md`, `RB-07-streaming-writefile.md` — আসলগুলো এখন `document/runbooks/`-এ।

### উল্টো দিক — লোকালে আছে, GitHub-এ নেই (১টা)

- `skills/skills.db` — binary SQLite ফাইল (স্কিল ডেটাবেস)। push-files শুধু UTF-8 ফাইল পুশ করে, binary যায় না — তাই কখনো GitHub-এ ওঠেনি। এটা সোর্স নয়, রানটাইমে তৈরি ডেটা।
