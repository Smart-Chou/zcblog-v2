# M8-2 · 技能页视觉重做 · 变更说明

卡：`t_0edb8cfb`（`blog-fe`）　日期：2026-11-10　规格：`blog2.0/docs/26-m8-2-entities-design-spec.md` §4 / §1.5–§1.9 / §5.6 / §7
工作树：`~/Documents/WebSiteCode/zcblog-v2`（未 commit —— 仓库三张页面卡并行改动，提交由 operator 统一做）

---

## 1. 改了什么

### 1.1 新增（技能页专属，C 层 + 页面级 CSS）

| 文件 | 作用 |
|---|---|
| `src/components/C/SkillMeter.astro` | 四段刻度（`aria-hidden`，等级语义由文字承担）；`value=0` 表示未知等级 |
| `src/components/C/SkillRow.astro` | 一行技能：名称 1fr ｜ 等级文字 ｜ 刻度，备注另起一行 clamp 2；带 `data-entity-item` / `data-level` / `data-group-id` |
| `src/components/C/SkillGroupPanel.astro` | 领域面板：`Card variant="flat" padding="md"` 外壳 + 组头（序号/标题/说明/计数）+ 行列表；外层 `[data-entity-group]` 是筛选挂点 |
| `src/styles/pages/skills.css` | 页面级样式：垂直节奏、KPI、筛选条 / chip、legend、面板网格（≥1280 两列）、末页标记、加载骨架、断点与密度档 |

### 1.2 重写

| 文件 | 变化 |
|---|---|
| `src/pages/skills/index.astro` | 结构改为 `hero → KPI(4) → 筛选（领域/等级 + legend）→ 区块头 → 面板网格 → 末页标记`；新增 `loading` 预览分支；页头 `tabler:categories` → `tabler:tags`（前者不在 sprite 闭集，原先渲染成 `?`）；移除 `entities-chip` 元信息行；空/错态改用现有 `.entities-state` 标记（`DataState` 未落地，按规格 §5.0 的依赖条款不下沉第二套组件） |
| `src/styles/pages/entities.css` | 删掉已被组件取代的 202 行旧规则（`.skill-legend* / .skill-group* / .skill*`）及其 4 条响应式残留，避免两套 padding/display 打架 |

### 1.3 复用（同期页面卡创建的共享件，本卡只加不破）

`src/components/C/KpiRow.astro`、`KpiTile.astro`、`FilterBar.astro`、`FilterChip.astro`、`src/scripts/entity-filter.ts` —— 均为项目页卡先落地。本卡对其中两处做了**增量**修改：

- `FilterBar.astro`：面板末尾加 `<slot name="legend" />`（技能页的「分档怎么读」按规格放在筛选条最后一行，不改 props 契约）；
- `entity-filter.ts`：`apply()` 里补两条只在技能页生效的行为 —— ① 组头计数随可见行数改写（`3 / 5 项`，规格 §4.5），没有 `[data-group-count]` 的页面空转；② 筛选无结果时隐藏末页标记（`[data-entity-end]`）。

### 1.4 测试与基线

| 文件 | 变化 |
|---|---|
| `e2e/pages-m8-skills.spec.ts`（新增） | 8 条用例：KPI 真实读数 + 无相对时间（K1）、领域单选 / 领域×等级 AND / 无结果空态 / 清除、键盘 Tab+Enter+焦点环、a11y 结构（dl/ul/刻度 aria-hidden/单 h1）、移动 390（折叠 / 44px / 无溢出）、loading+error 真实构建、双语同源 |
| `e2e/pages.visual.spec.ts` | `PAGES` 增加 `/skills/` |
| `e2e/__screenshots__/pages/skills-{light,dark}-{375,768,1280}.png`（新增 6 张） | macOS 平台基线，`maxDiffPixelRatio 0.001`；已连跑两遍无 diff |
| `.github/workflows/ci.yml` | 页面级视觉条数 48 → **54**（9 页 × 3 视口 × 2 主题）：job 名、pass 1/2、pass 2/2 共 3 处 + 注释。设备页卡同期也加了一页，两卡都把数字改到 9 页后的真值 |

---

## 2. 验证（本次实跑）

| 项 | 命令 | 结果 |
|---|---|---|
| 类型 | `tsc --noEmit` | 0 error |
| 构建 | `astro build` | 478 页（不回退） |
| 技能页 e2e（交互 7 条） | `playwright test e2e/pages-m8-skills.spec.ts --grep-invert 状态` | 7 passed；日志 `[kpi] 4 · 19 · 2 · 2026-11-01`、`[filter] 领域 5/19`、`领域+等级 3/19`、`空结果组合 frontend × exploring`、`[mobile] chip 44px · overflow 0` |
| 技能页状态（真实构建，独立 outDir） | 同上 `--grep 状态：` | loading：`data-skills-status=loading` + `aria-busy` + 6 块骨架 + 1 段文字骨架 + 0 条目 / 0 KPI / 0 筛选；error：`data-skills-error=forced-error` + `role=alert` + `[.entities-state__retry → /skills/]` + 页头保留 |
| axe（既有 C-1 用例复用） | `-g "axe skills"` | light/dark 均 violations=0 incomplete=0 |
| 既有契约用例 | `-g "契约：技能"` | 4 组 / 19 项 / 分档全部有文字 |
| 横向溢出 | `-g "overflow skills"` | 390/768/1440 × light/dark 全 0 |
| 标题层级 | `-g "h1"` | `/skills/` 与 `/en/skills/`：1 个 h1、27 个标题、0 跳级 |
| 视觉基线 | `playwright test e2e/pages.visual.spec.ts -g skills` | 6 passed（生成后复跑一遍，0 diff） |
| 门禁 | `gates:atoms / inventory / tokens / surfaces / entities / boundary / overlay / icons` | 全 PASS（entities 9/9、tokens 11/11、atoms 18/18、icons 8/8） |
| 门禁 | `gates:all` | **D3（文档漂移 / 对比度数字）FAIL，非本卡引入**：`docs/DESIGN.md` + `docs/DESIGN.vendor.json` 正被 `t_72873bbc`（accent 重算口径）改到一半，`_docs/data/*.json` 里的实测值尚未同步；失败项全是 button / link / tag / pagination / input / skeleton 的对比度数字，与技能页无关 |

---

## 3. 与规格的差异（都写清理由，未自造样式）

1. **`PageHero` / `SectionHead` / `DataState` 未落地**：按规格 §5.0「地基卡未合并且必须并行」条款，页头沿用 `.entities-hero` 现有标记、区块头沿用 `entities-section__head`、空/错态沿用 `.entities-state`，**没有新建第二套组件文件**；地基卡合并后只替换引用，不改版式。
2. **`<details>` 断点口径**：共享模块 `entity-filter.ts` 用 `window.innerWidth >= 768` 展开，即 **768 展开、767 及以下折叠**；规格 §1.6.2 写「≤768 折叠」。差 1px。该判断在共享模块里，改动会同时影响项目页 / 设备页的基线与用例，因此本卡不动，登记为跨卡口径问题。
3. **清除按钮**：规格要求 `Button variant="ghost" size="sm"`。Button atom 不透传额外属性，筛选模块要按 `[data-filter-clear]` / `.entity-filter__clear` 定位，因此筛选条里的清除仍用 atom，**无结果空态里的「清除筛选」**用同款 token 风格的原生 `<button>`（带 `data-filter-reset`）。视觉一致，交互同一条代码路径。
4. **状态级视觉基线（规格 §7.2 的 24 张）未生成**：需要新增 `e2e/pages.entities-states.visual.spec.ts` + 改 `playwright.config.ts` 的 project `testMatch` + 再改一轮 ci.yml 条数，这三处正被另外两张页面卡同时改。状态态的**证据**由 e2e（真实构建断言 HTML）覆盖；像素级状态基线建议在三卡合并后由一张收口卡一次性补。页面级 6 张已按规格 §7.1 生成并验证稳定。
5. **密度档 `[data-density="compact"]`**：已按 §1.7.3 接线（`skillCount >= 24`），当前真实数据 19 项，构造数据下的行距/间距规则未做像素验证（规格判据也只要求单测/构造数据）。

## 4. 遗留与建议（不属本卡范围）

- `src/components/C/SkillGroup.astro` 已被 `SkillGroupPanel.astro` 取代，全仓无引用。**没有删除**（删除属破坏性操作，留给 operator 在 review 后处理）。
- `.entity-kpi*` / `.entity-filter*` 三段样式目前在 `entities-projects.css`、`entities-devices.css`、`skills.css` 各存一份（三卡并行时各自演化的结果）。合并后建议抽成一份共享表，否则以后改 chip 要改三遍。
- 规格 §7.1 的算术口径有误：`/projects/` 早已在 `PAGES` 里，三页全落地是 **54** 张（9 页），不是规格写的 60（规格把项目页当成新增）。
- `blog2.0/docs/DESIGN.md` 与本卡无关的在途改动（`t_72873bbc`）未收口前，`gates:all` 会一直红在 D3。

## 5. 并发提示（hotspot）

三张页面卡（`t_bedb46d0` / `t_ac163da2` / `t_0edb8cfb`）共用同一工作树，本次实测互相踩到这些文件：`src/scripts/entity-filter.ts`、`src/components/C/FilterBar.astro`、`e2e/pages.visual.spec.ts`、`.github/workflows/ci.yml`、`docs/DESIGN.md`，以及**同一个 `dist/`**（一方 `astro build` 会清空另一方正在预览的产物；本卡的状态用例因此改成「构建到临时 outDir 再断言 HTML」，不再依赖 `dist/` 与预览服务器）。
