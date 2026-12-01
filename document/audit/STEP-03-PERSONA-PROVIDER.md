# ধাপ ৩ — এজেন্টের persona + প্রোভাইডার binding

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd)

## ১ — persona কোথা থেকে আসে
- `agent/`-এ ৯টা persona + `index.js`: bug-hunter, code-guru, customer-experience-specialist, doc-king, ecommerce-operations-analyst, perf-wizard, qa-tyrant, security-hero, team-heart।
- `agent/index.js` বলে: agent/*.js-ই SINGLE source of truth। অগ্রাধিকার: ১) SQLite DB (admin edit), ২) agent/*.js, ৩) `.zombiecoder/agents/*.md` override। `PERSONAS.md` আর পড়া হয় না।
- persona inline থাকে ফাইলে — বাইরের markdown হারিয়ে গেলেও এজেন্ট হারায় না।
- লোড করার পদ্ধতি: `vm.runInNewContext` দিয়ে ফাইল চালিয়ে exports নেয়, sandbox-এ `require: require` দেওয়া আছে — অর্থাৎ sandbox আসলে sandbox নয়, agent ফাইল অন্য মডিউল require করতে পারে।
- ফাইল ছাড়া persona থাকলে invalid — কিন্তু লোড fail করলে empty array ফেরত দেয়, কখনো throw করে না।

## ২ — মডেল: নাম আছে, provider নেই
- উদাহরণ `agent/security-hero.js`: id, name, role, expertise, priority 3, model `nvidia/nemotron-3.5-lightning-30b-a3b`, enabled 1, mission, decisionRule, corePersona, persona, tags — কিন্তু **`provider:` ফিল্ড নেই** (অডিটের কথা এখনো ঠিক)।
- কমেন্ট বলে “llama.cpp CPU (llama-uds): local security reasoning” — কিন্তু model nvidia/nemotron — কমেন্ট আর মডেল মেলে না।
- Model resolution (`resolveAgentModel`): DB model → agent file model → env AGENT_MODEL → null। null হলে hard stop — চুপচাপ অন্য provider-এ পাঠায় না। এটা ভালো।
- অমিল: `MODELS_DB` নামে একটা legacy sentinel আছে — পুরনো seed-এ মডেল নাম হিসেবে লেখা হতো, এখন কখনো মডেল নাম নয়।

## ৩ — প্রোভাইডার: ডিজাইন ভালো, ফাঁক একটা
- `provider/index.js`: adapter wire dialect দিয়ে চেনে — vendor নামে নয়। `openai` দিয়ে OpenAI, vLLM, custom_N সব চলে।
- Selection order: ১) explicit adapter/dialect, ২) provider id, ৩) wire type, ৪) OpenAI-compatible fallback।
- নিয়ম: hardcoded model নাম নেই, local/cloud পার্থক্য নেই, capability DB থেকে সরাসরি পড়ে (in-memory copy নয়), প্রতিটা adapter নিজের dialect বোঝে, api.js provider type-এ branch করে না।
- ফাঁক: capability lookup-এ DB না থাকলে deny করে, কিন্তু DB-তে row না থাকলে বা NULL থাকলে “unknown ⇒ allow” — অর্থাৎ অচেনা মডেলকে tools/media/stream সব দেওয়া হয়। এটা deny-র উল্টো।
- Provider ফাইল: capabilities, custom, defaults, gemini, groq, index, llamacpp, ollama, openai, opencode, schema-compile, schema.json, tools, transport, validator — ১৫টা।

## ৪ — ঠিক করার ধাপ
- প্রতিটা agent ফাইলে `provider:` লেখো — একটাই সত্য, DB-র সাথে মিলিয়ে।
- security-hero-র কমেন্ট আর মডেল — একটা ঠিক করো।
- capability “unknown ⇒ allow” বদলে “unknown ⇒ deny” করো, নাহলে অচেনা মডেল সব পেয়ে যাবে।
- `vm` sandbox-এ `require` দেওয়া — এটা সীমিত করো, নাহলে agent ফাইল যেকোনো মডিউল ডাকতে পারে।

## ফাংশন + UX টেস্ট (করতে হবে)
- প্রতিটা এজেন্ট: DB-তে model বদলালে রাউটিং বদলায় কিনা, model না থাকলে সৎভাবে “জানি না” বলে কিনা
- ব্যবহারকারী: ভুল মডেল নাম দিলে কী দেখে — চুপচাপ অন্য মডেলে চলে যায়, নাকি জানায়

## পরের ধাপ
ধাপ ৪ — মেমরি।
