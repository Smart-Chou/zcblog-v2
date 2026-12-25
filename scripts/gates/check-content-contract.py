#!/usr/bin/env python3
"""Criterion A2b: for each key in frontmatter, does the content contract recognize it?

A2 (check-legacy-keys.py) answers "are there any **known** legacy fields" — it holds a hand-copied
LEGACY list, so it is blind to "never-before-seen new fields". Scheduled deploys from 2026-11-10 failed continuously
because of this leak: local articles started writing `series` / `seriesOrder`, production schema is `.strict()`,
astro threw `InvalidContentEntryDataError: Unrecognized keys`, A2's list lacked those two terms,
CI stayed green, site content frozen (D-0166).

So this gate works in reverse: **compute the currently recognized keys first, then check whether content has any unrecognized ones**.
Recognized keys = keys declared in article schema in content.config.ts
         ∪ normalize-frontmatter.mjs keys consumed
(the latter removes six v1 boolean switches before build; those keys never reach astro and must not count as unknown.)

Three implementation constraints, all learned from hands-on testing:

  1. Both lists must **be parsed from source files**, not copied. The copied one will inevitably miss updates,
     and become the next landmine — that's how A2's LEGACY went stale.
  2. Keys cannot be identified by "counting braces" or "finding the first z.object(". Tested on this config:
     - Without indentation filtering, the outer object also pulls in the inner url/alt in `image` and the regex option's
       message; 4 of the 22 keys are false positives (url, alt, message×2);
     - For the `z.object(` literal, after prettier line wrapping (`z` wraps to `.object(`), only
       the `pages` occurrence remains in the whole text, and matching it yields only the two keys in title/description.
  3. Must strip JS comments before finding keys: field lines commented out in block comments (each line lacks the `*` prefix)
     They look identical to real keys; not stripping them means the gate itself widens the allowlist by one entry.
     Tested: this config now has a `* ` prefix on every line; stripping it or not still yields 18 keys — that's luck, not a guarantee.
     (The claim that "a trailing-comment `/` lands before the key and causes a missing key" only holds for the "split keys by comma" approach,
     does not hold for the line-start matching approach used here: tested without stripping comments, it also yields 18 keys.)

Extraction algorithm: strip comments → blank out string contents (so `{` inside strings doesn't break balance) →
In the `export const article` schema, locate the **outer** z.object opening paren →
Balance braces to extract the object body → take the indentation of the first non-structural key (skip loader/schema) as the baseline →
Collect only same-level keys; stop when indentation decreases. prettier does not change same-level indentation, so the baseline is stable;
Nested image.url/alt and message in regex options are indented deeper and naturally excluded.

Usage: python3 scripts/gates/check-content-contract.py [content directory]
      [--config PATH] [--normalizer PATH] [--show-keys] [--allow-empty]
      Content directory defaults to <repo>/src/content/article.
Exit codes: 0 = all known; 1 = unknown keys (deployment should halt); 2 = gate failure
        (missing pre-file / parse failure / content directory missing). Three tiers so triage direction stays on track:
        See 2 -> fix gate first; see 1 -> then fix content.

Only check top-level keys, same rationale as Astro: `.strict()` only added on outermost z.object,
`image` inner layers are plain z.object, extra keys silently stripped by zod, won't break build.
That case should be caught, but not by this gate (catching it here would be a false red).
"""
import argparse
import difflib
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content_inventory import parse_frontmatter  # noqa: E402

# scripts/gates/check-content-contract.py -> repo root
REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_CONFIG = os.path.join(REPO_ROOT, "src", "content.config.ts")
DEFAULT_NORMALIZER = os.path.join(REPO_ROOT, "scripts", "normalize-frontmatter.mjs")
DEFAULT_CONTENT = os.path.join(REPO_ROOT, "src", "content", "article")

# defineCollection parameter, not frontmatter field
STRUCTURAL = {"loader", "schema"}

# Same-indent lines with "key:..." (string content already cleared, so only bare identifier keys recognized)
KEY_LINE = re.compile(r"[ \t]*([A-Za-z_$][\w$]*)[ \t]*:")
# Prettier emits spaces, but hand-written files may contain tabs; expand tabs to 4 columns before comparing indentation.
TAB = 4


class ContractError(Exception):
    """The gate itself cannot parse the prerequisite file — such failure must exit 2, and must not masquerade as green or red."""


def strip_comments(js):
    """Replace // and /* */ comments with equal-length whitespace (preserve newlines), leave rest intact.

    Can't just re.sub(r"//.*",...): would treat `//` inside `"https://..."` as comment.
    So walk char-by-char state machine; slashes inside strings/template literals/regex literals don't start comments.
    """
    out = list(js)
    n = len(js)
    i = 0
    prev = ""  # Previous valid source char: used to decide if `/` is regex start or division.
    last_word = ""  # Previous identifier: `return /re/` such regex only appears after keywords.
    word = ""
    while i < n:
        ch = js[i]
        nxt = js[i + 1] if i + 1 < n else ""
        if ch == "/" and nxt == "/":
            j = js.find("\n", i)
            j = n if j == -1 else j
            for k in range(i, j):
                out[k] = " "
            i = j
            word = ""
            continue
        if ch == "/" and nxt == "*":
            j = js.find("*/", i + 2)
            j = n if j == -1 else j + 2
            for k in range(i, j):
                if js[k] != "\n":
                    out[k] = " "
            i = j
            word = ""
            continue
        if ch in "\"'`":
            q = ch
            i += 1
            while i < n:
                if js[i] == "\\":
                    i += 2
                    continue
                if js[i] == q:
                    i += 1
                    break
                i += 1
            prev = q
            word = ""
            continue
        if ch == "/" and (prev == "" or prev in "(,=:[!&|?{};+-*%<>~^" or last_word in ("return", "case", "typeof")):
            i += 1
            while i < n:
                if js[i] == "\\":
                    i += 2
                    continue
                if js[i] == "[":
                    while i < n and js[i] != "]":
                        i += 2 if js[i] == "\\" else 1
                    i += 1
                    continue
                if js[i] == "/":
                    i += 1
                    break
                i += 1
            prev = "/"
            word = ""
            continue
        if not ch.isspace():
            prev = ch
        if ch.isalnum() or ch in "_$":
            word += ch
        elif word:
            last_word = word
            word = ""
        i += 1
    return "".join(out)


def blank_strings(js):
    """Replace string **content** with spaces, keep quotes and newlines.

    So `{` / `}` / `:` inside strings won't interfere with brace balancing and key matching.
    Trade-off: quoted YAML keys like `"quoted-key": x` are not recognized -- but content_inventory's
    frontmatter parser also only recognizes bare identifier keys, A2 and A2b share same blind spot, consistent scope.
    """
    out = list(js)
    n = len(js)
    i = 0
    while i < n:
        if js[i] in "\"'`":
            q = js[i]
            i += 1
            while i < n:
                if js[i] == "\\":
                    out[i] = " "
                    i += 1
                    if i < n:
                        out[i] = " "
                        i += 1
                    continue
                if js[i] == q:
                    i += 1
                    break
                if js[i] != "\n":
                    out[i] = " "
                i += 1
            continue
        i += 1
    return "".join(out)


def match_brace(js, start, what):
    """Return index of '}' that balances from js[start] this '{'."""
    depth = 0
    for i in range(start, len(js)):
        if js[i] == "{":
            depth += 1
        elif js[i] == "}":
            depth -= 1
            if depth == 0:
                return i
    line = js.count("\n", 0, start) + 1
    raise ContractError(f"Unbalanced braces in {what} starting at line {line}")


def article_schema_body(js):
    """Returns the object body text of the **outer** z.object in the article collection.

    Do not use "find first z.object(": prettier splits `z` and `.object(` into two lines,
    the literal `z.object(` in the entire file only remains at the pages collection (tested), which contains only 2 keys.
    Instead, search for `.object(` after `schema:` within the article collection body, then balance and extract the body.
    """
    m = re.search(r"export\s+const\s+article\s*=\s*defineCollection\s*\(\s*\{", js)
    if not m:
        raise ContractError("content.config.ts missing `export const article = defineCollection({`")
    col_start = js.index("{", m.start())
    col_end = match_brace(js, col_start, "article collection")
    block = js[col_start:col_end]

    sm = re.search(r"\bschema\s*:", block)
    if not sm:
        raise ContractError("article collection missing `schema:`")
    om = re.search(r"\.\s*object\s*\(\s*\{", block[sm.end():])
    if not om:
        raise ContractError("article schema missing `z.object({` (contract syntax changed?)")

    obj_start = col_start + sm.end() + om.end() - 1
    obj_end = match_brace(js, obj_start, "article schema outer object")
    return js[obj_start + 1:obj_end]


def keys_by_indent(body):
    """Indent-based key pruning: only keys at the same indentation level are kept; stop at smaller indentation.

    Why not collect all keys within curly braces: `image: z.object({ url, alt })` is a nested object,
    the inner url/alt would be treated as a frontmatter key; the regex `{ message: "..." }` option
    This also leaks one message. In practice, this extracts 22 keys, 4 of which are false positives.
    """
    keys = []
    base = None
    for raw in body.split("\n"):
        line = raw.expandtabs(TAB)
        if not line.strip():
            continue  # Empty lines / cleared comment lines
        indent = len(line) - len(line.lstrip())
        m = KEY_LINE.match(line)
        if base is None:
            # Baseline = indentation of the first non-structural key (e.g., title)
            if m and m.group(1) not in STRUCTURAL:
                base = indent
                keys.append(m.group(1))
            continue
        if indent < base:
            break  # Returned to the outer object; schema end reached
        if indent > base:
            continue  # Nested objects / continuation lines of multi-line calls, not frontmatter keys
        if m:
            keys.append(m.group(1))
    if not keys:
        raise ContractError("no schema key extracted even by indent baseline (contract syntax changed?)")
    return keys


def schema_keys(js):
    return keys_by_indent(article_schema_body(blank_strings(strip_comments(js))))


def normalizer_keys(js):
    """Keys that normalize-frontmatter.mjs would consume.

    Both patterns must be recognized:
      - `const FEATURE_KEYS = [...]` array (six v1 boolean switches)
      - Line-start key branches like `/^category:/` or `/^features:/` regex anchors
    """
    m = re.search(r"const\s+FEATURE_KEYS\s*=\s*\[([^\]]*)\]", js)
    if not m:
        raise ContractError("normalize-frontmatter.mjs missing `const FEATURE_KEYS = [...]`")
    keys = set(re.findall(r"""["']([A-Za-z][\w-]*)["']""", m.group(1)))
    if not keys:
        raise ContractError("normalize-frontmatter.mjs FEATURE_KEYS is empty")
    cleaned = blank_strings(strip_comments(js))
    # Only collects literal anchored keys like `/^some-key:/`; generic patterns beginning with `[` do not match.
    keys |= set(re.findall(r"\^\s*([A-Za-z][\w]*)\s*:", cleaned))
    return keys


def read(path, what):
    if not os.path.isfile(path):
        raise ContractError(f"{what} does not exist: {path}")
    try:
        with open(path, encoding="utf-8") as f:
            return f.read()
    except OSError as e:
        raise ContractError(f"Cannot read {what} {path}: {e}")


def load_allowed(config_path, normalizer_path):
    """Returns (allowed key set, source description)."""
    from_schema = schema_keys(read(config_path, "content.config.ts"))
    from_norm = normalizer_keys(read(normalizer_path, "normalize-frontmatter.mjs"))
    allowed = set(from_schema) | from_norm
    if not allowed:
        raise ContractError("allowed key set is empty")
    return allowed, (from_schema, sorted(from_norm - set(from_schema)))


def main():
    ap = argparse.ArgumentParser(add_help=False)
    ap.add_argument("content_dir", nargs="?", default=DEFAULT_CONTENT)
    ap.add_argument("--config", default=DEFAULT_CONFIG)
    ap.add_argument("--normalizer", default=DEFAULT_NORMALIZER)
    ap.add_argument("--show-keys", action="store_true", help="print allowed keys and sources")
    ap.add_argument("--allow-empty", action="store_true", help="content dir 0 articles also passes")
    if "-h" in sys.argv or "--help" in sys.argv:
        print(__doc__)
        return 0
    try:
        args = ap.parse_args()
    except SystemExit:
        print(__doc__)
        return 2

    root = os.path.expanduser(args.content_dir)
    try:
        allowed, (from_schema, norm_only) = load_allowed(
            os.path.expanduser(args.config), os.path.expanduser(args.normalizer)
        )
    except ContractError as e:
        print(f"[A2b] Gate error: {e}", file=sys.stderr)
        return 2

    if not os.path.isdir(root):
        print(f"[A2b] Gate error: content directory does not exist: {root}", file=sys.stderr)
        return 2

    hits = []
    unknown = {}
    scanned = 0
    for dp, _dirs, ns in os.walk(root):
        if "/.git" in dp or "node_modules" in dp:
            continue
        for n in sorted(ns):
            if not n.endswith((".md", ".mdx")):
                continue
            p = os.path.join(dp, n)
            rel = os.path.relpath(p, root)
            with open(p, encoding="utf-8", errors="replace") as f:
                fm, _body = parse_frontmatter(f.read())
            if not fm:
                continue  # Files without frontmatter are handled by other gatekeepers (missing title triggers an error)
            scanned += 1
            bad = sorted(k for k in fm if k not in allowed)
            if bad:
                hits.append((rel, bad))
                for k in bad:
                    unknown[k] = unknown.get(k, 0) + 1

    if args.show_keys:
        print(f"schema keys ({len(from_schema)}): {', '.join(from_schema)}")
        print(f"normalize extras ({len(norm_only)}): {', '.join(norm_only) or '(none)'}")
        print(f"allowed keys ({len(allowed)}): {', '.join(sorted(allowed))}\n")

    for rel, bad in hits:
        print(f"{rel}\t{','.join(bad)}")
    print(f"\nScanned articles: {scanned} | with unknown keys: {len(hits)}")

    if scanned == 0 and not args.allow_empty:
        # Content sync failures often appear as "0 articles"; this false positive is a similar pitfall to D-0166
        print(
            f"[A2b] Gate error: no articles found under {root} (content not synced?)",
            file=sys.stderr,
        )
        return 2

    if hits:
        print(f"Allowed keys ({len(allowed)}): {', '.join(sorted(allowed))}")
        for k in sorted(unknown):
            near = difflib.get_close_matches(k, sorted(allowed), n=2, cutoff=0.7)
            if near:
                print(f"  Possible typo: {k} → {' / '.join(near)}")
        print("unknown keys flagged by.strict() zod schema as Unrecognized keys, build fails immediately.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
