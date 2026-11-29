#!/usr/bin/env python3
"""
find-duplicates.py — api.js-র ডুপ্লিকেট খোঁজা

নিয়ম:
- শুধু টেক্সট পড়ে। zombiebd-র কোনো JS কোড চালায় না, import করে না, exec করে না।
- ব্যবহার: python3 find-duplicates.py --root /path/to/zombiebd --out report.md
- আউটপুট: ডুপ্লিকেট ফাংশন, api.js বনাম modules/, orphan মডিউল।
- ফলাফল UNVERIFIED থাকবে, যতক্ষণ না ফাংশন টেস্ট + UX টেস্ট করে দেখা হয়।

ভাইয়ার নিয়ম: একবারে একটা ফিচার, ফাংশন + UX — দুটো টেস্টই লাগবে।
"""
import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

# function / async function / const x = ( / const x = function / method: function
PATTERNS = [
    re.compile(r"^\s*(?:async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(", re.M),
    re.compile(r"^\s*const\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?(?:function\s*)?\(", re.M),
    re.compile(r"^\s*const\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s+)?[A-Za-z_$][A-Za-z0-9_$]*\s*=>", re.M),
    re.compile(r"^\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^)]*\)\s*\{", re.M),
]

SKIP = {"if", "for", "while", "switch", "catch", "return", "function"}


def find_functions(text):
    names = {}
    for pat in PATTERNS:
        for m in pat.finditer(text):
            name = m.group(1)
            if name in SKIP:
                continue
            line = text[: m.start()].count("\n") + 1
            names.setdefault(name, []).append(line)
    return names


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True, help="zombiebd checkout-এর পাথ (শুধু পড়া হবে)")
    ap.add_argument("--out", default="duplicate-report.md")
    ap.add_argument("--json-out", default="duplicate-report.json")
    args = ap.parse_args()

    root = Path(args.root)
    if not root.is_dir():
        print(f"root নেই: {root}", file=sys.stderr)
        return 2

    # শুধু .js টেক্সট ফাইল পড়া — কোনো কোড চালানো নয়
    files = sorted(p for p in root.rglob("*.js") if ".git" not in p.parts)
    by_name = defaultdict(list)  # name -> [(file, line)]
    per_file = {}

    for f in files:
        try:
            text = f.read_text(encoding="utf-8", errors="strict")
        except Exception as e:
            print(f"পড়া যায়নি (বাদ): {f.relative_to(root)} — {e}", file=sys.stderr)
            continue
        funcs = find_functions(text)
        per_file[str(f.relative_to(root))] = sorted(funcs)
        for name, lines in funcs.items():
            for ln in lines:
                by_name[name].append((str(f.relative_to(root)), ln))

    duplicates = {n: v for n, v in sorted(by_name.items()) if len(v) > 1}
    api_path = "api.js"
    api_funcs = set(per_file.get(api_path, []))
    module_funcs = {}
    for fp, names in per_file.items():
        if fp.startswith("modules/") or fp.startswith("provider/") or fp.startswith("lib/"):
            for n in names:
                module_funcs.setdefault(n, []).append(fp)

    api_vs_module = sorted(n for n in api_funcs if n in module_funcs)

    # orphan module check: modules/*.js যা api.js / start.js-এ import হয় না (টেক্সট খোঁজা)
    try:
        api_text = (root / "api.js").read_text(encoding="utf-8")
        start_text = (root / "start.js").read_text(encoding="utf-8")
    except Exception:
        api_text, start_text = "", ""
    combined = api_text + "\n" + start_text
    orphans = []
    for fp in sorted(per_file):
        if fp.startswith("modules/"):
            stem = Path(fp).stem
            if stem not in combined and fp not in combined:
                orphans.append(fp)

    report = []
    report.append("# Duplicate report — টেক্সট বিশ্লেষণ, কোড চালানো হয়নি\n")
    report.append(f"- root: {root}\n- js ফাইল: {len(per_file)}\n- মোট ফাংশন নাম: {len(by_name)}\n")
    report.append(f"- ডুপ্লিকেট নাম: {len(duplicates)}\n- api.js-এ আছে + মডিউলেও আছে: {len(api_vs_module)}\n- orphan modules (api.js/start.js-এ নাম নেই): {len(orphans)}\n")
    report.append("\n## ডুপ্লিকেট (নাম একাধিক জায়গায়)\n")
    for name, locs in list(duplicates.items())[:200]:
        loc = ", ".join(f"{f}:{ln}" for f, ln in locs)
        report.append(f"- `{name}` — {loc}")
    if len(duplicates) > 200:
        report.append(f"\n- ...আরও {len(duplicates)-200}টা, JSON দেখো\n")
    report.append("\n## api.js বনাম মডিউল (import করার প্রার্থী)\n")
    for n in api_vs_module:
        report.append(f"- `{n}` — api.js + {', '.join(module_funcs[n])}")
    report.append("\n## Orphan modules\n")
    for fp in orphans:
        report.append(f"- {fp}")
    report.append("\n## সীমা\n- এটা শুধু নামের মিল — একই নাম মানেই একই কাজ নয়। মুছার আগে আচরণ দেখতে হবে।\n- ফাংশন টেস্ট + UX টেস্ট ছাড়া “ডুপ্লিকেট” বলা যাবে না, শুধু “সন্দেহ” বলা যাবে।\n")

    Path(args.out).write_text("\n".join(report), encoding="utf-8")
    Path(args.json_out).write_text(
        json.dumps(
            {"duplicates": duplicates, "api_vs_module": api_vs_module, "orphans": orphans, "per_file": per_file},
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"ফাইল: {len(per_file)}, ডুপ্লিকেট নাম: {len(duplicates)}, api-vs-module: {len(api_vs_module)}, orphan: {len(orphans)}")
    print(f"রিপোর্ট: {args.out}, {args.json_out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
