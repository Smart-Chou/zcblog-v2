import { readdirSync, readFileSync } from "node:fs";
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

    it("RESIDUAL_CHECKS 展开 SECRET_RESIDUAL_CHECKS", () => {
        const block = extractBlock("RESIDUAL_CHECKS", "[", "\n];");
        expect(block).toContain("...SECRET_RESIDUAL_CHECKS");
    });

    it("scanResiduals 支持 accept 豁免", () => {
        const start = SOURCE.indexOf("function scanResiduals(");
        expect(start).toBeGreaterThan(-1);
        const end = SOURCE.indexOf("\nfunction ", start + 1);
        const body = SOURCE.slice(start, end === -1 ? undefined : end);
        expect(body).toContain("check.accept");
    });

    it("出口判定包含残留命中", () => {
        expect(SOURCE).toContain("residualFiles.size > 0");
    });

    it("preserveCjk 豁免 remark-cjk-friendly 夹具", () => {
        const start = SOURCE.indexOf("const preserveCjk =");
        expect(start).toBeGreaterThan(-1);
        const end = SOURCE.indexOf(";", start);
        const block = SOURCE.slice(start, end);
        expect(block).toContain("src/remark-plugin/__tests__/remark-cjk-friendly.test.ts");
    });

    it("Chinese/CJK characters 残留守卫豁免 remark-cjk-friendly 夹具", () => {
        const block = extractBlock("RESIDUAL_CHECKS", "[", "\n];");
        const entryStart = block.indexOf('"Chinese/CJK characters"');
        expect(entryStart).toBeGreaterThan(-1);
        const entryEnd = block.indexOf("\n    },", entryStart);
        expect(entryEnd).toBeGreaterThan(-1);
        const entry = block.slice(entryStart, entryEnd);
        expect(entry).toContain("src/remark-plugin/__tests__/remark-cjk-friendly.test.ts");
    });

    it("不再对 i18n 词典做逐文件改写", () => {
        expect(SOURCE).not.toContain("FILE_REWRITES");
        expect(SOURCE).not.toMatch(/file:\s*["']src\/data\/i18n\//);
        for (const id of ["i18n-title", "i18n-cover-alt", "i18n-description"]) {
            expect(SOURCE).not.toContain(`id: "${id}"`);
        }
    });

    it("10 份 i18n 词典的 site.subtitle 均为中性英文默认", () => {
        const dir = new URL("../../data/i18n/", import.meta.url);
        const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
        expect(files).toHaveLength(10);
        for (const name of files) {
            const dict = JSON.parse(readFileSync(new URL(name, dir), "utf8"));
            expect(dict.site.subtitle, name).toBe("Write your thoughts, fold this corner.");
        }
    });

    it("export-meta.json 写入逻辑存在且不参与计数", () => {
        expect(SOURCE).toContain("export-meta.json");
        expect(SOURCE).toContain("function buildExportMeta(");
        expect(SOURCE).toContain("files: exportedFiles.length");
    });

    it("export-meta 字段名集合固定", () => {
        const block = extractBlock("EXPORT_META_KEYS", "[", "\n];");
        const keys = [...block.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
        const expected = [
            "classes",
            "files",
            "generator",
            "sourceCommit",
            "sourceTag",
            "sourceVersion",
        ];
        expect(keys).toEqual(expected);
        const start = SOURCE.indexOf("function buildExportMeta(");
        expect(start).toBeGreaterThan(-1);
        const end = SOURCE.indexOf("\n}\n", start);
        const body = SOURCE.slice(start, end === -1 ? undefined : end);
        const objStart = body.indexOf("return {");
        expect(objStart).toBeGreaterThan(-1);
        const objEnd = body.indexOf("};", objStart);
        const literal = body.slice(objStart, objEnd);
        const returned = literal
            .split("\n")
            .map((line) => line.match(/^\s+([A-Za-z]+)\b/))
            .filter((match): match is RegExpMatchArray => Boolean(match))
            .map((match) => match[1])
            .sort();
        expect(returned).toEqual(expected);
    });

    it("export-meta 不写入时间戳", () => {
        const start = SOURCE.indexOf("function buildExportMeta(");
        expect(start).toBeGreaterThan(-1);
        const end = SOURCE.indexOf("\n}\n", start);
        const body = SOURCE.slice(start, end === -1 ? undefined : end);
        expect(body).not.toMatch(/\bDate\b/);
        expect(body).not.toContain("toISOString");
    });
});
