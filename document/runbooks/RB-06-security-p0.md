# RB-06 — সিকিউরিটি P0

সমস্যা এক লাইনে: ভেতরে ভালো, বাইরে খোলা। ইন্টারনেটে খুলবে না।

## ভালো দিক
- `lib/admin-auth.js` constant-time তুলনা করে।
- production-এ `ADMIN_ALLOW_UNAUTHENTICATED` উপেক্ষা করে।
- `MISSION_ALLOW_PRIVILEGED=false` ডিফল্ট।

## প্রমাণ — খোলা জায়গা
- README: Tools are unauthenticated by design — শুধু Origin check।
- `api.js:14763-14780`: `/v1/chat/completions`-এ auth না থাকলে anonymous হিসেবে চলতে দেওয়া হয়।
- WebSocket: `auth` ফ্রেম `auth_success` ফেরত দেয়, কিন্তু `chat`/`question` কেস `wsAuthenticated` যাচাই করে না।
- gRPC: `transport/grpc.js` — h2c cleartext, কোনো auth নেই।
- `.env.example:44`: `SERVER_TYPE=development` ডিফল্ট।
- `provider/validator.js`: `BOUNDARY_VALIDATE=0` দিলে validation বন্ধ।

## মূল কারণ
শুরুতে “নিজের মেশিনের” প্রজেক্ট — সুবিধার জন্য auth ঢিলা। পরে public hostname, Cloudflare, Caddy যোগ হয়েছে, সীমা মুছে গেছে।

## ঠিক করার ধাপ — আগে এটা
1. WebSocket `chat`/`question`-এর আগে auth বাধ্যতামূলক করো।
2. `/v1`-তে anonymous বন্ধ করো, যখন সার্ভার public edge-এ।
3. `.env.example`-এ `SERVER_TYPE=production` ডিফল্ট করো।
4. `shutdown()`-এ https/gRPC/h2c বন্ধ করে তারপর exit করো।

## ফাংশন টেস্ট
- auth ছাড়া chat ডাকলে 401 আসে কিনা
- ভুল auth দিলে chat চলে কিনা — চললে FAIL
- public মোডে anonymous `/v1` ডাকলে বন্ধ হয় কিনা

## UX টেস্ট
- ব্যবহারকারী ভুল করে সার্ভার খুলে দিলে সতর্কবার্তা পায় কিনা
- সেটআপে production বেছে নেওয়া সহজ কিনা, নাকি development-ই থেকে যায়
