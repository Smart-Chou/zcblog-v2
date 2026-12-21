# M8-2 · 项目页视觉重做 — 变更说明（t_bedb46d0）

> 规格：`blog2.0/docs/26-m8-2-entities-design-spec.md` §1（共同基础）+ §2（项目页）
> 卡：`t_bedb46d0`（三张叶卡之一；设备页 / 技能页由同期卡 t_ac163da2 / t_0edb8cfb 并行实现）

## 1. 改了什么

### 新增文件

| 文件 | 作用 |
|---|---|
| `src/styles/pages/entities-projects.css` | 项目页专用样式：KPI / 筛选条 / 卡片内部排版 / 状态徽标 / 末页标记 / 骨架 / 密度档，全部收在 `.entities--projects` 与 `.entity-*` / `.status-pill` 作用域 |
| `src/components/C/KpiRow.astro` | `<dl>` 语义的 4 块 KPI 行（4 列 / 2×2 响应式） |
| `src/components/C/KpiTile.astro` | 单块 KPI：`dt` 标签在上 + `dd` 值/单位在下 + 可选 stale 徽标；不可聚焦 |
| `src/components/C/FilterBar.astro` | 筛选条：`<details>` 一套结构同时承担桌面单行吸顶条与移动折叠面板；含 `aria-live` 计数、清除按钮、`<noscript>` 隐藏 |
| `src/components/C/FilterChip.astro` | 筛选 chip：`aria-pressed` 驱动选中，选中态另有 check 图标（第二通道） |
| `src/components/C/StatusPill.astro` | 状态徽标：4 tone（success / info / neutral / warning），文字 + 圆点，颜色只是第三通道 |
| `src/scripts/entity-filter.ts` | 三页共用的筛选脚本（≤3KB min 目标）：只切 `aria-pressed` / `hidden`，不发请求、不改 URL、不排序 |
| `e2e/projects-redesign.spec.ts` | 项目页 e2e：KPI 与真实数据对账、单选 / 多选 / AND / 清除 / 无结果、键盘、移动版、双主题溢出、axe、三态真实构建 |

### 修改文件

| 文件 | 改动 |
|---|---|
| `src/pages/projects/index.astro` | 按 §2 骨架重排：`hero → KPI(4) → 筛选 → 区块头 → 卡片 → 末页`；页头 `entities-chip` 元信息行整体删除（数字迁入 KPI，同一组数字不出现两次）；新增 `PUBLIC_PROJECTS_STATE=loading` 预览分支（不进入归一化）；新增 `data-entity` / `data-density` / `data-entity-list` / `data-projects-empty/error` 契约 |
| `src/components/C/ProjectCard.astro` | 外壳改用 `Card variant="interactive" padding="md"`（不再自带边框/圆角/阴影）；状态改用 `StatusPill`（未知枚举 → 中性「未知」，B-4）；标题 2 行 / 摘要 3 行 / meta 1 行截断；要点最多 3 条；外链改用 `Link atom + external`（`EntityLink` 只接受 http(s)，同源链接也必须新开标签页，否则 `target/rel` 会掉） |
| `src/layouts/BaseLayout.astro` | 常驻模块链新增 `import "~/scripts/entity-filter"`（页面级 `<script>` 在 swup 换页后不执行，见 D-0080） |

### DOM 契约落点（与规格 §2.7 略有调整，按原子组件实际能力）

- `data-projects-status / -total / -stale / -updated / -empty / -error` 全部挂在 `<article class="entities--projects">` 上（规格要求「容器」），状态块只保留 `data-state="empty|error"`。
- `data-project-id` 挂在 `<li data-entity-item>` 上而不是 `.project-card` 上：`Card` atom 不透传未知属性（改 atom 会波及设备/技能两页，不在本卡范围）；既有契约用例同步改成从 `[data-entity-item]` 读 id。

### 刻意没做（规格 K1–K5）

- 没有分页 / 加载更多：5 条真实数据全量静态渲染，末页用内联「共 N 个项目 · 已全部显示」表达。
- 没有 URL / localStorage 筛选状态：刷新回「全部」是显式行为。
- 没有新增 token（0 新增）；没有改 `tokens.json` / `DESIGN.md`；没有裸色值。

## 2. 状态覆盖

| 类 | 触发 | 实现 | e2e |
|---|---|---|---|
| 正常 | 真实数据（5 个项目） | KPI 4 块 + 筛选 + 卡片 + 末页 | `真实数据：卡片数 = data-projects-total…` |
| 无数据 | `PUBLIC_PROJECTS_STATE=empty`（真实 `source-empty` 同路径） | 页头 + 区块头 + `DataState` 形态空态；KPI / 筛选 / 末页都不渲染 | `三态：empty / error / loading…` |
| 加载中 | `PUBLIC_PROJECTS_STATE=loading`（本轮新增预览值） | 4 KPI 骨架 + 1 筛选骨架 + 2 卡片骨架，`aria-busy`，零真实条目 | 同上 |
| 失败可重试 | `PUBLIC_PROJECTS_STATE=error` | 页头 + 区块头 + Alert（warning，不是 danger）+ 原因代码 + 「重新加载本页」链接（导航即重试，不用 JS） | 同上 |
| 筛选无结果 | 真实筛选组合命中 0 | `DataState` 形态空态「没有匹配的项目」+「清除筛选」按钮；列表与末页标记隐藏 | `筛选：无结果时…` |
| 边界 B-1 超长文本 | 数据侧 | 标题 2 行、摘要 3 行、meta 1 行省略、技术栈不截断（换行） | 溢出用例（375/768/1280 双主题） |
| 边界 B-4 未知枚举 | 数据侧越界（门禁会拦，渲染层防御） | 中性徽标「未知」，`data-status` 保留原值 | 组件内分支（`knownStatus`） |
| 边界 B-6 数据 ≥24 | 数据侧 | `[data-density="compact"]`：卡片间距 24→16、摘要 3→2 行 | 构造数据口径见规格 §6（不写真数据） |
| 边界 B-8 部分丢弃 | `dropped > 0` | 列表上方 warning notice（保持既有行为） | 既有契约 |

`B-2`（计数 ≥1000 千分位）用 `Intl.NumberFormat` 实现，但当前真实数据 5 条无法触发，未写伪造用例（规格 §6 要求构造数据，不在真数据页造假）。

## 3. 验收命令与结果

```bash
./node_modules/.bin/astro build          # 478 页（与基线一致）
./node_modules/.bin/playwright test e2e/projects-redesign.spec.ts --project=chromium
node scripts/gates/*                      # 见下
```

结果见 `acceptance.md`（同目录）与卡末的 completion metadata。

## 4. 与并行卡的边界（hotspot）

三张叶卡共用同一个工作树（`dir @ zcblog-v2`），并发改动集中在：

- `src/scripts/entity-filter.ts` — 三页共用；本卡写入基础实现，设备/技能卡追加了「空分组整组隐藏」「组内计数」分支（已合并，互不冲突）。末页标记用 `[data-entity-end]` 隐藏（筛选无结果时不叠标记）。
- `src/layouts/BaseLayout.astro` — 三页各需一行常驻 import，本卡只加 `entity-filter` 一行。
- `src/styles/pages/entities.css` — 本卡**未改动**该共享文件；项目页样式走独立文件 `entities-projects.css`，
  旧 `.project-card*` 规则仍留在 `entities.css`（技能页也 import 该文件），被新文件以 `.entities--projects` 作用域覆盖。
  待三页收口后可一次性删除旧规则（不在本卡范围内，避免与并行卡抢同一段 diff）。
- `src/components/C/{KpiRow,KpiTile,FilterBar,FilterChip}.astro` + `entities-projects.css` + `entity-filter.ts`
  已被技能页卡（t_0edb8cfb）的提交 `ad463a1` 一并收录（内容与本卡一致，无分叉）。本卡剩余改动（项目页模板、
  ProjectCard、BaseLayout 一行 import、e2e、视觉基线）仍在工作树中未提交，交给 operator / 收口卡落库。
- `.gitignore` 追加 `dist-m8/`、`dist-m8-visual/`：三卡并行时各自构建目录，避免互踩 `dist/`（本机并发构建
  会报 `ERR_MODULE_NOT_FOUND dist/.prerender/...`，已实测）。

## 5. 并行运行注意

三张叶卡同时跑 e2e 会抢 4321 端口与 `dist/`。本卡的做法：`astro build --outDir dist-m8`,
再用静态服务 + 自定义端口跑 Playwright（临时配置用完即删）。验收命令为标准命令；
CI 里仍是单卡串行，无需该绕行。
