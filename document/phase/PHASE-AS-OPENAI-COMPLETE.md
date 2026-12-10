# ফেজ AS — OpenAI-compatible completion surface + বাকি রুট

**তারিখ:** ২০২৬-১২-১১
**ভাইয়ার সিদ্ধান্ত** (২০২৬-১২-১১ ০০:০৯): চ্যাট completion-ই মূল কাজ — ONE completion gate, ONE chat। যা এখনো বাকি — পুরো OpenAI-compatible স্ট্রিমিং, নন-স্ট্রিমিং, টুল কলিং, মিডিয়া, অডিও — এই ফেজে শেষ করতে হবে; আর প্রতিটা ফাইল রুটও দরকার — সেই রুটগুলোও এই ফেজে। টার্গেট end-to-end: Caddy সামনে → সার্ভার চলে → প্রোভাইডার কানেকশন যোগ হয় → রেসপন্স OpenAI-compatible ফরম্যাটে normalize হয় → OpenAI-compatible ফরম্যাটের marker-এ টুল আসলেই চলে। (ব্রিজ নেই — ২০২৬-১২-১০-এ চিরতরে মোছা; Caddy সামনের প্রক্সি, গেটওয়ে সার্ভার।)

## §১ — শুরুর আগের অবস্থা (before-list, কোডে যাচাই করা)

`api.js` ৩,৭৯১ লাইন। যা কাজ করত: `POST /v1/chat/completions` নন-স্ট্রিমিং + SSE (`[DONE]`), একটাই dispatcher টুল, bounded multi-turn history (AQ D-14), alias-only `/v1/models` (provider-disable aware), `/v1/mission`। যা ছিল না / ভুল ছিল:

| # | ঘাটতি | ফাইল:লাইন (AS শুরুর আগে) |
|---|---|---|
| a | JSON চ্যাট উত্তরে `usage`/`created` নেই — শুধু id/object/model/choices/agentId/domain/verification/callsUsed/toolCalls/agentCalls | `api.js:1097–1142` `handleChat` |
| b | `temperature`/`top_p`/`max_tokens` পড়া হয় না — `callProviderOnce`/`callProviderStreamOnce` কখনো `chat()`/`chatStream()`-এ পাঠায় না; `provider/openai.js` `buildBody` `top_p` পাঠাত না (custom_1/groq/opencode পথ), `provider/ollama.js` native `/api/chat` পথে `top_p` পাঠাত না | `api.js:~660`, `~770`; `provider/openai.js` `buildBody`; `provider/ollama.js` `buildBody` |
| c | ক্লায়েন্টের `model` ফিল্ড পড়া হয় না — `validateChatInput` + `runChatLoop` কখনো `body.model` দেখে না; `resolveAgentModel` শুধু এজেন্টের মডেল + `ZC_MODEL` ব্যবহার করে | `api.js:951` `validateChatInput`, `api.js:606` `resolveAgentModel` |
| d | এরর আকৃতি OpenAI-এর নয় — `{error: "string"}` (agentId/callsUsed সহ), `{error:{message,type,param,code}}` নয় | `api.js:1097` `handleChat`, `api.js:1144` `handleChatStream` |
| e | টুল কল OpenAI আকৃতিতে নেই — প্রোভাইডারের `tool_calls` শুধু internal `toolCalls` `[{name, ok, result\|reason}]` হিসেবে top-level-এ; `choices[0].message`-এ `tool_calls` নেই; স্ট্রিমিং-এ tool_calls কখনো chunk-এ আসে না | `api.js:1097`, `api.js:1144` |
| f | মিডিয়া: `boundedHistory` (`api.js:932–951`) string content ছাড়া সব ফেলে — `image_url` array part প্রোভাইডারে পৌঁছায় না; `provider/index.js` `normalizeMessages` part পাঠায় শুধু `caps.media` হলে; কোনো মডেলের `supports_media=1` নেই (NULL = deny) | `api.js:932`, `provider/index.js:205` |
| g | অডিও: `/v1/audio/*` রুট নেই; কোনো অ্যাডাপ্টারে transcription/speech নেই | — (রুট নেই) |
| h | `/v1/completions` রুট নেই; `/v1/embeddings` রুট নেই, অ্যাডাপ্টার মেথড নেই | — (রুট নেই) |
| i | ক্লায়েন্টের system মেসেজ ফেলা হয় — গেটওয়ে নিজের system prompt বানায়; `caps.stream` গণনা হয় কিন্তু কোথাও enforce হয় না | `api.js:932` `boundedHistory(..., false)` |
| j | `POST /mcp` ৪০৪, অথচ `/api/config/mcp` `publicUrl + "/mcp"` বিজ্ঞাপন দেয়; `endpoints.ws` = `wss://127.0.0.1` (পোর্ট নেই) | `api.js:~2968` |
| k | `POST /api/chat/upload` নেই (গ্যাপ #১১৮) — `modules/chat-upload.js` সম্পূর্ণ কিন্তু unwired | `modules/chat-upload.js` |
| l | অ্যাডমিন প্যানেল #৯০/#৯১ — `lib/admin-panel.js` + `public/admin.html` আছে, serve হয় না; নিজের `x-admin-token` + `zc_panel` কুকি স্কিম (Phase M অথের সাথে সাংঘর্ষিক) | `lib/admin-panel.js` |

গ্যাপ সংখ্যা (AS শুরুর আগে): COVERED-NEW ৪৯, WIRED-COPIED ৩৭, PRESENT-NOT-WIRED ২৬, PARTIAL ১৮, GAP ০, DROPPED ২ (মোট ১৩২)।

## §২ — যা বানানো হয়েছে (প্রতিটা আইটেমের প্রমাণ)

### a. `usage` + `created` (JSON চ্যাট)
- `handleChat` এখন OpenAI আকৃতি দেয়: id, object `chat.completion`, `created` (unix সেকেন্ড), model (ক্লায়েন্টের alias, না চাইলে routed এজেন্টের alias), choices, **`usage`**।
- usage: প্রোভাইডার জানালে তার সংখ্যা; না জানালে সৎ fallback — `fallbackUsage()` (`api.js:1217`): prompt = পাঠানো মেসেজের `estimateMessages` অনুমান, completion = উত্তরের `estimateTokens`। অনুমানকে কখনো প্রোভাইডার সংখ্যা বলে চালানো হয় না (ডকে লেখা আছে)।
- স্ট্রিমিং: শেষে `choices: []` + `usage` চাঙ্ক, তারপর `[DONE]` (OpenAI `stream_options.include_usage` প্যাটার্ন)। প্রোভাইডার-স্তরে: `provider/openai.js` `chatStream` terminal frame-এর `usage` ধরে রাখে (আগে শুধু "payload seen" গুনত), `provider/index.js` `chatStreamImpl` তা ফেরত দেয়।
- প্রমাণ: `tests/test-phase-as.js` "a" — প্রোভাইডার usage ১/১/২ হুবহু; NO-USAGE ক্যানড উত্তরে fallback usage (prompt > ০, total = prompt + completion)। curl §২/§৩।

### b. Sampling — `temperature` / `top_p` / `max_tokens`
- নতুন SSOT key (`lib/env.js` DEFAULTS + `.env.example`): `CHAT_TEMPERATURE_MAX=2`, `CHAT_TOP_P_MAX=1`, `CHAT_MAX_TOKENS_MAX=8192`। সীমা কোডে literal নয় — `samplingBound()` পড়ে।
- `validateSampling()` (`api.js`): temperature ০..max, top_p (০..max], max_tokens ১..max পূর্ণসংখ্যা; সীমার বাইরে বা non-number → **৪০০, কখনো চুপচাপ clamp নয়**।
- পাসথ্রু: `callProviderOnce`/`callProviderStreamOnce` এখন sampling `chat()`/`chatStream()`-এ পাঠায়; `provider/index.js` দুই পথেই ফরওয়ার্ড করে (যাচাই করা); `provider/openai.js` `buildBody`-এ `top_p` যোগ (custom_1/groq/opencode পথে ছিল না); `provider/ollama.js` native `options`-এ `top_p` যোগ।
- প্রমাণ: AS টেস্ট "b" — ক্যানড সার্ভার দেখে temperature ০.৭/top_p ০.৯/max_tokens ১০০ হুবহু; ৫/০/০-তে ৪০০। curl §৭/§৯c-তে ক্যানড লগে একই প্রমাণ।

### c. ক্লায়েন্টের `model` ফিল্ড
- `resolveClientModel()` (`api.js:1103`): alias → persona scan (`aliasToReal()` — `modelAlias()`-এর উল্টো) → real নাম → served চেক। অজানা alias → **৪০৪ `model_not_found`**; আসল নাম পাঠালে সেটা alias নয় বলে ৪০৪ (fail-closed, leak-confirm নয়); চুপচাপ অন্য মডেলে যাওয়া হয় না।
- `resolveAgentModel(agentId, modelOverride)`: override থাকলে `envModel: null` — ক্লায়েন্টের মডেল served না হলে `ZC_MODEL` বাঁচায় না, সরাসরি fail।
- উত্তর `model`: ক্লায়েন্ট যা চেয়েছে সেই alias, না চাইলে routed এজেন্টের alias। আসল নাম কখনো বেরোয় না।
- প্রমাণ: AS টেস্ট "c" — `team-sync` ২০০ + model `team-sync`; `no-such-model` ৪০৪; আসল নাম `minimaxai/minimax-m3.1-flash` ৪০৪। curl §৫।

### d. OpenAI এরর আকৃতি
- `openaiErrorBody()` / `sendOpenaiError()` (`api.js`): `{error:{message,type,param,code}}` — validation → ৪০০ `invalid_request_error`; অজানা/আনসার্ভড মডেল → ৪০৪ `model_not_found`; প্রোভাইডার ব্যর্থতা → ৫০২ `server_error` (লুপের ব্যর্থতা ৫০৩ আগের মতোই); rate-limit → ৪২৯; audio/embeddings-unsupported → ৫০১ `not_implemented`; media → ৪০০ `media_not_supported`।
- `handleChat`/`handleChatStream` দুই পথেই একই আকৃতি; SSE মাঝপথের এরর `event: error`-এ OpenAI আকৃতি নিয়ে আসে, `[DONE]` ছাড়া।
- প্রমাণ: AS টেস্ট "d" + সব নেগেটিভ চেক; পুরনো টেস্টের ৩টা assertion এই আকৃতিতে আপডেট করা হয়েছে (AP/P/leak-fixes — §৬ দেখুন)।

### e. টুল কলিং — OpenAI আকৃতি, গেটওয়ে এক্সিকিউট করে
- `openaiToolCalls()` (`api.js:1227`): লুপের রেকর্ড থেকে — আসলে যে টুল চলেছে তার নাম (কখনো `dispatch_tool` wrapper নয়), parsed args, প্রোভাইডারের call id। নামহীন malformed রেকর্ড ফেলা হয় — নাম বানানো মিথ্যা হতো।
- `message.tool_calls` + `finish_reason: "stop"` — গেটওয়ে টুল server-side চালায়, তাই এগুলো executed কলের রেকর্ড, ক্লায়েন্টকে চালাতে বলা নয় (ডকে লেখা)।
- স্ট্রিমিং: terminal chunk-এর `delta.tool_calls`-এ আসে (chat shape শুধু); কখনো raw text টোকেন সেজে আসে না।
- টুল লুপ: `modules/tool-loop/tool-loop.js` `run()` এখন `usage` (রাউন্ড জুড়ে যোগ, সংখ্যা শুধু) + `promptEstimate` (শেষ রাউন্ডের অনুমান — history প্রতি রাউন্ডে আবার যায়, যোগ করলে তিনগুণ গোনা হতো) ফেরত দেয়; রেকর্ডে `args` + provider call `id` থাকে।
- **ঠিক করা বাগ (§৪-৩):** dispatcher টুল না দেওয়া পথে (tool_choice "none" বা সব builtin বন্ধ) প্রোভাইডারের `tool_calls` রিপোর্ট হতো — অথচ কোনো টুল চলেনি। এখন সেই পথে `toolCalls: null`।
- প্রমাণ: AS টেস্ট "e" — `get_time` tool_calls + final answer `FINAL-WITH-TOOL: <ISO time>` (টুল আসলেই চলেছে, দ্বিতীয় রাউন্ডে তার ফল কনটেক্সটে গেছে) + প্রোভাইডার ২ বার ডাকা হয়েছে; স্ট্রিমিং-এ `delta.tool_calls` চাঙ্ক + `[DONE]`। curl §৪।

### f. মিডিয়া (image input)
- `boundedHistory` এখন array content রাখে (string বা parts); char গোনা JSON দৈর্ঘ্যে। `lastUserInput` টেক্সট part জোড়া দেয়।
- মিডিয়া গেট: `runChatLoop` `mediaRequired` বের করে (কোনো মেসেজে `image_url`/`input_audio` আছে কিনা); `callModel`/`callModelStream` fallback candidate ফিল্টার করে — শুধু `supports_media=1` row-এর প্রোভাইডার; কেউ না থাকলে `{ok:false, reason:"media-not-supported"}` → **৪০০ `media_not_supported`** ("this model cannot receive image or audio input")। চুপচাপ strip নয়।
- **আসল অসংগতি ধরে ঠিক করা (§৪-১):** OpenAI dialect-এর `media` কখনো declare করা ছিল না (`provider/capabilities.js` DEFAULTS `media:false`, শুধু gemini `media:true`) — ফলে `capabilitiesFor` (`base.media && supports_media`) DB flag-কে শুধু veto করতে দিত, enable করতে দিত না। vision মডেল `supports_media=1` থাকলেও image পেত না। ফিক্স: `openai: {media:true}` dialect declaration — ফরম্যাট image_url বহন করে, মডেল পারে কিনা সেটা DB flag-এর কাজ (NULL = deny অপরিবর্তিত)।
- প্রমাণ: AS টেস্ট "f" — flag ছাড়া ৪০০ + image প্রোভাইডারে যায়নি; `supports_media=1` সেট করলে ২০০ + ক্যানড সার্ভার `image_url` part দেখেছে; flag তুলে নিলে আবার ৪০০ (নেগেটিভ কন্ট্রোল)। curl §৮/§৯। লাইভ vision UNVERIFIED — মডেল সার্ভার down (V41 মডেলের লাইভ প্রমাণ হয়নি)।

### g. অডিও — রুট আছে, fail-closed
- `POST /v1/audio/transcriptions` + `POST /v1/audio/speech` — `findAudioProvider()` (`api.js:1263`) provider config-এ `capabilities.audio === true` খোঁজে। আজ কেউ declare করে না, কোনো অ্যাডাপ্টারে transcription/speech নেই — তাই **৫০১ `not_implemented`** (OpenAI আকৃতি)। ক্যানড প্রোভাইডার দিয়ে অডিও ভান করা হয়নি — কখনো না।
- চালু করতে যা লাগবে (ডকে লেখা): অ্যাডাপ্টার মেথড + flag + আসল multipart/audio প্রক্সি — stub নয়।
- প্রমাণ: AS টেস্ট "g" — দুই রুটই ৫০১ `not_implemented`। curl §১০।

### h. `/v1/completions` + `/v1/embeddings`
- `/v1/completions`: legacy prompt completion = একই one-gate চ্যাট (prompt string বা string array → synthesized user message), উত্তর `text_completion` আকৃতিতে (text + finish_reason + usage); স্ট্রিমিং `handleChatStream(..., completionShape=true)` — `delta.text` চাঙ্ক, usage চাঙ্ক, `[DONE]`। টুল server-side চলে, legacy আকৃতিতে `tool_calls` ফিল্ড নেই বলে সেখানে দেখানো হয় না (ডকে লেখা)।
- `/v1/embeddings`: আসল implementation — `provider/openai.js` `embeddings()` (POST `{base}/embeddings`, প্রতিটা item-এ data array + numeric vector যাচাই, না হলে fail-closed) + `provider/index.js` `embeddings()` (অ্যাডাপ্টারে মেথড না থাকলে `embeddings-unsupported` → ৫০১)। উত্তর `{object:"list", data, model, usage}`; usage প্রোভাইডারের, না থাকলে `estimateTokens` fallback। `dimensions` থাকলে positive int হতে হবে।
- **ঠিক করা বাগ (§৪-২):** রুট প্রথমে `embeddings({model, apiModel, input})` ডাকত — provider/config ছাড়া; `resolveConfig(undefined)` খালি baseUrl দিয়ে "Invalid URL" ৫০২ দিত। এখন `providerId: row.provider` পাঠায়।
- প্রমাণ: AS টেস্ট "h" — completions JSON + SSE, embeddings-এ ক্যানড ভেক্টর `[0.1, 0.2, 0.3]` হুবহু + ক্যানড সার্ভারে পৌঁছেছে; input ছাড়া ৪০০, অজানা মডেল ৪০৪। curl §১১/§১২। লাইভ embeddings UNVERIFIED (কোনো capable প্রোভাইডার এই deployment-এ নেই)।

### i. System মেসেজ — সিদ্ধান্ত: ফেলা হয়, কারণসহ
- ক্লায়েন্টের system মেসেজ **ফেলাই থাকে** — গেটওয়ের system prompt (persona + identity + context pack) authoritative; ক্লায়েন্টের system মেসেজ ডোমেইন persona override করতে পারবে না। ক্লায়েন্টের `tool`-role মেসেজও ফেলা হয় — গেটওয়ে নিজে প্রতি কলে টুল চালায়, ক্লায়েন্টের tool রেজাল্ট replay হয় না।
- প্রমাণ: AS টেস্ট "i" — "You are a pirate" system মেসেজ প্রোভাইডারে যায়নি, গেটওয়ের নিজের system prompt গেছে; forged tool-role মেসেজও যায়নি।

### tool_choice
- `validateToolChoice()` (`api.js`): `"auto"` (ডিফল্ট), `"none"` (কোনো টুল দেওয়া হয় না), বা `{type:"function", function:{name}}` (একটি builtin)। অজানা নাম → ৪০০; নাম-করা টুল disabled হলে → ৪০০ `tool-disabled` (চুপচাপ auto-তে ফেরা নয়)।
- গেটওয়ে নিজে dispatcher দিয়ে টুল বাছে — `tool_choice` প্রোভাইডারে ফরওয়ার্ড হয় না (ডকে কারণ লেখা)।
- প্রমাণ: AS টেস্ট — "none"-এ প্রোভাইডারে tools ০ + কোনো tool_calls রিপোর্ট হয় না; named `get_time` চলে + রিপোর্ট হয়; অজানা নাম ৪০০; disabled নাম ৪০০।

## §৩ — রুট (এই ফেজে)

| রুট | অবস্থা |
|---|---|
| `POST /v1/completions` | নতুন — §২h |
| `POST /v1/embeddings` | নতুন — §২h |
| `POST /v1/audio/transcriptions`, `POST /v1/audio/speech` | নতুন — fail-closed ৫০১ (§২g) |
| `POST /mcp` | নতুন — গেটওয়ে-নেটিভ MCP-over-HTTP (Streamable HTTP, JSON form): `modules/mcp-protocol.js` negotiate + initialize + `bootstrapWorkspace` (roots থাকলে), `executeWsMcpTool` দিয়ে tools/call (WS MCP-এর একই নিরাপদ টুল — builtin + external MCP, admin-disabled refuse)। সেশন in-memory, ক্যাপ ১০০ (পুরনো evict), id `crypto.randomUUID()` — `sessionIdFor` নয় (deterministic, অনুমেয়)। methods: initialize, ping, tools/list, tools/call; notification → ২০২ খালি; অজানা method → -৩২৬০১; parse error → -৩২৭০০; invalid request → -৩২৬০০; batch array চলে; session ছাড়া কল → -৩২০০২। এতে `/api/config/mcp`-এর বিজ্ঞাপিত URL লাইভ হলো — ৪০৪ আর নেই |
| `GET /mcp` | ৪০৫ — SSE stream ফর্ম দেওয়া হয় না; POST + WebSocket `/ws` MCP কভার করে |
| `POST /api/chat/upload` | নতুন — multipart/form-data শুধু (নইলে ৪১৫); `modules/multipart.js` (নতুন, zero-dependency: binary-safe Buffer split, সর্বোচ্চ ১৬ part, `MultipartError`) + `modules/chat-upload.js` (`saveUpload`/`resolveAttachments`/`buildAttachmentParts`)। এক কলে এক ফাইল (`file` part); raw read `MAX_BODY_SIZE` + প্রতি ফাইল `ATTACHMENT_MAX_BYTES` বাউন্ড; স্টোর `<APP_ROOT>/.zombie/uploads/<sha256>.<ext>` + sidecar; একই বাইট একবারই স্টোর (dedup); উত্তর `{ok, id, sha256, name, mime, kind, bytes, ext, deduped}` — absolute পাথ কখনো নয়; চ্যাটে `body.attachments` (সর্বোচ্চ ৪) — অজানা id ৪০৪ `attachment_not_found`, silent drop নয় |
| `GET /` | নতুন এন্ডপয়েন্টগুলো তালিকায় যোগ |
| বুট লগ | নতুন রুটগুলো লাইনে যোগ |

## §৪ — এই ফেজে ধরা পড়া আসল বাগ (৩টা, সব ঠিক করা হয়েছে)

1. **OpenAI dialect `media` veto** (§২f): `provider/capabilities.js`-এ `openai` এন্ট্রি ছিল না — DB flag কখনো enable করতে পারত না। ফিক্স: `openai: {media:true}` — ফরম্যাট-স্তরের declaration; per-model গেট DB flag-ই থাকে।
2. **Embeddings-এ provider যায়নি** (§২h): রুট `embeddings()`-এ config/providerId পাঠাত না — `resolveConfig(undefined)` → খালি baseUrl → "Invalid URL" ৫০২। ফিক্স: `providerId: row.provider`।
3. **চালানো হয়নি এমন tool_calls রিপোর্ট** (§২e): dispatcher টুল না থাকা পথে প্রোভাইডারের tool_calls রিপোর্ট হতো। ফিক্স: সেই পথে `toolCalls: null`।

## §৫ — wire-or-doc পাস (গ্যাপ টেবিলের বাকি)

ফেজ AS শুরুর আগে `api.js`-এর grep সুইপ (`/tmp/as-sweep.py`) — কয়েকটা row stale ছিল (ফাংশন ওয়্যার আছে, row বলে PRESENT-NOT-WIRED): #২ (`GET /api/domain`), #৯ (main paths ধাপ), #১১ (`getIdentity`/`identityPromptBlock`), #৩০ (`ensureSyllabus`/`readSyllabus` — `recordLearning` এখনো কলার নেই), #৩৬ (`executeMission` — AQ D-19 থেকে), #৪১ (`antiDoteMonitor` ওয়্যার — goals/verify/planning নয়)। এই ফেজে যা বদলেছে:

- #২/#৯/#১১ → WIRED-COPIED; #৩০/#৪১/#৪২ → PARTIAL; #৩৬/#১০৮/#১১৮ → COVERED-NEW; #১০৫/#২৭/#৩১/#৫৯ নোট আপডেট (সংখ্যা একই)।
- **চূড়ান্ত গণনা (টেবিল থেকে আবার গুনে): COVERED-NEW ৫২, WIRED-COPIED ৪০, PRESENT-NOT-WIRED ১৭, PARTIAL ২১, GAP ০, DROPPED ২ (মোট ১৩২)।**
- বাকি ১৭ PRESENT-NOT-WIRED: #২৪/#২৬/#৪৩/#৫২/#৫৩/#৫৪/#৫৫/#৫৬/#৫৭/#৫৮/#৬৪/#৬৭/#৬৯/#৭০/#৭৩ + অ্যাডমিন প্যানেল #৯০/#৯১ — এই ফেজের সারফেসের বাইরে, সিদ্ধান্ত ছাড়া ছোঁয়া হয়নি।
- অ্যাডমিন প্যানেল #৯০/#৯১: এই ফেজে ওয়্যার হয়নি — সিদ্ধান্ত, নীরবতা নয়। প্যানেলের নিজের অথ স্কিম (`x-admin-token` + `zc_panel` কুকি) Phase M অথের সাথে সাংঘর্ষিক; আগে Phase M rework লাগবে।
- auto-SSOT #২৮: এই ফেজে বানানো হয়নি — আলাদা খোলা সিদ্ধান্ত (refresh endpoint নেই)।
- `caps.stream`: গণনা হয়, enforce হয় না — এই ফেজে বদলানো হয়নি; জানা গ্যাপ হিসেবে লেখা থাকল (streaming-এ `supports_stream=0` মডেলেও প্রোভাইডার স্ট্রিম চেষ্টা করে)।

## §৬ — পুরনো টেস্টে আপডেট (৮ ফাইল, দুর্বল করা হয়নি)

AS-এর আচরণ-বদল (client `model` এখন মানে বহন করে; `/v1` এরর এখন OpenAI আকৃতি) পুরনো ৮টা টেস্ট ফাইল ভেঙেছিল — মোট ৪৩টা assert। সবই পুরনো আচরণ pin করত, প্রপার্টি নয়:

- `tests/test-phase-ad.js`, `test-phase-ae.js`: `model: REAL_MODEL` (আসল নাম, "phase-ad-model"/"phase-ae-model") — এখন ৪০৪। ফিল্ড তুলে দেওয়া হয়েছে — `ZC_MODEL` দিয়ে রাউটিং হয়, টেস্টের বিষয় CORS/SSE, মডেল নয়।
- `tests/test-phase-ab.js`, `test-phase-y.js`, `test-phase-z.js`: `model: alias` — যেখানে alias ছিল এজেন্ট id-তে fallback (phase-মডেলের কোনো persona alias নেই) — এখন ৪০৪। ফিল্ড তুলে দেওয়া হয়েছে; `ZC_MODEL` দিয়ে রাউটিং হয়। Y-র helper-এর অপ্রয়োজনীয় `alias` প্যারামিটারও তোলা হয়েছে।
- `tests/test-phase-ap.js` (২টা): disabled/unknown agent assertion — স্ট্যাটাস একই (৫০৩/৪০০), শুধু `body.error` string থেকে OpenAI object (`error.message`) হয়েছে।
- `tests/test-phase-p.js` (১টা): SSE error event — `e.error` string থেকে OpenAI object (`error.message === "provider-failed"`, secret নেই)।
- `tests/test-leak-fixes.js` (M1, ১টা): `body.error` string থেকে `error.message === "provider-failed"`।
- প্রতিটা ফাইলের মোট assert সংখ্যা আগের মতোই (AB ২০, AD ৪০, AE ৩৭, AP ৮৪, P ৪৬, Y ৪৭, Z ৩১, leak-fixes ৩৫) — কোনো চেক তোলা হয়নি, শুধু আকৃতি আপডেট।

## §৭ — প্রমাণ (টেস্ট + বুট + curl)

- নতুন প্রুফ `tests/test-phase-as.js` **৭১/৭১** (PORT ৫০৭১ — ৫০৬১ নয়: Node fetch ৫০৬১-কে SIP bad-port বলে ব্লক করে; ক্যানড ৫১৮৫)। প্রতিটা আইটেমের নেগেটিভ কন্ট্রোল সহ: usage fallback, sampling ৪০০, অজানা/আসল মডেল ৪০৪, media ৪০০→২০০→৪০০, tool_choice ৪টি, system/tool মেসেজ drop, MCP ৯টি, upload ৫টি।
- ফুল স্যুট: **৩,৫৯১ assert, ০ fail** (runner counter ৩,৩৪৩ + ৫ provider/models static ১৪৩ + AR ১০৫; ৬৬ ফাইল OK)। আগের ৩,৫২০ থেকে +৭১ — ঠিক AS-এর ৭১। লগ: `~/workspace/your_files/phase-as-test-log.txt`।
- লাইভ বুট: start-all `tools/live-boot-check-startall.js` → **LIVE_BOOT_STARTALL_OK**; direct `node api.js` বুট → curl acceptance-এর সব রুট সার্ভ করেছে। লগ: `~/workspace/your_files/phase-as-boot-log.txt`।
- curl acceptance (লাইভ বুট করা গেটওয়ে, ক্যানড প্রোভাইডার, Caddy ছাড়া): নন-স্ট্রিমিং চ্যাট OpenAI আকৃতি (id/created/model/usage); SSE `[DONE]` + usage চাঙ্ক; টুল কলে `tool_calls` + final answer-এ টুলের ফল (`FINAL-WITH-TOOL: <ISO time>`); খারাপ মডেল ৪০৪ OpenAI আকৃতি; temperature ৫-এ ৪০০; sampling ০.৭/০.৯/১০০ ক্যানড লগে প্রমাণিত; image ৪০০ → `supports_media=1`-এ ২০০ + ক্যানড লগে `image_url` part; audio ৫০১; embeddings-এ ভেক্টর `[0.1, 0.2, 0.3]`; completions JSON + SSE; MCP initialize/tools/list/tools/call; upload + attachment-সহ চ্যাট। পুরো ট্রান্সক্রিপ্ট: `~/workspace/your_files/phase-as-curl-log.txt`।
- হিডেন চর: **৫১** (বেসলাইন; AS-এর ফাইলে ০)। কোডে বাংলা: **০** (AP-র ৩৬টা আগের D-28 লাইনে — আমার এডিটে ০)। `node --check` সব বদলানো ফাইলে OK। `api.js` ৩,৭৯১ → ৪,৫৮৫ লাইন।

## §৮ — fail-closed / UNVERIFIED (সৎ তালিকা)

- **অডিও:** রুট আছে, ৫০১ — কোনো অডিও-সক্ষম প্রোভাইডার নেই, কোনো অ্যাডাপ্টার নেই। ভান করা হয়নি।
- **লাইভ vision:** `supports_media=1` দিয়ে pass-through ক্যানড প্রোভাইডারে প্রমাণিত; V41 মডেলে লাইভ প্রমাণ হয়নি — মডেল সার্ভার down (Cloudflare 1033, শেষ চেক ২০২৬-১২-১০ ১৯:০৫)।
- **লাইভ embeddings/audio/completions:** ক্যানড প্রোভাইডারে প্রমাণিত; লাইভ মডেলে নয় — একই কারণে।
- **Caddy/TLS:** এই হোস্টে Caddy নেই — Caddy-র সামনে বসানো, TLS handshake UNVERIFIED।
- **লাইভ DuckDuckGo / এডিটর MCP / লাইভ মডেল উত্তর:** UNVERIFIED (এই ফেজের বাইরে, আগের মতোই)।
- **System মেসেজ ফেলা হয়** — ইচ্ছাকৃত (§২i), নীরবে নয়।
- **Legacy completions-এ tool_calls দেখানো হয় না** — legacy আকৃতিতে ফিল্ড নেই (§২h)।
- **`caps.stream` enforce হয় না** — জানা গ্যাপ (§৫)।
- **অ্যাডমিন প্যানেল #৯০/#৯১ ওয়্যার হয়নি** — Phase M rework লাগবে (§৫)।
- **auto-SSOT #২৮ বানানো হয়নি** — খোলা সিদ্ধান্ত (§৫)।
- **প্রোভাইডার পিন + `x-working-dir` হেডার** (#১০৫-এর বাকি) — এখনো খোলা।

## §৯ — বদলানো ফাইল (পুশ হয়নি — পুশ শুধু মেইন চ্যাটে, ভাইয়ার কথায়)

**কোড (runbook):** `api.js` (helpers, `runChatLoop`, `handleChat`/`handleChatStream`, ৫টা makeChat সাইট, ৭ রুট, GET / তালিকা, বুট লগ লাইন); `lib/env.js` (৩টা `CHAT_*_MAX` SSOT); `.env.example` (৩ লাইন); `provider/index.js` (chatStream usage + `embeddings()`); `provider/openai.js` (`top_p`, stream usage, `embeddings()`); `provider/ollama.js` (`top_p` native পথে); `provider/capabilities.js` (`openai: {media:true}` — §৪-১); `modules/tool-loop/tool-loop.js` (usage/promptEstimate/args+id); `modules/multipart.js` (**নতুন**); `tests/test-phase-as.js` (**নতুন**, ৭১/৭১)।
**টেস্ট আপডেট (§৬):** `tests/test-phase-ad.js`, `test-phase-ae.js`, `test-phase-ab.js`, `test-phase-y.js`, `test-phase-z.js`, `test-phase-p.js`, `test-phase-ap.js`, `tests/test-leak-fixes.js`।
**ডক:** `document/phase/PHASE-AS-OPENAI-COMPLETE.md` (এই ফাইল), `document/STATUS.md`, `document/INDEX.md`, `document/PUZZLE-NOTES.md` (টুকরো ১০৩), `document/FEATURE-GAP-CHECK.md` (গণনা ৫২/৪০/১৭/২১/০/২), `README.md` (রুট তালিকা, লাইন ~৯০)।
**লগ/অডিও:** `~/workspace/your_files/phase-as-test-log.txt`, `phase-as-boot-log.txt`, `phase-as-curl-log.txt`, `phase-as-audio.mp3` + `phase-as-audio-script.txt`।
**পুশের পথ:** `~/workspace/phase-as-push-paths.txt` (runbook) + `~/workspace/zombie-fresh-push-paths.txt` (fresh tree, পুনর্নির্মিত) — দুটোই NUL-আলাদা, একটাই trailing NUL, সব পাথ যাচাই করা। **পুশ করা হয়নি।**
