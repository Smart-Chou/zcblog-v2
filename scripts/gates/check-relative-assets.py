#!/usr/bin/env python3
"""A3 criterion: find all "relative path" image references in the content repo.

Why not just grep: relative paths have three forms; missing any yields false green
  1. Markdown  ![](../../assets/x.png)
  2. HTML      <img src="photo.jpg">
  3. frontmatter  image:\n  url: ../../assets/x.png

Criterion: reference is neither http(s):// nor starts with / (site-absolute) → hit.
Usage: python3 scripts/check-relative-assets.py <content-dir>
      python3 scripts/check-relative-assets.py <content-dir> --verify <code-repo> # parse each to see if file exists
      python3 scripts/check-relative-assets.py <content-dir> --expect 22 # simultaneously assert count
Exit codes: 0 = meets criterion; 1 = hit / parse failure / count mismatch
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content_inventory import IMG_HTML, IMG_MD, parse_frontmatter, strip_code  # noqa: E402

FM_URL = re.compile(r"^\s+url:\s*(.+?)\s*$", re.M)


def is_relative(ref):
    r = str(ref).strip().strip("\"'")
    if not r:  # Empty string = no cover, not a relative reference
        return False
    return not (r.startswith(("http://", "https://", "/", "#", "data:")))


def main():
    root = os.path.expanduser(sys.argv[1])
    code_repo = None
    if "--verify" in sys.argv:
        code_repo = os.path.expanduser(sys.argv[sys.argv.index("--verify") + 1])
    content_repo = None
    if "--verify-content" in sys.argv:
        content_repo = os.path.expanduser(sys.argv[sys.argv.index("--verify-content") + 1])
    expect = None
    if "--expect" in sys.argv:
        expect = int(sys.argv[sys.argv.index("--expect") + 1])
    hits = []
    for dp, _dirs, ns in os.walk(root):
        if "/.git" in dp:
            continue
        for n in sorted(ns):
            if not n.endswith((".md", ".mdx")):
                continue
            p = os.path.join(dp, n)
            rel = os.path.relpath(p, root)
            text = open(p, encoding="utf-8", errors="replace").read()
            fm, body = parse_frontmatter(text)
            body = strip_code(body)
            refs = [("md", r) for r in IMG_MD.findall(body)]
            refs += [("html", r) for r in IMG_HTML.findall(body)]
            if fm and fm.get("image"):
                block = re.search(r"^image:\s*$([\s\S]*?)(?=^\S|\Z)", text, re.M)
                if block:
                    refs += [("fm", m) for m in FM_URL.findall(block.group(1))]
            for kind, r in refs:
                if is_relative(r):
                    hits.append((rel, kind, r))

    for rel, kind, r in hits:
        print(f"{rel}\t[{kind}]\t{r}")
    print(f"\nRelative references: {len(hits)}")

    bad = 0
    if code_repo:
        # Relative paths resolved from src/content/article/ (A3 "all build-parsable")
        base = os.path.join(code_repo, "src", "content", "article")
        print("\nParse result (code repo src/assets):")
        for rel, kind, r in hits:
            target = os.path.normpath(os.path.join(base, str(r).strip().strip("\"'")))
            ok = os.path.exists(target)
            if not ok:
                bad += 1
                print(f"  MISS  {rel}\t{r}\t→ {target}")
        print(f"  Resolvable {len(hits) - bad}/{len(hits)}, missing {bad}")

    if content_repo:
        # Content repo layout: articles at root, assets in ./assets/. Reference ../../assets/X stripped two levels lands at assets/X
        print("\nParse result (content repo assets/):")
        for rel, kind, r in hits:
            ref = str(r).strip().strip("\"'")
            while ref.startswith("../"):
                ref = ref[3:]
            target = os.path.normpath(os.path.join(content_repo, ref))
            ok = os.path.exists(target)
            if not ok:
                bad += 1
                print(f"  MISS  {rel}\t{r}\t→ {target}")
        print(f"  Resolvable {len(hits) - bad}/{len(hits)}, missing {bad}")

    if expect is not None and len(hits) != expect:
        print(f"Count mismatch: measured {len(hits)}, expected {expect}")
        return 1
    return 1 if (bad or (expect is None and hits)) else 0


if __name__ == "__main__":
    sys.exit(main())
