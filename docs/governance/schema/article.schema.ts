/**
 * G1 产出物 · Article 内容模型契约 **v6**（G2 复核后定稿 v4；M5-12 增补 series/seriesOrder，D-0145；
 * M8-7a 增补可选 category，D-0162）
 *
 * 落点：`src/content.config.ts`（Astro Content Collections）
 * 依据：`docs/content-inventory.md` 的实测数字 + 红队五轮整改 + G2 的 kind 实验（D-0028）
 *
 * v5 → v6 变更摘要（D-0162）：
 *   · 增补可选 `category`（URL slug，ASCII 小写 kebab，≤24）；已有文章不回填
 *   · 零分类 = 零 `/categories/` 路由、零徽章；旧 v1 的 `category: 日常` 由归一化脚本丢弃
 *
 * v4 → v5 变更摘要（D-0145）：
 *   · 增补可选 `series`（URL slug，ASCII 小写 kebab，≤48）与 `seriesOrder`（int 0..999）；
 *     展示名由 slug 派生，不加 `seriesTitle`、不加站点级系列注册表 —— 回填成本最低
 *   · 系列路由按内容生成：零 series = 零 `/series/` 路由（不产出空壳页）
 *
 * v1 → v4 变更摘要：
 *   · 修正 import：本仓 Astro 3.x/7.x 的 `z` 来自 `astro/zod`，不是 `astro:content`
 *   · 约束分两层：**硬约束只保证「不炸构建」，软规范交给 lint 脚本**（description 硬约束为 min(1)）
 *   · 封面 `url: ""` 与缺失字段都合法，由代码回退站点默认图
 *   · 移除 V1 不做的 `series` / `paid` / **`kind`**（kind 实测 78% guide，且 V1 无消费方）
 *   · **保留** `toc` / `donate` / `author`（默认 true）——模板用真值判断，删除会让 86 篇文章页静默失去目录/赞赏/作者卡
 *   · `features` 只保留 6 个真实出现过的开关；tabs / fancybox / reveal 归站点级配置
 *   · `z.object(...).strict()`：未声明键直接报错，堵住「遗留字段构建不报错」的漏洞
 *
 * 三条设计原则：
 *   1. 默认值不落盘——只有覆盖默认行为时才写进 frontmatter。
 *   2. 一个字段承载一类信息。
 *   3. **不加没有区分度的维度，也不加 V1 没有消费方的字段**——`category` 已由 M8-7a 以可选字段加入，但不要求存量回填。
 */
import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

/**
 * 单篇可选渲染器。实测 86 篇里只有这 6 个出现过：
 * mermaid 73 / mathjax 72 / plantuml 71 / katex 71 / chart 71 / markmap 71。
 * tabs / fancybox / reveal 实测 0 次，属站点级默认行为，不进 frontmatter。
 */
const FEATURE = ["mermaid", "mathjax", "katex", "plantuml", "chart", "markmap"] as const;

export const article = defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/article" }),
    schema: ({ image }) =>
        z.object({
            /* ── 必填 ───────────────────────────────────────────── */

            // 现状 0 篇超 60。上限 60 是 SERP 截断线，超过只是不好看，不该炸构建。
            /** 硬约束只管「非空」。60 字是质量规范（SEO/OG 截断），交给 lint —— D-0035 */
            title: z.string().min(1),

            /**
             * 硬约束 1–200：只保证「非空、不炸」。
             * 软规范 60–160 由 `scripts/lint-frontmatter.mjs` 检查（**脚本已就位**，G4 接进 CI 时以 warning 执行）。
             * v2 曾写 min(20)，实测 7 篇只有 4–13 字（reset-network 4、live2d 5、
             * initialize-cloud-disk 6、vps-command 8、meilisearch 11、php-random-picture 11、
             * handsome-beautify-record 13）——那是把内容债搬进构建约束，不是降级到 lint。
             */
            description: z.string().min(1).max(200),

            pubDate: z.coerce.date(),

            /** 0..6。现状被模板钉死为 6；放开上限，不设下限（单篇 tag 页是薄内容）。 */
            tags: z.array(z.string().min(1)).max(6).default([]),

            /* ── 可选（默认值不落盘）───────────────────────────── */

            /** 导语，渲染在正文开头与列表卡。现状 74 篇有，5 篇超 200（最长 278）。 */
            summary: z.string().max(300).optional(),

            upDate: z.coerce.date().optional(),

            /** M5-12 · D-0145：系列 slug（ASCII 小写 kebab ≤48）；不写 = 不属于任何系列 */
            series: z
                .string()
                .min(1)
                .max(48)
                .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
                .optional(),

            /** M5-12 · D-0145：系列内升序；缺省排在已编号文章之后 */
            seriesOrder: z.number().int().min(0).max(999).optional(),

            /** M8-7a · D-0162：分类 slug（ASCII 小写 kebab ≤24）；不写 = 未分类 */
            category: z
                .string()
                .min(1)
                .max(24)
                .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
                .optional(),

            /**
             * 双语机制不变：`<slug>-en.md` + lang:en → /en/article/<slug>/，
             * 禁用 `.en.md`（Astro 内容层吞句点）。全缺省 = 还没写翻译。
             */
            lang: z.enum(["zh", "en"]).default("zh"),

            /**
             * 封面。现状：57 篇 `url: ""`、3 篇无 image、16 篇相对路径、10 篇远程。
             * 空串必须合法（否则 60 篇直接炸），由代码回退站点默认图；
             * 相对路径**合法**（D-0029：V1 保留 22 处，靠构建断言兜底；新增相对图才该红）。
             */
            image: z
                .object({
                    url: z.preprocess(
                        (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
                        z.union([image(), z.string().url()]).optional(),
                    ),
                    alt: z.string().default(""),
                })
                .optional(),

            /** 需要额外渲染器时才写。空数组 = 全部关闭（等同现状的 false）。 */
            features: z.array(z.enum(FEATURE)).default([]),

            draft: z.boolean().default(false),

            /** 现状：72 篇显式 `true`、1 篇显式 `false`（expressive-code），共 73 篇含键；默认 true，保留为单篇覆盖开关。 */
            waline: z.boolean().default(true),

            /*
             * ── 渲染开关：必须保留 ────────────────────────────────
             * v2 以「实测使用率 0」为由删掉了这三个，这是错的：
             * 没人显式写 ≠ 默认没生效。模板用的是真值判断
             * （MarkdownLayout.astro:169-172 `frontmatter.toc && <Toc/>`），
             * 字段一旦 undefined，86 篇文章页会同时失去目录 / 赞赏 / 作者卡。
             */
            toc: z.boolean().default(true),
            donate: z.boolean().default(true),
            author: z.boolean().default(true),
        })
        .strict(),
});

/* ── 站点级默认（不进 frontmatter）───────────────────────────────
 * tabs / fancybox / reveal 现状由 schema 默认值控制（true / true / false），
 * 86 篇里没有一篇显式写过，迁移后统一由 `src/config/site.ts` 接管，行为不变。
 * 注意：toc / donate / author **不属于这一类**——它们必须留在 schema 里，
 * 因为模板对它们做真值判断，删除即等于全站关闭（见字段处注释）。
 */

/* ── 迁移映射表（旧 → 新）───────────────────────────────────────
 *
 * 变更                                          篇数    方式
 * ──────────────────────────────────────────────────────────────
 * sticky 删除                                     77     脚本
 * mermaid / mathjax / katex / plantuml / chart / markmap  71–73  脚本 → features[]
 *   （只写值为 true 的，false 一律不落盘）
 * type / palette / rendering / references          0      **不存在于任何文章**
 *   （只出现在 assets/coverimage/*-cover-prompt.md 这类无 pubDate 的素材文件里）
 * category                                           1     脚本删除
 * image.url 空串                                  57     **不改**（schema 已合法化，走站点默认图）
 * image.url 相对路径                              16     **不改**（D-0029：A3 + 构建断言兜底）
 * description < 60 字                             12     **人工改写**（脚本截断会毁语义）
 * summary > 200 字                                 5     保留（新上限 300）
 * category / sticky / 6 个 render 键 / tabs 等      见上   脚本删除或转 features
 * ──────────────────────────────────────────────────────────────
 * 去重后：**78 篇**会被改动（含 legacy 键的篇数），8 篇无需改动。
 * `kind` 已从契约移除（D-0028），**不再需要任何人工标注**。
 * 迁移脚本：`scripts/migrate-frontmatter.py`（默认 dry-run，--apply 才写盘）
 */
