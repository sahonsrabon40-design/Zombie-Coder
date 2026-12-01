# ধাপ ১ — বাস্তব ফ্লো: সিস্টেম রান করার পরে কী কী রান হয়

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি, ক্লোন করা হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd, package.json v3.2.1)

## ০ — আগে: হিডেন চর গার্ড নিজের রিপোতেই আছে
- `scripts/zero-width-guard.js` আছে, `npm run check:zero-width` দিয়ে চলে।
- স্ক্যান করে: api.js, start.js, domain-config.js, local-llm-bridge.js, mcp-client.js, external-mcp.js, integrations.js, cdp-pipe.js, package.json, .env, .env.example, lib, modules, deploy, tests, scripts, public, transport, provider, agent, tmp, .zombie, .zombiecoder।
- ধরে: U+00AD, U+180E, U+200B-200F, U+202A-202E, U+2060-2064, U+2066-2069, U+FEFF, U+FFFD। ৫০টা হিটে থামে।
- ফাঁক: `.zombiecoder/` ডিফল্টে বাদ — কারণ Goal Contract-এ ব্যবহারকারীর raw input verbatim থাকে। `docs/`, `data/`, `logs/`, `cache/`, `locks/`, `.missionbarisal/` বাদ। homoglyph চেক নেই। অর্থাৎ গার্ড আছে, কিন্তু পুরো নয় — এটা আমার স্ক্রিপ্টের সাথে মিলিয়ে চালাতে হবে।
- আমার স্ক্রিপ্ট (`tools/check-hidden-chars.py`) homoglyph + control char ধরে, গার্ডের চেয়ে একটু বেশি দেখে।

## ১ — এন্ট্রি পয়েন্ট: শুধু root start.js
- `package.json`: `"start": "node start.js --start-all -s"`, `"build": "node start.js --build-only"`, `"health": "node start.js --health-only"`, `"test"` স্ক্রিপ্ট নেই।
- `start.js` (১,৭৮৭ লাইন, v3.2.1): দুটো কাজ — CONFIG ALL (config.json লেখে OS default dir-এ, Linux: `$HOME/.zombiecoder/`) আর START ALL (.env + config লোড করে api.js বুট করে)।
- root start.js-ই একমাত্র এন্ট্রি: dist/ থেকে চালালে exit 78 দিয়ে ফিরিয়ে দেয় — stale code চলবে না।
- `APP_ROOT = __dirname` — data/, logs/, DB, UDS socket checkout-এর ভেতরেই থাকে, cwd যেখান থেকেই চালাও না কেন।
- `lib/env.js` একমাত্র path resolver — start.js আর api.js দুজনেই একে ডাকে।

## ২ — বুটের ক্রম
1. `start.sh`: Node ≥ 24 চেক করে, Ollama ঐচ্ছিক চেক করে, `.env` না থাকলে `.env.example` থেকে কপি করে, তারপর `exec node start.js --start-all -s`।
   - অমিল: `start.sh` PORT দেখায় `.env` থেকে, না পেলে ৩০০০ — `lib/env.js` বলে ৫০৫০ (অডিটে পাওয়া)। কোনটা ঠিক, তা লাইভে দেখতে হবে।
2. `start.js`: `modules/data-prune.js` দিয়ে আগের রানের report মুছে (retention)।
3. `buildDist()`: প্রতিবার বুটের আগে `scripts/build.js` চালায়, manifest.json না থাকলে বুট fail করে।
4. `dist/.runtime.json`-এ PID লেখে, exit-এ মুছে ফেলে।
5. systemd: unit `zombiecoder-gateway.service`, `--user` systemctl, STATUS_INTERVAL ৬০,০০০ ms। বুটের আগে unit থামায়, যাতে Restart=always পোর্ট নিয়ে লড়াই না করে।
6. Health check: ৩০,০০০ ms timeout, ২,০০০ ms delay-এর পরে `/health`, `/api/v1/models`, `/api/v0/models`, `/api/agents`, `/identity`, `/api/domain`, `/api/mcp-clients` চেক করে।

## ৩ — বিল্ড: কীভাবে হয়
- `scripts/build.js`: শুধু Node 24 built-in দিয়ে dist/ বানায়।
- কপি করে (কোড): agent, lib, modules, provider, tools, normalizer, transport, "external mcp", "external tools", universal-adapter, public, skills, deploy, scripts, tests। ফাইল: api.js, cdp-pipe.js, domain-config.js, external-mcp.js, integrations.js, mcp-client.js, mcp-stdio-client.js, note-store.js, local-llm-bridge.js, identity.json, PERSONAS.md, README.md।
- লিংক করে (অপারেটর state, কপি নয়): data, logs, cache, locks, .zombiecoder, .missionbarisal — rebuild-এ DB/log মুছে না। symlink না পারলে cpSync fallback।
- লাইভ runtime থাকলে build refuse করে — `ps` স্ক্যান + `.runtime.json` marker, zombie process বাদ।
- env থেকে Caddyfile render করে, manifest.json + VERSION লেখে।
- অমিল: ডিরেক্টরি নামে স্পেস আছে — "external mcp", "external tools" — কিছু টুলিং-এ ভাঙতে পারে।
- `start.js` নিজে কপি হয় না — ইচ্ছে করেই, যাতে stale dist দ্বিতীয় এন্ট্রি না হয়।

## ৪ — যা এখনো যাচাই হয়নি (UNVERIFIED)
- লাইভে বুট করে health endpoint-গুলো আসলেই কী ফেরত দেয়
- PORT ৩০০০ না ৫০৫০ — কোনটা জেতে
- Caddyfile কীভাবে ৮০/৪৪৩ শোনে, TLS কোথায় শেষ হয়
- UDS socket কোথায়, TCP-র চেয়ে overhead কতটা কমে

## ধাপ ১-এর ফাংশন টেস্ট (করতে হবে, এখনো করিনি)
- `node scripts/zero-width-guard.js` — exit code ০ কিনা
- `npm run build` — manifest.json হয় কিনা, live runtime-এ refuse করে কিনা
- `npm run health` — ৭টা endpoint-ই healthy কিনা

## ধাপ ১-এর UX টেস্ট (করতে হবে)
- নতুন ব্যবহারকারী `./start.sh` চালালে প্রথমবার কী দেখে — .env-এ key না থাকলে কী হয়, কোথায় আটকায়

## পরের ধাপ
ধাপ ২ — বিল্ড গভীরে: manifest কী আছে, Caddyfile কীভাবে render হয়, ৮০/৪৪৩ আর UDS।
