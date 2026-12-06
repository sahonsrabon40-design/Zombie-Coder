# Phase L — Tool Execution Loop (P0 gap #23) + Agent-Call Parsing (P2 gap #39)

**তারিখ:** ২০২৬-১২-০২
**ফাইল:** `modules/tool-loop/tool-loop.js`, `modules/tool-loop/test-tool-loop.js`
**টেস্ট:** ২৯/২৯ পাস

> নোট (ফেজ Z, ২০২৬-১২-০৬): শিরোনামে #৩৯ থাকলেও ফেজ L শুধু OpenAI `tool_calls` পার্সার (`parseAgentCall`) বানিয়েছিল — `[CALL:agent-id]` মার্কার পার্সার তখন বানানো হয়নি। মার্কার পার্সার ফেজ Z-তে `modules/agent-call/agent-call.js`-এ বানানো হয়েছে; #৩৯-র COVERED-NEW সেখানেই।

## যা ছিল না

thin `api.js`-এ টুল-কলিং লুপ শূন্য ছিল — ডিসপ্যাচার (tool-dispatcher) যাচাই করত কিন্তু
কেউ ডাকত না, `tool_calls` কেউ পড়ত না। টুল ছাড়া এজেন্ট শুধু কথা বলতে পারত,
কাজ করতে পারত না।

## যা বানানো হয়েছে

- `parseAgentCall(toolCall)` — OpenAI-আকৃতির একটা `tool_call` থেকে
  `{tool, args}` বের করে। দুটো আকৃতি বোঝে: dispatcher wrapper
  (`dispatch_tool`, arguments `{"tool": "<name>", "args": {...}}`) আর সরাসরি
  কল (যেকোনো অন্য নামই টুল)। wrapper নিজেকে আবার নামালে bad-call — কোনো
  recursion নেই। arguments অবজেক্ট বা JSON স্ট্রিং — দুটোই চলে; ভাঙা JSON
  → `bad-args`।
- `createToolLoop({chat, dispatch, execute, maxIterations})` — লুপ:
  chat → `tool_calls` → parse → dispatch (যাচাই) → execute → ফলাফল
  tool মেসেজ হিসেবে মডেলে ফেরত → chat … মডেল উত্তর দিলে শেষ।
  - খারাপ কল (unknown tool, bad args, privileged-denied, path-escape)
    error tool result হয়ে ফেরত যায় — এক্সিকিউশন হয় না, লুপও ভাঙে না।
  - execute-এর throw ধরা হয় — error result হয়, crash নয়।
  - প্রোভাইডার ফেল করলে লুপ থামে (রিট্রাই fallback-এর কাজ, provider-health)।
  - বাজেট: `maxIterations` (ডিফল্ট ৫) মডেল-রাউন্ড; ছাড়িয়ে গেলে
    `tool-loop-budget-exceeded`।
  - tools null/খালি হলে একটাই chat কল — আগের পথ হুবহু।
- `safeCalculate(expression)` — নিরাপদ গাণিতিক evaluator: সংখ্যা, `+ - * / ( )`,
  unary minus। কোনো eval নেই, কোনো identifier নেই। শূন্য দিয়ে ভাগ error।
- `createBuiltinExecutor()` — ডিফল্ট এক্সিকিউটর: শুধু side-effect-ছাড়া
  টুল — `get_time` (ISO সময়), `calculate`। privileged টুল (write_file,
  terminal, …) এখানে নেই — সেগুলোর জন্য admin credential + working dir
  লাগবে, সেটা পরের ধাপ।
- `BUILTIN_TOOLS` — সেশনের টুল-ক্যাটালগ (tool-dispatcher `createSession`-এর জন্য)।

## ওয়্যারিং (thin api.js `handleChat`)

- প্রতি চ্যাটে tool-dispatcher সেশন বানানো হয় (`BUILTIN_TOOLS`, surface `web-chat`)
  আর একটা `dispatch_tool` স্কিমা মডেলকে পাঠানো হয়। মডেল টুল না ডাকলে
  আগের মতোই একটাই কল — খরচ বাড়ে না। মডেল টুল ডাকলে লুপ চলে (সর্বোচ্চ
  ৫ রাউন্ড, মোট কল-বাজেট ৬)।
- লুপের chat seam `callModel` — ফলব্যাকসহ (provider-health)। রেসপন্সে
  `toolCalls` ফেরত যায়।

## জানা ফলো-আপ (সত্যভাবে)

- **Capability override:** provider `chat()` DB-র `supports_tools` দেখে
  টুল ফেলে দেয় — NULL (unknown) মানে deny। আমাদের মডেলগুলোর
  `supports_tools` এখনো NULL, তাই লুপ `capabilities: {tools: true}`
  স্পষ্টভাবে পাঠায়। যুক্তি: dispatcher টুল আমাদের নিজের নিয়ন্ত্রিত
  একটাই স্কিমা, আর লাইভ-গেট ত্রয়ী (২০২৬-১১-৩০) প্রমাণ করেছে served
  মডেল `tool_calls` ফেরত দেয়। প্রতি-মডেল capability প্রোব করে DB-তে
  লেখা (evidence থেকে) — এটা এখনো বাকি, ফলো-আপ।
- **লাইভ প্রমাণ বাকি:** টুল-লুপের লাইভ পথ (আসল মডেল `tool_calls`
  ফেরত দিয়ে `get_time` চালানো) এখনো চলেনি — প্রোভাইডার key
  (`CUSTOM_PROVIDER_1_KEY`) `.env`-এ নেই। ইউনিট টেস্ট (fake chat)
  লুপের লজিক কভার করে; লাইভ প্রমাণ key বসালে।
- Mission পথে এখনো টুল নেই — শুধু চ্যাট পথে লুপ ওয়্যার হয়েছে।
