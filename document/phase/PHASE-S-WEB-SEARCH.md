# ফেজ S — Real Web Search

**তারিখ:** ২০২৬-১২-০৩
**কাজ:** P1 গ্যাপ #৪৬ (real web search)। এতদিন `POST /api/input`-এ সার্চ চাইলে interpreter সৎভাবে বলত "no web search adapter" — সার্চের পেছনে কোনো অ্যাডাপ্টার ছিল না। এখন আসল সার্চ আছে — DuckDuckGo HTML, কোনো API key ছাড়া।

## কী বানানো হয়েছে

**নতুন মডিউল** `modules/web-search/web-search.js` — `createWebSearch({fetch, baseUrl, timeoutMs, maxResults})`:

- **সার্চ** — `search(query)`: Node 24 global `fetch` দিয়ে `https://html.duckduckgo.com/html/?q=...` (zero-dependency, কোনো API key নেই, কোনো key স্টোরেজ নেই)। ফেরত দেয় `{results: [{title, url, snippet}], searchError: ""}`। সার্চ রিকোয়েস্টে শুধু query যায় — আমাদের key, মডেল নাম, সার্ভার পাথ কিছুই যায় না।
- **পার্স** — ফলাফল `result__a` লিংক + `result__snippet` অ্যাংকর থেকে নেওয়া হয় (অ্যাট্রিবিউটের ক্রমের উপর নির্ভর করে না — প্রতিটা `<a>` ট্যাগের class দেখে চেনা হয়)। লিংকটা DuckDuckGo-র রিডাইরেক্ট (`duckduckgo.com/l/?uddg=<encoded target>`) — আসল URL `uddg` প্যারামিটার decode করে বের করা হয়। title/snippet-এ HTML ট্যাগ strip + entity decode করা হয় (`&amp;` → `&`, `<b>` মুছে যায়)।
- **সীমা** — timeout ডিফল্ট ১০s (AbortController), cap ডিফল্ট ৫, সর্বোচ্চ ১০ (এর বেশি চাইলে ১০-এ আটকে যায়)।
- **সৎ এরর, ভুয়া ফলাফল নয়** — ফেল করলে `{results: [], searchError: "<কারণ>"}`: HTTP ২০০ নয় → `search engine returned HTTP <status>`; block/captcha পাতা → `search engine blocked the request`; ফলাফল নেই → `no results found`; পার্স করা যায় না → `could not parse search results`; timeout → `search timed out`; নেটওয়ার্ক এরর → `search request failed: ...`। খালি query → `empty query`। কোনো অবস্থাতেই বানানো ফলাফল ফেরত দেওয়া হয় না (পুরনো কোডে ফলাফল না পেলে "Search Result" নামে বানানো এন্ট্রি ফেরত দেওয়া হতো — সেটা এখানে নেই)।

## api.js-এ ওয়্যারিং

- বুট: `state.webSearch = createWebSearch({ baseUrl: process.env.WEB_SEARCH_URL || undefined })` ("db" ধাপে, context pack-এর পরে — বুট লগ: "models.db ready + usage tables ready + context pack ready + web search ready")। `WEB_SEARCH_URL` না থাকলে DuckDuckGo; টেস্টে ক্যানড সার্ভারের দিকে ঘোরানো যায়।
- `POST /api/input`-এ `webSearch` delegate: `state.webSearch.search(query)` ডাকে; `searchError` থাকলে `throw new Error(searchError)` করে, না থাকলে `results` array ফেরত দেয়। **এই throw-ই চুক্তি** — interpreter-এর `runWebSearch()` delegate-এর ফলাফল `normalizeResults()` দিয়ে নেয়, আর throw-এর message-কে `searchError` বানায় (পাজল টুকরো ৭৬ দেখুন: delegate `{results, searchError}` অবজেক্ট ফেরত দিলে normalizer শুধু `.results` নেয়, এরর হারিয়ে যায় — তাই এররের চ্যানেল throw, ফিল্ড নয়)। সার্চ ফেল করলেও চ্যাট চলে — reply আসে, `searchError` রেকর্ড থাকে।
- interpreter-এর চুক্তি বদলানো হয়নি — `modules/web/web-interpreter.js` ছোঁয়া হয়নি।

## টেস্ট

- নতুন `modules/web-search/test-web-search.js` — **১৮/১৮** (unit, ক্যানড লোকাল সার্চ সার্ভার — আসল ইন্টারনেট ছোঁয়া হয় না): পার্স + decode (uddg থেকে URL, entity/tag strip), cap (ডিফল্ট ৫, ১০, ৫০ → ১০-এ আটকে, ২), খালি query, HTTP ৫০০, block পাতা, no-results পাতা, timeout (১০০ms), connection refused, injected fetch।
- নতুন `tests/test-phase-s.js` — **২৫/২৫** (ক্যানড প্রোভাইডার + ক্যানড সার্চ সার্ভার দিয়ে end-to-end): `/api/input`-এ সার্চ query-তে আসল ফলাফল আসে (marker title + decode করা URL + webContext-এ ফলাফল); সার্চ ছাড়া chat আগের মতো চলে (কোনো সার্চ হয় না); ফেল করা সার্চে সৎ এরর (HTTP ৫০০) + ফলাফল খালি + চ্যাট তবু চলে + ভুয়া ফলাফল নেই; no-results-এ `no results found`; `/api/input` auth ছাড়া ৪০১; reply-তে আসল মডেল নাম নেই।
- মোট: **১,৩২৪ টেস্ট, ০ fail** (১,২৮১ + ১৮ + ২৫)। ২৯টা ফাইল (test-app-root-check ৪/৪ সহ, TEST_APP_ROOT_OK)।
- লাইভ বুট ok (health, servedModels ১, agents ৯; `/api/input` ৪০১ without auth; বুট লগে "web search ready")। হিডেন চর ৪৯ (বেসলাইন ৪৩ + ৬ — আগের ডকে উদ্ধৃত শব্দের Cyrillic, benign; ফেজ S-র ফাইলে ০)। কোডে বাংলা ০।

## গ্যাপ চেক

- #৪৬ → COVERED-NEW। COVERED-NEW ১৫ → ১৬, GAP ৩৫ → ৩৪।
- **একই সাথে পুরনো ভুল ঠিক করা হয়েছে:** ফেজ L/M/N-তে বানানো ১০টা ফিচার (#১৪/#১৫/#২১/#৭৭/#৭৮ ফেজ N, #২৩ ফেজ L, #১২০/#১২১/#১২২/#১২৩ ফেজ M) মূল টেবিলে এতদিন GAP লেখা ছিল — অথচ প্রগ্রেস টেবিলে সেগুলো বানানো হিসেবে লেখা ছিল। তাই পুরনো GAP ৩৫ সংখ্যাটা stale ছিল (আসল GAP তখনই ২৫ ছিল, ৩৫ নয়)। ফেজ S-তে এই ১০টা row ঠিক করা হয়েছে — COVERED-NEW ১৬ → ২৬, GAP ৩৪ → ২৪ (P0: ০, P1: ৫, P2: ১৯)। GAP LIST-ও ঠিক করা হয়েছে (মোট ৪৪ → ২৪; P0 এখন ০, P1 বাকি ৫টা: #৮, #৭১, #১১৬, #১১৭, #১৩২)।
- P0 এখন **০** — টুল লুপ (ফেজ L) আর অথ (ফেজ M) শেষ।

## ইচ্ছে করে করা হয়নি / বাকি

- আসল DuckDuckGo-র বিরুদ্ধে লাইভ সার্চ প্রমাণ বাকি — ক্যানড সার্ভার দিয়ে যাচাই হয়েছে; আসল endpoint-এ নেটওয়ার্ক/ব্লক আচরণ ভিন্ন হতে পারে (UNVERIFIED)।
- `/api/input` পথে context pack ইনজেক্ট এখনো হয় না (ফেজ R-র follow-up — interpreter নিজের system prompt বানায়)।
- #৯৪ `GET /api/admin/session-log` (P2), #১১৬/#১১৭ mcp-remote add/remove, #৮ config mutation, #৭১ WebSocket, #১৩২ connect। mission পথে MCP টুল on/off ফিল্টার এখনো বাকি (ফেজ Q-র follow-up)।
