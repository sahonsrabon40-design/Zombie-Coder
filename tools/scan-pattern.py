#!/usr/bin/env python3
"""scan-pattern.py — ফাইলে regex প্যাটার্ন খুঁজে লাইন দেখায়।

ব্যবহার: github ... get_file_contents ... | python3 scan-pattern.py 'PATTERN'
stdin-এ get_file_contents-এর JSON। ফাইল সেভ হয় না, কোড চালানো হয় না।
"""
import json
import re
import sys

pat = sys.argv[1] if len(sys.argv) > 1 else ""
data = json.load(sys.stdin)
text = ""
for item in data["result"]["content"]:
    if item.get("type") == "resource":
        text = item["resource"]["text"]
        break

if not text:
    print("no text found")
    sys.exit(2)

rx = re.compile(pat)
hits = [(i + 1, l.strip()[:200]) for i, l in enumerate(text.splitlines()) if rx.search(l)]
print(f"pattern {pat!r}: {len(hits)} hits")
for n, l in hits[:20]:
    print(f"  {n}: {l}")
