#!/usr/bin/env python3
"""A2 criterion: check if the content repository still contains "old fields unrecognized by the new schema".

Why not use grep: when writing to Markdown tables, `|` must be escaped to `\\|`,
copying the command directly results in "search literal sticky|mermaid" → 0 files matched → false positive.
(Red Team Round 3 R3-06 test: escaped original returned 0, correct pattern returned 78.)

Usage: python3 scripts/check-legacy-keys.py <content-dir>
Exit codes: 0 = clean; 1 = leftover keys
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content_inventory import parse_frontmatter  # noqa: E402

# Keys not present in the new schema. features carries values; key names should not appear.
LEGACY = {
    # sticky has been folded into v2 content schema (used for sticky sorting), no longer a leftover key
    # series folded into schema from M5-12 (D-0145), likewise removed from leftovers; `seriesOrder` is its paired field
    # category folded into schema from M8-7a (D-0162), likewise removed from leftovers
    "mermaid", "mathjax", "katex", "plantuml", "chart", "markmap",
    "tabs", "fancybox", "reveal", "paid",
    "type", "palette", "rendering", "references",
}

KEY = re.compile(r"^([A-Za-z_][\w-]*):", re.M)


def main():
    root = os.path.expanduser(sys.argv[1])
    hits = []
    scanned = 0
    for dp, _dirs, ns in os.walk(root):
        if "/.git" in dp:
            continue
        for n in sorted(ns):
            if not n.endswith((".md", ".mdx")):
                continue
            p = os.path.join(dp, n)
            rel = os.path.relpath(p, root)
            fm, _body = parse_frontmatter(open(p, encoding="utf-8", errors="replace").read())
            if not fm or not fm.get("pubDate"):
                continue  # Only real articles; assets and empty files don't count
            scanned += 1
            bad = sorted(k for k in fm if k in LEGACY)
            if bad:
                hits.append((rel, bad))

    for rel, bad in hits:
        print(f"{rel}\t{','.join(bad)}")
    print(f"\nScanned articles: {scanned} | with legacy keys: {len(hits)}")
    return 1 if hits else 0


if __name__ == "__main__":
    sys.exit(main())
