# ফেজ Q — Usage Tracking + Admin Observability

**তারিখ:** ২০২৬-১২-০২
**কাজ:** P1 গ্যাপ #২২/#৯২/#৯৩/#৯৫ (usage tracking + admin stats/tools) + #১২৭-এর stale row ঠিক করা (ফেজ N-এ ওয়্যার হয়েছিল, গ্যাপ চেকে GAP লেখা ছিল)।

## কী বানানো হয়েছে

**নতুন মডিউল** `modules/usage-tracking/usage-tracking.js` — `createUsageTracker(db)`:
- ৮টা টেবিল (CREATE TABLE IF NOT EXISTS, বুটে তৈরি হয়): `provider_stats`, `model_stats`, `agent_stats`, `tool_stats`, `domain_stats`, `request_log`, `session_log`, `tool_overrides`।
- গ্যাপ #২২-এর ১৪টা ফাংশন — একই নামে: `trackModelUsage`, `trackAgentUsage`, `trackProviderUsage`, `trackToolUsage`, `trackDomainRequest`, `getUsageStats`, `recordProviderStat`, `recordModelStat`, `recordAgentStat`, `recordSessionTouch`, `recordRequestLog`, `loadUsageFromDb`, `dbRun`, `getProviderStat`।
- টুল on/off স্টোর (#৯৩): `setToolEnabled`, `isToolEnabled`, `listToolOverrides`, `listToolStats`। override না থাকলে টুল enabled (default on)।
- upsert: `ON CONFLICT ... DO UPDATE` (calls/tokens/errors জমা হয়, last_at বদলায়)। provider-এর `last_ok_at`/`last_fail_at` শুধু non-zero হলে বদলায় — একটা failure আগের success-এর সময় মুছে না (CASE WHEN দিয়ে ঠিক করা হয়েছে; প্রথম লেখায় এই বাগ ছিল, unit test-এ ধরা পড়ে ঠিক করা হয়েছে)।

## api.js-এ ওয়্যারিং

- বুট: `state.usage = createUsageTracker(state.db)` ("db" ধাপে, schema-র পরে)।
- `callProviderOnce`/`callProviderStreamOnce`: success return-এ `usage: res.usage || null` যোগ (প্রোভাইডারের token count — prompt/completion)।
- `callModel`/`callModelStream`: `recordModelCall()` হেল্পার — প্রতিটা কলে model/agent/provider স্ট্যাট + request_log (route, agent, model, provider, status, ms, userId)। fail হলেও রেকর্ড হয় (ok: false)। usage tracking কখনো চ্যাট ভাঙে না — DB error হলে log করে, throw করে না (try/catch)।
- `runChatLoop`: টুল কল রেকর্ড (loop-এর `toolCalls` — name + ok) + domain request রেকর্ড। BUILTIN_TOOLS `isToolEnabled` দিয়ে ফিল্টার — disabled টুল মডেলকে দেওয়া হয় না (dispatcher-এর description থেকে নাম হারায়, dispatch "unknown-tool" দিয়ে reject করে)।
- `handleChat`/`handleChatStream`/`handleMission`/`webChatReply`/`streamWebTokens`: usage context `{route, userId}` পায় (route handler থেকে) — `opts.usage` দিয়ে callModel/callModelStream-এ যায়।
- Route handler: প্রতিটা chat/mission/input কলে `recordSessionTouch(userId, route)` (session_log — auth ইতিমধ্যে `users.last_used_at` আপডেট করে, এটা activity log)।

## নতুন রুট (সব admin-only)

- `GET /api/admin/stats` (#৯৫): `getUsageStats()` — totals (requests, tokensIn, tokensOut, errors) + সব টেবিল + শেষ ২০টা request/session।
- `GET /api/admin/tools` (#৯২): builtin টুল (get_time, calculate) + stats আছে এমন MCP টুল — প্রতিটার enabled/calls/errors/last_at।
- `POST /api/admin/tools` (#৯৩): body `{tool, enabled}` — শুধু known টুল (builtin + MCP) toggle করা যায়; অজানা টুল → 400, enabled না থাকলে → 400, non-admin → 403।
- `GET /api/admin/rate-limits` (#১২৭): **আগেই ওয়্যার ছিল** (ফেজ N) — নতুন কোড নয়, গ্যাপ চেকের row ঠিক করা হয়েছে।

## টেস্ট

- নতুন `modules/usage-tracking/test-usage-tracking.js` — **৪৭/৪৭** (unit, in-memory DB): ১৪টা ফাংশন export, টোকেন জমা, provider last_ok_at বেঁচে থাকা, tool on/off store।
- নতুন `tests/test-phase-q.js` — **৪২/৪২** (ক্যানড প্রোভাইডার দিয়ে end-to-end): chat-এ model/agent/provider/request রেকর্ড, টোকেন ১+১, টুল কলে tool_stats, admin-only (৪০৩/৪০১), disable করলে dispatcher-এর description থেকে get_time হারায় + dispatch reject হয় (errors ১), re-enable।
- মোট: **১,২১৬ টেস্ট, ০ fail** (১,১২৭ + ৪৭ + ৪২)। ২৩টা ফাইল + test-app-root-check ৪/৪ (TEST_APP_ROOT_OK)।
- লাইভ বুট ok (health, servedModels ১, agents ৯)। হিডেন চর ৩৭ (বেসলাইন ৩৫ + ২ — STEP-4 ডকে উদ্ধৃত রাশিয়ান শব্দ "индекс"-এর Cyrillic е/с, benign)।

## গ্যাপ চেক

- COVERED-NEW ৭ → ১১ (#২২/#৯২/#৯৩/#৯৫), WIRED-COPIED ৩৬ → ৩৭ (#১২৭), GAP ৪৪ → ৩৯। P1 বাকি ১৪ → ১০ (#৮, #২৯, #৩২, #৩৩, #৩৪, #৪৬, #৭১, #১১৬, #১১৭, #১৩২)।
- ইচ্ছে করে করা হয়নি: #৯৪ `GET /api/admin/session-log` (P2 — session_log টেবিল আছে, রুট বাকি), #১১৬/#১১৭ mcp-remote add/remove, #৮ config mutation, #৪৬ real web search, #৭১ WebSocket, #১৩২ connect। MCP টুলের on/off স্টোরে আছে (POST রুট known টুল চেক করে), কিন্তু mission পথে MCP টুল ফিল্টার করা হয়নি — শুধু chat পথের BUILTIN_TOOLS ফিল্টার করা হয়েছে (follow-up)।
