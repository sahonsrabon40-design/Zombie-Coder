# ধাপ ৫ — ডেটাবেস: টেবিল, কলাম, নরমালাইজেশন

পদ্ধতি: GitHub read-only দিয়ে টেক্সট পড়া, কোড চালানো হয়নি। `data/models.db` রিপোতে নেই — লাইভ DB দেখা হয়নি।
সোর্স কমিট: 04a586702368781c46767a14b49c995ca7c49d13 (zombiebd)

## ১ — DB কোথায়, কীভাবে
- `data/models.db`, SQLite `node:sqlite`, zero-dependency।
- `lib/env.js`: DB_SQLITE_PATH = `data/models.db` (relative)।
- `modules/project-memory.js`: WAL, synchronous NORMAL, busy_timeout 5000 — এক writer, অনেক reader।
- `lib/db-guard.js`: DB error classify করে, busy error আলাদা করে (start.js-এ import আছে)।

## ২ — টেবিল যা কোডে পাওয়া গেছে (project-memory)
- `project_memory`: id PK, project_dir, session_id, created_at, message_count, summary, key_points TEXT '[]', decisions TEXT '[]', files_changed TEXT '[]', tags TEXT '[]', prev_session, next_session, metadata TEXT '{}' — UNIQUE(project_dir, session_id), index (project_dir, created_at DESC)।
- `project_memory_state`: project_dir PK, data TEXT, updated_at।
- `project_memory_meta`: project_dir PK, legacy_imported_at, legacy_files।
- `models` টেবিল: provider, name, api_model, supports_tools, supports_media, supports_stream — provider/index.js-এ query আছে (`SELECT supports_* FROM models WHERE provider = ? AND (name = ? OR api_model = ?)`), কিন্তু CREATE TABLE এই চেকে পড়া হয়নি (UNVERIFIED — কোন ফাইলে schema আছে, তা খুঁজতে হবে)।

## ৩ — নরমালাইজেশন: কোথায় ভাঙে
- `project_memory`-তে key_points, decisions, files_changed, tags — এক cell-এ অনেক মান, JSON array হিসেবে। এটা ১NF ভাঙে — এক কলামে এক মানের নিয়ম।
- কেন এভাবে: SQLite-এ সহজ, এক row-এ এক session — ইচ্ছে করেই করা। কিন্তু খুঁজতে গেলে JSON parse করতে হয়, SQL দিয়ে “কোন session-এ এই ফাইল বদলেছে” জিজ্ঞেস করা যায় না।
- prev/next_session: লিংকড লিস্ট — মাঝের row মুছলে চেইন ভাঙে, foreign key নেই।
- `project_memory_state.data` — পুরো JSON এক cell-এ — আবার ১NF ভাঙে, কিন্তু state-এর জন্য ইচ্ছে করেই।
- সিদ্ধান্ত: নরমালাইজেশন “ভুল” নয়, trade-off — তবে এটা ডকুমেন্টে লেখা নেই। লিখতে হবে: কেন JSON, কখন ভাঙবে।
- `models` টেবিলে name আর api_model — দুইটা নাম এক row-এ — কোনটা সত্য, তা লেখা নেই (UNVERIFIED)।

## ৪ — migration
- `metadata` কলাম না থাকলে ALTER TABLE দিয়ে যোগ করে — পুরনো DB ভাঙে না।
- কিন্তু migration-এর তালিকা এক জায়গায় নেই — প্রতিটা module নিজের টেবিল নিজে বানায় (CREATE TABLE IF NOT EXISTS)। এক জায়গায় schema থাকলে ভালো হতো।

## ফাংশন + UX টেস্ট (করতে হবে)
- পুরনো DB খুললে migration চলে কিনা, WAL-এ দুই reader একসাথে চললে busy error আসে কিনা
- ব্যবহারকারী: DB corrupt হলে কী দেখে — “কিছু হয়নি” বলে, নাকি জানায়

## পরের ধাপ
ধাপ ৬ — টুল + সিলেবাস/SSOT।
