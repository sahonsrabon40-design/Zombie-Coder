# ধাপ ১৫ — MCP রিটার্ন শেপ + DB অ্যাক্সেস: এক helper, এক জায়গা

পদ্ধতি: GitHub read-only, `tools/scan-shapes.py` — শেপ আর কল সাইট গোনা। ফাইল সেভ হয়নি, কোড চালানো হয়নি।

## ১ — MCP রিটার্ন: ৬৯ বার একই শেপ
- `return { content: [{ type: "text", text: … }] }` — ৬৯ বার, `content: [{ type: "text"` — ৪৮ বার।
- এক করতে হবে: `textResult(text)` আর `errorResult(text)` — দুটো helper।
- **`isError: true` মাত্র ২ বার** — ভুল হলে বেশিরভাগ জায়গায় সাধারণ text ফেরত যায়, error ফ্ল্যাগ যায় না। MCP ক্লায়েন্ট ভুলটাকে সফল উত্তর ভাববে — UX-এর দিক থেকে এটা ভুল। error হলে isError দিতে হবে।

## ২ — DB: api.js-এ ৮৩ বার সরাসরি prepare
- `node:sqlite` require ৩ বার, `.prepare(` ৯৫ বার, `MODELS_DB.prepare(` **৮৩ বার**।
- মানে: DB কোয়েরি api.js-এর ভেতরে ৮৩ জায়গায় ছড়ানো — মডিউলে নয়। একটা DB accessor (যেমন `db.models.…`, `db.agents.…`) বানালে ৮৩ জায়গার SQL এক জায়গায় আসবে, ভুল কমবে।
- এটা পাজল নোটের টুকরো ৬ — এখন যাচাই হয়েছে।

## ৩ — auth কল সাইট
- adminRouteAuthorized ২২ বার (ধাপ ১৩-এর গার্ড), adminAuthorized ৭ বার, mcpAuthFromHeaders ২ বার, mcpAdminTokenOk ৩ বার, adminSession.verify ১ বার, constantTimeEqual ২ বার, missionPrivilege ২ বার।
- গার্ড এক করলে (ধাপ ১৩) এই ২২টা এক লাইনে আসবে।

## ৪ — stream
- transport.stream ২১ বার, cross_verify ৭ বার — stream ইভেন্টের নামগুলো এক জায়গায় (enum/constant) রাখা যায় কিনা দেখতে হবে।

## ফাংশন + UX টেস্ট (করতে হবে)
- textResult/errorResult বদলে: MCP ক্লায়েন্ট আগের মতো উত্তর পায় কিনা, ভুল হলে এখন isError দেখে কিনা
- DB accessor বদলে: মডেল/এজেন্ট তালিকা, মেমরি, সিলেবাস আগের মতো আসে কিনা
