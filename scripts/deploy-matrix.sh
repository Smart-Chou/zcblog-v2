#!/usr/bin/env bash
# M3-7 three-deployment matrix: same source × three env var sets × three builds + artifact assertions (**no deploy**)
#
# Why this script: three targets run the same `pnpm build:ci`, the only build-time difference is
# SITE_URL (canonical / og:url / sitemap all derived from `site`). Each build asserts its own artifacts,
# to prove "3/3" is not the same artifact checked three times. Platform config (_redirects / vercel.json /
# _headers) is not modified here; each platform interprets them at deploy time.
#
# Usage:
#   bash scripts/deploy-matrix.sh # run all three targets, print 3/3 target PASS at end
#   bash scripts/deploy-matrix.sh --target vercel # run only one (used by each CI matrix job)
#
# Environment variables:
#   GH_PAGES_HOST / CF_PAGES_HOST / VERCEL_HOST canonical domains (default example.* placeholders)
#   MATRIX_OUT_DIR directory to retain artifacts (default $TMPDIR/zcblog-deploy-matrix)
#   NODE_OPTIONS if unset, inject --max-old-space-size=4096
#
# Exit codes: 0 = all targets build + assertions pass; 1 = any target fails (other targets continue to completion)

set -uo pipefail
cd "$(dirname "$0")/.."

TARGETS=(gh-pages cloudflare vercel)
ONLY=""
while [ $# -gt 0 ]; do
    case "$1" in
        --target)
            ONLY="${2:-}"
            shift 2
            ;;
        --target=*)
            ONLY="${1#*=}"
            shift
            ;;
        -h | --help)
            sed -n '2,22p' "$0"
            exit 0
            ;;
        *)
            echo "Unknown argument: $1 (usage: bash scripts/deploy-matrix.sh [--target gh-pages|cloudflare|vercel])" >&2
            exit 2
            ;;
    esac
done

if [ -n "$ONLY" ]; then
    case "$ONLY" in
        gh-pages | cloudflare | vercel) TARGETS=("$ONLY") ;;
        *)
            echo "Unknown target: $ONLY (expected gh-pages / cloudflare / vercel)" >&2
            exit 2
            ;;
    esac
fi

if command -v pnpm >/dev/null 2>&1; then
    PNPM=(pnpm)
elif command -v corepack >/dev/null 2>&1; then
    PNPM=(corepack pnpm)
else
    echo "Build requires pnpm (or corepack); neither was found" >&2
    exit 1
fi

export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=4096}"
# TMPDIR often ends with /, strip then join to avoid // in output 
OUT_ROOT="${MATRIX_OUT_DIR:-${TMPDIR:-/tmp}}"
OUT_ROOT="${OUT_ROOT%/}/zcblog-deploy-matrix"

site_url_for() {
    case "$1" in
        gh-pages) printf 'https://%s' "${GH_PAGES_HOST:-example.github.io}" ;;
        cloudflare) printf 'https://%s' "${CF_PAGES_HOST:-example.pages.dev}" ;;
        vercel) printf 'https://%s' "${VERCEL_HOST:-example.vercel.app}" ;;
    esac
}

echo "Deploy matrix: ${#TARGETS[@]} targets / NODE_OPTIONS=$NODE_OPTIONS / artifacts retained at $OUT_ROOT"

passed=()
failed=()
idx=0
for target in "${TARGETS[@]}"; do
    idx=$((idx + 1))
    site="$(site_url_for "$target")"
    started=$SECONDS
    echo ""
    echo "==== [$idx/${#TARGETS[@]}] target=$target site=$site ===="

    if ! SITE_URL="$site" "${PNPM[@]}" build:ci; then
        echo "✗ target=$target build failed ($((SECONDS - started))s)"
        failed+=("$target")
        continue
    fi

    if ! node scripts/gates/verify-deploy-artifacts.mjs dist --target "$target" --expect-site "$site"; then
        echo "✗ target=$target artifact assertion failed"
        failed+=("$target")
        continue
    fi

    # Three targets share dist; next build overwrites it — assertion evidence must be archived
    rm -rf "${OUT_ROOT:?}/$target"
    mkdir -p "$OUT_ROOT/$target"
    cp -R dist "$OUT_ROOT/$target/dist" || {
        echo "✗ target=$target artifact archive failed"
        failed+=("$target")
        continue
    }
    echo "✓ target=$target build + assertions passed ($((SECONDS - started))s), artifact → $OUT_ROOT/$target/dist"
    passed+=("$target")
done

echo ""
echo "==== Recheck archived artifacts (rerun gates against each target's own dist) ===="
contains() {
    local needle="$1"
    shift
    local item
    for item in "$@"; do
        [ "$item" = "$needle" ] && return 0
    done
    return 1
}
for target in "${TARGETS[@]}"; do
    if ! contains "$target" ${passed[@]+"${passed[@]}"}; then
        echo "✗ target=$target has no archived artifact (this target failed earlier)"
        continue
    fi
    site="$(site_url_for "$target")"
    if node scripts/gates/verify-deploy-artifacts.mjs "$OUT_ROOT/$target/dist" --target "$target" --expect-site "$site" >/dev/null 2>&1; then
        echo "  PASS target=$target artifact=$OUT_ROOT/$target/dist"
    else
        echo "  FAIL target=$target artifact=$OUT_ROOT/$target/dist"
        failed+=("$target(recheck)")
    fi
done

total=${#TARGETS[@]}
okcount=${#passed[@]}
echo ""
if [ "$okcount" -eq "$total" ]; then
    echo "$okcount/$total target PASS"
    exit 0
fi
echo "FAIL: $okcount/$total targets PASS (failed: ${failed[*]-})"
exit 1
