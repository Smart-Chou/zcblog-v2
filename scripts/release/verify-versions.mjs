#!/usr/bin/env node
// M4-4 · Version lockstep + tag consistency check (read-only)
//
// Usage:
//   node scripts/release/verify-versions.mjs # Three packs same version + config cross-check
//   node scripts/release/verify-versions.mjs --tag v2.1.0 # Extra tag and version match (for CI)
//   node scripts/release/verify-versions.mjs --json
//
// Exit codes: 0 = pass (WARN does not block), 1 = lockstep broken / tag mismatch / config error.
import { checkVersions, makeCollector, report } from "./lib.mjs";

const argv = process.argv.slice(2);
const json = argv.includes("--json");
const tagArg = (() => {
    const inline = argv.find((a) => a.startsWith("--tag="));
    if (inline) return inline.slice("--tag=".length);
    const i = argv.indexOf("--tag");
    return i === -1 ? null : (argv[i + 1] ?? null);
})();

const c = makeCollector();
const { versions } = checkVersions(c, { tag: tagArg });

const ok = report("Version lockstep / tag consistency", c.results, {
    json,
    extra: { version: versions[0] ?? null, tag: tagArg },
});
process.exit(ok ? 0 : 1);
