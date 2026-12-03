# ফিচার গ্যাপ চেক — পুরনো api.js বনাম নতুন মডিউল

**তারিখ:** ২০২৬-১২-০২
**যা চেক করা হয়েছে:** পুরনো `api.js` (১৯,০৫৩ লাইন, `~/workspace/zombiebd-copy/api.js`) লাইন বাই লাইন ধরে — এর প্রতিটি ফিচার কি নতুন আকারে তৈরি হয়েছে, নাকি গ্যাপ পড়েছে?
**পদ্ধতি:** পুরনো ফাইলটি শুধু প্লেইন টেক্সট হিসেবে পড়া হয়েছে (চালানো হয়নি, কপি করা হয়নি)। প্রথমে এর হেডার TOC (সেকশন তালিকা) + HTTP রুট ডিসপ্যাচ চেইন + টপ-লেভেল ফাংশনের তালিকা বের করা হয়েছে। তারপর প্রতিটি ফিচারের জন্য নতুন রিপো (`~/workspace/zombie-coder-runbook/`) পড়ে যাচাই করা হয়েছে — শুধু ফাইলের নাম দেখে নয়, কোড পড়ে নিশ্চিত হয়ে। তিনটি ভাগে চেক করা হয়েছে: (১) HTTP রুট + ট্রান্সপোর্ট, (২) প্রোভাইডার/মডেল/টুলস/স্ট্রিমিং, (৩) মেমরি/মিশন/ভেরিফাই/স্কিল।
**নোট:** পুরনো TOC-র লাইন নম্বর কিছু জায়গায় পুরনো/অমিল (ফাইল পরে বদলেছে) — এখানে লাইন নম্বর সেকশন চেনার জন্য, একদম সঠিক ঠিকানা নয়।

## বাস্তবায়ন অগ্রগতি (২০২৬-১২-০২)

চেকের পর এই ধাপে বানানো হয়েছে (ফেজ L/M/N, মোট টেস্ট ৯৯০):

| গ্যাপ | বানানো হয়েছে | প্রমাণ |
|---|---|---|
| P0 #২৩ Tool Execution Loop | ফেজ L — `modules/tool-loop/tool-loop.js` (২৯/২৯) + thin `api.js` `handleChat`-এ ওয়্যার | লুপের লজিক ইউনিট টেস্টে; লাইভ প্রমাণ বাকি (প্রোভাইডার key লাগবে) |
| P0 #১২০ `/api/auth/verify` | ফেজ M — `modules/auth/auth.js` (৩৮/৩৮) + রুট | লাইভে প্রমাণিত (টোকেন ইস্যু হয়েছে) |
| P0 #১২১ `/api/auth/session` | ফেজ M + রুট | লাইভে প্রমাণিত (সেশন যাচাই হয়েছে) |
| P0 #১২২ `/api/auth/logout` | ফেজ M + রুট | লাইভে প্রমাণিত (logout → টোকেন মৃত → ৪০১) |
| P0 #১২৩ `/api/admin/users` CRUD | ফেজ M + রুট (admin-only) | লাইভে প্রমাণিত (তালিকা + তৈরি + non-admin ৪০৩) |
| P1 #১৪ `resolveAllProviders` | ফেজ N — `provider/provider-health/provider-health.js` (২৬/২৬) | ইউনিট টেস্টে; লাইভ প্রমাণ বাকি (key লাগবে) |
| P1 #১৫ `findNextProvider` | ফেজ N | ইউনিট টেস্টে; লাইভ প্রমাণ বাকি |
| P1 #২১ health + rate-limit | ফেজ N (ledger + ৪২৯ স্টেট) + `/health.providers` | ইউনিট টেস্টে; `/health` লাইভে providers ফিল্ড দিচ্ছে |
| P1 #৭৭ `GET /api/rate-limit` | ফেজ N + রুট | লাইভে প্রমাণিত |
| P1 #৭৮ `POST /api/rate-limit/reset` | ফেজ N + রুট (admin) | রুট আছে; লাইভে কল করা হয়নি (reset করার মতো লিমিট ছিল না) |
| P1 #১২৭ `GET /api/admin/rate-limits` | ফেজ N + রুট (admin) | রুট আছে |
| বোনাস (গ্যাপ নয়, PRESENT-NOT-WIRED) | `GET /v1/models`, `/api/v0/models`, `/api/v1/models` (#৮১–৮৩), `GET /api/version` (#১২৯), `POST /api/mission` alias (#১০৬) | লাইভে প্রমাণিত (models খালি তালিকা, version, mission alias ৪০০) |
| ফেজ O — API ইন্টিগ্রেশন (২১ রুট, ৪৬/৪৬ টেস্ট) | `GET /api/system` (#৭৬), `GET /identity` (#৮০), `GET /api/domain` (#৮৭), `GET /api/agents` (#৮৯), `GET /api/admin/agents-status` (#১২৫), `GET /api/tools/manifest` (#৮৪), `GET /api/sessions` + `/{id}` (#১০২/#১০৩), `GET /api/syllabus` (#১৩০), `GET /api/ssot` (#১০১), `GET /api/memory` (#১৩১), `GET /api/mcp-clients` (#৮৫), `GET /api/clients` (#৮৬), `GET /api/normalize-list` (#৯৮), `GET /api/mcp-remote` (#১১৩), `GET /api/mcp-external` (#১১৪), `GET /api/admin/mcp-connections` (#১২৬), `GET /status` (#১২৮), `GET /api/config` (#৯৯, GET only), `GET /api/verify-session` (#১১৯, local only), `POST /api/normalize` (#৯৭) | লাইভে প্রমাণিত (boot + curl: identity/system/agents ২০০, no-auth ৪০১) |
| ফেজ O — বুট ধাপ | `integrate` (session registry + SessionStore + MCP manager + working-dir + project-memory + identity) + `mcp` (loadAll শুধু কনফিগ থাকলে) | লাইভ বুট লগে দেখা গেছে |
| ফেজ O — `identity.json` (নতুন ফাইল) | ১২ ফিল্ড (name/product/version/tagline/branding.*/contact.*/license/identity_anchor) — রিপোতে কোথাও ছিল না, এমনকি staging কপিতেও নয় | `GET /identity` ২০০ (ZombieCoder 3.2.1, Sahon Srabon) |
| ফেজ O — rename-পরবর্তী ভাঙা পাথ ঠিক | `external-mcp.js` FOLDER_DIR `"external mcp"` → `__dirname`; `normalizer/api-response.js` `"../external tools/tool.js"` → `"../external-tools/tool.js"` (stub ফলব্যাক লুকিয়ে ছিল); `mcp-client.js` ডুপ্লিকেট `getServerStatus` (প্রথমটা মৃত কোড) সরানো | `node --check` + টেস্টে প্রমাণিত; normalizer-এর আসল adapter লোড হয় |
| ফেজ O — ইচ্ছে করে ওয়্যার হয়নি | `lib/admin-routes.js` `handle()` (১৭ ফিল্ডের ctx লাগে, thin entry-তে নেই; auth মডেলও আলাদা), `project-memory` recent/search/find (legacy ফাইল মাইগ্রেশন + ডিলিট — GET-এ চলবে না), `session-registry` `getSession()` (৭ দিনের purge ট্রিগার করে), `lib/session-verify.js` রিমোট ভেরিফাই (caller-controlled URL = SSRF) | ডক: `document/phase/PHASE-O-API-INTEGRATION.md` |
| ধাপ ৩ — লিক ফিক্স (১৭ ফাইন্ডিং, H1–H4 + M1–M6 + L1/L4/L5/L7) | একটাই নিয়ম: alias ছাড়া আসল নাম কখনো সার্ভারের বাইরে যায় না। `stripRealNames()` (model-mask) + `sanitizeAnswer()` (api.js) — উত্তরে আসল নাম মুছে alias বসায়; `publicReason()` — প্রোভাইডার এরর → ফিক্সড কোড; `publicHealthReport()` — lastError ছাড়া; `stripSession()` — IP + metadata ছাড়া; `/api/ssot` fingerprint.dir → slug; `/identity` non-admin-এ contact.email ছাড়া; ৫০০ → `internal-error`; `hasLeak()` এরর রেসপন্সে | `tests/test-leak-fixes.js` (৩৫/৩৫, ক্যানড প্রোভাইডার দিয়ে end-to-end) + মডেল-মাস্ক/হেলথ/মিশন/ক্লায়েন্ট-ট্রাস্ট ইউনিট টেস্ট; মোট ১,০৮১ টেস্ট, ০ fail; লাইভ বুট ok |
| ফেজ P — স্ট্রিমিং SSE + POST রুট (৬ রুট, ৪৬/৪৬ টেস্ট) | `POST /v1/chat/completions` `stream:true` → SSE (`handleChatStream` + `callModelStream` + `callProviderStreamOnce` — provider `chatStream()` ওয়্যার, #১৯); টোকেন আসার সাথে সাথে যায়, শেষে verification ইভেন্ট + `[DONE]`; আসল নাম মাঝপথে লিক না হয়, সেজন্য holdback (শেষ ৮০ অক্ষর আটকে রেখে strip); টোকেন আসার পর ফেল করলে fallback নেই (error ইভেন্টে শেষ)। `runChatLoop()` — JSON আর SSE দুটো পথ একই রাউটিং/লুপ ব্যবহার করে (ডুপ্লিকেট নয়)। POST রুট: `/api/mcp-remote/sync` (#১১৫), `/api/set-working-dir` (#১০০, path gate — শুধু projects-এর ভেতরে), `/api/v1/anti-dote` (#১০৭), `/api/workspace` + `/api/syllabus` (#১০৯), `/api/input` (#১১০, chat + stream — `opts.systemPrompt: null`, interpreter নিজের system prompt বানায়)। `callModel`/`callModelStream`-এ `opts.systemPrompt` যোগ | `tests/test-phase-p.js` (৪৬/৪৬, ক্যানড স্ট্রিমিং প্রোভাইডার দিয়ে end-to-end — আসল নাম দুই টোকেনে ভাগ করে holdback যাচাই); মোট ১,১২৭ টেস্ট, ০ fail (test-app-root-check বাদে — provider-suite-check আসল প্রোভাইডার ধরে ১০০s-এ শেষ হয়নি, পরিবেশগত); লাইভ বুট বাকি |
| ফেজ P — ইচ্ছে করে করা হয়নি / বাকি | #১১৬/#১১৭ mcp-remote add/remove (external-mcp.js-এ add/remove মিউটেশন নেই — নতুন কোড লাগবে, শুধু ওয়্যারিং নয়), #১১৮ `/api/chat/upload` (multipart পার্সিং লাগবে), #১৩২ `/api/connect` (GAP), #৮ config mutation (GAP), #১০৮ `/mcp` (আলাদা সার্ভার, পোর্ট ৫৪০০), #৭২ Pusher/SSE push (push ফাংশন কোথাও নেই — P2), #৬৮ TransportAdapter (P2) | পরের ধাপে |
| ফেজ Q — Usage Tracking + Admin Observability (#২২/#৯২/#৯৩/#৯৫, ৪৭/৪৭ + ৪২/৪২ টেস্ট) | নতুন মডিউল `modules/usage-tracking/usage-tracking.js` (`createUsageTracker` — ৮টা টেবিল: provider/model/agent/tool/domain stats + request_log + session_log + tool_overrides; #২২-এর ১৪টা ফাংশন একই নামে) + api.js-এ ওয়্যারিং: `callModel`/`callModelStream`-এ `recordModelCall()` (প্রতিটা কলে model/agent/provider স্ট্যাট + request_log, টোকেন সহ; DB error চ্যাট ভাঙে না), `callProviderOnce`/`callProviderStreamOnce`-এ `usage` পাস, `runChatLoop`-এ টুল কল + domain রেকর্ড + BUILTIN_TOOLS `isToolEnabled` দিয়ে ফিল্টার (disabled টুল মডেলকে দেওয়া হয় না — dispatcher description থেকে নাম হারায়, dispatch "unknown-tool" দিয়ে reject করে)। নতুন রুট (admin-only): `GET /api/admin/stats` (#৯৫), `GET /api/admin/tools` (#৯২), `POST /api/admin/tools` (#৯৩, শুধু known টুল)। #১২৭ `GET /api/admin/rate-limits` আগেই ওয়্যার ছিল (ফেজ N) — গ্যাপ চেকের stale row ঠিক করা হয়েছে। | `modules/usage-tracking/test-usage-tracking.js` (৪৭/৪৭, in-memory DB) + `tests/test-phase-q.js` (৪২/৪২, ক্যানড প্রোভাইডার দিয়ে end-to-end — টোকেন ১+১, disable করলে get_time হারায় + errors ১); মোট ১,২১৬ টেস্ট, ০ fail; লাইভ বুট ok |
| ফেজ Q — ইচ্ছে করে করা হয়নি / বাকি | #৯৪ `GET /api/admin/session-log` (P2 — session_log টেবিল আছে, রুট বাকি), #১১৬/#১১৭ mcp-remote add/remove, #৮ config mutation, #৪৬ real web search, #৭১ WebSocket, #১৩২ connect। MCP টুলের on/off স্টোরে আছে (POST রুট known টুল চেক করে), কিন্তু mission পথে MCP টুল ফিল্টার করা হয়নি — শুধু chat পথের BUILTIN_TOOLS ফিল্টার করা হয়েছে (follow-up)। | পরের ধাপে |
| ফেজ R — Context Pack (ট্রে) (#২৯/#৩২/#৩৩/#৩৪, ৩৮/৩৮ + ২৭/২৭ টেস্ট) | নতুন মডিউল `modules/context-pack/context-pack.js` (`createContextPack` — `injectContext()` ৩-স্তর: SSOT ২৫০০ + সিলেবাস ২৫০০ + এজেন্ট মেমরি ১০০০, মোট বাজেট ৬০০০ অক্ষর; `readSSOT()`; `saveAgentMemory()`/`getAgentMemory()` — SQLite `agent_memory` টেবিল, পার-এজেন্ট পার-সেশন, সর্বোচ্চ ১০ এন্ট্রি, প্রতি ফিল্ড ৫০০ অক্ষর; `readClients()`/`saveClient()`/`flushClientsSync()`/`updateClientHeartbeat()` — `clients.json` data dir-এ)। thin `api.js` ওয়্যার: boot-এ `state.contextPack` তৈরি; `resolveContextCtx()` (body.project বা সেশনের working_dir → projectDir + sessionId); `buildSystemPrompt()` (persona + context pack — chat/mission, JSON + SSE); `saveAgentTurn()` (chat/mission-এর পর এজেন্ট মেমরি সংরক্ষণ — সংরক্ষিত উত্তর strip করা, আসল নাম কখনো স্টোরে যায় না); প্রতিটি authenticated request-এ `updateClientHeartbeat()`; `GET /api/clients` (persisted + live session মার্জ)। | `modules/context-pack/test-context-pack.js` (৩৮/৩৮, in-memory DB + temp dir); `tests/test-phase-r.js` (২৭/২৭, ক্যানড প্রোভাইডার দিয়ে end-to-end — system prompt-এ SSOT + সিলেবাস + এজেন্ট মেমরি যাচাই, project ছাড়া context নেই, clients.json যাচাই); মোট ১,২৮১ টেস্ট, ০ fail (test-app-root-check ৪/৪ সহ); লাইভ বুট ok (health, ৪০১ without auth) |
| ফেজ R — ইচ্ছে করে করা হয়নি / বাকি | `/api/input` পথে context pack ইনজেক্ট হয় না — web interpreter নিজের system prompt বানায় (`opts.systemPrompt: null`), তাই `buildSystemPrompt()`-এর context সেখানে উপেক্ষিত হয় (follow-up: interpreter-এর system prompt-এ context pack যোগ করা)। #৯৪ session-log রুট (P2), #১১৬/#১১৭ mcp-remote add/remove, #৮ config mutation, #৪৬ real web search, #৭১ WebSocket, #১৩২ connect। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)। | পরের ধাপে |
| ফেজ S — Real Web Search (#৪৬, ১৮/১৮ + ২৫/২৫ টেস্ট) | নতুন মডিউল `modules/web-search/web-search.js` (`createWebSearch` — DuckDuckGo HTML, Node 24 global fetch, কোনো API key নেই, কোনো key স্টোরেজ নেই; ফেল করলে সৎ `searchError` — ভুয়া ফলাফল কখনো নয়; timeout ১০s, cap ডিফল্ট ৫, সর্বোচ্চ ১০; `uddg` রিডাইরেক্ট থেকে আসল URL বের করে, HTML entity/tag strip করে)। thin `api.js` ওয়্যার: বুটের "db" ধাপে `state.webSearch` তৈরি (`WEB_SEARCH_URL` দিয়ে endpoint বদলানো যায়, টেস্টে ক্যানড সার্ভার; না থাকলে DuckDuckGo); `POST /api/input`-এ `webSearch` delegate (interpreter-এর `runWebSearch()` দিয়ে — delegate array ফেরত দেয় বা throw করে, throw-এর message-ই `searchError` হয়, চ্যাট তবু চলে)। সার্চ রিকোয়েস্টে শুধু query যায় — আমাদের key, মডেল নাম, সার্ভার পাথ কিছুই যায় না। | `modules/web-search/test-web-search.js` (১৮/১৮, ক্যানড লোকাল সার্চ সার্ভার — আসল ইন্টারনেট ছোঁয়া হয় না; cap, uddg decode, ৫০০/block/no-results/timeout/connection-refused সব সৎ এরর); `tests/test-phase-s.js` (২৫/২৫, ক্যানড প্রোভাইডার + ক্যানড সার্চ সার্ভার দিয়ে end-to-end — `/api/input`-এ আসল ফলাফল আসে, ফেল করলে সৎ এরর + চ্যাট তবু চলে, সার্চ ছাড়া chat আগের মতো); মোট ১,৩২৪ টেস্ট, ০ fail (test-app-root-check ৪/৪ সহ); লাইভ বুট ok (health, ৪০১ without auth) |
| ফেজ S — ইচ্ছে করে করা হয়নি / বাকি | `/api/input` পথে context pack ইনজেক্ট এখনো হয় না (ফেজ R-র follow-up)। #৯৪ session-log রুট (P2), #১১৬/#১১৭ mcp-remote add/remove, #৮ config mutation, #৭১ WebSocket, #১৩২ connect। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)। আসল DuckDuckGo-র বিরুদ্ধে লাইভ সার্চ প্রমাণ বাকি (ক্যানড সার্ভার দিয়ে যাচাই হয়েছে; আসল endpoint-এ নেটওয়ার্ক/ব্লক আচরণ ভিন্ন হতে পারে — UNVERIFIED)। | পরের ধাপে |
| ধাপ ৩ — ইচ্ছে করে করা হয়নি | L6 `public/admin.html` (মৃত কোড, সার্ভ হয় না) — মুছিনি, কারণ এটা অ্যাডমিন প্যানেলের (#৯০/#৯১) HTML, পরে Phase M auth-এ আপডেট হবে; L2/L3 (admin-only রুট) — সীমানা ঠিক, ফিক্স লাগে না | ডক: `document/phase/STEP-3-LEAK-FIXES.md` |

বাকি: PRESENT-NOT-WIRED ২৭টা (POST রুট #১০৮/#১১৮ + নন-রুট মডিউল #২/#৯/#১১/#২৪/#২৬/#৩০/#৩৬/#৪১/#৪২/#৪৩/#৫২/#৫৩/#৫৪/#৫৫/#৫৬/#৫৭/#৫৮/#৬৩/#৬৪/#৬৭/#৬৯/#৭০/#৭৩ + অ্যাডমিন প্যানেল #৯০/#৯১) + P1-এর ৫টা (#৮, #৭১, #১১৬, #১১৭, #১৩২) + P2-এর ১৯টা — পরের ধাপে। ফেজ S-তে বানানো হয়েছে: #৪৬ (real web search — DuckDuckGo HTML, কোনো API key নেই) — COVERED-NEW ১৫ → ১৬; GAP ৩৫ → ৩৪। **আর একই সাথে পুরনো ভুল ঠিক করা হয়েছে: ফেজ L/M/N-তে বানানো ১০টা ফিচার (#১৪/#১৫/#২১/#৭৭/#৭৮ ফেজ N, #২৩ ফেজ L, #১২০/#১২১/#১২২/#১২৩ ফেজ M) মূল টেবিলে এতদিন GAP লেখা ছিল — অথচ প্রগ্রেস টেবিলে সেগুলো বানানো হিসেবে লেখা ছিল। তাই পুরনো GAP ৩৫ সংখ্যাটা stale ছিল (আসল GAP তখনই ২৫ ছিল, ৩৫ নয়)। ফেজ S-তে এই ১০টা row ঠিক করা হয়েছে — COVERED-NEW ১৬ → ২৬; GAP ৩৪ → ২৪ (P0: ০, P1: ৫, P2: ১৯)।** ফেজ R-তে বানানো হয়েছে: #২৯/#৩২/#৩৩/#৩৪ (context pack — SSOT auto-inject + per-agent memory + client persistence + ৩-স্তর loader) — COVERED-NEW ১১ → ১৫; GAP ৩৯ → ৩৫। ফেজ Q-তে বানানো হয়েছে: #২২/#৯২/#৯৩/#৯৫ (usage tracking + admin stats/tools) — COVERED-NEW ৭ → ১১; #১২৭ ফেজ N-এ ওয়্যার হয়েছিল, stale row ঠিক করা হয়েছে — WIRED-COPIED ৩৬ → ৩৭। (#৪৪ PARTIAL, #১০৫ COVERED-NEW (আংশিক) — ওরা PRESENT-NOT-WIRED নয়। #৮১–৮৩/#১২৯ ফেজ N-এ ওয়্যার হয়েছিল, কিন্তু মূল টেবিলে ভুল করে PRESENT-NOT-WIRED লেখা ছিল — এই ধাপে ঠিক করা হয়েছে।)

## বেসলাইন — নতুন thin api.js আসলে কী করে

`api.js` (৪৮৭ লাইন) শুধু এই ৪টি রুট দেয়: `GET /health`, `GET /`, `POST /v1/chat/completions` (নন-স্ট্রিমিং, টুল ছাড়া), `POST /v1/mission`। বুটে ওয়্যার করা আছে শুধু: `lib/env.js`, `provider/models/boot-wiring.js` (+ `models-seed.js`, `provider-mirror.js`, `foundation/bootstrap-seed.js`), `provider/custom.js`, `provider/models/model-registry.js`, `provider/index.js` (`configForId`, `chat`, `setDatabase` — এর ভেতর দিয়ে `provider/*` অ্যাডাপ্টার, `provider/tools.js` (শুধু `setDatabase`), `lib/zc-log.js`, `lib/expand-env.js`) , `modules/mission/mission-router.js` + `mission-executor.js` (শুধু রাউন্ড কনস্ট্যান্ট), `note-store.js` (শুধু `initNoteStore()`)। এর বাইরে রিপোর সব কোড thin api.js থেকে ডাকা হয় না।

## স্ট্যাটাসের অর্থ

| স্ট্যাটাস | অর্থ |
|---|---|
| COVERED-NEW | আমাদের নিজের মডিউল (`lib/`/`modules/`/`provider/` বা thin `api.js` নিজে) দিয়ে তৈরি + thin api.js-এ ওয়্যার করা |
| WIRED-COPIED | কপি করা ফাইল (`lib/`/`provider/`/ইত্যাদি) কিন্তু thin api.js-এ ওয়্যার করা — কাজ করে, তবে এখনো নিজের মডিউল হিসেবে নতুন করে বানানো হয়নি |
| PRESENT-NOT-WIRED | কোড রিপোতে আছে (কপি বা নিজের মডিউল), কিন্তু thin api.js ডাকে না |
| PARTIAL | আংশিক আছে — কিছু অংশ আছে, কিছু নেই (প্রমাণ কলামে কোন অংশ নেই তা লেখা আছে) |
| GAP | নতুন রিপোর কোথাও এর বাস্তবায়ন নেই |

## মূল টেবিল — পুরনো সেকশন বনাম নতুন অবস্থা

| # | পুরনো ফিচার (TOC লাইন) | স্ট্যাটাস | প্রমাণ — নতুন ফাইল + কী করে | প্রায়োরিটি (গ্যাপ হলে) |
|---|---|---|---|---|
| 1 | Core Modules — require গ্রাফ (লাইন ৮) | PARTIAL | thin `api.js` শুধু env/boot/provider/router/note-store require করে; বাকি require করা মডিউল (`modules/*`, `lib/*`) কপি আছে কিন্তু require হয় না | — |
| 2 | Domain Configuration + Detection — `detectDomain`, `getDomainConfig` (১৮, ৭৪) | PRESENT-NOT-WIRED | `domain-config.js` — `detectDomain()`/`getDomainConfig()`/`DOMAIN_CONFIGS` আছে; thin api.js কল করে না | — |
| 3 | .env Loader (২৫) | WIRED-COPIED | `lib/env.js` — `loadProcessEnv()`; thin api.js বুটের "env" ধাপে কল করে | — |
| 4 | Config Constants — PORT, MAX_BODY_SIZE, INSTANCE_ID, SESSION_TTL, MAX_HISTORY ইত্যাদি (৫০) | WIRED-COPIED (আংশিক) | PORT/BIND_HOST `lib/env.js` DEFAULTS থেকে ওয়্যার; MAX_BODY ১ MB ইনলাইন; INSTANCE_ID/SESSION_TTL/MAX_HISTORY/GIT_*_URL/CACHE_* ওয়্যার হয় না | — |
| 5 | User-Agent + ALLOWED_DIRS (৬৩) | PARTIAL | `lib/fs-scope.js` — `rootsFor()`/`within()` (ফাইল-স্কোপ গার্ড) আছে, ওয়্যার হয় না; `USER_AGENT` স্ট্রিং নতুন কোডে কোথাও নেই | — |
| 6 | Pusher Config + SSE Clients Map + UDS_PATH (৮৭) | PARTIAL | Pusher অংশ GAP; UDS অংশ: `transport/uds-gateway.js` আছে, ওয়্যার হয় না | P2 (Pusher অংশ) |
| 7 | Cache & Git Config (১১৩) | GAP | ক্যাশ বাস্তবায়ন নেই (শুধু CACHE_DIR পাথ `lib/env.js`-এ আছে); `GIT_*_URL` এনভ অব্যবহৃত | P2 |
| 8 | Runtime Config + `updateRuntimeConfig()` (১২৪) | GAP | `RUNTIME_CONFIG` নেই, settings টেবিলে `runtime_config` পারসিস্ট নেই, `/api/config` মিউটেশন নেই | P1 |
| 9 | OS-Aware Path Resolution (১৫৩) | PRESENT-NOT-WIRED (আংশিক) | `lib/env.js` — `resolveRuntimePaths()` আছে, thin api.js কল করে না (নিজের মিনিমাল পাথ লজিক ব্যবহার করে) | — |
| 10 | Auto-Setup — `.missionbarisal/` + এডিটর কনফিগ (১৯৫–৩৭৫) | GAP | `autoSetupConfig()`/`ensureDir()`/`readJSONSafe()`/`writeJSONSafe()`/`printSetupReport()` নেই; `version.json`/`mcp-config.json`/`vscode.json`/`jetbrains.json`/`editor-config.json` তৈরি হয় না | P2 |
| 11 | System Identity (৩৭৫) | PRESENT-NOT-WIRED | `modules/system-identity.js` — `getIdentity()`/`identityHeaders()`/`identityPromptBlock()` আছে; thin api.js আইডেনটিটি ব্লক/হেডার পাঠায় না | — |
| 12 | Provider Registry + Dynamic Routing (৫৫৫) | PARTIAL | `seedModels()`/`syncProviders()`/`loadDbProviders()` ওয়্যার (models); কিন্তু `loadProvidersFromDb`-এর key-decrypt + কনফিগে প্রয়োগ নেই; `providerSummary`/`providerModelStates` GAP | P1 (অনুপস্থিত অংশ) |
| 13 | Competition Router (৬৯৮) | PARTIAL | `provider/models/model-registry.js` — `resolveModel()` ওয়্যার (এক প্রোভাইডার, fail-closed); প্রায়োরিটি বুটে গণনা হয় কিন্তু রিকোয়েস্টের সময় পড়া হয় না | — |
| 14 | Fallback: সব মিলে যাওয়া প্রোভাইডার খোঁজা (৭৪০) | COVERED-NEW | ফেজ N — `provider/provider-health/provider-health.js` `resolveAllProviders()` (২৬/২৬) + thin `api.js` fallback-এ ওয়্যার | P1 |
| 15 | Fallback: পরের প্রোভাইডার খোঁজা (৭৫৮) | COVERED-NEW | ফেজ N — `provider/provider-health/provider-health.js` `findNextProvider()` (২৬/২৬) + thin `api.js` fallback-এ ওয়্যার | P1 |
| 16 | Ensure directories (৭৭১) | WIRED-COPIED (আংশিক) | thin api.js বুটের "db" ধাপে শুধু data dir `mkdir` করে; LOG_DIR/CACHE_DIR ইত্যাদি করে না | — |
| 17 | Model + Provider Masking (২৯৭৬) | PARTIAL (P1) | `parseModelsEnv`/`parseCustomModelsEnv`/`modelName`/`apiModelName` ওয়্যার (models); **ধাপ ৩ (লিক ফিক্স) — ঠিক হয়েছে:** `checkLeak()` এখন api.js-এ ডাকা হয় + `stripRealNames()` উত্তরে আসল নাম মুছে alias বসায় (M5); `/v1/models`, `/api/agents`, `/api/normalize-list` শুধু alias ফেরত দেয় (H1/H2); চ্যাটের `model` ফিল্ড alias (L4); `verifySingle`/`verifyCodeClaims`-এ আসল নামের চেক (L5, realNames প্যারামিটার); `noteSwap`/`getSwapNotice` এখনো GAP | P1 |
| 18 | Gemini API call — নন-স্ট্রিমিং (৩৩১১) | WIRED-COPIED | `provider/gemini.js` — `chat()` (`:generateContent`) via `provider/index.js` `chat()`; thin api.js `callModel()` থেকে ওয়্যার | — |
| 19 | Gemini streaming (৩৪১০) | WIRED-COPIED | `provider/gemini.js` — `chatStream()` (`:streamGenerateContent?alt=sse`) + `provider/index.js` `chatStream()` আছে; thin api.js কল করে না, SSE রুট নেই | — Phase P: provider `chatStream()` ওয়্যার — `callModelStream()` + `handleChatStream()` (SSE) দিয়ে গেটওয়ে স্ট্রিম করে। |
| 20 | Provider admin — save/test/sync/delete/validate (২০৭৮–২৬১৯) | GAP | কোনো বাস্তবায়ন নেই; শুধু ওয়্যার-না-হওয়া `lib/admin-routes.js`-এ `ctx.saveProviderFromAdmin` ইত্যাদি রেফারেন্স ঝুলছে | P2 |
| 21 | Provider health + rate-limit (১১৮৯১–১২১৫১) | COVERED-NEW | ফেজ N — `provider/provider-health/provider-health.js` health ledger (unknown/up/down) + TTL/cooldown + ৪২৯ স্টেট + `healthReport()`/`rateLimitReport()` (২৬/২৬) + thin `api.js` `/health.providers` | P1 |
| 22 | Usage tracking (৭৯৩৭) | COVERED-NEW | ফেজ Q — `modules/usage-tracking/usage-tracking.js` (`createUsageTracker`): ১৪টা ফাংশন একই নামে + ৮টা টেবিল (`provider_stats`/`model_stats`/`agent_stats`/`tool_stats`/`domain_stats`/`request_log`/`session_log`/`tool_overrides`); api.js-এ `recordModelCall()` দিয়ে প্রতিটা কলে রেকর্ড | P1 (প্রোভাইডার অংশ), P2 (বাকি) |
| 23 | Tool Execution Loop — `callModelWithTools` (৩৮৯৬) | COVERED-NEW | ফেজ L — `modules/tool-loop/tool-loop.js` (২৯/২৯) + thin `api.js` `handleChat`-এ ওয়্যার (`runChatLoop()` — dispatcher টুল + `dispatch()`, টুল ফলাফল আবার মডেলে যায়) | **P0** |
| 24 | Input Pattern Recognition Engine (৪০২৩) | PRESENT-NOT-WIRED | `modules/input-classifier.js` — `classifyInput()` + `modules/intent.js` — `classifyIntent()`/`planExecution()` আছে, thin api.js থেকে কলার নেই | — |
| 25 | Smart Agent Router (৪২০৮) | PARTIAL | `modules/mission/mission-router.js` — `routeSingle()` ওয়্যার (ডোমেইন-স্কোর, এক এজেন্ট); `selectRelevantAgents` মাল্টি-এজেন্ট সিলেকশন ওয়্যার হয় না | — |
| 26 | Legacy: Simple Greeting Check (৪২৬০) | PRESENT-NOT-WIRED | `greetingPatterns` আছে `modules/input-classifier.js`-এ, ওয়্যার হয় না; গ্রিটিং পুরো মডেল কলে যায় (শর্ট-সার্কিট নেই) | — |
| 27 | Tool schema / catalog — `toolSchema`, `mcpToolsToOpenAI`, `searchToolCatalog`, `lazyToolCatalog`, `sanitizeTools`, `sanitizeMessages`, `toolBudgetIntent` (৫০০৩–৫২২৮) | PARTIAL | `modules/tool-dispatcher/tool-dispatcher.js` — `buildDispatcherTool()` (একটি `dispatch_tool` স্কিমা) + keyword match + `lib/tool-budget.js` আছে, সব ওয়্যার হয় না; `toolSchema(name)`/`mcpToolsToOpenAI()`/`tool_search` লুপ/`logToolBudget()` নেই | — |
| 28 | Auto SSOT System (৭৭৫) | PARTIAL (P1) | `modules/workspace.js` — `ensureWorkspace()` স্ট্যাটিক `SSOT.md` টেমপ্লেট সিড করে; `scanProject()`/`buildTree()`/`generateSSOT()`/`readSSOT()`/`refreshSSOT()` কোথাও নেই | P1 |
| 29 | SSOT Auto-Inject (৬১৯৩) | COVERED-NEW | ফেজ R — `modules/context-pack/context-pack.js` `readSSOT()` (SSOT ফাইল পড়ে, বাজেটে কেটে) + thin `api.js` `buildSystemPrompt()` (persona + context pack) | P1 |
| 30 | Syllabus — auto/read/bootstrap/write/learn (১১৯৮) | PRESENT-NOT-WIRED | `modules/syllabus.js` — `ensureSyllabus()`/`readSyllabus()`/`recordLearning()` একই কাজ করে; thin api.js থেকে কলার নেই, টাস্কের পর auto-learn হুকের কলার নেই | — |
| 31 | Project / session memory (১১৯৮) | PARTIAL (P1) | `modules/project-memory.js` — `createProjectMemory()` (SQLite WAL) + `modules/sessions.js` — `SessionStore` (bounded turns, archive) আছে, ওয়্যার হয় না; archive/search আংশিক (`_index.json` keyword ইনডেক্স নেই) | P1 |
| 32 | Per-agent memory — `saveAgentMemory`/`getAgentMemory` | COVERED-NEW | ফেজ R — `modules/context-pack/context-pack.js` `saveAgentMemory()`/`getAgentMemory()` (SQLite `agent_memory` টেবিল, পার-এজেন্ট পার-সেশন, সর্বোচ্চ ১০ এন্ট্রি, প্রতি ফিল্ড ৫০০ অক্ষর) + thin `api.js` `saveAgentTurn()` (chat/mission-এর পর সংরক্ষণ) | P1 |
| 33 | Client list persistence (২৬৭৪) | COVERED-NEW | ফেজ R — `modules/context-pack/context-pack.js` `readClients()`/`saveClient()`/`flushClientsSync()`/`updateClientHeartbeat()` (`clients.json` data dir-এ, প্রতিটি authenticated request-এ heartbeat) + thin `api.js` `GET /api/clients` (persisted + live session মার্জ) | P1 |
| 34 | `injectContext()` — ৩-স্তর কনটেক্সট লোডার: SSOT + সিলেবাস + এজেন্ট মেমরি (১১০৯২) | COVERED-NEW | ফেজ R — `modules/context-pack/context-pack.js` `injectContext()` (৩ স্তর: SSOT ২৫০০ + সিলেবাস ২৫০০ + এজেন্ট মেমরি ১০০০, মোট বাজেট ৬০০০ অক্ষর) + thin `api.js` `resolveContextCtx()` (body.project বা সেশনের working_dir) + `buildSystemPrompt()` (chat/mission-এ ওয়্যার) | P1 |
| 35 | Note store — `initNoteStore`/`getNote`/`setNote`/`listNotes`/`cleanNotes`/`flushSync` | PARTIAL (P2) | `note-store.js` — ৬টি ফাংশনই আছে; thin api.js শুধু `initNoteStore()` কল করে, get/set/list/clean/flush কেউ ব্যবহার করে না | P2 |
| 36 | Full Mission Execute — `executeMission`, phase 1/2/3 (৫৮১৫) | PRESENT-NOT-WIRED | `modules/mission/mission-executor.js` — `executeMission()` সম্পূর্ণ (phase 1, debate+challenge, combiner, sync `runAgent` সিম); thin api.js ইমপোর্ট করে না (শুধু রাউন্ড কনস্ট্যান্ট নেয়), `handleMission()` একই ধাপ ইনলাইন async করে | — |
| 37 | Single Agent Execute — `executeSingleAgent`, সিস্টেম-প্রম্পট বিল্ডার, `getEffectiveDir` (৬২৬১) | PARTIAL (P1) | `modules/mission/mission-executor.js` — `executeSingle()` + thin api.js `handleChat()` রুট→কল→verify কভার করে; নেই: টুল, পার-সেশন workspace, `sanitizeForModel`, সিস্টেম-প্রম্পট বিল্ডার (শুধু পার্সোনা স্ট্রিং), `getEffectiveDir` (web/paths প্রজেক্ট ডিরেক্টরি রেজলভ করে, সেশন ডিরেক্টরি নয়) | P1 |
| 38 | Cross-Verification Helpers (১১৫২৩) | COVERED-NEW | `modules/mission/mission-router.js` — `verifySingle()`/`detectContradictions()`/`hasEvidence()`/`referencesUserInput()`/`verifyCodeClaims()` (৫টি চেক + কোড-ক্লেইম + `verifyGoalOutput`-এর খালি/আইডেনটিটি-লিক নিয়ম), thin api.js `handleChat()` থেকে ওয়্যার; শুধু পুরনো স্ট্রিমিং `transport.stream()` প্রগ্রেস ইভেন্ট বাদ | — |
| 39 | Agent-call parsing — `parseAgentCalls`/`executeAgentCall`/`stripMissionChatArtifacts` | GAP | `lib/`/`provider/`/`modules/`/`api.js` কোথাও মিল নেই | P2 |
| 40 | Compiler Check Helpers — `typeSafetyCheck`/`goalSettingCheck` (১১৬৫৪) | PARTIAL (P2) | `modules/compiler.js` — `analyzeContent()` + `modules/goals.js` + `modules/verify.js` — `verifyContract()` আছে, ওয়্যার হয় না; পুরনো একত্রিত স্ট্রিমিং wrapper (দুটো চেক একসাথে) নেই | P2 |
| 41 | Goals / anti-dote contract — `validateInput`/`checkProof`/`setGoalContract`/`executeContract` | PRESENT-NOT-WIRED | `modules/goals.js` + `modules/anti-dote.js` — `antiDoteMonitor()` + `modules/verify.js` — `verifyContract()` আছে, thin api.js require করে না; `modules/planning/planning.js` (`createPlanner`/`planGate`/`guardedExecute`) আলাদা নতুন প্ল্যানিং গেট, সেটাও ওয়্যার হয় না | — |
| 42 | System prompt builder — `buildSystemPrompt`/`fitPrompt`/`estimateTokens` | PRESENT-NOT-WIRED | `modules/system-prompt.js` — `buildSystemPrompt()`/`fitPrompt()`/`estimateTokens()` (আইডেনটিটি + মেটাডেটা ব্লক, টোকেন ফিট) আছে; thin api.js ইনলাইন `loadAgentPrompt()` পার্সোনা স্ট্রিং ব্যবহার করে | — |
| 43 | Context builder — `buildPromptContext`/`findRelevantFiles`/`sliceContext` | PRESENT-NOT-WIRED | `modules/context.js` আছে; thin api.js ব্যবহার করে না | — |
| 44 | Skills loading — `loadSkills`/`loadInstructions` (৫২৫৩) | PARTIAL (P2) | `modules/skills/skills.js` — `parseSkillText()`/`createSkillLoader().loadSkill()`/`listSkills()` লোকাল YAML-frontmatter Markdown পার্স করে, ওয়্যার হয় না; পুরনো `GIT_SKILLS_URL`/`GIT_INSTRUCTIONS_URL` থেকে Git ডাউনলোডের সমতুল্য নেই | P2 |
| 45 | Git Runtime Download — `downloadFromGit` (১৭৪৫) | GAP | `downloadFromGit()` কোথাও নেই; `GIT_PERSONAS_URL`/`GIT_SKILLS_URL`/`GIT_INSTRUCTIONS_URL` অব্যবহৃত | P2 |
| 46 | Web search — `webSearch()` DuckDuckGo স্ক্র্যাপ (৫৩০২) | COVERED-NEW | ফেজ S — `modules/web-search/web-search.js` `createWebSearch()` (DuckDuckGo HTML, Node fetch, কোনো API key নেই; ফেল করলে সৎ `searchError`, ভুয়া ফলাফল নয়) + thin `api.js` `POST /api/input`-এ `webSearch` delegate (interpreter-এর `runWebSearch()` দিয়ে) | P1 |
| 47 | autoWebSearch — মডেল আউটপুটে `web_search:` মার্কার (৫৩৬৬) | PARTIAL (P2) | `modules/web/web-interpreter.js` — `classifyWebInput()` সার্চ ট্রিগার ধরে, `interpret()` ইনজেক্ট করা delegate চালায় (ওয়্যার হয় না); মডেল-আউটপুট মার্কার থেকে সার্চের পথ বাস্তবায়িত নয় | P2 |
| 48 | Emoji Strip Utility (১৬০০) | GAP | `stripEmoji()` নতুন রিপোর কোথাও নেই | P2 |
| 49 | Logger — `log()` লেভেল/ক্যাটাগরি, দৈনিক .log ফাইল (১৬১২) | WIRED-COPIED (আংশিক) | `lib/zc-log.js` — `info()`/`warn()`/`fail()` (JSONL) `provider/index.js` থেকে ব্যবহৃত হয়; thin api.js নিজে `console.log` ব্যবহার করে; দৈনিক `.log` ফাইল + রঙিন কনসোল `log()` নেই | — |
| 50 | Load Personas (১৬৮৬) | COVERED-NEW | `lib/foundation/bootstrap-seed.js` — `seed()` + thin api.js `loadPersonas()`; রিমোট git অংশ GAP (দেখুন #৪৫) | — |
| 51 | DEFAULT AGENTS fallback — PERSONAS.md না থাকলে (১৮১৪) | COVERED-NEW (পদ্ধতি বদলেছে) | `agent/*.js` ফাইলই সোর্স; বুট সেখান থেকে সিড করে; আলাদা ইনলাইন fallback তালিকা লাগে না। নোট: personas ডিরেক্টরি না থাকলে বুট থামে (thin api.js throw করে) | — |
| 52 | Watchdog (ফাইল হ্যাশ, heartbeat, stale ডিটেকশন) | PRESENT-NOT-WIRED | `modules/watchdog.js` — `Watchdog` ক্লাস + `hashFile()` আছে; thin api.js চালু করে না | — |
| 53 | Retention / prune — `pruneLogs`/`pruneBackups`/`pruneRuntimeArtifacts` | PRESENT-NOT-WIRED | `modules/data-prune.js` — `pruneRuntimeArtifacts()` + `modules/retention.js` — `pruneLogs()`/`pruneBackups()`/`pruneRetention()` আছে; কেউ কল করে না | — |
| 54 | Surface policy — পার-সারফেস টুল allow-list | PRESENT-NOT-WIRED | `modules/surface-policy.js` — `policyFor()`/`toolsFor()`/`isPrivilegedTool()` আছে; `modules/tool-dispatcher/tool-dispatcher.js`-এর সাথে ওভারল্যাপ, দুটোই ওয়্যার হয় না | — |
| 55 | Edge proxy — Caddy/Nginx কনফিগ বানানো | PRESENT-NOT-WIRED | `modules/edge-proxy.js` — `ensureEdge()`/`renderCaddy()`/`renderNginx()`/`validateCaddy()` আছে; `modules/client-trust/client-trust.js` শুধু TLS/হেডার চেক করে, প্রক্সি বানায় না | — |
| 56 | Compiler module — `analyzeContent`/`compileOne`/`checkBasicSyntax` | PRESENT-NOT-WIRED | `modules/compiler.js` + `modules/compiler/compiler.js` — `createCompiler().compile()` (লেখা → সিনট্যাক্স চেক → রিপোর্ট) আছে; ওয়্যার হয় না | — |
| 57 | Skill DB / parser | PRESENT-NOT-WIRED | `modules/skill-db.js` — `openStore()`/`route()`/`list()`/`get()` (SQLite স্কিল স্টোর) + `modules/skill-parser.js` — `parseSections()`/`compactCard()` আছে; ওয়্যার হয় না | — |
| 58 | Verify module — goal-contract ভেরিফিকেশন | PRESENT-NOT-WIRED | `modules/verify.js` — `verifyOutput()`/`verifyContract()` আছে; ওয়্যার হওয়া ভেরিফায়ার mission `verifySingle()`, এটা নয় | — |
| 59 | Agents module — `resolveAgent`/`syncAgentPersonas`/`loadAgents`/`buildAgentSession` | PARTIAL (P2) | `modules/agents.js` আছে; সিডিং/লোডিং foundation `seedAgents()` + thin api.js `loadPersonas()` দিয়ে কভার, কিন্তু এজেন্ট রেজোলিউশন/সেশন বিল্ডিং ওয়্যার হয় না | P2 |
| 60 | Locks — `ensureLockDir`/`writeLockLog`/`readLockLogs`/`getLockStats` (৫৫৬৬) | GAP | লক-লগ বাস্তবায়ন রানটাইম কোডে নেই; `lib/session-registry.js` শুধু ইনজেক্ট করা `writeLockLog` নেয়, ডিফল্ট no-op | P2 |
| 61 | R2T — `executeR2tRequest`/`basicR2tExecutor` (১৮৭৩৭) | GAP | `R2T`/`r2t` কোড রিপোর কোথাও নেই (পুরনো env-gated `R2T_ENABLED` ভার্চুয়াল-মডেল পথ) | P2 |
| 62 | CORS + origin allowlist — `getCorsOrigin`/`isOriginAllowed`/`mcpOriginGate` | GAP | thin api.js কোনো CORS হেডার পাঠায় না; origin allowlist-এর সমতুল্য নেই | P2 |
| 63 | Local LLM Bridge server (পোর্ট ১১৪৩৫) | PRESENT-NOT-WIRED (আংশিক) | `local-llm-bridge.js` আলাদা প্রসেস, thin api.js চালু করে না; bridge প্রোভাইডার id (`BRIDGE_BASE`, localhost:11435) `provider/defaults.js`-এ ওয়্যার আছে | — |
| 64 | gRPC transport — HTTP/2 + protobuf | PRESENT-NOT-WIRED (আংশিক) | `transport/grpc.js` + `transport/protobuf.js` আছে; thin api.js চালু করে না | — |
| 65 | Admin auth + user limits — `adminAuthorized`/`mcpAdminTokenOk`/`authFromRequest`/`checkUserLimits`/`bumpUserUsage`/`seedAdminUser` | PARTIAL (P0 অংশসহ) | `lib/admin-auth.js` + `lib/admin-session.js` (কুকি সেশন) আছে, ওয়্যার হয় না; users টেবিল + `checkUserLimits`/`bumpUserUsage`/`seedAdminUser` GAP (রুট: দেখুন #১২০–১২৩) | P0 (users অংশ) |
| 66 | `init()` boot — টুল-বাজেট ভ্যালিডেশন, রানটাইম কনফিগ, usage কাউন্টার (১৭৪৬২) | PARTIAL (P2) | thin api.js `main()` + `provider/models/boot-wiring.js` `boot()` env/DB/schema/seed/notes/persona-pool/listen কভার করে ও ওয়্যার আছে; পুরনো `init()`-এর বাড়তি অংশ (টুল-বাজেট ভ্যালিডেশন, models registry/disabled state, রানটাইম কনফিগ, usage কাউন্টার) নেই | P2 |
| 67 | `handleMessage()` — ৮-ধাপ প্রসেসিং পাইপলাইন (১১৭৭০) | PRESENT-NOT-WIRED (আংশিক) | `modules/web/web-interpreter.js` — `interpret()` (classify → web search → `buildMessages()` → `selectWebTools()` → chat) + `modules/chat-interpreter.js` — `interpretChat()` আছে; পুরনো ধাপ ০–৩ (transport detect, parse, `injectContext`, `typeSafetyCheck`) নেই | — |
| 68 | TransportAdapter class — uds/tcp/ws/sse/http একত্রিত অ্যাডাপ্টার (১০৮৪৫) | GAP | একত্রিত অ্যাডাপ্টার নেই; সবচেয়ে কাছের `universal-adapter/transport-http.js` — `handle()` শুধু HTTP/SSE | P2 |
| 69 | MCP Socket Server — UDS (Linux/Mac) + TCP fallback (Windows) (১০৬৬৯) | PRESENT-NOT-WIRED (আংশিক) | `transport/uds-gateway.js` — `createUdsGateway()` (HTTP over UDS + newline-JSON MCP, fallback পাথ, inode cleanup) আছে; Windows TCP fallback যাচাই হয়নি; thin api.js-এ ওয়্যার হয় না; `transport/stdio-openai.js` UDS *ক্লায়েন্ট* | — |
| 70 | Handle MCP message over UDS (৭৩৫৪) | PRESENT-NOT-WIRED (আংশিক) | একই `transport/uds-gateway.js` (`onMcpMessage`); `handleUdsMcpMessage`-এর সমতুল্য ওয়্যার হয় না | — |
| 71 | WebSocket — upgrade + message handling (১০৪০১) | GAP | thin api.js বা `transport/`-এ WebSocket কোড নেই (`ws` লাইব্রেরি নেই, `server.on('upgrade')` নেই) | P1 |
| 72 | Pusher/SSE push — `triggerPusherEvent`/`pushLog`/`pushAgentStatus`/`pushOutput`/`pushDone` (৫৪৩৯) | GAP | push ফাংশন কোথাও নেই; SSE শুধু MCP স্ট্রিম হিসেবে আছে (`universal-adapter/transport-http.js` — `openSSE()`) | P2 |
| 73 | Graceful shutdown (১১৯৮৭) | PRESENT-NOT-WIRED (আংশিক) | thin api.js-এ SIGINT/SIGTERM হ্যান্ডলার নেই, `server.close()` নেই, SSE/UDS cleanup নেই; `start.js` (১২৭৪–১২৭৮) SIGINT/SIGTERM-এ শুধু bridge child থামায় | — |

## HTTP রুট — পুরনো ডিসপ্যাচ চেইন বনাম thin api.js

| # | পুরনো রুট | স্ট্যাটাস | প্রমাণ — নতুন ফাইল + কী করে | প্রায়োরিটি (গ্যাপ হলে) |
|---|---|---|---|---|
| 74 | `GET /` — UI ড্যাশবোর্ড | COVERED-NEW (আংশিক) | thin `api.js` — JSON এন্ডপয়েন্ট তালিকা দেয়; পুরনো `public/index.html` ড্যাশবোর্ড দেখাত (ফাইল রিপোতে আছে, সার্ভ হয় না) | — |
| 75 | `GET /health` | COVERED-NEW (আংশিক) | thin `api.js` — ok/version/port/servedModels/agents দেয়; পুরনো প্রোভাইডার/rate-limit/domain/pusher-ও দিত। নোট: `tests/provider-health-honesty-check.js` পুরনো `/health.providers`/`provider_stats.last_error` আশা করে — এখনো মেলে না | — |
| 76 | `GET /api/system` | WIRED-COPIED (Phase O) | `lib/system-info.js` — `collectSystemInfo()`/`compactSystemInfo()` ("for /api/system"); `start.js` (১৩৫৪) ব্যবহার করে; thin-এ রুট নেই Phase O: `GET /api/system (admin)` ওয়্যার (compact form only) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 77 | `GET /api/rate-limit` | COVERED-NEW | ফেজ N — `provider/provider-health/provider-health.js` rate-limit স্টেট + thin `api.js` রুট (লাইভে প্রমাণিত) | P1 |
| 78 | `POST /api/rate-limit/reset` | COVERED-NEW | ফেজ N — thin `api.js` রুট (admin) + provider-health ledger | P1 |
| 79 | `GET /api/transports` | GAP | ট্রান্সপোর্ট ইনভেন্টরি এন্ডপয়েন্ট নেই; টুকরো আছে (UDS gateway, gRPC, stdio) কিন্তু তালিকা দেওয়ার রুট নেই | P2 |
| 80 | `GET /identity` | WIRED-COPIED (Phase O) | `modules/system-identity.js` — `getIdentity()`/`identityHeaders()` + `domain-config.js`; রুট নেই Phase O: `GET /identity` ওয়্যার (identity.json created) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 81 | `GET /v1/models` | WIRED-COPIED (Phase N) | `provider/index.js` — `listModels()` + `provider/models/boot-wiring.js` — `servedModels()` আছে; রুট নেই; thin `/health` শুধু সংখ্যা দেয় Phase N: `GET /v1/models` রুট ওয়্যার — লাইভে প্রমাণিত। | — |
| 82 | `GET /api/v0/models` | WIRED-COPIED (Phase N) | একই `listModels()`; রুট নেই Phase N: `GET /api/v0/models` রুট ওয়্যার — লাইভে প্রমাণিত। | — |
| 83 | `GET /api/v1/models` | WIRED-COPIED (Phase N) | একই `listModels()`; রুট নেই Phase N: `GET /api/v1/models` রুট ওয়্যার — লাইভে প্রমাণিত। | — |
| 84 | `GET /api/tools/manifest` | WIRED-COPIED (Phase O) | `tools/zombiebd/tools-manifest.js` — `manifest()`/`classify()` আছে; রুট নেই; পুরনো পেলোডের আকার (`documented_contract`) যাচাই হয়নি Phase O: `GET /api/tools/manifest` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 85 | `GET /api/mcp-clients` | WIRED-COPIED (Phase O) | `mcp-client.js` — `MCPClientManager` (initialize/tools/list/call) + `external-mcp.js` — `getStatus()` আছে; রুট নেই, একত্রিত connected-clients রেজিস্ট্রি নেই Phase O: `GET /api/mcp-clients` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 86 | `GET /api/clients` | WIRED-COPIED (Phase O) | `lib/session-registry.js` — `createSessionRegistry()` (activeSessions/clientSessions) আছে; রুট নেই; রেজিস্ট্রি সেশন-ভিত্তিক, পুরনো পারসিস্টেড-ক্লায়েন্ট তালিকা নয় Phase O: `GET /api/clients` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 87 | `GET /api/domain` | WIRED-COPIED (Phase O) | `domain-config.js` — `getDomainConfig()` (APP_URL/DEPLOY_DOMAIN/host header) আছে; রুট নেই Phase O: `GET /api/domain (admin)` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 88 | `GET /api/pusher-config` | GAP | নতুন কোডে Pusher কোথাও নেই | P2 |
| 89 | `GET /api/agents` | WIRED-COPIED (Phase O) | `modules/agents.js` — `loadAgents()`/`resolveAgent()` + foundation DB সিড আছে; thin personas মেমরিতে লোড করে কিন্তু এজেন্ট তালিকার রুট দেয় না Phase O: `GET /api/agents` ওয়্যার (persona stripped) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 90 | `/admin/zombie`, `/admin`, `/admin.html` | PRESENT-NOT-WIRED (আংশিক) | `lib/admin-panel.js` — `renderAdminPanel()` + `public/admin.html` আছে; thin সার্ভ করে না, সেশন কুকি বানায় না; `lib/admin-session.js` — create/verify/cookie + `lib/admin-auth.js` আছে, ওয়্যার হয় না | — |
| 91 | `GET /api/admin` — অ্যাডমিন ড্যাশবোর্ড HTML | PRESENT-NOT-WIRED (আংশিক) | পুরনো `/admin/zombie`-তে রিডাইরেক্ট করত; প্যানেল আছে (দেখুন #৯০) কিন্তু রিডাইরেক্ট/রুট নেই; `modules/edge-proxy.js` বরং `/api/admin`-এ ৪০৪ দেয় | — |
| 92 | `GET /api/admin/tools` | COVERED-NEW | ফেজ Q — admin-only রুট; `tool_stats` + `tool_overrides` থেকে builtin (get_time, calculate) + MCP টুলের enabled/calls/errors/last_at | P1 |
| 93 | `POST /api/admin/tools` | COVERED-NEW | ফেজ Q — admin-only রুট; `tool_overrides` টেবিলে on/off (`setToolEnabled`); শুধু known টুল (builtin + MCP) toggle করা যায়; disabled টুল মডেলকে দেওয়া হয় না (dispatcher description থেকে নাম হারায়, dispatch "unknown-tool" দিয়ে reject করে) | P1 |
| 94 | `GET /api/admin/session-log` | GAP | সেশন-লগ রিডার নেই; `lib/zc-log.js` JSONL লগার, এই এন্ডপয়েন্ট নয় | P2 |
| 95 | `GET /api/admin/stats` | COVERED-NEW | ফেজ Q — admin-only রুট; `getUsageStats()` — totals (requests, tokensIn, tokensOut, errors) + সব টেবিল + শেষ ২০টা request/session | P1 |
| 96 | `GET /api/locks` | GAP | লক-লগ কোড একদম নেই (`readLockLogs`/`getLockStats` অনুপস্থিত) | P2 |
| 97 | `POST /api/normalize` | WIRED-COPIED (Phase O) | `normalizer/index.js` — `normalize()` + `normalizer/api-response.js` — `normalizeResponse(raw, modelHint)` আছে; পুরনো `sync`/`envSync`/R2T মোড (প্রোভাইডার sync → SQLite) নেই Phase O: `POST /api/normalize` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 98 | `GET /api/normalize-list` | WIRED-COPIED (Phase O) | একই normalizer + `provider/index.js` — `listModels()` + models `servedModels()`; মার্জ করা DB+env তালিকার রুট নেই Phase O: `GET /api/normalize-list` ওয়্যার (DIALECTS export added to normalizer) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 99 | `GET/POST /api/config` | WIRED-COPIED (Phase O) | `modules/config.js` — `resolveSetting()`/`requireSetting()`/`resolveInt/Bool/Json` (শুধু DB→env লুকআপ); পুরনো GET লাইভ `RUNTIME_CONFIG` ফেরত দিত, POST বদলাত — রানটাইম-কনফিগ স্টোর/মিউটেশন নতুন কোডে নেই Phase O: `GET /api/config (admin)` ওয়্যার (GET only; POST mutation is still gap #8) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 100 | `POST /api/set-working-dir` | WIRED-COPIED | `modules/web/working-dir.js` — `createWorkingDirManager()` + `modules/workspace.js` — `resolveWorkspace()`/`ensureWorkspace()` আছে; HTTP রুট নেই, origin gate নেই | — Phase P: `POST /api/set-working-dir` ওয়্যার — project slug বা projects-এর ভেতরের absolute path (path gate), `ensureSessionForDir()`। |
| 101 | `GET /api/ssot` | WIRED-COPIED (Phase O) | `modules/workspace.js` — `ensureWorkspace()` `SSOT.md` সিড করে (`SEED_SSOT`); SSOT কনটেন্ট ফেরত দেওয়ার রুট নেই Phase O: `GET /api/ssot` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 102 | `GET /api/sessions` | WIRED-COPIED (Phase O) | `lib/session-registry.js` — `createSession`/`getSession`/`readSessions` + `modules/sessions.js` — `SessionStore` (১০-resident, JSONL archive) আছে; তালিকার রুট নেই, memory-counts সহ enriched রেসপন্স নেই Phase O: `GET /api/sessions` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 103 | `GET /api/sessions/{id}` | WIRED-COPIED (Phase O) | একই; `getSession()` আছে, `/{id}/memory` সাব-রিসোর্স রুট নেই Phase O: `GET /api/sessions/{id}` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 104 | `GET /api/sessions/search` | GAP | কোনো রেজিস্ট্রি/স্টোরে সেশন সার্চ নেই | P2 |
| 105 | `POST /v1/chat/completions` (OpenAI-compatible, স্ট্রিমিং) | COVERED-NEW (আংশিক) | thin `api.js` — `handleChat()` + mission `routeSingle()`/`verifySingle()` + `provider/index.js` — `chat()`; পুরনোর তুলনায় নেই: স্ট্রিমিং SSE, টুল/`tool_choice`, প্রোভাইডার পিন, web-chat চ্যানেল, `x-working-dir` | — Phase P: স্ট্রিমিং SSE ওয়্যার হয়েছে (`handleChatStream`, টেস্ট ৪৬/৪৬) — বাকি: টুল/`tool_choice`, প্রোভাইডার পিন, web-chat চ্যানেল, `x-working-dir`। |
| 106 | `POST /api/mission` | COVERED-NEW (আংশিক) | লজিক thin `api.js` — `handleMission()` + mission `selectMissionAgents()`-এ আছে, কিন্তু `/v1/mission` পাথে; `/api/mission` পাথ ৪০৪ দেয় — শুধু পাথ alias লাগবে | — |
| 107 | `POST /api/v1/anti-dote` | WIRED-COPIED | `modules/anti-dote.js` — `antiDoteMonitor(missionFn, input)` সম্পূর্ণ মনিটর; HTTP রুট নেই; thin `verifySingle()` ব্যবহার করে | — Phase P: `POST /api/v1/anti-dote` ওয়্যার — `antiDoteMonitor()` + handleMission wrapper। |
| 108 | `POST /mcp` + `GET /mcp` (JSON-RPC 2.0 + টুল তালিকা) | PRESENT-NOT-WIRED (আংশিক) | `universal-adapter/transport-http.js` — `handle()`/`startHTTP()` (POST /mcp JSON-RPC, SSE-negotiated) + `modules/mcp-protocol.js` — `buildInitializeResult()`/`negotiateProtocolVersion()` আছে; আলাদা সার্ভার (পোর্ট ৫৪০০), thin api.js নয়; tools/call ডিসপ্যাচ tool-dispatcher-তে যাচাই হয়নি | — |
| 109 | `POST /api/workspace` + `POST /api/syllabus` | WIRED-COPIED | `modules/workspace-adapter.js` — `ensureServerWorkspace()`/`registerWorkspace()` + `modules/workspace.js` — `ensureWorkspace()` (SSOT.md/syllabus.md অটো-বানায়) + `modules/syllabus.js`; রুট নেই, origin gate নেই | — Phase P: `POST /api/workspace` + `POST /api/syllabus` ওয়্যার — `ensureServerWorkspace()` + `registerWorkspace()` + `ensureSyllabus()`। |
| 110 | `POST /api/input` — Unified HTTP এন্ট্রি | WIRED-COPIED | `modules/web/web-interpreter.js` — `interpret()`/`classifyWebInput()` + `modules/input-classifier.js` + `modules/intent.js` — `classifyIntent()` আছে; রুট নেই; thin `/v1/chat/completions` শুধু চ্যাট এন্ট্রি, `/api/input` নয় | — Phase P: `POST /api/input` ওয়্যার — `interpret()` + delegates (chat/streamChat/createProject); webSearch delegate নেই (gap #46)। |
| 111 | `GET /api/config/origin` | GAP | origin-কনফিগ এন্ডপয়েন্ট নেই; `lib/net.js`-এ শুধু loopback/self-reference হেল্পার | P2 |
| 112 | `GET /api/config/mcp` | GAP | MCP কানেকশন-কনফিগ এন্ডপয়েন্ট (public URL + কনফিগ বিল্ডার) নেই | P2 |
| 113 | `GET /api/mcp-remote` | WIRED-COPIED (Phase O) | `external-mcp.js` — `loadFromUrls()`/`getStatus()`/`getAllTools()` (রিমোট MCP সার্ভার) আছে; রুট নেই; পুরনো `mcpRemoteClients` ম্যাপ ফেরত দিত Phase O: `GET /api/mcp-remote` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 114 | `GET /api/mcp-external` | WIRED-COPIED (Phase O) | একই `external-mcp.js`; রুট নেই (রিমোট বনাম এক্সটার্নাল পার্থক্য এক মডিউলে মিশে গেছে) Phase O: `GET /api/mcp-external` ওয়্যার (same registry as #113) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 115 | `POST /api/mcp-remote/sync` | WIRED-COPIED | `external-mcp.js` — `loadAll()` সোর্স আবার পড়ে; রুট নেই, merge+persist ধাপ নেই | — Phase P: `POST /api/mcp-remote/sync` ওয়্যার — `loadAll()` আবার পড়ে। |
| 116 | `POST /api/mcp-remote/add` | GAP | `external-mcp.js` এক্সপোর্টে add-entry মিউটেশন নেই (শুধু load/call/status) | P1 |
| 117 | `POST /api/mcp-remote/remove` | GAP | একই — remove মিউটেশন নেই | P1 |
| 118 | `POST /api/chat/upload` | PRESENT-NOT-WIRED | `modules/chat-upload.js` — `saveUpload()` (সাইজ সীমা, sidecar, `buildAttachmentParts()`) সম্পূর্ণ লজিক; রুট নেই | — |
| 119 | `GET /api/verify-session` | WIRED-COPIED (Phase O) | `lib/session-verify.js` — `verifySessionWithDomain()` (রিমোট-শুধু) + `lib/session-registry.js` — `getSession()` (লোকাল) আছে; পুরনো একত্রিত লোকাল+রিমোট ভেরিফাই, টোকেন চেক, ৬০/মিনিট রেট লিমিট নেই; রুট নেই Phase O: `GET /api/verify-session` ওয়্যার (local only; remote verify not wired (SSRF)) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 120 | `POST /api/auth/verify` | COVERED-NEW | ফেজ M — `modules/auth/auth.js` (৩৮/৩৮) + রুট (লাইভে প্রমাণিত — টোকেন ইস্যু হয়েছে) | **P0** |
| 121 | `POST /api/auth/session` | COVERED-NEW | ফেজ M — `modules/auth/auth.js` (৩৮/৩৮) + রুট (লাইভে প্রমাণিত — সেশন যাচাই হয়েছে) | **P0** |
| 122 | `POST /api/auth/logout` | COVERED-NEW | ফেজ M — `modules/auth/auth.js` (৩৮/৩৮) + রুট (লাইভে প্রমাণিত — logout → টোকেন মৃত → ৪০১) | **P0** |
| 123 | `GET/POST/PUT/DELETE /api/admin/users` | COVERED-NEW | ফেজ M — `modules/auth/auth.js` (৩৮/৩৮) + রুট (admin-only; লাইভে প্রমাণিত — তালিকা + তৈরি + non-admin ৪০৩) | **P0** |
| 124 | `GET /api/admin/ssot-status` | GAP | SSOT স্ট্যাটাস এন্ডপয়েন্ট নেই (SSOT ফাইল লজিক আছে, স্ট্যাটাস চেক নেই) | P2 |
| 125 | `GET /api/admin/agents-status` | WIRED-COPIED (Phase O) | `modules/agents.js` — `loadAgents()` + `lib/admin-routes.js` — GET `/api/admin/agents` (তালিকা শুধু); পুরনো `STATS.agentUsage` lastUsed যোগ করত — usage স্ট্যাট নেই Phase O: `GET /api/admin/agents-status (admin)` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 126 | `GET /api/admin/mcp-connections` | WIRED-COPIED (Phase O) | `external-mcp.js` — `getStatus()` + `mcp-client.js` — `MCPClientManager` আছে; রুট নেই, active-connections গণনা নেই Phase O: `GET /api/admin/mcp-connections (admin)` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 127 | `GET /api/admin/rate-limits` | WIRED-COPIED | ফেজ N-এ ওয়্যার হয়েছিল (admin-only, `healthReport()` + `rateLimitReport()`); গ্যাপ চেকের row stale ছিল, ফেজ Q-তে ঠিক করা হয়েছে | P1 |
| 128 | `GET /status` | WIRED-COPIED (Phase O) | `universal-adapter/transport-http.js` — `handle()` `/status` (সাথে `/`, `/health`) দেয়; thin-এ `/health` শুধু, `/status` রুট নেই Phase O: `GET /status` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 129 | `GET /api/version` | WIRED-COPIED (Phase N) | thin `api.js` `package.json` ভার্সন `/health`-এ দেয়; `/api/version` রুট নেই (পুরনো ইচ্ছা করে `apiVersion` কি ব্যবহার করত — Ollama probe এড়াতে) Phase N: `GET /api/version` রুট ওয়্যার — লাইভে প্রমাণিত। | — |
| 130 | `GET /api/syllabus` | WIRED-COPIED (Phase O) | `modules/syllabus.js` — `readSyllabus()`/`ensureSyllabus()`/`recordLearning()`/`appendSyllabusEntry()` আছে; রুট নেই Phase O: `GET /api/syllabus` ওয়্যার — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 131 | `GET /api/memory` | WIRED-COPIED (Phase O) | `modules/project-memory.js` — `createProjectMemory()` + `modules/sessions.js` — `SessionStore` archive আছে; পার-সেশন/গ্লোবাল মেমরি ফেরত দেওয়ার একক এন্ডপয়েন্ট নেই Phase O: `GET /api/memory` ওয়্যার (readState only; recent/search not wired (migration)) — টেস্ট ৪৬/৪৬, লাইভে প্রমাণিত। | — |
| 132 | `POST /api/connect` | GAP | একত্রিত handshake/read_file/write_file এন্ডপয়েন্ট নেই; টুকরো আছে (tool-dispatcher ডিসপ্যাচারে read/write_file টুল) কিন্তু হ্যান্ডলার নেই — আর পুরনো হ্যান্ডলার অথ ছাড়া ফাইল অ্যাক্সেস দিত, তাই আবার বানালে আগে অথ ডিজাইন লাগবে (অথ ছাড়া ফেরালে P0) | P1 |

## GAP LIST — প্রায়োরিটি ক্রমে (মোট ২৪টি)

### P0 — আগে বানাতে হবে (০টি)

সব শেষ — #২৩ Tool Execution Loop (ফেজ L), #১২০/#১২১/#১২২/#১২৩ auth (ফেজ M)। মূল টেবিলের stale row ফেজ S-তে ঠিক করা হয়েছে।

### P1 — এরপর (৫টি)

1. **Runtime Config (#৮)** — `RUNTIME_CONFIG` + settings টেবিলে পারসিস্ট + `/api/config` মিউটেশন বানাতে হবে।
2. **WebSocket (#৭১)** — upgrade + মেসেজ হ্যান্ডলিং বানাতে হবে।
3. **`POST /api/mcp-remote/add` (#১১৬)** — রিমোট MCP সার্ভার যোগ করার মিউটেশন বানাতে হবে।
4. **`POST /api/mcp-remote/remove` (#১১৭)** — রিমোট MCP সার্ভার সরানোর মিউটেশন বানাতে হবে।
5. **`POST /api/connect` (#১৩২)** — handshake/read_file/write_file এন্ডপয়েন্ট বানাতে হবে — তবে আগে অথ ডিজাইন লাগবে (পুরনো হ্যান্ডলার অথ ছাড়া ফাইল অ্যাক্সেস দিত)।

### P2 — পরে (১৯টি)

6. **Cache (#৭)** — ক্রস-সেশন ইউজার ক্যাশ বানাতে হবে।
7. **Auto-Setup (#১০)** — `.missionbarisal/` + এডিটর কনফিগ (`version.json`/`mcp-config.json`/`vscode.json`/`jetbrains.json`/`editor-config.json`) তৈরি বানাতে হবে।
8. **Provider admin (#২০)** — save/test/sync/delete/validate বানাতে হবে।
9. **Agent-call parsing (#৩৯)** — `parseAgentCalls()`/`executeAgentCall()` বানাতে হবে।
10. **Git Runtime Download (#৪৫)** — `downloadFromGit()` বানাতে হবে।
11. **Emoji Strip (#৪৮)** — `stripEmoji()` বানাতে হবে।
12. **Locks (#৬০)** — লক-লগ (`writeLockLog`/`readLockLogs`/`getLockStats`) বানাতে হবে।
13. **R2T (#৬১)** — R2T ভার্চুয়াল-মডেল পথ বানাতে হবে (env-gated ছিল — না-ও লাগতে পারে)।
14. **CORS + origin allowlist (#৬২)** — CORS হেডার + origin allowlist বানাতে হবে।
15. **TransportAdapter (#৬৮)** — uds/tcp/ws/sse/http একত্রিত অ্যাডাপ্টার বানাতে হবে।
16. **Pusher/SSE push (#৭২)** — `triggerPusherEvent`/`pushLog`/`pushAgentStatus`/`pushOutput`/`pushDone` বানাতে হবে।
17. **`GET /api/transports` (#৭৯)** — ট্রান্সপোর্ট তালিকার এন্ডপয়েন্ট বানাতে হবে।
18. **`GET /api/pusher-config` (#৮৮)** — Pusher কনফিগ এন্ডপয়েন্ট বানাতে হবে (Pusher নিজে ফেরাতে হলে)।
19. **`GET /api/admin/session-log` (#৯৪)** — সেশন-লগ রিডার বানাতে হবে।
20. **`GET /api/locks` (#৯৬)** — লক তালিকার এন্ডপয়েন্ট বানাতে হবে।
21. **`GET /api/sessions/search` (#১০৪)** — সেশন সার্চ বানাতে হবে।
22. **`GET /api/config/origin` (#১১১)** — origin-কনফিগ এন্ডপয়েন্ট বানাতে হবে।
23. **`GET /api/config/mcp` (#১১২)** — MCP কানেকশন-কনফিগ এন্ডপয়েন্ট বানাতে হবে।
24. **`GET /api/admin/ssot-status` (#১২৪)** — SSOT স্ট্যাটাস এন্ডপয়েন্ট বানাতে হবে।

## সারাংশ — গণনা

মোট **১৩২টি** পুরনো ফিচার/রুট চেক করা হয়েছে:

| স্ট্যাটাস | সংখ্যা |
|---|---|
| COVERED-NEW (নিজের মডিউল + ওয়্যার করা) | ২৬ |
| WIRED-COPIED (কপি করা ফাইল + ওয়্যার করা) | ৩৭ |
| PRESENT-NOT-WIRED (কোড আছে, ওয়্যার হয়নি) | ২৭ |
| PARTIAL (আংশিক) | ১৮ |
| GAP (কোথাও নেই) | ২৪ (P0: ০, P1: ৫, P2: ১৯) |

## মূল কথা — ৫ লাইনে

**ফেজ S পর্যন্ত (২০২৬-১২-০৩) সংশোধন:** নিচের ২ আর ৩ নম্বর এখন আর সত্যি নয় — টুল লুপ ফেজ L-তে আর অথ ফেজ M-তে বানানো হয়েছে (P0 এখন ০)। এই ৫ লাইন বেসলাইন (২০২৬-১২-০২) অবস্থার রেকর্ড হিসেবে রাখা হলো। তবে ৩ নম্বরের সতর্কতা (পোর্ট ইন্টারনেটে খোলা যাবে না) এখনো বহাল — অথ থাকলেও anonymous `/v1` অ্যাক্সেস আর unauthenticated টুল এখনো আছে।

1. **লাইভ পথ কাজ করে, কিন্তু ছোট:** চ্যাট + মিশন (আংশিক), হেলথ, বুট/সিড, মাস্কিং-পার্স, Gemini নন-স্ট্রিমিং — এইটুকুই আসলে ওয়্যার করা। বাকি প্রায় সব ফিচার কোড হিসেবে আছে, রুট/কল হিসেবে নেই।
2. **সবচেয়ে বড় গ্যাপ টুল-কলিং (P0):** thin api.js-এ শূন্য টুল এক্সিকিউশন — ডিসপ্যাচার, স্যানিটাইজার, ক্যাটালগ সব আছে, কিন্তু কেউ ডাকে না। টুল ছাড়া এজেন্ট শুধু কথা বলতে পারে, কাজ করতে পারে না।
3. **অথ (P0) এখনো শূন্য:** users/auth-এর কিছুই নেই — আগের অডিটের P0 সতর্কতা এখনো বহাল: পোর্ট ইন্টারনেটে খোলা যাবে না।
4. **ওয়্যারিং গ্যাপ কোড-গ্যাপের চেয়ে বড়:** ৫৮টি PRESENT-NOT-WIRED + ১৮টি PARTIAL বনাম ৪৪টি GAP — বেশিরভাগ পুরনো ফিচার কোড হিসেবে রিপোতে আছে; thin api.js শুধু সেগুলোকে ডাকে/সার্ভ করে না। তাই পরের ধাপে নতুন কোড লেখার চেয়ে ওয়্যারিং (রুট যোগ + মডিউল ডাকা) বেশি কাজ।
5. **কনটেক্সট গ্যাপ:** SSOT/সিলেবাস/মেমরি কোড আছে, কিন্তু প্রম্পটে কিছুই যায় না (`injectContext` + SSOT auto-inject GAP) — উত্তরে এখন প্রজেক্ট কনটেক্সট নেই। আর প্রোভাইডার ফলব্যাক/health/rate-limit নেই — এক প্রোভাইডার ফেল করলেই ৫০৩।

## অতিরিক্ত নোট (টেবিলের বাইরে)

- `lib/admin-routes.js`-এ পুরনো ডিসপ্যাচে **নেই এমন নতুন রুট** আছে (`/api/admin/providers`, `/api/admin/models`, `/api/admin/agents`) — ওয়্যার হয়নি; thin api.js কখনো ডাকে না।
- `tests/provider-health-honesty-check.js` পুরনো `/health.providers`/`provider_stats.last_error` আচরণ আশা করে — thin `/health` তা দেয় না, তাই ওই টেস্টের প্রত্যাশা এখনো পূরণ হয়নি।
- পুরনো এন্ট্রি `start.js` (dist বিল্ড + require) আর এন্ট্রি নয়; নতুন এন্ট্রি thin `api.js` সরাসরি চলে (`node api.js`)।
- পুরনো কোডে `httpsServer`/`grpcServer` ভেরিয়েবল ছিল (optional ইন-প্রসেস TLS + HTTP/2); thin api.js-এ কোনো TLS লিসেনার নেই — TLS Caddy-র দায়িত্ব, Phase H সিদ্ধান্ত অনুযায়ী।
- এই ডক শুধু **চেক** (read-only)। গ্যাপ বানানো আর ডিরেক্টরি গোছানো (phase ফোল্ডার `document/phase/`-এ নেওয়া, মডিউল `lib/`/`modules/`/`provider/`-এ নেওয়া) — আলাদা ধাপ, এখানে করা হয়নি।
