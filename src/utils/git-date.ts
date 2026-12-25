import { execSync } from "child_process";
import { existsSync, statSync } from "fs";
import path from "path";

/** Cache git commit date query results to avoid repeated shell commands */
const cache = new Map<string, Date | null>();

/**
 * Optional override for the article git history location.
 * Unset: articles are resolved from the current repository (local articles are tracked here).
 * Set to a non-existent path (visual/series fixtures): git history lookup is skipped so rendering
 * only depends on frontmatter dates and filesystem mtime.
 */
const ARTICLE_REPO_OVERRIDE = process.env.ARTICLE_REPO_PATH;

const isGitRepo = (dir: string) => existsSync(path.join(dir, ".git"));

function gitLogDate(repoPath: string, fileName: string): string | null {
    try {
        const result = execSync(`git log --follow -1 --format=%aI -- "${fileName}"`, {
            encoding: "utf-8",
            cwd: repoPath,
            stdio: ["pipe", "pipe", "pipe"],
        }).trim();
        return result || null;
    } catch {
        return null;
    }
}

/**
 * Get file last commit date in git repo
 *
 * Strategy (by priority):
 * 1. Article files → git log in the current repository (or ARTICLE_REPO_PATH when explicitly set)
 * 2. Other files → current repository git log
 * 3. All fail → filesystem mtime
 *
 * @param relativePath File path relative to the project root, e.g. "src/content/article/foo.md"
 * @returns Last commit date; returns null on failure
 */
export function getGitCommitDate(relativePath: string): Date | null {
    if (cache.has(relativePath)) {
        return cache.get(relativePath)!;
    }

    const isArticle = relativePath.startsWith("src/content/article/");
    const currentRepo = process.cwd();

    if (isArticle) {
        const repoPath = ARTICLE_REPO_OVERRIDE || currentRepo;
        const fileName = ARTICLE_REPO_OVERRIDE ? path.basename(relativePath) : relativePath;
        const isoDate = isGitRepo(repoPath) ? gitLogDate(repoPath, fileName) : null;
        if (isoDate) {
            const date = new Date(isoDate);
            if (!isNaN(date.getTime())) {
                cache.set(relativePath, date);
                return date;
            }
        }
    }

    if (!isArticle) {
        const isoDate = gitLogDate(currentRepo, relativePath);
        if (isoDate) {
            const date = new Date(isoDate);
            if (!isNaN(date.getTime())) {
                cache.set(relativePath, date);
                return date;
            }
        }
    }

    try {
        const absPath = path.join(currentRepo, relativePath);
        const stats = statSync(absPath);
        cache.set(relativePath, stats.mtime);
        return stats.mtime;
    } catch {}

    cache.set(relativePath, null);
    return null;
}

/** Clear cache (mainly for testing) */
export function clearGitDateCache(): void {
    cache.clear();
}
