# RB-04 — mission নামে এক এজেন্ট

সমস্যা এক লাইনে: `/api/mission` ডাকলে ৯ জন ভাববে, আসলে কাজ করে একজন।

## প্রমাণ
- `api.js`-এ `multiAgent` মাত্র ৩ জায়গায়: 16398, 16502, 18592 — তিনটিই সেট করছে, কোথাও পড়া হয় না।
- `handleMessage`-এর mission কেস শেষে `executeSingleAgent(...)` ডাকে।
- `competition` কেস বলে: `"Competition routing not yet implemented via unified handler"`।
- অথচ `api.js:3452`-এ UI দাবি করে mission mode-এ সব এজেন্ট parallel-এ debate করে।

## মূল কারণ
নাম আগে দেওয়া হয়েছে, ইঞ্জিন পরে লেখা হয়নি।

## ঠিক করার ধাপ
1. সত্যিটা লিখে দাও: mission = single-agent, আপাতত।
2. অথবা আসল multi-agent বানাও — তার আগে নাম বদলাবে না।

## ফাংশন টেস্ট
- mission ডাকলে কয়জন এজেন্ট চলে, লগে গোনো
- সময় আর খরচ এক এজেন্টের মতো কিনা

## UX টেস্ট
- ব্যবহারকারী ৯ জন আশা করে ভুল হিসাব করে কিনা
- UI-তে যা লেখা, বাস্তবে তা-ই হয় কিনা
