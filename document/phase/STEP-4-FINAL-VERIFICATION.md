# ধাপ ৪ — ফাইনাল ভেরিফিকেশন (পুনর্গঠন শেষ)

**তারিখ:** ২০২৬-১২-০২
**কাজ:** পুনর্গঠনের (ধাপ ১–৩ + ফেজ P) শেষ যাচাই — ডিরেক্টরি, টেস্ট, লাইভ বুট, হিডেন চর, রিমোট সিঙ্ক। নতুন কোড নয়, যাচাই।

## ডিরেক্টরি (পরিষ্কার-পরিচ্ছন্নতার নিয়ম)

- রুটে ডকুমেন্ট শুধু `README.md` (আর কোনো `.md` নেই)।
- রুটে `.js` শুধু `api.js` + `start.js` (লঞ্চার), `start.sh` লঞ্চার স্ক্রিপ্ট।
- সব মডিউল kind-ফোল্ডারে (`lib/`, `modules/`, `provider/`, `external-mcp/`, `external-tools/`, `transport/`, `bridge/`, `normalizer/`, `agent/`, `skills/`, `tools/`, `scripts/`, `tests/`, `public/`, `deploy/`, `universal-adapter/` — `work/` নেই)।
- সব ডকুমেন্ট `document/`-এ (শুধু `skills/*.md` বাইরে — ওগুলো skill DATA, ডকুমেন্ট নয়)।
- `document/phase/`-এ ২৫টা ফাইল — PHASE-A..P (২৪টা) + STEP-3-LEAK-FIXES.md।
- `data/` আর `logs/` রানটাইম ডেটা (বুটে তৈরি হয়), সোর্স নয়।

## টেস্ট (সব পাস)

- **২৩টা টেস্ট ফাইল, সব পাস, ০ fail** — মোট ১,১২৭ নামকৃত টেস্ট।
- `tests/`-এর ৩টা (api-integration ৪৬/৪৬, leak-fixes ৩৫/৩৫, phase-p ৪৬/৪৬) + মডিউল-কলোকেটেড ১৯টা + `test-app-root-check.js` ৪/৪ (TEST_APP_ROOT_OK)।
- `test-app-root-check`: ৪টা স্যুটই চলেছে (provider-suite-check ৬০s, transport-suite ৩৭s, cwd-db-repair-check ৪৫s, provider-matrix-check ৫৩s), লাইভ mcp-config অপরিবর্তিত। ফেজ P-র রিপোর্টে এটা বাকি ছিল — এখন পাস করেছে, রিগ্রেশন নেই।
- নোট: ৪টা স্যুটের exit code ১ (লাল) — এটা gate-এর ডক অনুযায়ী স্বাভাবিক (আসল প্রোভাইডার/নেটওয়ার্ক-নির্ভর কারণে)। gate-এর মালিকানা শুধু: প্রতিটা স্যুট সত্যিই চলেছে + লাইভ কনফিগ বাইট-সমান আছে।

## লাইভ বুট

- PORT 5050, fresh temp DATA_DIR, `CUSTOM_PROVIDER_1_URL=https://gpu.zombiecoder.my.id/v1`, `CUSTOM_PROVIDER_1_MODELS=gemma4-coding-Q4_K_M`।
- `GET /health` → `{"ok":true,"version":"3.2.1","port":5050,"servedModels":1,"agents":9,"providers":{}}`।
- `GET /` → সার্ভার + এন্ডপয়েন্ট তালিকা।
- `POST /v1/chat/completions` (stream) auth ছাড়া → ৪০১ (Phase M auth ঠিক আছে)।
- পুরো মডেল উত্তর এখনো বাকি — `CUSTOM_PROVIDER_1_KEY` লাগবে (ভাইয়া নিজে `.env`-এ বসাবেন)।

## হিডেন চর + সিঙ্ক

- হিডেন চর: **৩৫** (বেসলাইন — চেকারের নিজের টেবিল ২৪ + binary .db + কপি-ডক ইমোজি + "индекс")। টেস্টের `.verify/` আর্টিফ্যাক্ট ৪১ করেছিল, মুছে ফেলা হয়েছে।
- রিমোট হেড: `679cbac8` (Phase P) — সিঙ্ক রেকর্ড ৪৭ এন্ট্রি, মিল আছে। এই ধাপে নতুন কোড নেই, তাই পুশ শুধু এই ডক + STATUS + README।

## পুনর্গঠনের সারাংশ (ধাপ ১–৪)

| ধাপ | কী | পুশ |
|---|---|---|
| ১ | ২৩টা PHASE-*.md → `document/phase/` (ফ্ল্যাট); ১৪টা খালি ফোল্ডার মোছা | `ae632a85` |
| ২ | `work/<module>/` → original kind-ফোল্ডার (`lib/foundation`, `lib/paths`, `provider/models`, `provider/provider-health`, `modules/*`, `tests/`); `work/` মোছা | `5e0db4d5` |
| ৩ | লিক ফিক্স — ১৭ ফাইন্ডিং (alias ছাড়া আসল নাম কখনো বাইরে যায় না) | `8c361988` |
| P | স্ট্রিমিং SSE + ৬টা POST রুট | `679cbac8` |
| ৪ | ফাইনাল ভেরিফিকেশন (এই ডক) | — |

## বাকি (পুনর্গঠনের বাইরে — পরের কাজ)

- P1 ১৪টা + P2 ১৯টা গ্যাপ (usage tracking, SSOT inject, web search, WebSocket, mcp-remote add/remove, upload, connect, config mutation, admin/tools…)।
- GitHub-এ পুরনো পাথ মুছা (push দিয়ে মোছা যায় না — ১ ফাইল = ১ approval) — ভাইয়ার সিদ্ধান্তের অপেক্ষায়।
- `start.js`/`start.sh` সরানো (direct `node api.js` নতুন এন্ট্রি) — ভাইয়ার সিদ্ধান্তের অপেক্ষায়।
- অ্যাডাপ্টার — মূল সিস্টেম কাজ করার পর (নিয়ম: অ্যাডাপ্টার মূল সার্ভার ছোঁয় না)।
- লাইভ মডেল উত্তর + `/v1/mission` লাইভ টেস্ট — `CUSTOM_PROVIDER_1_KEY` লাগবে।
