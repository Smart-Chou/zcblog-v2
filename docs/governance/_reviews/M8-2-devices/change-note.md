# M8-2 · 设备页 `/devices/` 视觉重做 — 变更说明

> 卡片：`t_ac163da2`（blog-fe）　规格：`26-m8-2-entities-design-spec.md` §1 / §3 / §5 / §6 / §7
> 日期：2026-11-10

## 1. 做了什么

按规格 §3 重做设备页：页头（复用 `.entities-hero`，数字移出页头）→ KPI 四块 → 筛选条（类别 / 状态）→ 分组卡片（2 列）→ 末页标记；并落地四类状态、移动版折叠筛选、a11y 第二通道。

**真实数据链路未改**：仍走 `normalizeCollection(devices, devicesMeta, deviceSpec)`；筛选是对已渲染 DOM 的纯客户端 `hidden` 切换（`src/scripts/entity-filter.ts`），不发请求、不改 URL、无 mock / 硬编码回退；空态、错误态由真实返回（`source-empty` / `source-invalid` / `forced-*`）触发。

## 2. 改动文件

| 文件 | 性质 | 说明 |
|---|---|---|
| `src/pages/devices/index.astro` | 重写 | 骨架改为 spec §1.1 结构；KPI / 筛选 / 分组 / 末页 / 四态 / loading 预览分支 |
| `src/components/C/DeviceCard.astro` | 重写 | 外壳改用 `Card variant="interactive" padding="md"`（Card 不透传属性，故外层保留 `<article data-device-*>`）；名称改无衬线、不截断；规格改 2 列网格；状态改用 `StatusPill`；未知枚举兜底 |
| `src/components/C/KpiRow.astro` · `KpiTile.astro` · `FilterChip.astro` · `StatusPill.astro` | 复用（同期兄弟卡产出） | 本卡未改动它们，只按同一契约消费 |
| `src/scripts/entity-filter.ts` | 复用 + 3 处通用修正 | ①筛选后组内 0 条 → 整组 `hidden`（规格 §1.7.2 / B-3）②事件委托挂 `document`（筛选无结果态里的「清除筛选」在列表区，挂 root 会成死按钮）③清除按钮的 disabled 同步到页面级 |
| `src/styles/pages/entities-devices.css` | 新增 | 设备页专属版式（KPI / 筛选 / 分组 / 卡片内部 / 状态块 / 骨架 / 密度档），全部 token，0 裸色值 |
| `src/styles/pages/entities-b.css` | 精简 | 设备卡 / 网格规则迁出，只留游戏台账（`entities-b.css` 现在只服务游戏页） |
| `src/layouts/BaseLayout.astro` | 未改 | 兄弟卡已常驻导入 `entity-filter`，本卡只确认存在（重复导入已回退） |
| `e2e/pages-devices.spec.ts` | 新增 | 设备页专项 e2e（结构 / KPI / 筛选 / 无结果 / 移动版 / 溢出 / axe / 边界 / 三态 / 证据截图） |
| `e2e/pages-c1-devices-games.spec.ts` | 1 行 | 装饰元素选择器 `.device-card__status-dot` → `.status-pill__dot`（状态徽标换了组件） |
| `e2e/pages.visual.spec.ts` | 1 行 | `PAGES` 增加 `{ name: "devices", path: "/devices/" }`（6 张页面级基线） |
| `.github/workflows/ci.yml` | 计数 | pages 42 → 48（7 页 → 8 页）；注释写明 M8-2 三页全部落地后应为 60 |

## 3. 设计落地对照

- **页头**：复用 `.entities-hero`（mono kicker + accent 短尺 + 衬线 h1 + lede），`entities-chip` 数字行整段删除，数字只出现在 KPI（同一组数字不出现两次）。
- **KPI**：`<dl>` 4 块固定（设备 / 在用 / 规格 / 数据更新）；≤1023 变 2×2；值 `--text-2xl` 衬线 + `tabular-nums`；第 4 块是 `feed.updated` 绝对日期（K1：可见文案里没有「N 天前」），`feed.stale` 时加「数据需更新」文字徽标。
- **筛选**：两组单选（类别 / 状态），跨组 AND；零计数选项不渲染（K2），「全部」始终在并显示总数；chip 选中 = `aria-pressed` + check 图标 + 底色（三通道）；桌面吸顶（`--layout-header-height` / `--z-sticky`）且 chip 有 `scroll-margin-block-start` 躲开吸顶条；≤768 收进 `<details>`，结果计数在 summary 行右侧（面板内计数同时存在，`aria-hidden` 镜像防读屏播报两遍）。
- **卡片**：2 列（单卡组只占 1 列，删除了旧的 `:only-child { grid-column: 1/-1 }`）；名称无衬线 / 不截断 / `overflow-wrap: anywhere`；规格 2 列网格 chip；说明 clamp 3；状态徽标 success / info / neutral；未知枚举回退「其他」「未知」并保留 `data-*` 原值（B-4）。
- **四态**：空态 = 页头 + 区块头 + 空态块（不渲染 KPI / 筛选 / 末页）；加载态 = 4 KPI 骨架 + 1 筛选骨架 + 2 卡片骨架，仅 `PUBLIC_DEVICES_STATE=loading` 预览分支，**不进归一化**；错误态 = 页头 + 区块头 + Alert + 原因代码 + 「重新加载本页」链接（导航而非 Button+JS）；筛选无结果为独立块（文案与数据空态不同，自带清除按钮）。
- **断点**：≥1024 2 列 + 吸顶；769–1023 单列、chip 44px、不吸顶；≤768 4 列栅格逻辑下的单列 + `<details>` + 规格仍 2 列。

## 4. 验证记录（本机实测）

| 项 | 命令 | 结果 |
|---|---|---|
| 类型 | `pnpm type-check` | 通过 |
| 门禁 | `pnpm gates:all` | 8/8 PASS（含 `verify-entities`） |
| 构建 | `pnpm build:ci` | 478 页（未回退） |
| 设备页 e2e | `playwright test e2e/pages-devices.spec.ts` | 见 §5 |
| axe | 同上（1440 light / 1440 dark / 375 展开态） | violations 0 / serious 0 / incomplete 0 |
| 溢出 | 390 / 768 / 1440 × light/dark | 0 越界元素，`scrollWidth ≤ clientWidth + 1` |
| 移动触控 | summary / chip 实测 44px | ≥ 43.5px（`--space-11`） |

实测数字：5 台设备 / 5 台在用 / 17 项去重规格 / 数据更新 2026-11-04；2 个分组（计算机 4、网络 1）；首组卡宽 534px（1092 内宽下 2 列）。

## 5. 三态与基线

- 三态用**真实构建**验证（`PUBLIC_DEVICES_STATE=empty|loading|error`），断言对象是构建产物 HTML（`devices/index.html`），不看 mock。
- 页面级视觉基线：`/devices/` × 6（375 / 768 / 1280 × light / dark）→ `e2e/__screenshots__/pages{,-linux}/`。
- 证据截图（不进像素门禁）：`~/Documents/hermes-desktop-files/blog2.0/docs/_reviews/M8-2-devices/`（桌面双主题 1440 + 移动展开 390 + 移动筛选「网络」390）。筛选无结果态截图缺失，原因见 §6-4。

## 6. 遗留 / 需要下游处理

1. **`ci.yml` 的 48 是「只有设备页落地」时的正确值**；项目页 / 技能页两张卡落地后必须再 bump 到 60，否则 visual job 的条数断言会红。
2. **Linux 基线**尚未在本机容器内生成（本次三卡并行，`./dist` 被反复重写，无法稳定生成）；需由收口卡在 `mcr.microsoft.com/playwright:v1.63.0-noble` 里统一 `--update-snapshots`（三页一起）。
3. **`FilterBar` 组件**：本卡落地时 `src/components/C/FilterBar.astro` 尚不存在（项目页卡在写共享件），设备页按规格 §1.6.4 的 DOM / ARIA 契约**内联**筛选条；组件落地后应替换为 `<FilterBar>`（替换只改引用，不改版式与选择器）。
4. **筛选无结果态无法用当前真实数据构造**：5 台设备全为「在用」，类别与状态一一对应，跨组 AND 不存在空命中；e2e 用「契约常在与默认收起」+「数据允许时真点一遍」两个分支覆盖，行为路径需借项目页 / 技能页数据。
5. **断点写法**：本文件用 `max-width: 1023px`（与 `home.css` 先例一致）而非 range 语法；规格 N7 的 768/1024/1280 闭集若要严格化，需全站统一，不在本卡范围。
6. 三卡并行是**共享 worktree**：`src/scripts/entity-filter.ts`、`src/components/C/Kpi*.astro`、`Filter*.astro`、`StatusPill.astro`、`e2e/pages.visual.spec.ts`、`ci.yml`、`BaseLayout.astro` 都是碰撞热点；后续若出现覆盖，以规格契约为准重新对齐。
