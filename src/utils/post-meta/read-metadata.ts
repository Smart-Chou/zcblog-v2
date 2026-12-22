import { statSync, readFileSync, type Stats } from "fs";
import path from "path";

export function readMetadata(postId: string) {
    if (!postId) {
        console.error("Invalid post ID");
        return {
            content: null,
            mtime: null,
        };
    }

    let filePath = path.join(process.cwd(), "src", "content", "article", postId);

    const extensions = [".md", ".mdx", ""];
    let fileContent: string | null = null;
    let fileStats: Stats | null = null;

    for (const ext of extensions) {
        const tryPath = filePath + ext;
        try {
            fileStats = statSync(tryPath);
            fileContent = readFileSync(tryPath, "utf-8");
            filePath = tryPath;
            break;
        } catch (err) {
            continue;
        }
    }

    return {
        content: fileContent,
        mtime: fileStats?.mtime || null,
    };
}

export function findSecondDash(text: string): number {
    const dashPattern = /^---\s*$/gm;
    let match: RegExpExecArray | null;
    let count = 0;
    while ((match = dashPattern.exec(text)) !== null) {
        count++;
        if (count === 2) {
            return match.index;
        }
    }
    return -1;
}
