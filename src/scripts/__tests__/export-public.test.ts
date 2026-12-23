import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SOURCE = readFileSync(new URL("../../../scripts/export-public.mjs", import.meta.url), "utf8");

function extractBlock(name: string, open: string, close: string): string {
    const start = SOURCE.indexOf(`const ${name} = ${open}`);
    if (start === -1) throw new Error(`找不到 ${name}`);
    const end = SOURCE.indexOf(close, start);
    if (end === -1) throw new Error(`找不到 ${name} 的结尾`);
    return SOURCE.slice(start, end);
}

describe("export-public 源码守卫", () => {
    it("WORKFLOW_LABELS 不含已导出的 workflow", () => {
        const block = extractBlock("WORKFLOW_LABELS", "{", "\n};");
        const keys = [...block.matchAll(/^\s*(?:"([^"]+)"|([A-Za-z0-9_-]+)):\s/gm)].map(
            (match) => match[1] ?? match[2],
        );
        expect(keys.length).toBeGreaterThan(0);
        for (const exported of ["ci", "deploy", "friend-link", "release"]) {
            expect(keys).not.toContain(exported);
        }
    });

    it("DANGLING_REWRITES 没有改写 ci.yml 的正则", () => {
        const block = extractBlock("DANGLING_REWRITES", "[", "\n];");
        const lines = block.split("\n").filter((line) => /^\s*from:\s*\//.test(line));
        const regexes = lines.map((line) => {
            const match = line.match(/^\s*from:\s*\/(.+)\/([a-z]*),?\s*$/);
            if (!match) throw new Error(`无法解析 from 正则：${line}`);
            return new RegExp(match[1], match[2]);
        });
        expect(regexes.length).toBeGreaterThan(0);
        for (const regex of regexes) {
            for (const sample of ["ci.yml", ".github/workflows/ci.yml"]) {
                regex.lastIndex = 0;
                expect(regex.test(sample), `${regex} 不应匹配 ${sample}`).toBe(false);
            }
        }
    });
});
