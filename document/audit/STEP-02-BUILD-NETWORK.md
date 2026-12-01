# ধাপ ২ — বিল্ড গভীরে, ৮০/৪৪৩, UDS/TCP

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি, ক্লোন করা হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd)

## ১ — বিল্ড: dist/ কীভাবে বানায়
- `scripts/build.js` (ধাপ ১-এ শুরু, এখানে বাকিটা): শুধু Node 24 built-in।
- কপি (কোড, reproducible): agent, lib, modules, provider, tools, normalizer, transport, "external mcp", "external tools", universal-adapter, public, skills, deploy, scripts, tests + api.js সহ ১২টা ফাইল।
- লিংক (অপারেটর state, কপি নয়): data, logs, cache, locks, .zombiecoder, .missionbarisal — symlink/junction, না পারলে cpSync fallback।
- লাইভ runtime থাকলে build refuse করে: `ps` স্ক্যান + `dist/.runtime.json` marker, zombie process বাদ।
- `start.js` নিজে কপি হয় না — ইচ্ছে করেই, stale dist দ্বিতীয় এন্ট্রি না হয়।
- env থেকে Caddyfile render করে, manifest.json + VERSION লেখে। বুটে manifest না থাকলে fail (ধাপ ১)।
- অমিল: ডিরেক্টরি নামে স্পেস — "external mcp", "external tools" — কিছু টুলিং-এ ভাঙতে পারে।

## ২ — পোর্টের একটাই সত্য: lib/env.js
- `lib/env.js` বলে “Defaults live here and nowhere else” — পোর্ট/হোস্ট সব env থেকে, ডিফল্ট এখানেই।
- ডিফল্ট:
  - CADDY_HTTP_PORT ৮০, CADDY_HTTPS_PORT ৪৪৩
  - BIND_HOST 127.0.0.1, PORT ৫০৫০, UDS_PORT ৫১৫০
  - UDS: `data/run/mcp.sock` (relative — প্রতিটা dist নিজের root-এর ভেতরে, দুই প্রজেক্ট /tmp পথ ভাগ করে না)
  - GRPC_PORT ৫০৫২, HTTPS_PORT ৫৪৪৪, FRONTEND_PORT ৮০৮১
  - ADAPTER_HTTP ৫৪০০, ADAPTER_HTTPS ৫৪৪৩, BRIDGE_PORT ১১৪৩৫, BRIDGE_INTERNAL ১১৪৩৭
  - DB: `data/models.db`
- সাইজ বাজেট এক টেবিলে: MAX_BODY ১০MB, ATTACHMENT ১০MB, MAX_HISTORY ১০, MAX_HISTORY_CHARS ৬০০০, SESSION_MAX ২MB, WEB_UI_MAX ৫১২KB, MAX_FRAME ৮MB, TOOL_RESULT_MAX ৬৪KB।
- `.env` পার্সার: BOM `\uFEFF` ছাড়ে, quote/escape বোঝে, `${VAR}` expansion করে, parent env (shell/systemd) ফাইলের চেয়ে জেতে।
- অমিল (ধাপ ১-এর উত্তর): PORT-এর সত্য ৫০৫০ — `start.sh`-এর `echo 3000` শুধু `.env`-এ PORT না থাকলে দেখানো ফলব্যাক, আসল ডিফল্ট নয়। `lib/env.js`-ই জেতে। তবে ব্যবহারকারীকে ৩০০০ দেখানো বিভ্রান্তিকর — এটা ঠিক করতে হবে।

## ৩ — ৮০/৪৪৩: Caddy কী করে
- `deploy/Caddyfile.template`: `http_port {$CADDY_HTTP_PORT}`, `https_port {$CADDY_HTTPS_PORT}`, `https://{$MAIN_HOST}`।
- `tls internal`: Caddy local CA, offline self-signed loopback। `TLS_MODE=acme` হলে rendered ফাইল ব্যবহার করে (automatic HTTPS)।
- Admin edge-এ ব্লক: `/admin*` আর `/api/admin*` — ৪০৪, API-তে কখনো forward হয় না।
- বাকিটা: `reverse_proxy 127.0.0.1:{$PORT}` — header_up Host, X-Real-IP, `flush_interval -1` (SSE streaming-এর জন্য)।
- অমিল: টেমপ্লেট দুইটা — `deploy/Caddyfile.template` (manual, env substitution) আর `deploy/templates/Caddyfile.template` (generated-এর সোর্স, `modules/edge-proxy.js` বানায়)। দুইটা একসাথে থাকলে একটা বদলালে আরেকটা পুরনো থেকে যায় — ডুপ্লিকেট।
- TLS কোথায় শেষ হয়: Caddy-তে, অ্যাপে নয়। অ্যাপ শোনে শুধু 127.0.0.1:5050-এ।

## ৪ — UDS: এক সকেট, দুই প্রোটোকল
- `transport/uds-gateway.js`: একটা Unix socket-এ MCP আর OpenAI — দুটোই।
- প্রথম বাইট দেখে প্রোটোকল ঠিক হয়: HTTP verb (GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS) হলে HTTP, নাহলে newline-delimited JSON-RPC। একবার ঠিক হলে ওই কানেকশন শুধু ওই পার্সারের।
- পথ: `UDS_1..UDS_N` নম্বর দেওয়া, সাথে legacy `UDS`, `UDS_PATH`, `UDS_PATHS` কমা-লিস্ট। ক্রমই fallback ঠিক করে — প্রথম usable পথ জেতে।
- stale socket: ৩০০ ms-এ connect করে দেখে — লাইভ থাকলে “already listening”, নাহলে unlink করে বাঁধে।
- UDS বনাম TCP — overhead: UDS-এ TCP 3-way handshake নেই, IP stack নেই, loopback প্যাকেট নেই, TLS-ও নেই (লোকাল সকেট)। তাই একই মেশিনে UDS-এ latency আর CPU কমবে — এটা যুক্তি, মাপা নয় (UNVERIFIED — মাপতে হবে)।
- TCP handshake ঠিক থাকে কিনা: TCP পথে Caddy → 127.0.0.1:5050 reverse_proxy, keep-alive/flush_interval -1 — SSE-র জন্য ঠিক, কিন্তু timeout/keep-alive সংখ্যা এই চেকে দেখা হয়নি (UNVERIFIED)।

## ৫ — transport/ — আর কী আছে
- `transport/grpc.js`, `transport/protobuf.js`, `transport/stdio-openai.js`, `transport/uds-gateway.js` — ৪টা ফাইল।
- gRPC h2c cleartext, auth নেই — অডিটের P0 এখানেই বসে (GRPC_PORT ৫০৫২)।

## UNVERIFIED — মাপা হয়নি
- UDS বনাম TCP: আসলে কত ms / কত CPU বাঁচে
- Caddyfile render করা ফাইলটা আসলে কী দাঁড়ায়, `caddy validate` পাস করে কিনা
- ৮০/৪৪৩-এ বাইরে থেকে কী খোলে, ভেতরে কী বন্ধ থাকে — লাইভে দেখতে হবে

## ধাপ ২-এর ফাংশন টেস্ট (করতে হবে)
- `npm run build` — manifest.json হয় কিনা, Caddyfile render হয় কিনা
- UDS-এ MCP আর OpenAI — দুটোই এক সকেটে চলে কিনা, ভুল প্রথম বাইটে কী হয়
- `caddy validate` — rendered ফাইল পাস করে কিনা

## ধাপ ২-এর UX টেস্ট (করতে হবে)
- বাইরে থেকে `https://MAIN_HOST` খুললে কী দেখে, ভুল হোস্টে কী দেখে

## পরের ধাপ
ধাপ ৩ — এজেন্টের persona: কোথা থেকে আসে, provider binding, মডেল নাম।
