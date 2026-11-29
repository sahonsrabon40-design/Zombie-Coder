# ধাপ ১৩ — আচরণের ডুপ্লিকেট: নাম আলাদা, কাজ এক

পদ্ধতি: GitHub read-only, `tools/scan-behavior-dups.py` — লাইন normalize করে (string → S, সংখ্যা → N) ৩ লাইনের ব্লক যেগুলো ৩+ বার আসে। ফাইল সেভ হয়নি, কোড চালানো হয়নি।

## ১ — সবচেয়ে বড় আচরণ-ডুপ্লিকেট: admin গার্ড ×১৮
```
if (!adminRouteAuthorized(req)) {
  jsonResponse(res, 401/403, { error: "..." });
  return;
}
```
- ১৮ বার একদম একই ব্লক (লাইন ১৩১৩৪, ১৩৬৩৬, ১৩৬৮৩, …), আরো ১০ বার url/method চেক সহ।
- এক করতে হবে: `requireAdmin(req, res)` — এক লাইনে গার্ড, ভেতরে ৪০১ + return।
- এক জায়গায় বদলালে ১৮ জায়গায় বদলাবে — এখন এক জায়গায় ভুল করলে ১৭ জায়গায় ঠিক থাকে।

## ২ — বারবার আসা লাইন
- `log("…", "…", {` — ১৮৮ বার (log নিজেই helper, কিন্তু from/to, method/url/status/elapsed-এর ব্লক ৮ বার করে — একটা `requestLog` helper দরকার)
- `jsonResponse(res, N, {` — ৯২ বার, error সহ ৪৮ বার — `jsonError(res, code, msg)` একটা helper
- `} catch (e) {` — ১১৭ বার, `} catch (_) {` — ৩০ বার, **খালি `catch {}` — ৪৩ বার** — নীরবে গিলে ফেলা error, কোনো log নেই। এটা বাগ লুকায় — প্রতিটা খালি catch-এ কারণ লিখতে হবে।
- `if (url === "…" && method === "…") {` — ৫৯ বার — রাউট টেবিল এক জায়গায় আনা যায় কিনা দেখতে হবে
- `return { status: N, payload: {` — ১১ বার; `model, messages, temperature,` — ১০ বার (provider কল প্যারামিটার — একটা `chatParams` builder)
- `res.writeHead(N, {` — ৯ বার, `Connection: "…"` সহ — একটা `sseHeaders(res)` helper
- `String(… || "")` — ৬৬ বার, `Array.isArray(` — ৫১ বার, `.slice(0, …)` — ১০৬ বার — ছোট normalize helper-এর জায়গা

## ৩ — সংখ্যা
- try ২২৪, catch ২২৩ — প্রায় প্রতিটা try-তে catch আছে, ভালো। কিন্তু ৪৩টা খালি।
- JSON.parse ৬১, JSON.stringify ৮৭ — parse-এর চারপাশে try আছে কিনা আলাদা করে দেখতে হবে (UNVERIFIED)
- fs.readFileSync ২৮, fs.readdirSync ৮ — walk-এর সাথে মিলিয়ে দেখো (ধাপ ৯)

## ফাংশন + UX টেস্ট (করতে হবে)
- গার্ড এক করলে: admin রাউটে টোকেন ছাড়া ঢোকা যায় কিনা, টোকেন থাকলে ঢোকা যায় কিনা — ১৮টা রাউটেই
- খালি catch-এ log যোগ করলে: ব্যবহারকারী আগের মতোই উত্তর পায় কিনা, শুধু ভুলটা এখন দেখা যায় কিনা
