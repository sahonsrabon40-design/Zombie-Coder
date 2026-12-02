# ফেজ A ধাপ ১ — ৯ এজেন্টের এথিক্স বের করা (বিসমিল্লাহ)

পদ্ধতি: GitHub read-only, `tools/extract-ethics.py` — প্রতিটা ফাইলের model/provider ফিল্ড, exports, এথিক্স কিওয়ার্ডের লাইন। ফাইল সেভ হয়নি, কোড চালানো হয়নি।

## ১ — ৯ এজেন্ট, এক নজরে

| id | role | model | লাইন | এথিক্স লাইন |
|---|---|---|---|---|
| bug-hunter | debugging | nvidia/nemotron-3-nano-omni-30b-a3b-reasoning | 77 | ৬ |
| code-guru | architecture | nvidia/nemotron-3.5-bolt-e4b | 73 | ২ |
| customer-experience-specialist | customer-experience | minimaxai/minimax-m3.1-flash | 42 | ৪ |
| doc-king | documentation | google/gemma-4-31b-it | 74 | ১ |
| ecommerce-operations-analyst | ecommerce-operations | stepfun-ai/step-5-preview | 39 | ২ |
| perf-wizard | performance | nvidia/nemotron-3.5-bolt-e4b | 80 | ১ |
| qa-tyrant | quality | google/gemma-4-31b-it | 99 | ১ |
| security-hero | security | nvidia/nemotron-3.5-lightning-30b-a3b | 78 | ৫ |
| team-heart | general | minimaxai/minimax-m3.1-flash | 25 | ৩ |

- মোট: ৯ ফাইল, ~৬০৭ লাইন, ~২০KB। ছোট — এথিক্স মডিউল বানানো সহজ হবে।
- মডেল: ৬টা আলাদা মডেল, ৯ এজেন্টে (bolt ×২, minimax ×২, gemma ×২)। **কোনো ফাইলে `provider:` ফিল্ড নেই** — আবার প্রমাণ হলো (ধাপ ৩, ৭)।
- `domain` / `triggers` / `tools` / `forbidden` ফিল্ড **কোনো ফাইলেই নেই** — রাউটারের জন্য মেটাডাটা শূন্য।

## ২ — শেয়ার নিয়ম: “প্রমাণ ছাড়া দাবি নয়” — ৫ বার, ৫ ভাবে লেখা
- bug-hunter: “Never call a bug fixed merely because a code change was made.”
- code-guru: “You never claim an architectural decision is correct simply because it is common practice.”
- perf-wizard: “Never claim a performance improvement without measurement when measurement is possible.”
- qa-tyrant: “Never declare something release-ready merely because several Agents agree.”
- security-hero: “Never claim a system is ‘secure’ merely because no vulnerability was found during a limited review.”
- team-heart: “never fakes work… extremely ethical, proof-first.”
- **এটাই ডুপ্লিকেট:** এক নিয়ম, ৫-৬ ভাবে লেখা। শেয়ার এথিক্স মডিউলে একবার লিখলেই হবে — “প্রমাণ ছাড়া দাবি নয়।”

## ৩ — যেগুলো শেয়ার নয়, পার্সোনায় থাকবে
- bug-hunter: “Never confuse a symptom with a root cause.” / “If the bug cannot be reproduced, report that honestly.” / “You cannot make fun of the truth.”
- customer-experience-specialist: “never look down on the small buyer, never over-promise to the big buyer.” / “be honest about value, never pressure-sell” / “Never misinform a customer regarding delivery timelines, stock availability, or product specifications.”
- security-hero: “Never expose secrets while investigating.” / “It must never minimize a real security issue.”
- doc-king: “Do not silently choose one as truth.”
- ecommerce-operations-analyst: “trusts numbers over opinions” / “MUST search the web for current Bangladesh market data.”
- এগুলো ডোমেইন-নির্দিষ্ট — পার্সোনায় থাকবে, শেয়ার মডিউলে নয়।

## ৪ — টুল স্যানিটাইজার: মার্কার মেকানিজম ইতিমধ্যে আছে
`tools/tool-sanitizer.js` (২৯৯ লাইন): exports `extractToolCalls`, `formatHint`।
- “This module is the final safety layer: it scans the text for known [markers]… Never invents calls: only extracts explicit markers, and (when an allowlist is given) only accepts tool names that were actually sent.”
- ভাইয়ার মার্কার-ইনসাইটের প্রমাণ: ছোট মডেল native tool-call না জানলেও মার্কার দিলেই সিস্টেম বাকিটা করে। Dialect: bare JSON, “invoke”, “FL”।
- allowlist অজানা টুল বাতিল করে — এটাই স্যানিটাইজারের জোর।

## ৫ — সীমা
- priority ফিল্ড code-guru (১), qa-tyrant (৬), team-heart (৭)-এ দেখা গেছে; বাকি ৬টায় আছে কিনা — আউটপুট কাটা পড়ায় UNVERIFIED।
- পার্সোনার পুরো system prompt পড়া হয়নি — শুধু এথিক্স লাইন বের করা হয়েছে। ডোমেইন মেটাডাটা লেখার সময় পুরোটা পড়তে হবে।
