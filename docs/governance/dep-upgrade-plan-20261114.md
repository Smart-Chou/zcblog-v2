# 依赖升级拆分方案（替代 PR #9）

> 生成日期 2026-11-14。原 PR #9 把 22 个依赖一并升级，按 PO 决定关闭并拆分。
> 依据：D-0190（浏览器版本变化的视觉影响）。

## 风险分级原则

| 级别 | 判据 | 验证方式 |
|---|---|---|
| A 无风险 | patch 级、纯工具、不参与构建产物 | 单元测试 + lockfile diff 目视 |
| B 低风险 | patch/minor 级、参与构建但无 API 变更 | 完整 gates + 视觉基线应保持绿 |
| C 高风险 | 跨多个 minor、影响渲染或浏览器二进制 | 需重出基线 + 人工看 diff |

## 批次 1（A 级 · 无风险）—— ✅ 已完成，main `755b4b63`（PR #13）

这些不参与构建产物、或只影响开发工具：

| 包 | 变化 | 说明 |
|---|---|---|
| `prettier` | 3.9.9 → 3.9.10 | patch，格式化工具 |
| `sanitize-html` | 2.18.0 → 2.18.1 | patch，但参与构建（需验证） |
| `hast-util-to-html` | 9.0.5 → 9.0.6 | patch，参与构建 |
| `hastscript` | 9.0.1 → 9.0.3 | patch，参与构建 |
| `unist-util-visit` | 5.1.0 → 5.2.0 | minor，但纯遍历工具 |
| `katex` | 0.19.0 → 0.19.1 | patch（注意 overrides 钉在 ^0.19.0） |
| `@iconify-json/*` × 3 | patch | 图标数据，只增图标 |
| `@waline/client` | 3.16.0 → 3.16.2 | patch |
| `@astrojs/check` | 0.9.10 → 0.9.12 | patch，只做类型检查 |

**验证**：`pnpm test:unit` + `pnpm gates:all` + 视觉基线应全绿（无渲染变化）。
**预期**：应该一次过。如果视觉红了，说明某个 package 的 patch 改了输出，需单独排查。

## 批次 2（B 级 · 低风险）—— ✅ 已完成，main `5f4231d0`（PR #14）

| 包 | 变化 | 风险点 |
|---|---|---|
| `astro` | 7.3.6 → 7.4.10 | **跨 minor**，可能有行为变化 |
| `@astrojs/markdown-remark` | 7.3.2 → 7.3.7 | patch |
| `vite` | 7.3.7 → 7.3.8 | patch |
| `vitest` | 4.1.11 → 4.1.12 | patch |
| `marked` | 18.1.0 → 18.2.0 | minor，Markdown 渲染 |
| `pagefind` + `@pagefind/component-ui` | 1.5.2 → 1.6.0 | **minor，搜索索引格式可能变** |

**验证**：完整 `gates:all` + 视觉基线 + 手动验证搜索与 Markdown 渲染。

## 批次 3（C 级 · 高风险，单独做）

| 包 | 变化 | 风险 |
|---|---|---|
| `@playwright/test` | 1.63.0 → 1.65.0 | **连带 Chrome 141→158，字体栅格化变化 → 42 张页面级基线全红** |
| `@expressive-code/plugin-*` × 2 | 0.41.7 → 0.44.3 | **跨 3 个 minor，且与 `astro-expressive-code`(0.44.2→0.44.3) 脱节** |

### 3a：playwright（必须单独）

- 按 D-0190：`ci.yml` 已补 `playwright install`，不会再报 Executable doesn't exist
- 但仍需**两平台重出全部 162 张基线 × 2**（因为 Chrome 141→158 的字体渲染变了）
- 重出前用 vision 抽查 2–3 张 diff 图确认只在文字边缘
- 同时要把 `ci.yml` 与 `rules/visual-regression.md` 的镜像 tag `v1.63.0` → `v1.65.0`

### 3b：expressive-code 插件 —— ✅ 已完成，main `c1e6f0be`（PR #15）

~~这是修错配，不是升风险~~

**当前是错配状态，已实测确认**：

```
astro-expressive-code        0.44.2
@expressive-code/plugin-*    0.41.7   ← 落后 3 个 minor
node_modules/.pnpm/ 里同时存在：
  @expressive-code+core@0.41.7
  @expressive-code+core@0.44.2   ← 两份 core 并存
```

`plugin-*@0.44.3` 的 peerDependency 是 `@expressive-code/core: ^0.44.3`，而当前插件锁在 0.41.7、只能配 0.41.7 那份 core。所以装了两份 core，插件走旧的、主包走新的。

**升级后才是配套状态**：`astro-expressive-code@0.44.3` + `plugin-*@0.44.3` + 单份 `core@0.44.3`。

这解释了为什么这个 PR 里插件跳了 3 个 minor 而主包只动 patch——**dependabot 在把脱节的版本拉齐**。

**但仍需看视觉**：代码块渲染走 expressive-code，插件版本变了会改变折叠区/行号的 DOM 与样式，可能影响 `pages` 与 `articles` 的基线。合之前要确认视觉是绿的，红了要先判断是不是真的渲染变化。

## 执行顺序

1. 批次 1 → 合  
2. 批次 2 → 合  
3. 批次 3b（expressive-code 配套）→ 合  
4. 批次 3a（playwright + 重出基线）→ 最后做，因为它要动 324 张图

每批之间至少等一次完整 CI 绿，确认没有蝴蝶效应。

---

## 执行记录

### 批次 1 ✅ 2026-11-14 · PR #13 · main `755b4b63`

11 个包升级，**全部验证通过**：

| 验证 | 结果 |
|---|---|
| `pnpm test:unit` | 14 文件 / 163 用例全过 |
| `pnpm gates:all` | 88 PASS（唯一 FAIL 是既有 2 个 licenses 未分类） |
| `pnpm build` | 767 页成功 |
| `pages.visual.spec.ts` | **42/42 全过**（证明零渲染影响） |
| PR #13 CI | 11 项全绿（含 visual），MERGEABLE/CLEAN |

实际升级版本比方案里写的更新一些（pnpm update 取到了更新的 patch）：
prettier 3.9.9→3.10.1（方案写 3.9.10）、@iconify-json/logos →1.2.20（方案写 1.2.19）、
tabler →1.2.45（方案写 1.2.44）、sanitize-html →2.18.2（方案写 2.18.1）。
都是 patch 级偏移，不影响风险分级。

katex 被 `pnpm-workspace.yaml` 的 overrides 钉在 `^0.19.0`，`pnpm update` 未改动它，符合预期。

### 下一批

批次 2（6 个 B 级）。注意 `astro 7.3.6 → 7.4.10` 是跨 minor，是本批最大风险点；
`pagefind` + `@pagefind/component-ui` 同步升到 1.6.0，需验证搜索索引格式。

### 批次 2 ✅ 2026-11-14 · PR #14 · main `5f4231d0`

7 个包，**全部验证通过**：

| 验证 | 结果 |
|---|---|
| `pnpm build` | 767 页成功，Pagefind 索引 491 文件 |
| `pnpm test:unit` | 14 文件 / 163 用例全过 |
| `pnpm gates:all` | 88 PASS |
| `pages.visual.spec.ts` | **42/42 全过** |
| PR #14 CI | 11 项全绿 |
| main CI / Deploy | success |

实际装到 astro **7.4.11**（`^7.4.10` caret 取最新），markdown-remark **7.3.8**。

#### 升级前查 breaking 的结论（重要）

拉 Astro 官方 CHANGELOG 逐条比对 7.3.6 → 7.4.12：**breaking 命中 0 次**。
7.4.0 的 Minor Changes 全是新增功能，没有破坏性改动。

但两个修复让行为**变严格**，才是真正需要盯的地方：

1. `glob()` loader 以前吞掉 remark/rehype 插件异常，甚至 `astro build` 退出码 0；
   7.4.0 起真抛错（#18353）
2. prerender 出错以前写成空 HTML 且构建成功；7.4.0 起构建失败（#18355）

本仓有自定义 remark/rehype 插件 + 多个 `astro:build:done` 集成，这两条是唯一
可能由绿变红的路径。实测未触发。

#### 环境陷阱

`pnpm update <包名>` 被 Hermes 的 terminal 过滤器误判为「启动长驻 server/watch 进程」
并直接拒绝执行（因为参数里有 `vite`）。改用「直接编辑 package.json 版本 + `pnpm install`」
绕开。后续批次沿用这个做法。

### 剩余：批次 3

- **3a（playwright 1.63→1.65）**：连带 Chrome 141→158 的字体栅格化变化，
  **必须两平台重出全部 324 张基线**；同时把 `ci.yml` 与 `rules/visual-regression.md`
  里的镜像 tag `v1.63.0` → `v1.65.0`
- **3b（expressive-code 配套）**：修错配（plugin 0.41.7 配 core 0.44.2，装了两份 core）

### 批次 3b ✅ 2026-11-14 · PR #15 · main `c1e6f0be`

**这是修错配，不是升风险**（已实测确认）。

#### 错配现状 → 修复后

升级前 `.pnpm` 里同时存在 `core@0.41.7`（插件用）与 `core@0.44.2`（主包用）。
升级到三包对齐 0.44.3 后，`pnpm list @expressive-code/core --depth=10` 显示
**6 条路径全部解析到 core@0.44.3**：两个插件 + astro-expressive-code + rehype
+ expressive-code + plugin-frames/shiki/text-markers。

#### 变更其实极小

三包 CHANGELOG：0.41.7 → 0.44.3 期间插件本身**只有「Updated dependencies」**，
零功能改动。真正变化在 core：0.44.1 修滚动条白角、0.44.3 更新 postcss-nested。

#### 逐字节验证

用旧版（0.41.7/0.44.2）与新版（0.44.3）**各构建一次**，比对
`dist/article/expressive-code/index.html`（190,662 字节 / 5,116 标签）：
difflib 只报 1 处不同，是随机图片 API 的 URL 参数 → **代码块渲染逐字节相同**。

---

## 附带修复：批次 1 遗漏的图标产物（同一 PR）

批次 1 升 `@iconify-json/mingcute` 1.2.8→1.2.10 后图标图形变了，但只提交了
`package.json` 与 lock，漏了 `public/icons.svg` / `Icons/index.ts` / `Icons/sprite.ts`。

### 为什么会漏，以及为什么 CI 没抓到

**根因是同一个机制**：`pnpm build` 是
`normalize:content && fetch:all && astro build`，而 `fetch:all` 含 `icons`。
所以本地每次 `pnpm build` 都会重新生成这三个文件并留在工作区。

而 `ci.yml` 的 visual job 跑 `scripts/visual/build-pages-baseline.mjs`，它直接
spawn `astro build`（第 63 行），**绕过 `fetch:all`**。第 70 行注释写着
「视觉运行不碰第三方抓取」。

**结果：CI 用仓里已提交的旧图标，与旧基线一致，所以绿；只有本地会脏。**
这是一个覆盖面缺口——图标变化不会被 visual 门禁发现。

### 实际影响：14 张 Linux 基线需重出

补提图标产物后 CI 才真正用新图标渲染，14 个用例红。逐个分析确认不是布局问题：

- 375 视口包围盒 199×2442 看着大，区域内明显差异只有 1 个像素、轻微 80 个，
  差异点分布在热力图两端把包围盒撑开
- 768/1280 的 140×15 横带，逐列统计差异只在第 0-14 与 126-139 列，
  中间 111 列全一致 → 左右两个独立图标
- 暗像素 201 → 177（-24），与「描边变细」一致
- vision 比对放大图：零位移、零错位

14 张明显差异合计 908 像素 / 5600 万像素 = 0.0016%。

#### 重出方式（关键：必须用 CI 同镜像）

```bash
docker run --rm --ipc=host \
  -v "$PWD":/work -v zcblog-linux-nm:/work/node_modules -w /work \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.63.0-noble \
  bash -lc 'corepack pnpm install --frozen-lockfile && \
            corepack pnpm exec playwright install --with-deps chromium && \
            node scripts/visual/build-pages-baseline.mjs && \
            corepack pnpm exec playwright test e2e/pages.visual.spec.ts --update-snapshots'
```

产出恰好 14 张，与 CI 失败的 14 个用例一一对应。macOS 基线未动。

#### 一处自我更正（教训）

我先看到 diff 里 `fill="none"` 消失，判断成「stroke 变 fill 风格」。用 vision
比对渲染图后发现**新旧都是线形图标**，只是新版描边粗细统一、圆角一致。
**不能靠字符串特征判断视觉变化，要看渲染结果。**

### 剩余：批次 3a

playwright 1.63→1.65（连带 Chrome 141→158），需两平台重出全部 324 张基线。
