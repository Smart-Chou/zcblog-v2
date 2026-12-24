import { execSync } from "child_process";
import { existsSync, statSync } from "fs";
import os from "os";
import path from "path";

/** Cache git commit date query results to avoid repeated shell commands */
const cache = new Map<string, Date | null>();

/** Article standalone repo local path: CI sets via ARTICLE_REPO_PATH; local default ~/Documents/WebSiteCode/zcblog-articles (only effective when directory exists) */
const ARTICLE_REPO =
    process.env.ARTICLE_REPO_PATH ||
    path.join(os.homedir(), "Documents", "WebSiteCode", "zcblog-articles");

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
 * 1. Article files → private article repository git log (local applies to both dev / CI)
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
    const fileName = isArticle ? path.basename(relativePath) : relativePath;

    if (isArticle && isGitRepo(ARTICLE_REPO)) {
        const isoDate = gitLogDate(ARTICLE_REPO, fileName);
        if (isoDate) {
            const date = new Date(isoDate);
            if (!isNaN(date.getTime())) {
                cache.set(relativePath, date);
                return date;
            }
        }
    }

    if (!isArticle) {
        const isoDate = gitLogDate(process.cwd(), fileName);
        if (isoDate) {
            const date = new Date(isoDate);
            if (!isNaN(date.getTime())) {
                cache.set(relativePath, date);
                return date;
            }
        }
    }

    try {
        const absPath = path.join(process.cwd(), relativePath);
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
