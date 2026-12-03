# ফেজ R — Context Pack (ট্রে)

**তারিখ:** ২০২৬-১২-০৩
**কাজ:** P1 গ্যাপ #২৯/#৩২/#৩৩/#৩৪ (SSOT auto-inject + per-agent memory + client list persistence + ৩-স্তর কনটেক্সট লোডার)। এটা চায়ের দোকানের গল্পের ট্রে — এজেন্টের হাতে যা যা লাগে (খাতা + ডায়েরি + আগের কথা) একসাথে সাজিয়ে দেওয়া।

## কী বানানো হয়েছে

**নতুন মডিউল** `modules/context-pack/context-pack.js` — `createContextPack({db, dataDir})`:

- **স্তর ১: SSOT (#২৯)** — `readSSOT(projectDir, budget)`: প্রজেক্টের SSOT ফাইল পড়ে (`ensureWorkspacePaths(dir).ssot`), বাজেটে কেটে দেয় (ডিফল্ট ২৫০০ অক্ষর)। ফাইল না থাকলে "" (খালি) — চ্যাট ভাঙে না।
- **স্তর ২: সিলেবাস** — `readSyllabusText(projectDir, budget)`: `modules/syllabus.js`-এর `readSyllabus()` দিয়ে মার্জড সিলেবাস পড়ে, বাজেটে কেটে দেয় (ডিফল্ট ২৫০০ অক্ষর)।
- **স্তর ৩: পার-এজেন্ট মেমরি (#৩২)** — `saveAgentMemory(agentId, sessionId, entry)` / `getAgentMemory(agentId, sessionId)`: SQLite `agent_memory` টেবিল (agent_id + session_id PRIMARY KEY, project_dir, created_at, updated_at, entries JSON)। প্রতি এন্ট্রি `{at, input, answer}` — প্রতি ফিল্ড সর্বোচ্চ ৫০০ অক্ষর (কেটে দেওয়া হয়), প্রতি এজেন্ট+সেশন সর্বোচ্চ ১০ এন্ট্রি (পুরনোটা পড়ে যায়)। খালি agent/session → `{ok: false}`।
- **৩-স্তর লোডার (#৩৪)** — `injectContext({agentId, projectDir, sessionId, budget})`: তিন স্তর একসাথে সাজায় (SSOT + সিলেবাস + এজেন্ট মেমরি), মোট বাজেট ডিফল্ট ৬০০০ অক্ষর (বেশি হলে `...[context cut]` দিয়ে কাটে)। ফেরত দেয় `{text, layers: {ssot: {included, chars}, syllabus: {...}, agentMemory: {included, entries, chars}}, chars, truncated}` — কোন স্তর ঢুকল, কত অক্ষর, সেটা দেখা যায়।
- **ক্লায়েন্ট লিস্ট পারসিস্টেন্স (#৩৩)** — `readClients()` / `saveClient(client)` / `flushClientsSync()` / `updateClientHeartbeat(clientId, name)`: `clients.json` data dir-এ (in-memory cache + ফাইলে লেখা)। প্রতিটি ক্লায়েন্ট `{id, name, last_seen_at, sessions}`। corrupt ফাইল পড়লে খালি তালিকা (ক্র্যাশ নয়)।

## api.js-এ ওয়্যারিং

- বুট: `state.contextPack = createContextPack({db: state.db, dataDir: paths.dataDir})` ("db" ধাপে, usage tracker-এর পরে — বুট লগ: "models.db ready + usage tables ready + context pack ready")।
- `resolveContextCtx(body, user)`: কোন প্রজেক্টের context লোড করবে — body-তে `project` (slug) থাকলে সেটা resolve করে, না থাকলে ব্যবহারকারীর সবচেয়ে সাম্প্রতিক সেশনের working_dir (POST /api/set-working-dir দিয়ে সেট করা)। প্রজেক্ট না থাকলে null (তখন system prompt শুধু persona, আগের আচরণ)।
- `buildSystemPrompt(agentId, opts)`: `opts.systemPrompt !== undefined` হলে সেটাই ব্যবহার (ফেজ P-র নিয়ম — null মানে caller নিজে system prompt বানিয়েছে, web interpreter)। না হলে persona + context pack (project থাকলে)। `callProviderOnce`/`callProviderStreamOnce` দুটোতেই ব্যবহার হয় — JSON আর SSE দুই পথেই context যায়।
- `saveAgentTurn(agentId, contextCtx, input, answer)`: chat/mission-এর পর এজেন্ট মেমরি সংরক্ষণ করে। **সংরক্ষিত উত্তর strip করা** — handleChat-এ `sanitizeAnswer()`-এর পরে save করা হয় (আগের লেখায় raw উত্তর save হতো — আসল মডেল নাম স্টোরে যেত, আর পরের কলে সেটা আবার প্রোভাইডারে পাঠানো হতো; টেস্টে ধরা পড়ে ঠিক করা হয়েছে)। DB error হলে log করে, চ্যাট ভাঙে না (try/catch)।
- Route handler: প্রতিটি chat/mission/input কলে `updateClientHeartbeat(user.id, user.name)` (ক্লায়েন্টের last_seen আপডেট — রিস্টার্টের পরও ক্লায়েন্ট লিস্ট থাকে)।
- `GET /api/clients`: persisted ক্লায়েন্ট (clients.json) + live session মার্জ করে ফেরত দেয় (আগে শুধু live session থেকে বানাতো — রিস্টার্টে সব হারাতো)।
- `handleMission`: ফেজ ১-এর প্রতিটি এজেন্টের উত্তর + combiner-এর উত্তর — context পায়, আর প্রতিটি এজেন্ট নিজের উত্তর মেমরিতে রাখে।

## টেস্ট

- নতুন `modules/context-pack/test-context-pack.js` — **৩৮/৩৮** (unit, in-memory DB + temp dir): SSOT/syllabus পড়া + বাজেটে কাটা, এজেন্ট মেমরি (append, per-agent/per-session, ১০ এন্ট্রি cap, ৫০০ অক্ষর truncation), injectContext (৩ স্তর + ছোট বাজেটে truncation), ক্লায়েন্ট পারসিস্টেন্স (heartbeat, save, ফাইল round-trip, corrupt ফাইল)।
- নতুন `tests/test-phase-r.js` — **২৭/২৭** (ক্যানড প্রোভাইডার দিয়ে end-to-end): project-সহ chat-এ system prompt-এ SSOT + সিলেবাস + persona (আসল নাম নেই); দ্বিতীয় chat-এ এজেন্ট মেমরি লোড হয় (AGENT MEMORY + আগের input); project ছাড়া chat-এ কোনো context নেই; `clients.json` ফাইলে user আছে; `/api/clients`-এ user আছে; `/api/ssot` + `/api/syllabus` রুট একই ফাইল পড়ে (regression নেই)।
- মোট: **১,২৮১ টেস্ট, ০ fail** (১,২১৬ + ৩৮ + ২৭)। ২৭টা ফাইল (test-app-root-check ৪/৪ সহ, TEST_APP_ROOT_OK)।
- লাইভ বুট ok (health, servedModels ১, agents ৯; chat রুট ৪০১ without auth)। হিডেন চর ৪৩ (বেসলাইন ৩৭ + ৬ — ফেজ Q ডক + STATUS-এ উদ্ধৃত রাশিয়ান শব্দ "индекс"-এর Cyrillic е/с, benign; কোডে ০)। কোডে বাংলা ০ (৪টা ফাইলে "ট্রে" শব্দ ছিল, "tray" করে ঠিক করা হয়েছে)।

## গ্যাপ চেক

- COVERED-NEW ১১ → ১৫ (#২৯/#৩২/#৩৩/#৩৪), GAP ৩৯ → ৩৫। P1 বাকি ১০ → ৬ (#৮, #৪৬, #৭১, #১১৬, #১১৭, #১৩২)।
- ইচ্ছে করে করা হয়নি: `/api/input` পথে context pack ইনজেক্ট হয় না — web interpreter নিজের system prompt বানায় (`opts.systemPrompt: null`), তাই `buildSystemPrompt()`-এর context সেখানে উপেক্ষিত হয় (follow-up: interpreter-এর system prompt-এ context pack যোগ করা)। #৯৪ `GET /api/admin/session-log` (P2), #১১৬/#১১৭ mcp-remote add/remove, #৮ config mutation, #৪৬ real web search, #৭১ WebSocket, #১৩২ connect। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)।
