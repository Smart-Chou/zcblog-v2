#!/usr/bin/env node
/**
 * S4 build assertions (CI gate): A1 / A11 / A13 + pagefind artifact integrity
 *
 * Why a separate script: `astro build` success!= artifact correctness. Past issues: "build succeeded but
 * 4 fewer posts" and "features consumer missing caused mermaid to silently disappear",
 * both only detectable by scanning artifacts.
 *
 * Usage: node scripts/verify-build.mjs [dist] [contentDir]
 * Exit codes: 0 = all pass; 1 = failures present
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDraftMarkdown } from "./lib/frontmatter.mjs";

const DIST = process.argv[2] ?? "dist";
const CONTENT = process.argv[3] ?? "src/content/article";

const contentFiles = existsSync(CONTENT)
    ? readdirSync(CONTENT).filter((f) => f.endsWith(".md") || f.endsWith(".mdx"))
    : [];
const draftFiles = contentFiles.filter((file) =>
    isDraftMarkdown(readFileSync(join(CONTENT, file), "utf8")),
);

// When env vars not explicitly provided, calculate from actual post count in content dir; CI can pass fixed expected value.
const EXPECT_CONTENT = Number(process.env.EXPECT_CONTENT ?? contentFiles.length);
const EXPECT_ARTICLES = Number(
    process.env.EXPECT_ARTICLES ?? contentFiles.length - draftFiles.length,
);

let failed = 0;
const pass = (msg) => console.log(`  ✓ ${msg}`);
const fail = (msg) => {
    failed++;
    console.log(`  ✗ ${msg}`);
};

/**
 * A13 sampling. The two types of criteria must be kept separate; do not conflate them into 'substring occurrence count':
 *  render — actual rendering container in the artifact (class quotes preserved by the collapse script)
 *  asset — script/style assets for features declared on the page (proves consumers exist, not rendering)
 * Where render is used, don't fall back to feature-name substring matching: body text, headings, TOC anchors, and chunk filenames will all match.
 */
const FEATURE_SAMPLES = [
    { slug: "beszel-server-monitoring-guide", render: { 'class="mermaid"': 1 } },
    // expressive-code declares [mermaid, mathjax], but the body text has no diagrams or formulas, so the render criterion is not met;
    // asset only proves script tag present, not that MathJax mounted (render correctness covered by e2e).
    { slug: "expressive-code", asset: { "tex-chtml.min.js": 1 } },
    {
        slug: "blog-feature-demo",
        render: {
            'class="mermaid"': 2,
            'class="katex-display"': 2,
            'class="plantuml-diagram"': 2,
            'class="chart-container"': 2,
            'class="markmap-container"': 1,
        },
    },
];

function count(haystack, needle) {
    let n = 0;
    let i = haystack.indexOf(needle);
    while (i !== -1) {
        n++;
        i = haystack.indexOf(needle, i + needle.length);
    }
    return n;
}

// ---------------------------------------------------------------- A1
console.log("A1 Full article output");
const articleRoot = join(DIST, "article");
const articleDirs = existsSync(articleRoot)
    ? readdirSync(articleRoot).filter((d) => {
          const p = join(articleRoot, d);
          return statSync(p).isDirectory() && existsSync(join(p, "index.html"));
      })
    : [];
if (articleDirs.length === EXPECT_ARTICLES) {
    pass(`dist/article produced ${articleDirs.length} posts (expected ${EXPECT_ARTICLES})`);
} else {
    fail(`dist/article produced ${articleDirs.length} posts, expected ${EXPECT_ARTICLES}`);
}
if (articleDirs.includes("paid-demo-local")) {
    fail("paid-demo-local found in artifacts (paid demo leak)");
} else {
    pass("No paid-demo-local");
}

// --------------------------------------------------------------- A11
console.log("A11 schema full compat (content post count)");
const mdFiles = contentFiles;
if (mdFiles.length === EXPECT_CONTENT) {
    pass(`Content repo ${mdFiles.length} posts all validated (expected ${EXPECT_CONTENT})`);
} else {
    fail(`Content repo ${mdFiles.length} posts, expected ${EXPECT_CONTENT}`);
}

// --------------------------------------------------------------- A13
// Sampling is "these posts that exist in content repo" not "repo must have these posts": external PRs can't access private repos,
// when falling back to fixtures these 3 posts won't all be present. So verify only those present, skip absent ones.
// But need a floor: zero sampled posts fails, to avoid "empty sampling" passing as success.
// Production build (deploy.yml) additionally sets A13_REQUIRE_ALL=1, requiring all 3 posts present — real content repo has them all,
// missing any indicates content pipeline issue, must not be masked by "skip".
const REQUIRE_ALL = process.env.A13_REQUIRE_ALL === "1";
console.log(
    `A13 features render parity (sample ${FEATURE_SAMPLES.length} posts${REQUIRE_ALL ? ", all required" : ""})`,
);
let sampled = 0;
for (const { slug, render = {}, asset = {} } of FEATURE_SAMPLES) {
    const file = join(DIST, "article", slug, "index.html");
    if (!existsSync(file)) {
        if (REQUIRE_ALL) fail(`${slug}: artifact missing (production build requires all)`);
        else console.log(`  - ${slug}: not in this content, skipped`);
        continue;
    }
    sampled += 1;
    const html = readFileSync(file, "utf-8").toLowerCase();
    const checks = [
        ...Object.entries(render).map(([marker, min]) => ({ kind: "render", marker, min })),
        ...Object.entries(asset).map(([marker, min]) => ({ kind: "asset", marker, min })),
    ];
    const missing = checks.filter(({ marker, min }) => count(html, marker) < min);
    if (missing.length === 0) {
        pass(`${slug}: ${checks.map(({ marker }) => marker).join(" / ")} all present in`);
    } else {
        fail(
            `${slug}: missing ${missing
                .map(({ kind, marker, min }) => `${kind} ${marker} (requires ≥${min})`)
                .join(" / ")}`,
        );
    }
}
if (REQUIRE_ALL && sampled < FEATURE_SAMPLES.length) {
    fail(
        `A13 only sampled ${sampled}/${FEATURE_SAMPLES.length} posts, production build requires all present`,
    );
} else if (sampled === 0) {
    fail(
        `A13 sample all absent (${FEATURE_SAMPLES.map(({ slug }) => slug).join(" / ")}) — none sampled, A13 not truly verified`,
    );
} else {
    pass(`A13 actually sampled ${sampled} posts`);
}

// ------------------------------------------------------- pagefind artifacts
console.log("pagefind index");
const pfEntry = join(DIST, "pagefind", "pagefind-entry.json");
const fragDir = join(DIST, "pagefind", "fragment");
if (existsSync(pfEntry)) {
    pass("pagefind-entry.json exists");
} else {
    fail("pagefind-entry.json missing (search will be empty)");
}
const frags = existsSync(fragDir) ? readdirSync(fragDir).length : 0;
if (frags > 0) {
    pass(`fragment shard ${frags} items`);
} else {
    fail("fragment directory empty (index not generated)");
}

// -------------------------------------------------- A17 global style chain integrity
// 2026-10-30: `:root` block written before global.css @import, causing subsequent 8 style files
// entirely excluded from build (BaseLayout CSS dropped from 106KB to 34KB), build no error, requests no 404,
// manifested as "component styles gone". Guard this silent failure with three simplest traits.
console.log("A17 global style chain complete");
const cssDir = join(DIST, "assets");
const cssFiles = existsSync(cssDir) ? readdirSync(cssDir).filter((f) => f.endsWith(".css")) : [];
const cssBlob = cssFiles.map((f) => readFileSync(join(cssDir, f), "utf-8")).join("");
const cssTotal = cssBlob.length;
if (cssTotal > 60_000) {
    pass(`CSS total ${(cssTotal / 1024).toFixed(1)}KB (threshold 60KB)`);
} else {
    fail(
        `CSS total only ${(cssTotal / 1024).toFixed(1)}KB, global.css @import chain may have failed entirely`,
    );
}
for (const [marker, label] of [
    ["--color-bg:", "theme variables (variables.css)"],
    ["--pf-", "pagefind variables (@pagefind/component-ui/css)"],
    ["--search-text-subtle", "search styles (search-global.css)"],
]) {
    if (cssBlob.includes(marker)) {
        pass(`${label} entered build`);
    } else {
        fail(`${label} missing — check if @import in global.css is blocked by regular rules`);
    }
}

// ---------------------------------------------------------------- Summary
if (failed > 0) {
    console.log(`\n❌ Build assertion failed ${failed} Item`);
    process.exit(1);
}
console.log("\n✅ All build assertions passed");
