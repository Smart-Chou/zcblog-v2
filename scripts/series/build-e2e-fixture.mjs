#!/usr/bin/env node
/**
 * `/series/` is content-generated, so real builds have no posts with `series`; build a dist from `e2e/fixtures/series/` and run Playwright against `astro preview`.
 * CONTENT_ARTICLE_BASE points at fixtures, ARTICLE_REPO_PATH at a nonexistent path; fixtures must include upDate or modifiedTime falls back to pnpm series:e2e, causing DOM differences.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const FIXTURE_DIR = "e2e/fixtures/series/content/article";
const fixturePath = path.join(ROOT, FIXTURE_DIR);

let files;
try {
    files = readdirSync(fixturePath).filter(
        (name) => name.endsWith(".md") || name.endsWith(".mdx"),
    );
} catch {
    console.error(`✗ Missing series fixture content directory:${FIXTURE_DIR}`);
    process.exit(1);
}

if (files.length === 0) {
    console.error(`✗ ${FIXTURE_DIR} has no posts, series routes will not be generated`);
    process.exit(1);
}

// Fixtures must include upDate: otherwise modifiedTime falls back to `new Date()`, so the DOM differs between two builds.
const missingUpDate = files.filter((file) => {
    const head = readFileSync(path.join(fixturePath, file), "utf8").split("---")[1] ?? "";
    return !/^upDate:/m.test(head);
});
if (missingUpDate.length > 0) {
    console.error(`✗ Fixture posts missing upDate:${missingUpDate.join(", ")}`);
    process.exit(1);
}

const withSeries = files.filter((file) => {
    const head = readFileSync(path.join(fixturePath, file), "utf8").split("---")[1] ?? "";
    return /^series:/m.test(head);
});
if (withSeries.length === 0) {
    console.error(`✗ No fixture post has series (e2e cannot assert)`);
    process.exit(1);
}

const astroBin = path.join(ROOT, "node_modules", ".bin", "astro");
console.log(
    `▶ Series e2e build:${files.length} fixture posts (${withSeries.length} with series) → dist/`,
);

const result = spawnSync(astroBin, ["build"], {
    cwd: ROOT,
    stdio: "inherit",
    env: {
        ...process.env,
        CONTENT_ARTICLE_BASE: FIXTURE_DIR,
        ARTICLE_REPO_PATH: path.join(ROOT, ".series-e2e-no-content-repo"),
        CI: process.env.CI ?? "",
    },
});

process.exit(result.status ?? 1);
