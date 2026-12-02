# ফেজ C — টুল ডিসপ্যাচার + কিওয়ার্ড টেবিল + স্যানিটাইজার শক্ত করা

## সোর্স (GitHub read-only, কোড চালানো হয়নি, ক্লোন নয়)

- কমিট: `04a586702368781c46767a14b49c995ca7c49d13` (zombiebd)
- পড়া: `tools/tool-sanitizer.js`, `tools/tools-manifest.js`, `provider/tools.js`,
  `lib/tool-budget.js`, `modules/surface-policy.js`, `api.js` (টেক্সট হিসেবে পড়া —
  `MCP_TOOLS` ৯০৯৯–৯৪৫১, `callModelWithTools` ৬৭৬৯–৬৯৪২, `executeMcpTool` ৯৮৩১+,
  `searchToolCatalog`/`lazyToolCatalog` ৫০২৮–৫১০১)

## পাওয়া গেছে — যা আগে জানা ছিল না

### ১. স্যানিটাইজারে ৮টা ফাঁক (`tools/tool-sanitizer.js`)

1. **allowlist না দিলে সব নাম চলে** — `allowset` null হলে `collectOne` কিছুই
   আটকায় না। `callModelWithTools` allowlist দেয়, কিন্তু ফাংশন নিজে fail-closed নয়।
2. **D5 bare JSON ফলব্যাক ইনজেকশনের দরজা** — লেখার ভেতরে যেকোনো
   `{"name": ..., "arguments": ...}` দেখলেই টুল কল বানায়। মডেলের উত্তরে (বা
   ব্যবহারকারীর লেখা উদ্ধৃতিতে) এমন JSON থাকলে চুপচাপ এক্সিকিউট হয়।
3. **string arguments চুপচাপ `{input: text}` বানায়** — ভুল আর্গুমেন্টকে অনুমান
   করে ঠিক করা, fail নয়।
4. **কল ক্যাপ শুধু D5-এ (৫টা)** — fenced/invoke/FL-এ সীমা নেই।
5. **id-তে `Date.now()`** — একই মিলিসেকেন্ডে দুই কল হলে id মিলে যেতে পারে।
6. **cleaned শুধু প্রথম dialect-এর মার্কার মোছে** — মিশ্র dialect-এ মার্কার থেকে যায়।
7. **আর্গুমেন্ট যাচাই নেই** — path traversal, টাইপ, required — কিছুই দেখে না।
8. **বাদ পড়া কলের হিসাব নেই** — কোনটা কেন বাদ গেল, লগে/ফেরতে কিছু থাকে না।

### ২. টুল ক্যাটালগের আসল সংখ্যা: ২৮, ২৬ নয়

- `MCP_TOOLS`-এ top-level এন্ট্রি **২৮টা** (নাম + required নিচে)। ধাপ ৬-এ লেখা
  “২৬ core” তাই ২ কম — হয় দুটো টুল পরে যোগ হয়েছে, নয়তো গোনার পদ্ধতি আলাদা।
  লাইভ `/api/tools/manifest`-এর `docs_match` (৩৬ দাবি) যাচাই হয়নি — live লাগবে।
- ২৮টা: read_file, write_file, set_working_dir, get_working_dir, tool_search,
  web_search, agent_mission, agent_single, get_memory, memory_recent,
  memory_search, read_ssot, append_syllabus, list_directory, open_browser,
  browse_cdp, call_agent, terminal, delete_file, rename_file, grep, glob,
  db_query, db_list_tables, exec, http_request, env_get, system_info।
- বর্ণনার মোট ৩,৪২১ বাইট (api.js-এর ৯৭টা `description:` লিটারেলের ৬,৫০৭ বাইট
  শুধু টুলের নয় — সব মিলিয়ে)।

### ৩. `WEB_CHAT_TOOLS`-এ দুটো টুল ক্যাটালগে নেই

- `modules/surface-policy.js`: `WEB_CHAT_TOOLS = ["web_search", "get_time", "calculate"]`।
- `get_time` আর `calculate` — `MCP_TOOLS`-এ নেই। ওয়েব-চ্যাট allowlist-এর দুই-তৃতীয়াংশ
  আসলে পাঠানোই যায় না (অথবা অন্য জায়গায় বানানো হয় — UNVERIFIED)।

### ৪. আগে থেকেই আছে যা, আর আমাদের ডিসপ্যাচার তার সাথে কেমন

- **Lazy discovery** (`lazyToolCatalog` + `expandToolsFromSearch`): মডেল প্রথমে
  শুধু `tool_search` + pinned টুল পায়, খুঁজে স্কিমা যোগ করে। এটা ক্যাটালগ ছোট
  রাখে, কিন্তু মডেলকে এখনো খুঁজতে হয় আর প্রতি রাউন্ডে নতুন স্কিমা আসে।
- **Tool budget** (`lib/tool-budget.js`): সর্বোচ্চ ২৪ টুল, intent স্কোরিং
  (নামে হিট ৫, বর্ণনায় ১, পুরো নাম মিললে +২০), ১২,০০০ বাইট ক্যাপ।
- **executeMcpTool**: fs containment (`outsideSession`, working dir-এ বাঁধা),
  mission-এ privileged গেট, admin on/off (`toolEnabled`) — এগুলো ঠিক আছে,
  ডিসপ্যাচার এগুলো বদলায় না, শুধু তার আগে বসে।
- **ডিসপ্যাচার ভিন্ন পথ**: মডেল একটাই টুল দেখে (`dispatch_tool`), নাম বেছে নেয়,
  সার্ভার যাচাই করে রাউট করে। খোঁজাখুঁজি আর স্কিমা-যোগের রাউন্ড লাগে না।
- **Capability গেটে এখনো ফাঁক**: `provider/tools.js`-এর `allowsTools` — row না
  থাকলে / `supports_tools` NULL হলে `return true` (unknown ⇒ allow)। ফেজ B
  ধাপ ১-এ `supportsCapability` fail-closed করা হয়েছে, কিন্তু এই গেটটা এখনো
  allow — দুই গেটের মত এখনো মেলে না (পাজল টুকরো ২৪)।

## নতুন মডিউল (`modules/tool-dispatcher/`)

### `tool-dispatcher.js`

- `createSession({tools, workingDir, surface, privilegedAllowed, disabled})` —
  সেশনের allowlist বানায়। web-chat হলে শুধু allowlist-এর টুল; privileged টুলে
  admin credential লাগে; admin-বন্ধ টুল বাদ।
- `buildDispatcherTool(session)` — মডেল যা দেখে: একটাই স্কিমা, নাম
  `dispatch_tool`, প্যারামিটার `{tool: enum, args: object}`। বর্ণনায় শুধু নামের
  তালিকা — টুলের বর্ণনা সার্ভারেই থাকে। টুল না থাকলে `null` (কিছু পাঠাবে না)।
- `dispatch(session, call)` — এক্সিকিউট করে না, যাচাই করা কল ফেরত দেয়।
  Fail-closed, কারণসহ: `unknown-tool`, `tool-disabled`, `privileged-denied`,
  `bad-args`, `missing-required`, `bad-type`, `path-escape`, `no-working-dir`,
  `denied-pattern:*`। id deterministic: `disp_1`, `disp_2`… (`Date.now()` নয়)।
- পাথ যাচাই: `path`/`directory`/`from`/`to` আর্গুমেন্ট working dir-এর ভেতরে
  থাকতে হবে (lexical resolve; symlink-এ বেরোনো UNVERIFIED — সীমা, নিচে দেখো)।
- শেল deny তালিকা (`terminal`/`exec`-এর `command`-এ): `rm -rf /`, `mkfs`,
  `dd ... of=/dev/`, ডিস্কে redirect, `| sh`, fork bomb। Denylist শুধু কাটে,
  কখনো অনুমতি দেয় না।
- `matchKeywords(text, table, defs)` — কিওয়ার্ড টেবিল auto-return: মডেল ডাকার
  আগেই ইউজারের লেখা মিলিয়ে টুল সাজেস্ট করে। সবচেয়ে লম্বা কিওয়ার্ড আগে;
  required আর্গুমেন্ট নেই + privileged নয় — এমন টুল `autoRunnable: true`
  (সরাসরি চালানো যায়); বাকিগুলো মডেলের জন্য pre-select (নাম ঠিক করা, আর্গুমেন্ট
  মডেল দেবে)।

### `keywords.json`

- ২৮ টুলের প্রতিটার ২–৫টা করে ইংরেজি কিওয়ার্ড (টুলের বর্ণনা থেকে)।
- **খোলা ফাঁক**: কিওয়ার্ড শুধু ইংরেজি। ভাইয়া বাংলায় লেখেন — বাংলা ইনপুটে
  টেবিল মিলবে না। বাংলা কিওয়ার্ড টেবিল আলাদা সিদ্ধান্ত/কাজ (ফেজ C-তে নয়)।

### `tool-sanitizer.js` (শক্ত সংস্করণ)

- allowlist **বাধ্যতামূলক** — না দিলে `{ok:false, reason:"allowlist-required"}`।
- D5 bare JSON **ডিফল্ট বন্ধ** — `allowBareJson: true` দিলে তবেই চলে।
- arguments অবশ্যই JSON object — string হলে `bad-args` (আগের `{input}` অনুমান নেই)।
- ক্যাপ ৫ সব dialect-এ।
- id deterministic (`san_1`, `san_2`…)।
- cleaned সব dialect-এর মার্কার মোছে।
- বাদ পড়া প্রতিটা ক্যান্ডিডেট `rejected[]`-এ কারণসহ।
- path-escape ক্যান্ডিডেট পেলে **পুরো extraction fail** (`ok:false`, কোনো কল নয়) —
  একটা শত্রুভাবাপন্ন মার্কার ভালো কলের সাথে চড়ে যেতে পারবে না।
- `formatHint` আগের মতোই (canonical `[[FL]]` মার্কার)।

### `catalog-measured.json`

- ২৮ টুলের নাম + আসল বর্ণনা (verbatim) + required — api.js থেকে মাপা।
  Param property স্কিমা এতে নেই, তাই বাইট হিসাব lower bound।

## মাপা ফল (টেস্ট)

`modules/tool-dispatcher/test-tool-dispatcher.js` — **৫২টা PASS, ০ fail**:

- সেশন: editor-এ ২৮, web-chat-এ শুধু `web_search`, privileged ছাড়া ১৬,
  disabled বাদ, খালি সেশনে `null`।
- dispatch: ঠিক কল + deterministic id; unknown/disabled/missing-required/
  bad-type/bad-args/path-escape (`../`, `/etc/passwd`)/no-working-dir/rm-`rf /`/
  pipe-to-shell — সব fail-closed, কারণসহ।
- কিওয়ার্ড: `read file` → read_file (needs args); `recent sessions` →
  memory_recent (auto-runnable); সাধারণ লেখায় মিল নেই; case-insensitive।
- স্যানিটাইজার: FL/fenced/invoke ঠিক; allowlist ছাড়া fail; অচেনা টুল
  `not-allowed`; string args `bad-args`; bare JSON ডিফল্টে বন্ধ, opt-in-এ চলে;
  ৭টা মার্কারে ৫টা কল + ২টা `over-cap`; path-escape-এ পুরোটা fail; মিশ্র
  dialect-এ সব মার্কার পরিষ্কার।
- **কনটেক্সট বাজেট**: dispatcher স্কিমা **১,০৫৯ বাইট**, পুরো ২৮-টুল ক্যাটালগ
  lower bound **৭,২৮১ বাইট** — প্রায় ১৪.৫%, পাঁচ ভাগের এক ভাগের নিচে।
  (আসল ক্যাটালগ param স্কিমাসহ আরো বড়, তাই আসল অনুপাত আরো ভালো।)

## UX টেস্ট (ব্যবহারকারী/মডেল কী দেখে)

- মডেল আগে ২৪টা স্কিমা (~৬,৫০০+ বাইট বর্ণনা) পেত; এখন ১টা স্কিমা (১,০৫৯ বাইট)
  পায় — ছোট মডেলের (১.৫B) কনটেক্সটে জায়গা বাঁচে, ভুল টুল বাছার সুযোগ কমে।
- ইউজার “recent sessions” লিখলে মডেল ডাকার আগেই `memory_recent` ঠিক হয় —
  এক রাউন্ড বাঁচে। আর্গুমেন্ট লাগলে মডেল শুধু আর্গুমেন্ট দেয়, টুল বাছে না।
- ভুল হলে মডেল/লগে কারণসহ ফেরে (`path-escape`, `missing-required`) — চুপচাপ
  কিছু হয় না, আবার অনুমান করে চালানোও হয় না।

## ভুল যা হয়েছে (লুকানো নয়)

1. **টেস্টের ভুল**: editor সেশন প্রথমে `privilegedAllowed` ছাড়া বানানোয় ২৮-এর
   বদলে ১৬টা টুল এসেছিল — টেস্ট fail করেছিল। ঠিক করা হয়েছে: editor + admin
   credential = ২৮। এটা মডিউলের নয়, টেস্টের ভুল — ডিজাইন (privileged-এ
   credential লাগে) ঠিকই কাজ করছিল।
2. **বাইটের দাবি প্রথমে ভুল ছিল**: fixture-এ ছোট বর্ণনা (“read_file tool”)
   বসানোয় ক্যাটালগ ৪,২৯৫ বাইট দেখাচ্ছিল, dispatcher তার পাঁচ ভাগের এক ভাগের
   নিচে আসেনি। আসল বর্ণনা (`catalog-measured.json`) বসিয়ে মাপা হয়েছে —
   ক্যাটালগ lower bound ৭,২৮১ বাইট, dispatcher ১,০৫৯। stand-in দিয়ে মাপা যায় না।
3. **চেকার আবার নিজেকে গুনেছে**: `check-hidden-chars.py` চালিয়ে suspects
   ২৪ → ৪৮ হয়েছিল। কারণ: কমিট করা `hidden-chars-report.md`-এ homoglyph
   টেবিলের কপি আছে, আর চেকার শুধু `--out`-এর ফাইলটাই বাদ দিত — পুরনো রিপোর্টটা
   স্ক্যান করত। ঠিক করা হয়েছে: নামে `hidden-chars-report.md` হলে স্ক্যান নয়।
   এখন আবার স্থির ২৪ — সবই স্ক্রিপ্টের নিজের টেবিল। আগের “চেকার ঠিক করা হয়েছে”
   দাবিটা অর্ধেক সত্যি ছিল — এটা ডকে লিখে রাখা হলো।

## মাইগ্রেশন তালিকা (zombiebd প্রজেক্ট রিপোতে, ভাইয়ার নিজের কাজ)

- `callModelWithTools`/`callModelStreamWithTools`-এ টুল পাঠানোর জায়গায়
  dispatcher বসাতে হবে: সেশনে একটাই `dispatch_tool` স্কিমা, `dispatch()`-এর
  ফেরত কল `executeMcpTool`-এ যাবে। `tool-budget` ক্যাপ আর lazy discovery তখন
  লাগবে না — এক মেকানিজমে তিনটে (budget ranking + catalog search + lazy)
  বদলাবে কি না, সেটা ফেজ D-র আগে ঠিক করতে হবে।
- `tool-sanitizer.js`-কে শক্ত সংস্করণ দিয়ে বদলাতে হবে: allowlist বাধ্যতামূলক,
  D5 ডিফল্ট বন্ধ, string args reject, ক্যাপ সব dialect-এ, `rejected[]` লগ করা।
- `provider/tools.js`-এর `allowsTools`-এ unknown ⇒ allow তুলে fail-closed করতে
  হবে (ফেজ B ধাপ ১-এর নিয়ম)।
- `WEB_CHAT_TOOLS`-এর `get_time`/`calculate` হয় `MCP_TOOLS`-এ যোগ করতে হবে,
  নয়তো allowlist থেকে সরাতে হবে — এখন দুই-তৃতীয়াংশ মরা নাম।
- `MCP_TOOLS` ২৮ বনাম ডকুমেন্টের ২৬ — সংখ্যা ঠিক করতে হবে, নয়তো
  `/api/tools/manifest`-এর `docs_match` মিথ্যা বলবে।
- কিওয়ার্ড টেবিলে বাংলা কিওয়ার্ড যোগ করা — ইউজার বাংলায় লেখেন।

## UNVERIFIED / সীমা

- লাইভ `tools/list` / `/api/tools/manifest` — লাইভ কল ছাড়া সংখ্যা যাচাই হয়নি।
- Param property স্কিমা মাপা হয়নি — ক্যাটালগ বাইট lower bound মাত্র।
- Symlink দিয়ে working dir থেকে বেরোনো — lexical চেক ধরে না; `realpath` যাচাই বাকি।
- `get_time`/`calculate` অন্য কোথাও বানানো হয় কি না — খোঁজা হয়নি।
- Keyword auto-run আসলে এক্সিকিউট করে না — dispatcher শুধু যাচাই করা কল ফেরত
  দেয়; এক্সিকিউশন `executeMcpTool`-এর কাজ, লাইভ গেটে যাচাই হবে।
