#!/usr/bin/env node
/**
 * Series feature e2e fixed-content build (M5-12 · D-0145)
 *
 * Why needed: `/series/` is a **content-generated** route — production content repo currently has 0 posts of `series`
 * (backfill belongs to M5-13), so the route doesn't exist in real builds; e2e assertions can never run.
 * Same problem, same solution as page-level visual baseline (`scripts/visual/build-pages-baseline.mjs`):
 * Same solution: build a dist using the fixed content in `e2e/fixtures/series/`, then have Playwright
 * run against `astro preview`.
 *
 *  · CONTENT_ARTICLE_BASE → fixed fixtures (otherwise reads private content repo's 89 posts)
 *  · CONTENT_ARTICLE_BASE → fixed fixture (otherwise it reads 89 articles from the private content repo)
 *  · ARTICLE_REPO_PATH → nonexistent path (otherwise `git-date.ts` will read content repo git log on this machine)
 *
 *  (node scripts/series/build-e2e-fixture.mjs runs it first, then playwright)
 * Fixtures must include upDate: otherwise modifiedTime falls back to pnpm series:e2e, causing DOM differences between builds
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
