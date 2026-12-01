# RB-07 — স্ট্রিমিং fallback নেই, write_file যাচাই নেই

সমস্যা এক লাইনে: একই অনুরোধে দুই আচরণ, আর ভাঙা কোডেও “Written” বলে।

## প্রমাণ
- `api.js:15359`: `if (stream) break;` — স্ট্রিমিংয়ে প্রথম provider ব্যর্থ হলে বাকিদের চেষ্টা করা হয় না। non-streaming-এ fallback চলে।
- `api.js:10026` আশেপাশে: `write_file` লিখলেই `"Written X bytes to ..."` ফেরত দেয় — কম্পাইল হয় কিনা যাচাই করে না।
- `api.js:18967-19020` `shutdown()`: `tcpServer.close()` করে, তারপরই `process.exit(0)`। `httpsServer`, `grpcServer`, `h2cServer` বন্ধ করার কোড এই ফাংশনে নেই।
- anti-dote মন্তব্য: “P(success) = 1” — গাণিতিক দাবি, কোডে প্রমাণ নেই।

## মূল কারণ
প্রতিটা পথ আলাদা সময়ে আলাদা হাতে লেখা — একটাই নিয়ম নেই।

## ঠিক করার ধাপ
1. `if (stream) break;` তুলে non-streaming-এর মতো fallback চালাও।
2. `write_file`-এর পর `node --check` চালিয়ে তবে “Written” বলো।
3. shutdown-এ সব সার্ভার বন্ধ করে তারপর exit করো।

## ফাংশন টেস্ট
- প্রথম provider ৪২৯ দিলে স্ট্রিমিংয়ে দ্বিতীয় provider চলে কিনা
- ভাঙা JS লিখলে “Written” না বলে error আসে কিনা
- shutdown-এর পর stale socket থাকে কিনা

## UX টেস্ট
- ব্যবহারকারী ভাঙা কোড পেয়ে “done” ভেবে পরে ধরা খায় কিনা
- error বার্তা থেকে কী করতে হবে বোঝা যায় কিনা
