# ধাপ ৪ — মেমরি: কীভাবে তৈরি হয়

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd)

## ১ — মেমরি কোথায় থাকে
- আগে ছিল JSON ফাইল: `.zombiecoder/agents/sessions/ctx_*.json` + `memory.json` + `_index.json` — প্রতিটা mission দুইটা ফাইল বদলাতো, তৃতীয়টা বানাতো।
- এখন SQLite DB-তে, `modules/project-memory.js`:
  - `project_memory` — এক session-এ এক row (recent + search)
  - `project_memory_state` — memory.json-এর সমান (recent_context, counters)
  - `project_memory_meta` — legacy import একবার হয়েছে কিনা, তার চিহ্ন
- WAL চালু, `synchronous = NORMAL`, `busy_timeout = 5000` — এক writer, অনেক reader (admin page, check) একসাথে চলতে পারে।
- Legacy JSON একবার import হয়, তারপর আর লেখা হয় না। `data/mem-*.json` আর `.zombiecoder/memory/ses_*.jsonl` ছোঁয়া হয় না।

## ২ — টেবিল (ধাপ ৫-এর আগাম)
- `project_memory`: id, project_dir, session_id, created_at, message_count, summary, key_points, decisions, files_changed, tags, prev_session, next_session, metadata — UNIQUE(project_dir, session_id), index (project_dir, created_at DESC)।
- `project_memory_state`: project_dir PK, data, updated_at।
- `project_memory_meta`: project_dir PK, legacy_imported_at, legacy_files।
- পুরনো DB-তে `metadata` কলাম না থাকলে ALTER TABLE দিয়ে যোগ করে — migration আছে।
- `MAX_RECENT_CONTEXT = 20` — recent-এ ২০টা পর্যন্ত।
- অমিল: key_points / decisions / files_changed / tags — JSON text array এক row-এ — নরমালাইজড নয় (ধাপ ৫ দেখো)। prev/next_session লিংকড লিস্ট — মাঝেরটা মুছলে চেইন ভাঙে।

## ৩ — retention: সীমা আছে
- `modules/retention.js`: logs ১৪ দিন / ৫০ MB, backups ৭ দিন / ১০০ ফাইল।
- Active log কখনো মুছে না, আজকের daily log byte cap-এ মুছে না, `models.db` আর অচেনা ফাইল কখনো ছোঁয় না। dryRun আছে — মুছার আগে দেখা যায়।
- `start.js` বুটের সময় আর quality eval — দুজনেই একই module ডাকে, নিজের নিয়ম রাখে না।

## ৪ — সেশন মেমরি বনাম প্রজেক্ট মেমরি
- `lib/env.js`: MAX_HISTORY ১০ মেসেজ, MAX_HISTORY_CHARS ৬০০০ অক্ষর, SESSION_MAX_BYTES ২ MB (এক provider call-এ)।
- adapter-এর সাথে মিল: adapter-এ KEEP_RECENT ১০, প্রতিটা ৮০ অক্ষর — zombiebd-তে ১০ মেসেজ, মোট ৬০০০ অক্ষর — দুই রিপোতে দুই হিসাব।
- মেমরি ফাইল কে পড়তে পারে — permission এই চেকে দেখা হয়নি (UNVERIFIED)।

## ফাংশন + UX টেস্ট (করতে হবে)
- এক session archive করলে ৩টা টেবিলে ঠিকমতো লেখে কিনা, legacy import দুইবার হলে ডুপ্লিকেট হয় কিনা
- ব্যবহারকারী: পুরনো session খুঁজলে পায় কিনা, মেমরি হারিয়ে গেলে কী দেখে

## পরের ধাপ
ধাপ ৫ — DB টেবিল, কলাম, নরমালাইজেশন।
