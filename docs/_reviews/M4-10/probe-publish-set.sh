#!/bin/bash
# M4-10 read-only probe: create the 'M4 release state' in a /tmp copy —
#   packages/tokens, packages/og-image flipped to private:false, packages/ui kept private:true (D-0120),
#   then add a pending changeset — then run preflight in the copy with --mode=publish.
#
# Expected: exit 0; P1 three lines = PASS / INFO(ui, D-0120) / PASS; publish-plan contains only the two packages, not ui.
# Real repo stays read-only (the script only cp's, never writes back). Usage: bash docs/_reviews/M4-10/probe-publish-set.sh [target directory]
set -uo pipefail
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
TMP="${1:-/tmp/m4-10-publish-set}"
rm -rf "$TMP"; mkdir -p "$TMP/scripts"

cp -R "$REPO/scripts/release" "$TMP/scripts/release"
cp "$REPO/package.json" "$REPO/pnpm-workspace.yaml" "$TMP/"
cp "$REPO/LICENSE" "$REPO/NOTICE" "$TMP/" 2>/dev/null || true
mkdir -p "$TMP/.changeset"
cp "$REPO/.changeset/config.json" "$TMP/.changeset/config.json"
for p in tokens ui og-image; do
    mkdir -p "$TMP/packages/$p"
    ( cd "$REPO/packages/$p" && tar -cf - --exclude=node_modules . ) | ( cd "$TMP/packages/$p" && tar -xf - )
done
# In the copy, `npx changeset` must resolve to the CLI already installed in this repo (no network package install)
ln -s "$REPO/node_modules" "$TMP/node_modules"

python3 - "$TMP" <<'PY'
import json, sys
tmp = sys.argv[1]
for pkg in ("tokens", "og-image"):          # Two packages in the release manifest
    p = f"{tmp}/packages/{pkg}/package.json"
    d = json.load(open(p))
    d["private"] = False
    json.dump(d, open(p, "w"), indent=4, ensure_ascii=False)
    open(p, "a").write("\n")
ui = json.load(open(f"{tmp}/packages/ui/package.json"))
print("tokens/og-image -> private:false | ui private =", ui.get("private"))
PY

cat > "$TMP/.changeset/probe-pending.md" <<'MD'
---
"@marxchou/dogeared-tokens": patch
---

probe(m4-10): pending changeset so publish-plan is non-empty
MD

cd "$TMP" || exit 1
echo "=== workspace: $TMP ==="
node scripts/release/preflight.mjs --mode=publish
echo "EXIT=$?"
