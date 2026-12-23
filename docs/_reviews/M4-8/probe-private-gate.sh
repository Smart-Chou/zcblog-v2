#!/bin/bash
# M4-8 read-only probe: simulate 'tokens+og-image flip private:false, ui stays private' in /tmp copy
# Then run preflight --mode=publish, see if publish gate hard-fails because ui still private.
# Don't touch real repo (real repo read-only copy).
set -euo pipefail
REPO=/Users/chowcong/Documents/WebSiteCode/zcblog-v2
TMP=/tmp/m4-8-preflight
rm -rf "$TMP"
mkdir -p "$TMP/scripts/release" "$TMP/.changeset" "$TMP/packages"
cp "$REPO"/scripts/release/*.mjs "$TMP/scripts/release/"
cp "$REPO"/package.json "$TMP/package.json"
cp "$REPO"/LICENSE "$REPO"/NOTICE "$TMP/" 2>/dev/null || true
cp "$REPO"/.changeset/config.json "$TMP/.changeset/config.json"
for p in tokens ui og-image; do
    mkdir -p "$TMP/packages/$p"
    cp "$REPO/packages/$p/package.json" "$TMP/packages/$p/package.json"
    cp "$REPO/packages/$p/LICENSE" "$TMP/packages/$p/LICENSE" 2>/dev/null || true
    cp "$REPO/packages/$p/NOTICE" "$TMP/packages/$p/NOTICE" 2>/dev/null || true
    cp "$REPO/packages/$p/README.md" "$TMP/packages/$p/README.md" 2>/dev/null || true
done

# In copy, flip private for tokens and og-image (ui stays true — this is the state after this card's decision)
python3 - "$TMP" <<'PY'
import json, sys
tmp = sys.argv[1]
for pkg in ("tokens", "og-image"):
    p = f"{tmp}/packages/{pkg}/package.json"
    with open(p) as fh:
        data = json.load(fh)
    data.pop("private", None)
    with open(p, "w") as fh:
        json.dump(data, fh, indent=4, ensure_ascii=False)
        fh.write("\n")
print("flipped private=false:", "tokens", "og-image", "| kept private:true: ui")
PY

cd "$TMP"
echo "=== preflight --mode=publish（副本，tokens/og-image 已翻转、ui 仍 private）==="
node scripts/release/preflight.mjs --mode=publish 2>&1 | grep -E "P1|P5|RESULT|FAIL|PASS" | head -40 || true
