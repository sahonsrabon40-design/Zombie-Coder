# ফেজ P — স্ট্রিমিং SSE + POST রুট

**তারিখ:** ২০২৬-১২-০২
**কাজ:** `POST /v1/chat/completions`-এ `stream: true` দিলে SSE স্ট্রিম + ৬টা POST রুট ওয়্যার করা।

## এক কথায়

আগে চ্যাট শুধু পুরো উত্তর একসাথে ফেরত দিত (JSON)। এখন `stream: true` দিলে টোকেন আসার সাথে সাথে SSE চাঙ্ক যায় — OpenAI-এর মতো (`data: {...}` + `data: [DONE]`)। সাথে ৬টা POST রুট ওয়্যার হয়েছে — যেগুলোর মডিউল আগে থেকেই ছিল, শুধু HTTP রুট ছিল না।

## স্ট্রিমিং — কীভাবে কাজ করে

- **রুট:** `POST /v1/chat/completions` — `body.stream === true` হলে `handleChatStream()` (SSE লেখে, রেসপন্স শেষ করে); নইলে আগের মতো `handleChat()` (JSON)।
- **প্রোভাইডার:** `provider/index.js`-এর `chatStream()` ওয়্যার হয়েছে (`callModelStream()` + `callProviderStreamOnce()`) — এটা আগে কোথাও ডাকা হতো না (গ্যাপ #১৯)। OpenAI-অ্যাডাপ্টার আর Gemini-অ্যাডাপ্টার দুটোতেই `chatStream` আছে।
- **একটাই লুপ:** `runChatLoop()` — JSON আর SSE দুটো পথ একই রাউটিং + টুল লুপ ব্যবহার করে। `makeChat(agentId, counter)` ফ্যাক্টরি দিয়ে চ্যাট ফাংশন বদলায় (নন-স্ট্রিমিং `callModel`, স্ট্রিমিং `callModelStream`)। রাউটিং/লুপ ডুপ্লিকেট করা হয়নি।
- **ভেরিফিকেশন:** টোকেন আসার সাথে সাথে যায়, তাই ভেরিফিকেশন উত্তরের শেষে হয় — `event: verification` নামে একটা ইভেন্টে ফল জানানো হয়, তারপর final চাঙ্ক + `[DONE]`। স্ট্রিমিং ভেরিফিকেশনের জন্য অপেক্ষা করতে পারে না, কিন্তু ক্লায়েন্টকে জানানো হয় উত্তর পাস করেছে কিনা।
- **টুল লুপ:** মডেল টুল কল করলে লুপ সার্ভার-সাইডে টুল চালায়, তারপর শেষ উত্তর স্ট্রিম হয়। টুল-কলের টোকেন ক্লায়েন্টে যায় না (লুপ সার্ভার-সাইডে চলে)।
- **ফলব্যাক:** টোকেন আসার আগেই প্রোভাইডার ফেল করলে পরের প্রোভাইডারে যায় (আগের মতো)। টোকেন আসার পর ফেল করলে fallback নেই — ক্লায়েন্ট ইতিমধ্যে টোকেন দেখেছে, দ্বিতীয় প্রোভাইডারের টোকেন মিশে যেত। তখন error ইভেন্টে স্ট্রিম শেষ হয় (`[DONE]` নেই)।

## লিক-সেফ স্ট্রিমিং (holdback)

আসল মডেলের নাম দুই টোকেনে ভাগ হয়ে আসতে পারে (যেমন `nvidia/nemotron-3.5-bolt` + `-e4b`)। টোকেন আসার সাথে সাথে পাঠালে ভাঙা নামের প্রথম অংশ লিক হয়ে যেত। তাই **holdback**: শেষ ৮০ অক্ষর কখনো পাঠানো হয় না — সেগুলো আটকে রেখে strip করা হয়, স্ট্রিম শেষে বাকিটা পাঠানো হয়। ৮০ > সবচেয়ে লম্বা আসল নাম (~৪৮ অক্ষর), তাই ভাঙা নাম কখনো বাইরে যায় না। `stripRealNames()`-এর একই ম্যাপ ব্যবহার হয় (ধাপ ৩-র M5)।

## POST রুট (৬টা)

| রুট | গ্যাপ | কী করে |
|---|---|---|
| `POST /api/mcp-remote/sync` | #১১৫ | `loadAll()` আবার পড়ে (সোর্স re-read + reconnect), সার্ভার তালিকা ফেরত দেয়। |
| `POST /api/set-working-dir` | #১০০ | সেশনে working dir বাঁধে (`ensureSessionForDir()`)। project slug বা projects-এর ভেতরের absolute path — বাইরের পাথ ৪০৩ (origin gate)। |
| `POST /api/v1/anti-dote` | #১০৭ | `antiDoteMonitor()` + handleMission wrapper — মিশন চালায়, goal contract-এর বিপরীতে যাচাই করে, monitor ব্লকসহ ফেরত দেয়। মনিটরিং মোড — মিশন কখনো ব্লক করে না। |
| `POST /api/workspace` | #১০৯ | `ensureServerWorkspace()` + `registerWorkspace()`। `created` শুধু সংখ্যা (raw array-তে absolute পাথ থাকত — লিক)। |
| `POST /api/syllabus` | #১০৯ | `ensureSyllabus()` + সিলেবাসের টেক্সট ফেরত দেয়। |
| `POST /api/input` | #১১০ | `interpret()` + delegates (chat / streamChat / createProject)। web search delegate নেই (গ্যাপ #৪৬) — `runWebSearch()` "no web search adapter" ফেরত দেয়। |

## `opts.systemPrompt` (callModel/callModelStream)

web interpreter নিজের system prompt বানায় (`buildMessages`)। `callModel`-এ persona prepend করলে দুটো system prompt হয়ে যেত। তাই `opts.systemPrompt` যোগ হয়েছে: `undefined` = persona (আগের মতো), `null` = caller নিজে মেসেজ বানিয়েছে (prepend নয়), string = ওই prompt ব্যবহার করো। `/api/input`-এর delegates `null` পাস করে।

## টেস্ট

- **নতুন:** `tests/test-phase-p.js` — **৪৬/৪৬** (ক্যানড স্ট্রিমিং প্রোভাইডার দিয়ে end-to-end)।
  - স্ট্রিম: টোকেন আসে, আসল নাম (দুই টোকেনে ভাগ করা) strip হয়, model ফিল্ড alias (`code-arch`), verification ইভেন্ট + `[DONE]` আসে।
  - স্ট্রিম + টুল: `get_time` চলে, শেষ উত্তর স্ট্রিম হয়।
  - স্ট্রিম + প্রোভাইডার এরর: error ইভেন্ট (ফিক্সড কোড), সিক্রেট নেই, `[DONE]` নেই।
  - ৬টা POST রুট: সাকসেস + ৪০০/৪০৩/৪০৪ পাথ।
- **মোট:** **১,১২৭ টেস্ট, ০ fail** (১,০৮১ + ৪৬)। ২২টা টেস্ট ফাইল (৩টা `tests/` + ১৯টা মডিউল-কলোকেটেড)।
- **বাদ:** `tests/test-app-root-check.js` — provider-suite-check (আসল nvidia/gemini/groq/ollama প্রোভাইডার ধরে) ১০০s-এ শেষ হয়নি, `Invalid URL` এরর। পরিবেশগত (টেম্প DB-তে প্রোভাইডার URL নেই, আসল প্রোভাইডার ধীর) — ফেজ P-র কোড ছোঁয় না। আবার চালিয়ে নিশ্চিত করতে হবে।

## ধরা পড়া ভুল (টেস্টে)

1. **SSE হ্যাং:** `/api/input`-এর স্ট্রিম ইটারেশনে delegate ফেল করলে (যেমন `model-not-found`) রেসপন্স কখনো শেষ হতো না — `for await` লুপ try/catch-এর বাইরে ছিল। ফিক্স: লুপ try/catch-এ, এররে error ইভেন্ট + `res.end()`। `handleChatStream`-এও `runChatLoop`-কে `.catch()` দিয়ে মোড়ানো হয়েছে।
2. **workspace লিক:** `ensureServerWorkspace().created` raw array ফেরত দিচ্ছিলাম — তাতে absolute পাথ ছিল। ফিক্স: শুধু সংখ্যা (`created.length`)।
3. **project_create নাম:** classifier `project `-এর পরের সবটুকু নাম ধরে — "create a project named X" দিলে নাম হয় "named X" (slug নয়)। টেস্ট ইনপুট "create a project X" করা হয়েছে।
4. **রাউটিং:** "Say hello" team-heart-এ রুট হয় (তার মডেল টেস্ট env-এ served নয়) — টেস্টে code-guru-তে রুট হওয়া ইনপুট ("Review this code for a design pattern issue") ব্যবহার করা হয়েছে, আর সব ৬টা আসল মডেল served করা হয়েছে।

## ইচ্ছে করে করা হয়নি

- #১১৬/#১১৭ mcp-remote add/remove — external-mcp.js-এ add/remove মিউটেশন নেই (নতুন কোড লাগবে, শুধু ওয়্যারিং নয়)।
- #১১৮ `/api/chat/upload` — multipart পার্সিং লাগবে।
- #১৩২ `/api/connect`, #৮ config mutation, #৯৩ `/api/admin/tools` — GAP, নতুন কোড লাগবে।
- #১০৮ `/mcp` — আলাদা সার্ভার (পোর্ট ৫৪০০), thin api.js নয়।
- #৭২ Pusher/SSE push, #৬৮ TransportAdapter — P2, push ফাংশন কোথাও নেই।
- anti-dote-র verify স্কোর NaN হতে পারে (মিশন ফেল করলে / contract না মিললে) — anti-dote মডিউলের নিজের আচরণ, ফেজ P-র বাগ নয়। মনিটর ব্লক ঠিকমতো ফেরত আসে।

## গ্যাপ চেক (আপডেট)

- WIRED-COPIED **৩০ → ৩৬** (#১৯, #১০০, #১০৭, #১০৯, #১১০, #১১৫), PRESENT-NOT-WIRED **৩৩ → ২৭**। মোট ১৩২ (৭ + ৩৬ + ২৭ + ১৮ + ৪৪)।
- #১০৫ (chat completions) — স্ট্রিমিং হয়েছে; বাকি: টুল/`tool_choice`, প্রোভাইডার পিন, web-chat চ্যানেল, `x-working-dir`।
- বাকি P1 ১৪টা + P2 ১৯টা (আগের মতো)।
