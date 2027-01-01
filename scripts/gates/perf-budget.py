#!/usr/bin/env python3
"""Executable criteria for A6 / performance budget (G3) — dist layer gate.

Reads build artifacts from `dist/`, aggregates HTML / JS(gz) / CSS(gz) by page type (article / list / page),
and compares against the budget table. No network or browser dependency — field metrics like LCP/CLS follow the data center spec in D-0077
and are tested separately (see docs/_reviews/a11y-audit/perf.md), excluded from this gate.

 Usage:
  python3 scripts/gates/perf-budget.py <dist> [--json out.json] [--summary out.md] [--scale 0.5]

CI (.github/workflows/perf.yml / ci.yml):
  --summary <path> or env var GITHUB_STEP_SUMMARY → appends markdown table to job summary
  --scale <f> or env var PERF_BUDGET_SCALE → scales gate thresholds globally (default 1.0)
                          Exists solely for "negative verification": `PERF_BUDGET_SCALE=0.4` must fail; if unset, it passes.
  Last line of stdout `SUMMARY {...}` → CI can grep for archiving (same convention as verify-entities).

Exit codes: 0 = all pages within budget; 1 = over budget; 2 = usage error / dist missing
"""
import json
import os
import re
import sys
import gzip

# Budget (KB, gz for js/css; raw for html) — see docs/06-performance-budget.md
# 2026-10-30 revision (D-0051): metric changed to "follow static import chain", split into two levels —
#   BUDGET = gate (CI must fail, set to current p95 + ~3-5% to prevent regression)
#   TARGET = goal (non-blocking, reports gap only; = 100KB from signed requirement A6)
# 2026-10-30 second tightening (D-0052): JS dropped significantly after removing vendor fallback; gate lowered accordingly
# — Budget is a ratchet: only allowed to decrease, never increase.
BUDGET = {
    "article": {"html": 215, "js": 40, "css": 45},
    "list":    {"html": 105, "js": 28, "css": 40},
    "page":    {"html": 105, "js": 30, "css": 40},
}

TARGET = {"article": 100, "list": 100, "page": 100}

# Fixed 5 pages for D-0077 / A7 (measurement set for lab layer LCP gate). Dist layer does not test LCP, but verifies these 5
# URLs still exist in artifacts — if routes are renamed or content is missing, the lab gate silently loses targets; this reports it early.
A7_PAGES = [
    "index.html",
    "article/self-hosted-git-platform-guide/index.html",
    "blog/2/index.html",
    "tags/MARKDOWN/index.html",
    "archives/index.html",
]

TIGHT_RATIO = 0.01  # Margin < 1% marked as "near limit", reported only, not failed

USAGE = "usage: python3 scripts/gates/perf-budget.py <dist> [--json out.json] [--summary out.md] [--scale 1.0]"


def gz(path):
    with open(path, "rb") as f:
        return len(gzip.compress(f.read(), 9))


def classify(rel):
    if rel.startswith("article/"):
        return "article"
    if re.match(r"^(index\.html|blog/|tags/|archives/)", rel):
        return "list"
    return "page"


def _static_imports(path):
    """Only static imports (`from"./x.js"` / `import"./x.js"`) are counted; `import("./x.js")` is lazy-loaded and excluded from first screen."""
    text = open(path, encoding="utf-8", errors="ignore").read()
    names = re.findall(r'from\s*"(\.[^"]+\.js)"', text)
    names += re.findall(r'\bimport\s*"(\.[^"]+\.js)"', text)
    return names


def js_total(dist, entry_urls, missing):
    """JS aggregated by module graph: entry + deduplicated static import chain.

    G4 fix (2026-10-30): old version only accumulated <script src> in HTML, missed vendor chunk
    entirely — measured article page reported 5.8KB but real first-screen JS is 100KB+. Budget must follow imports.
    """
    seen, stack, total = set(), list(entry_urls), 0
    while stack:
        u = stack.pop()
        if u in seen:
            continue
        seen.add(u)
        p = os.path.join(dist, u.lstrip("/"))
        if not os.path.exists(p):
            missing.append(u)
            continue
        total += gz(p)
        base = os.path.dirname(u)
        for rel in _static_imports(p):
            nxt = os.path.normpath(os.path.join(base, rel)).replace(os.sep, "/")
            stack.append("/" + nxt.lstrip("/"))
    return total


def stats(dist, page):
    html_path = os.path.join(dist, page)
    text = open(html_path, encoding="utf-8").read()
    js = [u for u in dict.fromkeys(re.findall(r'src="([^"]+\.js)"', text)) if not u.startswith("http")]
    css = [u for u in dict.fromkeys(re.findall(r'href="([^"]+\.css)"', text)) if not u.startswith("http")]
    missing = []

    def total(urls):
        b = 0
        for u in urls:
            p = os.path.join(dist, u.lstrip("/"))
            if os.path.exists(p):
                b += gz(p)
            else:
                missing.append(u)      # Missing reference = failure, not 0 (red team G3-round1 I-03)
        return b

    inline_js = sum(len(x) for x in re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script[^>]*>", text, re.S | re.I))
    html_bytes = os.path.getsize(html_path)
    return {
        "page": page,
        "kind": classify(page),
        "html_kb": round(html_bytes / 1024, 1),
        "js_kb": round(js_total(dist, js, missing) / 1024, 1),
        "css_kb": round(total(css) / 1024, 1),
        "inline_js_kb": round(inline_js / 1024, 1),
        "js_files": len(js),
        "html_bytes": html_bytes,
        "missing": missing,
    }


def parse_args(argv):
    opts = {"dist": "dist", "json": None, "summary": None, "scale": None}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ("-h", "--help"):
            print(USAGE)
            raise SystemExit(0)
        if a in ("--json", "--summary", "--scale"):
            if i + 1 >= len(argv):
                print(f"{a} requires a value\n{USAGE}", file=sys.stderr)
                raise SystemExit(2)
            opts[a.lstrip("-")] = argv[i + 1]
            i += 2
            continue
        if a.startswith("-"):
            print(f"Unknown argument {a}\n{USAGE}", file=sys.stderr)
            raise SystemExit(2)
        opts["dist"] = a
        i += 1
    return opts


def resolve_scale(explicit):
    """--scale takes priority, then PERF_BUDGET_SCALE, default 1.0. Scaling = negative validation switch."""
    raw = explicit if explicit is not None else os.environ.get("PERF_BUDGET_SCALE")
    if raw in (None, "", "1", "1.0"):
        return 1.0
    try:
        scale = float(raw)
    except ValueError:
        print(f"Cannot parse threshold scale {raw!r}; expected a positive number\n{USAGE}", file=sys.stderr)
        raise SystemExit(2)
    if scale <= 0:
        print(f"Threshold scale must be > 0; received {scale}", file=sys.stderr)
        raise SystemExit(2)
    return scale


def scaled_budget(scale):
    if scale == 1.0:
        return {k: dict(v) for k, v in BUDGET.items()}
    return {k: {m: round(v * scale, 1) for m, v in b.items()} for k, b in BUDGET.items()}


def kind_rows(rows, kind):
    return [r for r in rows if r["kind"] == kind]


def p95(values):
    v = sorted(values)
    return v[min(len(v) - 1, int(round(0.95 * (len(v) - 1))))]


def tightest(dist_row, budget_row):
    """Return (the smallest margin metric, margin KB, margin as a percentage of budget). Positive = still space."""
    worst = None
    for m in ("html", "js", "css"):
        head = round(budget_row[m] - dist_row[f"{m}_kb"], 1)
        ratio = head / budget_row[m] if budget_row[m] else float("inf")
        if worst is None or ratio < worst[2]:
            worst = (m, head, ratio)
    return worst


def build_summary(rows, over, budget, scale, a7_missing):
    total = len(rows)
    ok = not over
    out = []
    title = f"### Performance budget (A6 / G3) · dist {total} pages · over budget {len(over)} pages {'✅' if ok else '❌'}"
    if scale != 1.0:
        title += f" · ⚠️ thresholds scaled ×{scale} (negative verification)"
    out.append(title)
    out.append("")
    out.append("| page type | pages | HTML p95 | JS p95 | CSS p95 | gate html/js/css | tightest margin | result |")
    out.append("|---|---|---|---|---|---|---|---|")
    for kind, b in budget.items():
        sub = kind_rows(rows, kind)
        if not sub:
            continue
        worst = min(sub, key=lambda r: tightest(r, b)[2])
        m, head, ratio = tightest(worst, b)
        state = "PASS" if all(not r["over"] for r in sub) else "FAIL"
        out.append(
            f"| {kind} | {len(sub)} | {p95([r['html_kb'] for r in sub]):.1f} | "
            f"{p95([r['js_kb'] for r in sub]):.1f} | {p95([r['css_kb'] for r in sub]):.1f} | "
            f"{b['html']}/{b['js']}/{b['css']} | {head:+.1f} KB ({ratio * 100:.1f}%) "
            f"{worst['page']} · {m} | {state} |"
        )
    out.append("")

    tight = sorted(
        (r for r in rows if tightest(r, budget[r["kind"]])[2] < TIGHT_RATIO),
        key=lambda r: tightest(r, budget[r["kind"]])[2],
    )
    if tight:
        out.append(
            f"<details><summary>Near limit: pages with headroom &lt; {TIGHT_RATIO * 100:.0f}% ({len(tight)}); report only</summary>"
        )
        out.append("")
        for r in tight[:10]:
            m, head, ratio = tightest(r, budget[r["kind"]])
            out.append(
                f"- `{r['page']}` ({r['kind']}): {m} headroom {head:+.1f} KB ({ratio * 100:.2f}%)"
            )
        out.append("")
        out.append("</details>")
        out.append("")

    if over:
        out.append(f"**Pages over budget (top 10 / {len(over)} total)**")
        out.append("")
        out.append("| page | type | html | js | css | over |")
        out.append("|---|---|---|---|---|---|")
        for r in over[:10]:
            out.append(
                f"| `{r['page']}` | {r['kind']} | {r['html_kb']} | {r['js_kb']} | {r['css_kb']} | "
                f"{', '.join(str(x) for x in r['over'])} |"
            )
        out.append("")

    if a7_missing:
        out.append(
            f"**{len(a7_missing)} of the five fixed A7 pages are missing** (the lab LCP gate loses its measurement targets):"
        )
        out.append("")
        for p in a7_missing:
            out.append(f"- `{p}`")
    else:
        out.append("D-0077 / A7 fixed 5 pages all present in dist (LCP gate measurement set complete).")
    return "\n".join(out)


def main():
    opts = parse_args(sys.argv[1:])
    dist = os.path.expanduser(opts["dist"])
    if not os.path.isdir(dist):
        print(f"dist does not exist: {dist}", file=sys.stderr)
        return 2
    scale = resolve_scale(opts["scale"])
    budget = scaled_budget(scale)

    pages = []
    for root, _dirs, files in os.walk(dist):
        for f in files:
            if f == "index.html":
                rel = os.path.relpath(os.path.join(root, f), dist)
                pages.append(rel)
    pages.sort()
    if not pages:
        print(f"No index.html under {dist}; did the build produce output?", file=sys.stderr)
        return 2

    rows, over = [], []
    for rel in pages:
        s = stats(dist, rel)
        b = budget[s["kind"]]
        bad = [k for k in ("html", "js", "css") if s[f"{k}_kb"] > b[k]]
        if s["missing"]:
            bad.append(f"missing refs ({len(s['missing'])})")
        s["over"] = bad
        rows.append(s)
        if bad:
            over.append(s)

    a7_missing = [p for p in A7_PAGES if not os.path.exists(os.path.join(dist, p))]

    print(f"Scanned {len(rows)} pages | over budget {len(over)} pages")
    print(f"{'Type':8} {'Page count':>4} {'HTML p95':>9} {'JS p95':>7} {'CSS p95':>8} {'JS max':>8} {'Gate h/j/c':>12} {'Tightest headroom':>10}")
    for kind, b in budget.items():
        sub = kind_rows(rows, kind)
        if not sub:
            continue
        js = [r["js_kb"] for r in sub]
        worst = min(sub, key=lambda r: tightest(r, b)[2])
        m, head, ratio = tightest(worst, b)
        print(
            f"{kind:8} {len(sub):>4} {p95([r['html_kb'] for r in sub]):>9.1f} "
            f"{p95(js):>7.1f} {p95([r['css_kb'] for r in sub]):>8.1f} {max(js):>8.1f} "
            f"{b['html']}/{b['js']}/{b['css']:>2} {head:>+7.1f} KB ({ratio * 100:.1f}%) {worst['page']}·{m}"
        )
    print("\nGate:", json.dumps(budget, ensure_ascii=False), "| target(JS):", json.dumps(TARGET, ensure_ascii=False))
    if scale != 1.0:
        print(f"⚠️ Threshold scale PERF_BUDGET_SCALE=×{scale} (negative verification path, not a real gate)")
    if a7_missing:
        print(f"⚠️ Fixed A7 pages missing: {len(a7_missing)}: {', '.join(a7_missing)}")

    if over:
        print(f"\nPages over budget (top 10 / {len(over)} total):")
        for r in over[:10]:
            print(
                f"  {r['page']}: html={r['html_kb']} js={r['js_kb']} css={r['css_kb']} over {r['over']}"
            )

    if opts["json"]:
        json.dump(
            {"budget": budget, "budget_base": BUDGET, "scale": scale, "pages": rows},
            open(opts["json"], "w", encoding="utf-8"),
            ensure_ascii=False,
            indent=1,
        )
        print(f"[saved] {opts['json']}")

    summary = build_summary(rows, over, budget, scale, a7_missing)
    summary_path = opts["summary"] or os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as f:
            f.write(summary.rstrip() + "\n")
        print(f"[summary] -> {summary_path}")

    print("SUMMARY " + json.dumps({
        "pages": len(rows),
        "over": len(over),
        "scale": scale,
        "p95": {
            kind: {
                "html_kb": p95([r["html_kb"] for r in kind_rows(rows, kind)]),
                "js_kb": p95([r["js_kb"] for r in kind_rows(rows, kind)]),
                "css_kb": p95([r["css_kb"] for r in kind_rows(rows, kind)]),
            }
            for kind in budget
            if kind_rows(rows, kind)
        },
        "a7_missing": a7_missing,
    }, ensure_ascii=False))
    return 1 if over else 0


if __name__ == "__main__":
    sys.exit(main())
