#!/bin/bash
# M4-10 evidence collection: write each acceptance command's real output to docs/_reviews/M4-10/logs/
# Read-only on the real repo (the probe flips private in a /tmp copy; nothing flows back).
set -uo pipefail
REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)
OUT="$REPO/docs/_reviews/M4-10/logs"
mkdir -p "$OUT"
cd "$REPO" || exit 1

# 01 negative A: real-repo current state (three packages private; the two packages in the release list should FAIL, ui should INFO)
node scripts/release/preflight.mjs --mode=publish --tag v2.1.0 >"$OUT/01-neg-real-repo-publish.log" 2>&1
echo "01 exit=$?" >>"$OUT/01-neg-real-repo-publish.log"

# 02 positive: release state (tokens/og-image private:false + ui private:true + a pending changeset present)
bash docs/_reviews/M4-10/probe-publish-set.sh /tmp/m4-10-publish-set >"$OUT/02-pos-release-set-publish.log" 2>&1
echo "02 exit=$?" >>"$OUT/02-pos-release-set-publish.log"

# 03 negative B: ui outside the list mistakenly flipped to private:false → WARN
TMP=/tmp/m4-10-misflip
rm -rf "$TMP"; mkdir -p "$TMP/scripts"
cp -R "$REPO/scripts/release" "$TMP/scripts/release"
cp "$REPO/package.json" "$REPO/pnpm-workspace.yaml" "$REPO/LICENSE" "$REPO/NOTICE" "$TMP/" 2>/dev/null
mkdir -p "$TMP/.changeset"
cp "$REPO/.changeset/config.json" "$TMP/.changeset/config.json"
for p in tokens ui og-image; do
    mkdir -p "$TMP/packages/$p"
    ( cd "$REPO/packages/$p" && tar -cf - --exclude=node_modules . ) | ( cd "$TMP/packages/$p" && tar -xf - )
done
ln -s "$REPO/node_modules" "$TMP/node_modules"
python3 - "$TMP" <<'PY'
import json, sys
tmp = sys.argv[1]
for pkg in ("tokens", "og-image", "ui"):   # All three flipped → ui becomes 'outside the list yet not private'
    p = f"{tmp}/packages/{pkg}/package.json"
    d = json.load(open(p)); d["private"] = False
    json.dump(d, open(p, "w"), indent=4, ensure_ascii=False); open(p, "a").write("\n")
PY
printf -- '---\n"@marxchou/dogeared-tokens": patch\n---\n\nmisflip probe\n' >"$TMP/.changeset/misflip.md"
( cd "$TMP" && node scripts/release/preflight.mjs --mode=publish ) >"$OUT/03-neg-ui-misflipped.log" 2>&1
echo "03 exit=$?" >>"$OUT/03-neg-ui-misflipped.log"

# 04 gate self-test
node scripts/release/verify-guards.mjs >"$OUT/04-verify-guards.log" 2>&1
echo "04 exit=$?" >>"$OUT/04-verify-guards.log"
node scripts/release/verify-workflow.mjs >"$OUT/05-verify-workflow.log" 2>&1
echo "05 exit=$?" >>"$OUT/05-verify-workflow.log"

# 06 site gate
corepack pnpm gates:all >"$OUT/06-gates-all.log" 2>&1
echo "06 exit=$?" >>"$OUT/06-gates-all.log"

echo "done -> $OUT"
