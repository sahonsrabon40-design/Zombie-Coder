# Zombie-Coder — Runbook

এই রিপোতে একমাত্র জম্বি (Muse) কাজ করে। আর কেউ কাজ করে না।

সোর্স প্রজেক্ট: `azurebluezone/zombiebd` — Mission Barisal
অডিটের তারিখ: 2026-11-29
অডিটের ভিত্তি: README, `api.js`, `provider/`, `agent/`, `tests/`, `docs/` পড়ে, `wc -l` / `grep` / `node --check` দিয়ে যাচাই।

## ২ মিনিটে সারাংশ

- ইনটেন্ট বড় আর সৎ: zero-dependency Node.js 24 গেটওয়ে, provider-neutral।
- বাস্তবায়নে ৭টা বড় অসংগতি। সবচেয়ে জরুরি: সিকিউরিটি (P0) — ইন্টারনেটে খুলে দিলে যে কেউ shell চালাতে পারবে।
- নিজের localhost-এ শেখা আর পরীক্ষার জন্য ঠিক আছে। ইন্টারনেটে খুলে দিও না।
- লাইভ সার্ভার চালানো হয়নি, `.env` আর `data/models.db` এই কপিতে ছিল না। তাই টুল সংখ্যা ১০১/১৫৫ **UNVERIFIED**।

## কীভাবে ব্যবহার করবে

1. প্রথমে `RUNBOOK.md` পড়ো — P0 টেবিল আর অগ্রাধিকার।
2. একটা সমস্যা ঠিক করতে চাইলে তার `runbooks/RB-0X-*.md` ফাইলটা খোলো।
3. প্রতিটা ফাইলে আছে: প্রমাণ, মূল কারণ, ঠিক করার ধাপ, ফাংশন টেস্ট, UX টেস্ট।
4. ঠিক হয়েছে বলার আগে দুটো টেস্টই পাস করতে হবে — শুধু ফাংশন পাস করলেই হবে না।

## ফাইল

- `RUNBOOK.md` — সূচি, P0 এক নজরে, কীভাবে টেস্ট করবে
- `TEST-PLAN.md` — সুনির্দিষ্ট টেস্ট পরিকল্পনা: ফাংশন + UX
- `STATUS.md` — কী হয়েছে, কী বাকি
- `runbooks/RB-01-api-monolith.md` — api.js ১৯,০৫৩ লাইন
- `runbooks/RB-02-provider-binding.md` — এজেন্ট বাইন্ডিং অদৃশ্য
- `runbooks/RB-03-tool-count.md` — টুল সংখ্যা ৩৬ / ১০১ / ১৫৫
- `runbooks/RB-04-mission-multiagent.md` — mission নামে এক এজেন্ট
- `runbooks/RB-05-tests.md` — টেস্ট রানার নেই
- `runbooks/RB-06-security-p0.md` — সিকিউরিটি P0
- `runbooks/RB-07-streaming-writefile.md` — স্ট্রিমিং fallback নেই, write_file যাচাই নেই

## নিয়ম

- সত্য পক্ষপাত ছাড়া বলতে হবে। না জানলে UNVERIFIED লিখতে হবে।
- ভুল করা অপরাধ না, মিথ্যা বলা অন্যায়।
- কারো হক নষ্ট করা যাবে না। শুধু সৎ, বৈধ কাজে ব্যবহার।
