# ধাপ ১১ — পোর্ট: env-এর পোর্টই একমাত্র পোর্ট

ভাইয়ার নিয়ম: পোর্ট env variable-এ থাকবে, আর কোথাও হার্ডকোড থাকবে না।

## ১ — সত্য একটাই: lib/env.js DEFAULTS
- PORT ৫০৫০, UDS ৫১৫০, GRPC ৫০৫২, HTTPS ৫৪৪৪, FRONTEND ৮০৮১, ADAPTER ৫৪০০/৫৪৪৩, BRIDGE ১১৪৩৫/১১৪৩৭, DB `data/models.db`
- সব env দিয়ে override করা যায়, `toPort` দিয়ে validate হয়।
- `.env.example` মেলে: PORT=৫০৫০, CADDY ৮০/৪৪৩, TLS_MODE=internal।
- api.js-এ live কোডে কোনো পোর্ট লিটারেল নেই — `:5050` ০ বার, `:3000` live কোডে ০ বার।

## ২ — লঙ্ঘন (ঠিক করতে হবে)
1. `start.sh`: ৩০০০ display fallback (ধাপ ২) — দেখানো পোর্ট আর আসল পোর্ট আলাদা। env থেকে নিতে হবে, না হলে দেখাবেই না।
2. api.js-এ `:3000` ৭ বার — **live কোডে নয়, কমেন্ট/উদাহরণে** (লাইন ৪৬১, ৪৭৩৮, ৪৭৭৪, ৪৮৩৭, ৯২৫২, ১২৮৭৯, ১৭১৩৬): curl উদাহরণ, টুল description, সিকিউরিটি কমেন্ট। ধাপ ৯-এ “হার্ডকোড আছে” বলা হয়েছিল — সংশোধন: live কোডে নেই, কিন্তু উদাহরণে ৩০০০ দেখে কেউ ৩০০০-এ চালাতে গিয়ে ভুল করবে। ডক-অসংগতি, তবু ঠিক করতে হবে।
3. `provider/defaults.js`: ollama `http://localhost:11434/v1` — পোর্ট লিটারেল, কিন্তু এটা built-in default, env দিয়ে বদলানো যায়। নিয়মের চোখে: default এক জায়গায় থাকা ঠিক, কিন্তু পোর্টটাও env থেকে আসা উচিত।

## ৩ — ঠিক আছে
- Caddy ৮০/৪৪৩ env থেকে (CADDY_HTTP_PORT/CADDY_HTTPS_PORT)
- Bridge পোর্ট env থেকে (BRIDGE_BASE বা BRIDGE_PORT)
- UDS socket পাথ env থেকে (UDS_1..N)

## ফাংশন + UX টেস্ট (করতে হবে)
- env-এ PORT বদলে দেখো — সার্ভার সেই পোর্টেই ওঠে কিনা, Caddy সেই পোর্টেই forward করে কিনা
- start.sh-এ ভুল পোর্ট দেখায় কিনা
