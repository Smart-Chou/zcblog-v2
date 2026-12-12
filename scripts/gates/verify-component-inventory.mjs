#!/usr/bin/env node
/**
 * verify-component-inventory.mjs — M2-1 组件清单门禁（P9 的分母）
 *
 * 判定 `blog2.0/docs/19-m2-plan.md` §3 M2-1 的前两件事：
 *   ① 从源码反推组件清单，冻结 P9 的分母：15 atoms（11 atom + 4 molecule）
 *      + 25 legacy UI + 10 page-organism 债（另有 1 个 layout 壳，见 I3）；
 *   ② `docs/component-inventory.json` 是唯一分母，清单与源码不一致即红。
 *
 * 判据
 *   I1 registry 可解析：`src/pages/design/_docs/index.ts` 的 DOCS 与 15 份 data/*.json 一一对应
 *   I2 atoms：清单里的 atom/molecule 记录 = registry 15 条；file 与 data.source 一致；
 *      doc_url = /design/atoms/<slug>/ 且页面存在
 *   I3 legacy UI：src/components/UI/*.astro 的每个文件都在清单里（25 个 ui + 1 个 layout 壳），
 *      ui 记录必须有 slug/file/layer/usage_count/doc_url/status，doc_url = /design/components/<slug>/；
 *      src/components/Content/*.astro 同样必须 100% 登记（目录为空时通过）
 *   I4 page-organism：src/components/Pages/*.astro 10 个全部登记（status=debt，不写文档）
 *   I5 slug：全局唯一；与 atom 同名的 legacy UI 必须加 `ui-` 前缀（ui-button / ui-card）
 *   I6 counts：清单自报的计数 = 门禁冻结的分母 = 源码实测
 *   I7 usage：usage_count / usage_tags 是快照；0 引用且 status 不是 dead 即红，
 *      page-organism 仅 PENDING_PAGE_ORGANISMS 白名单可豁免
 *   I8 设计层级：每条记录必须有 design_layer / design_layer_basis（§4.2 四问），
 *      新增 UI/Pages 文件未归层即 FAIL；map 多出文件也 FAIL
 *
 * 用法
 *   node scripts/gates/verify-component-inventory.mjs            # 校验
 *   node scripts/gates/verify-component-inventory.mjs --update   # 重算 usage 并重写清单
 *   node scripts/gates/verify-component-inventory.mjs --root <dir>  # 对临时副本跑（负向测试用）
 *
 * 退出码：0 = 全 PASS；1 = 有 FAIL
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ───────────────────────── 参数 ───────────────────────── */

const argv = process.argv.slice(2);
const argValue = (name) => {
    const index = argv.indexOf(name);
    return index >= 0 ? argv[index + 1] : undefined;
};
const scriptRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const repoRoot = path.resolve(argValue("--root") ?? scriptRoot);
const update = argv.includes("--update");
const rel = (p) => path.relative(repoRoot, p);

const INVENTORY_REL = "docs/component-inventory.json";
const REGISTRY_REL = "src/pages/design/_docs/index.ts";
const DATA_DIR_REL = "src/pages/design/_docs/data";
const ATOM_PAGE_DIR_REL = "src/pages/design/atoms";
const UI_DIR_REL = "src/components/UI";
const PAGES_DIR_REL = "src/components/Pages";
const CONTENT_DIR_REL = "src/components/Content";
const LEGACY_UI_SLUG_PREFIX = "ui-";

/** 冻结的分母：改这里 = 改 P9 的口径，必须走 decision-log。 */
/**
 * 2026-11-04 M2-2（D-0110）：`Pages/HomeContent.astro` 作为纯模板壳被消解进
 * `src/pages/index.astro` / `src/pages/en/index.astro` 并删除，page-organism 债
 * 12 → 11、total 48 → 47。这是**收紧**（分母只减不增），依据 `19-m2-plan.md`
 * §3 M2-2「消解进路由并在卡内删除该文件；§4.4 的 page-organism 债 -1」。
 */
/**
 * 冻结分母（P9）。改动这一行 = 一次显式的分母变更，必须同时说明新增/移除了什么。
 *
 * N-2b（2026-11-20）把 ui 24 → 26、total 51 → 53，新增两个组件：
 *   · `UI/Comments.astro`      —— 评论 provider 选路（waline / twikoo），
 *                                  替代四处调用点各自写 `waline.enable &&` 的重复判断
 *   · `UI/TwikooComment.astro` —— Twikoo 评论区实现（N-2b）
 * 两者都是**运行时装配壳**而不是视觉组件，故 status=pending、无 atom 归属。
 */
/**
 * dead-code-inventory（2026-12-12）：删除 0 引用的 `Pages/AlbumsContent.astro`，
 * page-organism 11 → 10、total 52 → 51。同卡删除的 `Content/TableOfContents.astro`
 * 从未进入扫描面与分母，不影响计数。
 */
const FROZEN_COUNTS = { atom: 11, molecule: 4, ui: 25, layout: 1, "page-organism": 10, total: 51 };

/**
 * 允许 0 引用但仍登记为 page-organism 的显式白名单。
 * 加一条 = 一次显式记账；不在表里的 0 引用 page-organism 一律判红。
 */
const PENDING_PAGE_ORGANISMS = new Set();

/** 唯一一个不进 UI 文档分母的 UI 文件：纯 slot 容器，无 props / 状态 / 样式。 */
const LAYOUT_SHELLS = {
    "src/components/UI/PostCardShell.astro":
        "纯 slot 容器（post-card 外壳），无 props / 状态 / 样式，不构成可文档化的 UI 组件（M2-1 记账）",
};

/**
 * 设计层级（DESIGN §4.2 归层四问），2026-12-07 补。
 *
 * 与 `layer` 的区别：`layer` 是 P9 的冻结分母桶（atom/molecule/ui/layout/page-organism），
 * `design_layer` 回答「它应该属于哪一层」，供补规格与换 token 排序。
 * 已文档化的 15 个 atom/molecule 直接取 `data.layer`，不进本表；其余 38 个必须在这里
 * 显式归层，新增 `UI/*.astro` 或 `Pages/*.astro` 时漏写 I8 即红。
 */
const DESIGN_LAYERS = {
    "src/components/UI/Archive.astro": ["atom", "单行日期+标题（Q4）"],
    "src/components/UI/Author.astro": ["organism", "~/config + Icon；D4 待 props"],
    "src/components/UI/Badge.astro": ["atom", "单 span + slot（Q4）"],
    "src/components/UI/Button.astro": ["atom", "单 a + slot；与 atom 重复"],
    "src/components/UI/Card.astro": ["atom", "单卡 surface；与 atom 重复"],
    "src/components/UI/CardGrid.astro": ["molecule", "组合 Card（Q3）"],
    "src/components/UI/Comments.astro": ["organism", "选路 + 两实现；D4"],
    "src/components/UI/Donate.astro": ["organism", "script + ~/config；D4"],
    "src/components/UI/DonatorsList.astro": ["organism", "~/data 适配器；D4"],
    "src/components/UI/EmptyState.astro": ["atom", "纯 props 渲染（Q4）"],
    "src/components/UI/EssayItem.astro": ["organism", "~/data 适配器；D4"],
    "src/components/UI/FriendApply.astro": ["organism", "表单 script + config；D4"],
    "src/components/UI/FriendCard.astro": ["atom", "纯 props 渲染（Q4）"],
    "src/components/UI/FriendPill.astro": ["atom", "单卡 + Icon（Q3）"],
    "src/components/UI/Heatmap.astro": ["atom", "容器；行为在页面层"],
    "src/components/UI/Hitokoto.astro": ["organism", "script 拉取（Q2）"],
    "src/components/UI/Notice.astro": ["organism", "script + ~/config；D4"],
    "src/components/UI/PageHeader.astro": ["atom", "标题/副标题（Q4）"],
    "src/components/UI/QrCard.astro": ["atom", "单卡 + Icon（Q3）"],
    "src/components/UI/Search.astro": ["organism", "script 弹窗（Q2）"],
    "src/components/UI/ServiceCard.astro": ["organism", "config + Icon；D4"],
    "src/components/UI/TwikooComment.astro": ["organism", "评论 script + config；D4"],
    "src/components/UI/TypewriterText.astro": ["organism", "script 动画（Q2）"],
    "src/components/UI/WalineComment.astro": ["organism", "评论 script + config；D4"],
    "src/components/UI/Watermark.astro": ["organism", "canvas script + config；D4"],
    "src/components/UI/PostCardShell.astro": ["layout", "纯 slot 容器"],
    "src/components/Pages/ArchivesContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/BangumiContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/BlogContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/DonateContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/DoubanContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/FriendsContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/ServicesContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/TagPostsContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/TagsIndexContent.astro": ["page", "路由名＝组件名，待消解"],
    "src/components/Pages/TalksContent.astro": ["page", "路由名＝组件名，待消解"],
};
const DESIGN_LAYER_VALUES = new Set(["atom", "molecule", "organism", "page", "layout"]);
const designFor = (file) => {
    const entry = DESIGN_LAYERS[file];
    return entry ? { layer: entry[0], basis: entry[1] } : null;
};

const SKIP_DIRS = new Set([
    "node_modules",
    "dist",
    ".git",
    ".astro",
    "test-results",
    "playwright-report",
    ".vite-cache",
    ".wrangler",
]);
const SOURCE_EXT = /\.(astro|ts|tsx|js|mjs)$/;

/* ───────────────────────── 工具 ───────────────────────── */

const problems = [];
const rows = [];
const addCheck = (id, title, ok, detail, detailProblems = []) => {
    rows.push({ id, title, ok, detail, problems: detailProblems });
    if (!ok) problems.push(...detailProblems.map((p) => `${id} ${p}`));
};

function walk(dir, out = []) {
    for (const name of readdirSync(dir)) {
        if (SKIP_DIRS.has(name)) continue;
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full, out);
        else out.push(full);
    }
    return out;
}

/** 目录下的 .astro 文件（仓库相对路径）；目录不存在或为空时返回空数组。 */
function astroFilesIn(dirRel) {
    const dir = path.join(repoRoot, dirRel);
    if (!existsSync(dir)) return [];
    return readdirSync(dir)
        .filter((name) => name.endsWith(".astro"))
        .map((name) => `${dirRel}/${name}`)
        .sort();
}

const toPosix = (p) => p.split(path.sep).join("/");

/** 生成物必须与 CI 的 `prettier --check .` 相容：写完就地格式化。 */
function formatWithPrettier(file) {
    const bin = path.join(repoRoot, "node_modules/.bin/prettier");
    if (!existsSync(bin)) return;
    const result = spawnSync(bin, ["--write", "--log-level", "warn", file], {
        cwd: repoRoot,
        stdio: "inherit",
    });
    if (result.status !== 0)
        console.error("prettier --write 失败：门禁值不受影响，但 CI 的 lint 会红");
}

/** 解析 registry：import 顺序 + DOCS 数组顺序 + 每份 data/*.json 的 slug。 */
function parseRegistry() {
    const file = path.join(repoRoot, REGISTRY_REL);
    if (!existsSync(file)) return { error: `${REGISTRY_REL} 不存在` };
    const source = readFileSync(file, "utf8");

    const imports = [
        ...source.matchAll(/import\s+([A-Za-z_$][\w$]*)\s+from\s+"\.\/data\/([a-z0-9-]+)\.json";/g),
    ].map((match) => ({ binding: match[1], slug: match[2] }));
    const docsBlock = source.match(
        /export const DOCS: DocEntry\[\] = \[([\s\S]*?)\] as unknown as DocEntry\[\];/,
    );
    if (!docsBlock)
        return {
            error: "index.ts 里找不到 `export const DOCS: DocEntry[] = [...] as unknown as DocEntry[];`",
        };
    const docOrder = docsBlock[1]
        .split("\n")
        .map((line) => line.trim().replace(/,$/, ""))
        .filter((line) => line.length > 0 && !line.startsWith("//"));

    const bindingToSlug = new Map(imports.map((item) => [item.binding, item.slug]));
    const order = docOrder.map((binding) => bindingToSlug.get(binding)).filter(Boolean);

    const slugProblems = [];
    if (imports.length !== 15)
        slugProblems.push(`data/*.json import ${imports.length} 个（应 15）`);
    if (order.length !== docOrder.length) {
        slugProblems.push(
            `DOCS 数组有 ${docOrder.length - order.length} 项没有对应的 data/*.json import`,
        );
    }
    const dup = order.filter((slug, index) => order.indexOf(slug) !== index);
    if (dup.length) slugProblems.push(`registry slug 重复：${[...new Set(dup)].join(", ")}`);

    const dataProblems = [];
    const docs = [];
    for (const slug of order) {
        const dataFile = path.join(repoRoot, DATA_DIR_REL, `${slug}.json`);
        if (!existsSync(dataFile)) {
            dataProblems.push(`缺数据文件 ${DATA_DIR_REL}/${slug}.json`);
            continue;
        }
        const data = JSON.parse(readFileSync(dataFile, "utf8"));
        if (data.slug !== slug) dataProblems.push(`${slug}.json 的 slug 是 "${data.slug}"`);
        docs.push({ slug, data, file: toPosix(path.relative(repoRoot, dataFile)) });
    }
    const extra = existsSync(path.join(repoRoot, DATA_DIR_REL))
        ? readdirSync(path.join(repoRoot, DATA_DIR_REL))
              .filter((name) => name.endsWith(".json"))
              .map((name) => name.replace(/\.json$/, ""))
              .filter((slug) => !order.includes(slug))
        : [];
    if (extra.length) dataProblems.push(`data/ 下有未注册的 JSON：${extra.join(", ")}`);

    return { source, order, docs, problems: [...slugProblems, ...dataProblems] };
}

/** import 说明符 → 仓库相对路径（只处理 ~/ 与相对路径）。 */
function resolveSpecifier(specifier, importerRel) {
    if (specifier.startsWith("~/"))
        return toPosix(path.posix.normalize(`src/${specifier.slice(2)}`));
    if (specifier.startsWith("./") || specifier.startsWith("../")) {
        const base = path.posix.dirname(importerRel);
        return toPosix(path.posix.normalize(path.posix.join(base, specifier)));
    }
    return null;
}

/** 组件在 src/ 下的引用点：import 的文件数（usage_count）+ 标签出现次数（usage_tags）。 */
function buildUsageIndex() {
    const index = new Map(); // targetRel → { files: Set, tags: number }
    const files = walk(path.join(repoRoot, "src")).filter((file) => SOURCE_EXT.test(file));
    for (const file of files) {
        const importerRel = toPosix(path.relative(repoRoot, file));
        const source = readFileSync(file, "utf8");
        const imports = [
            ...source.matchAll(
                /import\s+([A-Za-z_$][\w$]*)\s*(?:,\s*\{[^}]*\})?\s+from\s+["']([^"']+)["']/g,
            ),
        ];
        for (const [, binding, specifier] of imports) {
            const target = resolveSpecifier(specifier, importerRel);
            if (!target || target === importerRel) continue;
            const tags = (source.match(new RegExp(`<${binding}(?=[\\s/>])`, "g")) ?? []).length;
            const entry = index.get(target) ?? { files: new Set(), tags: 0 };
            entry.files.add(importerRel);
            entry.tags += tags;
            index.set(target, entry);
        }
    }
    return index;
}

const usageIndex = buildUsageIndex();
const usageOf = (fileRel) => {
    const entry = usageIndex.get(fileRel);
    return { usage_count: entry ? entry.files.size : 0, usage_tags: entry ? entry.tags : 0 };
};

const componentName = (fileRel) => path.posix.basename(fileRel, ".astro");
const slugFor = (name, atomSlugs) => {
    const base = name.toLowerCase();
    return atomSlugs.has(base) ? `${LEGACY_UI_SLUG_PREFIX}${base}` : base;
};

/* ───────────────────────── 生成清单 ───────────────────────── */

function buildInventory(registry) {
    const atomSlugs = new Set(registry.order);
    const components = [];

    for (const { slug, data } of registry.docs) {
        const file = data.source;
        components.push({
            slug,
            name: data.name,
            kind: data.layer,
            layer: data.layer,
            file,
            spec: data.spec,
            design_layer: data.layer,
            design_layer_basis: `${data.spec.replace(/^DESIGN\.md /, "")} · §4.5 归层表`,
            doc_url: `/design/atoms/${slug}/`,
            doc_page: `${ATOM_PAGE_DIR_REL}/${slug}.astro`,
            status: "documented",
            ...usageOf(file),
        });
    }

    const uiFiles = readdirSync(path.join(repoRoot, UI_DIR_REL))
        .filter((name) => name.endsWith(".astro"))
        .sort()
        .map((name) => `${UI_DIR_REL}/${name}`);

    for (const file of uiFiles) {
        if (LAYOUT_SHELLS[file]) continue;
        const name = componentName(file);
        const slug = slugFor(name, atomSlugs);
        const design = designFor(file);
        components.push({
            slug,
            name,
            kind: "ui",
            layer: "ui",
            file,
            design_layer: design?.layer ?? null,
            design_layer_basis: design?.basis ?? null,
            doc_url: `/design/components/${slug}/`,
            doc_page: null,
            status: "pending",
            ...usageOf(file),
        });
    }

    for (const file of Object.keys(LAYOUT_SHELLS).sort()) {
        const name = componentName(file);
        const design = designFor(file);
        components.push({
            slug: slugFor(name, atomSlugs),
            name,
            kind: null,
            layer: "layout",
            file,
            design_layer: design?.layer ?? null,
            design_layer_basis: design?.basis ?? null,
            doc_url: null,
            doc_page: null,
            status: "excluded",
            reason: LAYOUT_SHELLS[file],
            ...usageOf(file),
        });
    }

    const organismFiles = readdirSync(path.join(repoRoot, PAGES_DIR_REL))
        .filter((name) => name.endsWith(".astro"))
        .sort()
        .map((name) => `${PAGES_DIR_REL}/${name}`);

    for (const file of organismFiles) {
        const name = componentName(file);
        const design = designFor(file);
        components.push({
            slug: slugFor(name, atomSlugs),
            name,
            kind: null,
            layer: "page-organism",
            file,
            design_layer: design?.layer ?? null,
            design_layer_basis: design?.basis ?? null,
            doc_url: null,
            doc_page: null,
            status: "debt",
            ...usageOf(file),
        });
    }

    const counts = {};
    for (const component of components)
        counts[component.layer] = (counts[component.layer] ?? 0) + 1;
    counts.total = components.length;

    return {
        version: 1,
        generated_by: "node scripts/gates/verify-component-inventory.mjs --update",
        note: "P9 的唯一分母。组件集合、slug、doc_url、design_layer 由 verify-component-inventory.mjs 冻结；usage_count/usage_tags 是快照，只允许 --update 重写。",
        counts,
        slug_rules: {
            atom: "atom/molecule 保持短名：button / card / pagination（15 条 = M1-6 的 12 条 + M8-6-0 的 3 条）",
            ui: "legacy UI 与 atom 同名时加 `ui-` 前缀：ui-button / ui-card；其余同 atom 规则",
            layout: "UI/ 下无 props / 状态 / 样式的纯 slot 容器不进 UI 文档分母，status=excluded 并写 reason",
            doc_url: { atom: "/design/atoms/<slug>/", ui: "/design/components/<slug>/" },
        },
        components,
    };
}

/** 对比清单时忽略 usage 快照（它是会变的测量值）。 */
const withoutUsage = (inventory) => ({
    ...inventory,
    components: inventory.components.map(({ usage_count, usage_tags, ...rest }) => rest),
});

/* ───────────────────────── 读取 registry + 清单 ───────────────────────── */

const registry = parseRegistry();
if (registry.error) {
    console.error(`FATAL ${registry.error}`);
    process.exit(1);
}

const generated = buildInventory(registry);
const inventoryPath = path.join(repoRoot, INVENTORY_REL);

if (update) {
    writeFileSync(inventoryPath, `${JSON.stringify(generated, null, 4)}\n`, "utf8");
    formatWithPrettier(inventoryPath);
    console.log(`更新 ${INVENTORY_REL}：${generated.components.length} 个组件`);
    for (const [layer, count] of Object.entries(generated.counts))
        console.log(`  ${layer.padEnd(14)} ${count}`);
    process.exit(0);
}

if (!existsSync(inventoryPath)) {
    console.error(
        `FATAL 缺 ${INVENTORY_REL}；先跑 node scripts/gates/verify-component-inventory.mjs --update`,
    );
    process.exit(1);
}
const inventory = JSON.parse(readFileSync(inventoryPath, "utf8"));
const components = Array.isArray(inventory.components) ? inventory.components : [];

/* ───────────────────────── I1 registry ───────────────────────── */

addCheck(
    "I1",
    "registry 15 条可解析（DOCS ↔ data/*.json）",
    registry.problems.length === 0 && registry.order.length === 15,
    `docs=${registry.order.length}/15`,
    registry.problems,
);

/* ───────────────────────── I2 atoms ───────────────────────── */

const atomProblems = [];
const atoms = components.filter(
    (component) => component.layer === "atom" || component.layer === "molecule",
);
for (const { slug, data } of registry.docs) {
    const entry = atoms.find((component) => component.slug === slug);
    if (!entry) {
        atomProblems.push(`清单缺 atom 记录：${slug}`);
        continue;
    }
    if (entry.kind !== data.layer)
        atomProblems.push(`${slug}: kind=${entry.kind}，data.layer=${data.layer}`);
    if (entry.file !== data.source)
        atomProblems.push(`${slug}: file=${entry.file}，data.source=${data.source}`);
    if (entry.doc_url !== `/design/atoms/${slug}/`)
        atomProblems.push(`${slug}: doc_url 应为 /design/atoms/${slug}/`);
    if (!existsSync(path.join(repoRoot, entry.doc_page ?? "")))
        atomProblems.push(`${slug}: 文档页不存在 ${entry.doc_page}`);
}
for (const entry of atoms) {
    if (!registry.order.includes(entry.slug))
        atomProblems.push(`清单多出 atom 记录：${entry.slug}`);
}
const atomCount = atoms.filter((component) => component.layer === "atom").length;
const moleculeCount = atoms.filter((component) => component.layer === "molecule").length;
addCheck(
    "I2",
    "atoms = registry 15（11 atom + 4 molecule），doc_url 与页面一致",
    atomProblems.length === 0 && atoms.length === 15 && atomCount === 11 && moleculeCount === 4,
    `atom=${atomCount} molecule=${moleculeCount} 总=${atoms.length}`,
    atomProblems,
);

/* ───────────────────────── I3 legacy UI + layout ───────────────────────── */

const uiProblems = [];
const uiFiles = readdirSync(path.join(repoRoot, UI_DIR_REL))
    .filter((name) => name.endsWith(".astro"))
    .map((name) => `${UI_DIR_REL}/${name}`)
    .sort();
const registeredUi = components.filter(
    (component) => component.layer === "ui" || component.layer === "layout",
);
const registeredUiFiles = new Set(registeredUi.map((component) => component.file));
for (const file of uiFiles) {
    if (!registeredUiFiles.has(file))
        uiProblems.push(`未登记的 UI 文件：${file}（新增组件必须进清单，P9 分母同步）`);
}
for (const component of registeredUi) {
    if (!uiFiles.includes(component.file))
        uiProblems.push(`清单里的文件已不存在：${component.file}`);
}
for (const component of registeredUi.filter((entry) => entry.layer === "ui")) {
    for (const key of ["slug", "file", "layer", "usage_count", "doc_url", "status"]) {
        if (component[key] === undefined || component[key] === null || component[key] === "") {
            uiProblems.push(`${component.slug ?? component.file}: 缺字段 ${key}`);
        }
    }
    if (component.doc_url !== `/design/components/${component.slug}/`) {
        uiProblems.push(`${component.slug}: doc_url 应为 /design/components/${component.slug}/`);
    }
    if (component.status !== "pending" && component.status !== "dead") {
        uiProblems.push(
            `${component.slug}: status 必须是 pending / dead，实际 "${component.status}"`,
        );
    }
}
for (const component of registeredUi.filter((entry) => entry.layer === "layout")) {
    if (!LAYOUT_SHELLS[component.file])
        uiProblems.push(`${component.file}: 不在 layout 壳白名单里，不能 layer=layout`);
    if (component.status !== "excluded" || !component.reason)
        uiProblems.push(`${component.file}: layout 必须 status=excluded 且有 reason`);
    if (component.doc_url !== null)
        uiProblems.push(`${component.file}: layout 不写文档，doc_url 必须为 null`);
}
const contentFiles = astroFilesIn(CONTENT_DIR_REL);
const allRegisteredFiles = new Set(components.map((component) => component.file));
for (const file of contentFiles) {
    if (!allRegisteredFiles.has(file))
        uiProblems.push(`未登记的 Content 文件：${file}（新增组件必须进清单，P9 分母同步）`);
}
for (const component of components) {
    if (component.file.startsWith(`${CONTENT_DIR_REL}/`) && !contentFiles.includes(component.file))
        uiProblems.push(`清单里的文件已不存在：${component.file}`);
}
const uiCount = registeredUi.filter((entry) => entry.layer === "ui").length;
const layoutCount = registeredUi.filter((entry) => entry.layer === "layout").length;
addCheck(
    "I3",
    `legacy UI ${FROZEN_COUNTS.ui} 条 + layout 壳 1 条，UI/ + Content/ 文件 100% 登记`,
    uiProblems.length === 0 &&
        uiCount === FROZEN_COUNTS.ui &&
        layoutCount === 1 &&
        registeredUiFiles.size === uiFiles.length,
    `ui=${uiCount} layout=${layoutCount} 文件=${uiFiles.length} content=${contentFiles.length}`,
    uiProblems,
);

/* ───────────────────────── I4 page-organism ───────────────────────── */

const organismProblems = [];
const organismFiles = readdirSync(path.join(repoRoot, PAGES_DIR_REL))
    .filter((name) => name.endsWith(".astro"))
    .map((name) => `${PAGES_DIR_REL}/${name}`)
    .sort();
const organisms = components.filter((component) => component.layer === "page-organism");
const registeredOrganismFiles = new Set(organisms.map((component) => component.file));
for (const file of organismFiles) {
    if (!registeredOrganismFiles.has(file))
        organismProblems.push(`未登记的 page-organism：${file}`);
}
for (const component of organisms) {
    if (!organismFiles.includes(component.file))
        organismProblems.push(`清单里的文件已不存在：${component.file}`);
    if (component.status !== "debt")
        organismProblems.push(`${component.slug}: page-organism 的 status 必须是 debt`);
    if (component.doc_url !== null)
        organismProblems.push(`${component.slug}: page-organism 不写文档，doc_url 必须为 null`);
}
addCheck(
    "I4",
    `page-organism 债 ${FROZEN_COUNTS["page-organism"]} 条全部登记（只统计，不写文档）`,
    organismProblems.length === 0 && organisms.length === FROZEN_COUNTS["page-organism"],
    `page-organism=${organisms.length}`,
    organismProblems,
);

/* ───────────────────────── I5 slug 冲突规则 ───────────────────────── */

const slugProblems = [];
const seenSlugs = new Map();
for (const component of components) {
    if (seenSlugs.has(component.slug)) {
        slugProblems.push(
            `slug 重复：${component.slug}（${seenSlugs.get(component.slug)} / ${component.file}）`,
        );
    }
    seenSlugs.set(component.slug, component.file);
}
const atomSlugs = new Set(registry.order);
for (const component of components.filter((entry) => entry.layer === "ui")) {
    if (atomSlugs.has(component.name.toLowerCase())) {
        if (!component.slug.startsWith(LEGACY_UI_SLUG_PREFIX)) {
            slugProblems.push(
                `${component.name}: 与 atom 同名，legacy UI 必须加 ui- 前缀（实际 ${component.slug}）`,
            );
        }
    } else if (component.slug !== component.name.toLowerCase()) {
        slugProblems.push(
            `${component.name}: slug 应为 ${component.name.toLowerCase()}，实际 ${component.slug}`,
        );
    }
}
for (const slug of ["ui-button", "ui-card"]) {
    if (!components.some((component) => component.slug === slug))
        slugProblems.push(`缺冲突规则样例 ${slug}`);
}
for (const slug of ["button", "card", "pagination"]) {
    const entry = components.find((component) => component.slug === slug);
    if (!entry || !["atom", "molecule"].includes(entry.layer)) {
        slugProblems.push(
            `短名 ${slug} 必须留给 atom/molecule（实际 ${entry ? entry.layer : "缺失"}）`,
        );
    }
}
addCheck(
    "I5",
    "slug 唯一 + 同名冲突规则（ui-button / ui-card）",
    slugProblems.length === 0,
    `slug 总数=${seenSlugs.size} 重复=${seenSlugs.size === components.length ? 0 : components.length - seenSlugs.size}`,
    slugProblems,
);

/* ───────────────────────── I6 counts ───────────────────────── */

const countProblems = [];
const measured = {};
for (const component of components)
    measured[component.layer] = (measured[component.layer] ?? 0) + 1;
measured.total = components.length;
for (const [layer, expected] of Object.entries(FROZEN_COUNTS)) {
    if (measured[layer] !== expected)
        countProblems.push(`${layer}: 实测 ${measured[layer] ?? 0}，冻结值 ${expected}`);
}
for (const [layer, expected] of Object.entries(inventory.counts ?? {})) {
    if (measured[layer] !== expected)
        countProblems.push(`清单自报 ${layer}=${expected}，实测 ${measured[layer] ?? 0}`);
}
const expectedDetail = Object.entries(FROZEN_COUNTS)
    .map(([layer, count]) => `${layer}=${count}`)
    .join(" ");
addCheck(
    "I6",
    "分母冻结（counts = 实测 = 清单）",
    countProblems.length === 0,
    expectedDetail,
    countProblems,
);

/* ───────────────────────── I7 清单新鲜度 + usage ───────────────────────── */

const freshnessProblems = [];
const expected = withoutUsage(generated);
const actual = withoutUsage(inventory);
if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    const expectedBySlug = new Map(
        expected.components.map((component) => [component.slug, component]),
    );
    const actualBySlug = new Map(actual.components.map((component) => [component.slug, component]));
    for (const slug of expectedBySlug.keys()) {
        if (!actualBySlug.has(slug)) freshnessProblems.push(`清单缺 ${slug}`);
        else if (
            JSON.stringify(expectedBySlug.get(slug)) !== JSON.stringify(actualBySlug.get(slug))
        ) {
            freshnessProblems.push(`${slug}: 清单与源码不一致（跑 --update 重算）`);
        }
    }
    for (const slug of actualBySlug.keys()) {
        if (!expectedBySlug.has(slug)) freshnessProblems.push(`清单多出 ${slug}`);
    }
    if (JSON.stringify(expected.slug_rules) !== JSON.stringify(actual.slug_rules)) {
        freshnessProblems.push("slug_rules 与脚本里的规则不一致");
    }
}
addCheck(
    "I7a",
    "清单与源码一致（组件集合 / slug / doc_url / status）",
    freshnessProblems.length === 0,
    `${components.length} 条`,
    freshnessProblems,
);

const usageProblems = [];
const staleUsage = [];
for (const component of generated.components) {
    const stored = components.find((entry) => entry.slug === component.slug);
    if (!stored) continue;
    if (
        stored.usage_count !== component.usage_count ||
        stored.usage_tags !== component.usage_tags
    ) {
        staleUsage.push(
            `${component.slug}: ${stored.usage_count}/${stored.usage_tags} → ${component.usage_count}/${component.usage_tags}`,
        );
    }
    // page-organism 是「债清单」不是使用率清单，status=debt 只描述没有文档。
    // 暂时未接线的壳必须显式写进白名单；0 引用且不在白名单里一律判红。
    if (component.layer === "page-organism" && PENDING_PAGE_ORGANISMS.has(component.slug)) continue;
    if (component.usage_count === 0 && component.status !== "dead") {
        usageProblems.push(
            `${component.slug}: 0 引用（${component.file}）——删掉或把 status 标成 dead 再登记`,
        );
    }
}
addCheck(
    "I7b",
    "usage 快照（0 引用即红）",
    usageProblems.length === 0,
    `0 引用=${usageProblems.length} 快照过期=${staleUsage.length}${staleUsage.length ? "（跑 --update）" : ""}`,
    [...usageProblems, ...staleUsage.map((item) => `快照过期 ${item}`)],
);

/* ───────────────────────── I8 设计层级（§4.2 四问） ───────────────────────── */

const designProblems = [];
const designCounts = {};
const registeredFiles = new Set(components.map((component) => component.file));
for (const file of Object.keys(DESIGN_LAYERS)) {
    if (!registeredFiles.has(file)) designProblems.push(`归层表多出未登记的组件：${file}`);
}
for (const component of components) {
    const designLayer = component.design_layer;
    if (!designLayer || !DESIGN_LAYER_VALUES.has(designLayer)) {
        designProblems.push(
            `${component.slug}: design_layer 缺失或非法（${designLayer ?? "null"}）——在 DESIGN_LAYERS 补一行`,
        );
        continue;
    }
    if (!component.design_layer_basis?.trim())
        designProblems.push(`${component.slug}: 缺 design_layer_basis（归层判据）`);
    designCounts[designLayer] = (designCounts[designLayer] ?? 0) + 1;
    if (component.layer === "atom" || component.layer === "molecule") {
        if (designLayer !== component.kind)
            designProblems.push(
                `${component.slug}: design_layer=${designLayer}，文档登记的层级=${component.kind}`,
            );
    }
    if (component.layer === "page-organism" && designLayer !== "page")
        designProblems.push(`${component.slug}: page-organism 的设计层级必须是 page`);
    if (component.layer === "layout" && designLayer !== "layout")
        designProblems.push(`${component.slug}: layout 壳的设计层级必须是 layout`);
}
const designDetail = ["atom", "molecule", "organism", "page", "layout"]
    .map((layer) => `${layer}=${designCounts[layer] ?? 0}`)
    .join(" ");
addCheck(
    "I8",
    "设计层级已覆盖（§4.2 四问）",
    designProblems.length === 0,
    designDetail,
    designProblems,
);

/* ───────────────────────── 输出 ───────────────────────── */

const pad = (text, width) => {
    const visual = [...text].reduce((sum, char) => sum + (/[\u4e00-\u9fff]/.test(char) ? 2 : 1), 0);
    return text + " ".repeat(Math.max(0, width - visual));
};

console.log("M2-1 组件清单门禁（P9 分母）");
console.log(`root: ${repoRoot}`);
console.log("");
for (const row of rows) {
    console.log(
        `${row.id.padEnd(4)} ${pad(row.title, 46)} ${row.ok ? "PASS" : "FAIL"}  ${row.detail}`,
    );
    for (const problem of row.problems) console.log(`     - ${problem}`);
}
if (staleUsage.length) {
    console.log("");
    console.log("usage 快照更新（node scripts/gates/verify-component-inventory.mjs --update）：");
    for (const item of staleUsage) console.log(`  · ${item}`);
}

const failed = rows.filter((row) => !row.ok);
console.log("");
if (failed.length) {
    console.log(`RESULT FAIL  ${failed.length}/${rows.length} 项不通过`);
    process.exit(1);
}
console.log(
    `RESULT PASS  atoms=${atoms.length} ui=${uiCount} page-organisms=${organisms.length} layout=${layoutCount} dup=0 total=${components.length}`,
);
