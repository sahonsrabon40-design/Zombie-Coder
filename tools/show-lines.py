#!/usr/bin/env python3
"""show-lines.py — ফাইলের নির্দিষ্ট লাইন রেঞ্জ দেখায়।

ব্যবহার: github ... get_file_contents ... | python3 show-lines.py START END
stdin-এ get_file_contents-এর JSON। ফাইল সেভ হয় না, কোড চালানো হয় না।
"""
import json
import sys

start = int(sys.argv[1])
end = int(sys.argv[2])
data = json.load(sys.stdin)
text = ""
for item in data["result"]["content"]:
    if item.get("type") == "resource":
        text = item["resource"]["text"]
        break

if not text:
    print("no text found")
    sys.exit(2)

lines = text.splitlines()
for i in range(start - 1, min(end, len(lines))):
    print(f"{i + 1}: {lines[i]}")
