# RB-02 — Provider binding অদৃশ্য

সমস্যা এক লাইনে: কোন এজেন্ট কোন provider-এ যাবে, কোড পড়ে বোঝা যায় না।

## প্রমাণ
- `agent/*.js`-এ কোনো `provider:` ফিল্ড নেই, শুধু `model:` আছে।
- Matrix বলে `security-hero` → `llama-uds` / `qwen3-1.7b-abliterated`, বাস্তবে এখন `nvidia/nemotron-3.5-lightning-30b-a3b`।
- `team-heart` এখন `minimaxai/minimax-m3.1-flash`, `doc-king` এখন `google/gemma-4-31b-it`। Matrix-এর একটা মডেলও বর্তমান ফাইলে নেই।
- OpenCode URL দ্বিমত: `provider/defaults.js`-এ `https://opencode.ai/zen/v1`, `.env.example:98`-এ `https://opencode.ai/inference/openai/v1`।
- Priority: Bridge ৯৯৯ সবার শেষে, যদিও মিশন লোকাল-ফার্স্ট।

## ভালো দিক
- `provider/index.js`, `defaults.js`, `capabilities.js`, `validator.js`, `lib/model-choice.js` যত্নে লেখা। `chooseUsableModel` কোনো provider-এর নাম জানে না।

## মূল কারণ
মডেল বদলানো হয়েছে, Matrix/README আপডেট হয়নি।

## ঠিক করার ধাপ
1. `agent/*.js`-এ `provider:` ফিরিয়ে আনো, অথবা Matrix থেকে provider কলাম মুছে দাও।
2. OpenCode URL এক করো।
3. Matrix-এর তারিখ আপডেট করো।

## ফাংশন টেস্ট
- প্রতিটা এজেন্টের জন্য provider + মডেল তালিকা বের করা যায় কিনা
- ভুল provider নাম দিলে স্পষ্ট error আসে কিনা

## UX টেস্ট
- ব্যবহারকারী “security-hero লোকালে চলছে” ভেবে ভুল করে কিনা
- ডক পড়ে যা ভাবে, বাস্তবে তা-ই হয় কিনা
