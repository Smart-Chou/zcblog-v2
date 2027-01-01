import { beforeAll, describe, expect, it } from "vitest";
import config from "../../../astro.config.mjs";
import { createMarkdownProcessor } from "@astrojs/markdown-remark";
import remarkGfm from "remark-gfm";
import remarkCjkFriendly from "remark-cjk-friendly/parseOnly";
import remarkCjkFriendlyGfmStrikethrough from "remark-cjk-friendly-gfm-strikethrough/parseOnly";

const remarkPlugins = (config as any).markdown.processor.options.remarkPlugins as any[];

function pluginOf(entry: any) {
    return Array.isArray(entry) ? entry[0] : entry;
}

function countTag(html: string, tag: string) {
    return (html.match(new RegExp(`<${tag}>`, "g")) ?? []).length;
}

describe("CJK-friendly remark plugins", () => {
    let render: (markdown: string) => Promise<string>;

    beforeAll(async () => {
        const processor = await createMarkdownProcessor({ remarkPlugins });
        render = async (markdown) => (await processor.render(markdown)).code;
    });

    it("registers both parseOnly plugins right after remarkGfm", () => {
        const gfmIndex = remarkPlugins.findIndex((entry) => pluginOf(entry) === remarkGfm);
        expect(gfmIndex).toBeGreaterThanOrEqual(0);
        expect(pluginOf(remarkPlugins[gfmIndex + 1])).toBe(remarkCjkFriendly);
        expect(pluginOf(remarkPlugins[gfmIndex + 2])).toBe(remarkCjkFriendlyGfmStrikethrough);
    });

    const emphasisCases = [
        ["这是一个**示例术语（ABC）**说明文本。", "示例术语（ABC）"],
        ["点击下方的**「下一步」**按钮继续操作。", "「下一步」"],
        ["两者必须对**“目标格式与取值范围”**达成一致。", "“目标格式与取值范围”"],
        ["三维坐标通常记作**（层，行，列）**：用于定位元素。", "（层，行，列）"],
        ["**为什么这里会失效？**因为闭合符无法识别。", "为什么这里会失效？"],
    ];

    it.each(emphasisCases)(
        "parses full-width punctuation boundary emphasis: %s",
        async (input, inner) => {
            const html = await render(input);
            expect(countTag(html, "strong")).toBe(1);
            expect(html).toContain(`<strong>${inner}</strong>`);
            expect(html).not.toContain("**");
        },
    );

    it("parses two independent emphasis spans in one sentence", async () => {
        const html = await render("分别介绍了**概念甲（A）**和**概念乙（B）**两种方案。");
        expect(countTag(html, "strong")).toBe(2);
        expect(html).toContain("<strong>概念甲（A）</strong>");
        expect(html).toContain("<strong>概念乙（B）</strong>");
        expect(html).toContain("</strong>和<strong>");
        expect(html).not.toContain("**");
    });

    it.each([
        ["~~废弃方案（旧）~~说明", "废弃方案（旧）"],
        ["~~「旧按钮」~~继续", "「旧按钮」"],
    ])("parses GFM strikethrough with full-width punctuation: %s", async (input, inner) => {
        const html = await render(input);
        expect(countTag(html, "del")).toBe(1);
        expect(html).toContain(`<del>${inner}</del>`);
        expect(countTag(html, "sub")).toBe(0);
    });

    it("keeps ASCII emphasis and strikethrough intact", async () => {
        const html = await render("**bold** *em* ~~del~~");
        expect(html).toContain("<strong>bold</strong>");
        expect(html).toContain("<em>em</em>");
        expect(html).toContain("<del>del</del>");
    });

    it("keeps emphasis markers inside inline code literal", async () => {
        const html = await render("`**not bold**`");
        expect(countTag(html, "code")).toBe(1);
        expect(html).toContain("<code>**not bold**</code>");
        expect(countTag(html, "strong")).toBe(0);
    });

    it("keeps CJK emphasis and existing inline syntax working", async () => {
        const html = await render("**真加粗** ==高亮== ~下标~");
        expect(html).toContain("<strong>真加粗</strong>");
        expect(html).toMatch(/<mark>\s*高亮\s*<\/mark>/);
        // GFM single-tilde strikethrough already resolved ~下标~ to <del> before these plugins were added.
        expect(html).toContain("<del>下标</del>");
    });
});
