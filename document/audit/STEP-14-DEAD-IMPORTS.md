# ধাপ ১৪ — মরা import: require করা হয়েছে, ব্যবহার হয়নি

পদ্ধতি: GitHub read-only, `tools/scan-dead-imports.py` — require-এর নাম পুরো api.js-এ কতবার আছে গোনা। ১ বার মানে শুধু require লাইনেই আছে। ফাইল সেভ হয়নি, কোড চালানো হয়নি।

## ১ — মরা সন্দেহ: ৪টা
- `estimateTokens` ← ./modules/system-prompt.js (১ বার)
- `expandEnv` ← ./lib/expand-env.js (১ বার)
- `getAgentById` ← ./agent (১ বার)
- `listAgentIds` ← ./agent (১ বার)

**সাবধান:** এগুলো “সন্দেহ”, নিশ্চিত মরা নয়। হাতে যাচাই দরকার — dynamic ব্যবহার (`agent['getAgentById']`, re-export) থাকলে গোনায় ধরা পড়বে না। যাচাই করে তারপর মুছতে হবে, আগেই নয়।

## ২ — হালকা ব্যবহার: ১৬টা (২-৩ বার)
adminApi, antiDoteModule, ch, classifyInput, contextModule, http2, missionPrivilege, netModule, osMod, providerCapabilities, sessionRegistry, surfacePolicy, toolRegister, verifyModule, watchdogModule, workspaceAdapter।
- এগুলো মরা নয় — require + ১-২ বার ব্যবহার। কিন্তু দেখার বিষয়: sessionRegistry-র মতো জিনিস ২ বার ব্যবহার হলে setup-টা কোথায়? একবার ডেকে আর ব্যবহার না করলে সেটাও সন্দেহ।

## ৩ — যা ঠিক আছে
- bare require (side-effect only) ০টা — সব require-ই নাম ধরে আনা।
- `persona` ৪৯ বার, `loadAgentFiles` ৫ বার, `resolveAgentModel` ৪ বার — agent মডিউল সত্যিই ব্যবহার হয়।
- ৫০টা single binding + ২৯টা destructured — মোট ৭৯টা নাম, মরা সন্দেহ ৪টা।

## ফাংশন + UX টেস্ট (করতে হবে)
- একটা import মুছলে: সার্ভার বুট হয় কিনা, ওই ফিচার (এজেন্ট তালিকা, টোকেন গোনা, env expand) আগের মতো কাজ করে কিনা
- ব্যবহারকারী: কিছু ভাঙলে সেটা এই মুছার কারণে কিনা — একটা করে মুছে পরীক্ষা করো
