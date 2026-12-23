interface Post {
    id: string;
    slug?: string;
    collection: string;
    data: Record<string, any>;
    body?: string;
    [key: string]: any;
}

interface PostMeta {
    wordCount: number;
    readTime: string;
    modifiedTime: Date | string;
    excerpt: string;
}

import { existsSync } from "fs";
import { readMetadata, findSecondDash, generateSummary, calculateStats } from "./post-meta";
import { getGitCommitDate } from "./git-date";

const postMetaCache = new Map<string, PostMeta>();

export function resolveArticleFilePath(
    postId: string,
    exists: (path: string) => boolean = existsSync,
): string {
    const base = `src/content/article/${postId}`;
    if (exists(`${base}.md`)) return `${base}.md`;
    if (exists(`${base}.mdx`)) return `${base}.mdx`;
    return `${base}.md`;
}

export function getPostsWithMeta(post: Post): PostMeta {
    const postId = post.slug || post.id;
    const frontmatterDescription = post.data?.description || "";

    if (postMetaCache.has(postId)) {
        return postMetaCache.get(postId)!;
    }

    if (!postId) {
        console.error("Invalid post ID");
        return {
            wordCount: 0,
            readTime: "N/A",
            modifiedTime: post.data?.upDate || new Date(),
            excerpt: frontmatterDescription || "N/A",
        };
    }

    // Prefer post.body (if available) to avoid filesystem reads
    let content: string | null = null;

    if (post.body) {
        content = post.body;
    } else {
        // Fallback to filesystem read
        const fileData = readMetadata(postId);
        content = fileData.content;
    }

    // Determine modifiedTime, priority: frontmatter upDate > git commit time > filesystem mtime > current time
    const frontmatterUpDate = post.data?.upDate as Date | null | undefined;
    const filePath = resolveArticleFilePath(postId);
    const gitDate = getGitCommitDate(filePath);
    const fallbackMtime = gitDate ?? new Date();
    const mtime: Date | string = frontmatterUpDate ?? gitDate ?? fallbackMtime;

    if (!content) {
        console.error(`Error accessing content for post: ${post.id}`);
        return {
            wordCount: 0,
            readTime: "N/A",
            modifiedTime: mtime || post.data?.upDate || new Date(),
            excerpt: frontmatterDescription || "N/A",
        };
    }

    const { wordCount, readTime } = calculateStats(content);

    const secondDashIndex = findSecondDash(content);
    let contentForExcerpt = content;
    if (secondDashIndex !== -1) {
        contentForExcerpt = content.substring(secondDashIndex + 3).trim();
    }

    const excerpt = generateSummary(contentForExcerpt);
    const finalExcerpt = excerpt && excerpt !== "N/A" ? excerpt : frontmatterDescription || "N/A";

    const result: PostMeta = {
        wordCount,
        readTime,
        modifiedTime: mtime,
        excerpt: finalExcerpt,
    };

    postMetaCache.set(postId, result);

    return result;
}

/** Convenience wrapper: auto-fills slug from id and merges meta into the post object. */
export function enrichPost<T extends Post>(post: T): T & PostMeta & { slug: string } {
    const meta = getPostsWithMeta({ ...post, slug: post.id || post.slug });
    return { ...post, ...meta, slug: (post.id || post.slug)! };
}
