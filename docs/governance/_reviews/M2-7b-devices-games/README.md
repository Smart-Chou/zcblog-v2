# M2-7b · C-1 设备 / 游戏（两页 + schema 扩展）验收证据

卡片：`t_7c497b5e` · 父卡：`t_37b42f82`（M2-7a）· 工作区 `/Users/chowcong/Documents/WebSiteCode/zcblog-v2`

## 交付

| 项 | 内容 |
|---|---|
| 路由 | `/devices/`、`/games/`、`/en/devices/`、`/en/games/`（4 条新路由，总数 424 → 428） |
| 组件 | `src/components/C/{DeviceCard,GameCard}.astro`（只吃契约类型 + locale，无 `<style>`） |
| 数据 | `src/data/entities/{devices,games}.ts`（设备 5 条 / 游戏 4 条） |
| 样式 | `src/styles/pages/entities-b.css`（只加卡片系统；页头/三态外壳复用 `entities.css`） |
| 导航 | `src/config/ui.ts` 追加 `设备` / `游戏` 两条 |
| 门禁 | `verify-entities.mjs` 注册表到 4 实体，E8 改数据驱动 |
| e2e | `e2e/pages-c1-devices-games.spec.ts`（18 例） |

## 会签两项前置（M2-7a 会签 #63 要求，本卡已落地）

**① E8 负向自检改数据驱动**

- `EntitySpec` 新增三个必填成员：`requiredFields` / `sample()` / `negatives()`。
- 门禁对每个实体自动生成两类样例：`requiredFields` 里每个字段删一次（必须判出）、
  样例里**未登记**的字段也删一次（删掉必须仍合法 —— 反方向抓「事实必填却漏登记」）。
  值级坏样例（枚举越界 / 日历日 / 交叉字段矛盾）由各 spec 的 `negatives()` 提供。
- `PROJECT_REQUIRED_FIELDS` / `SKILL_GROUP_REQUIRED_FIELDS` 现在是 `projectSpec.requiredFields` /
  `skillGroupSpec.requiredFields` 的取值来源，不再是无引用常量。
- 实测输出：`4 实体 · 63 个自动生成坏样例被判出`（旧版是 11 个硬编码样例、只覆盖 2 个实体）。
- 反方向证据：给 devices 的 `requiredFields` 少写 `specs` 会立刻红（`字段 specs 事实上必填，但 requiredFields 没登记`）。

**② `EntityMeta.owner` 改必填**

- 类型 `owner?: string` → `owner: string`；`validateMeta` 由「有就必须非空」改为必填；
  新增 `META_REQUIRED_FIELDS = ["updated", "owner"]`，E8 逐字段删除自检也覆盖 meta。
- 四个数据文件（projects / skills / devices / games）全部带 `owner: "MarxChou"`。

## 门禁结果（全部实跑）

| 命令 | 结果 |
|---|---|
| `node scripts/gates/verify-entities.mjs` | **6/6 PASS · 0 FAIL · 0 WARN**（4 实体 + E6 + E8；63 个坏样例） |
| `node scripts/gates/check-tokens.mjs` | 10/10 PASS |
| `node scripts/gates/verify-surface-tokens.mjs` | PASS · `new_hits=0` · `baseline=47/84` |
| `npx astro check` | 0 errors / 0 warnings / 6 hints |
| `npx astro build` | 428 页（+4）；`dist/{devices,games}/index.html`、`dist/en/{devices,games}/index.html` 均存在 |
| `npx playwright test e2e/pages-c1-devices-games.spec.ts` | **18 passed（6.7m，含 2 次真实构建）** |
| `python3 scripts/gates/perf-budget.py dist` | 428 页 · 超预算 0；page p95 HTML 74.4KB / JS 29.3KB |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | 72 passed |

## 实测数据（不是估计）

- **axe**：devices / games × light / dark 四组 `violations=0 incomplete=0`。
- **溢出**：light/dark × 390/768/1440 六组，`scrollWidth ≤ clientWidth`，越界元素 0。
- **布局**：1440 下设备双栏 590 + 590，同行等高（265/265、219/219）；「网络」只有一台时
  跨满 1200 整行（`:only-child`），不留整列空白。
- **序号**：按视觉顺序连续（devices 01–05、games 01–04），分组不再造成跳号（首版跳号已修）。
- **空数据**：`PUBLIC_DEVICES_STATE=empty` / `PUBLIC_GAMES_STATE=empty` 真实构建 → 两页 `status=empty`、
  0 卡片、路由 200，随后恢复正常构建。
- **导航**：390 / 1440 展开后两个入口都在，面板 `right` 分别 283 / 1047，均未越界。

## 刻意取舍

- **页头/三态外壳不复制**：`entities-b.css` 只加两套卡片，外壳继续用 `entities.css`；
  代价是两页要同时 import 两份 CSS（page CSS gz 仍在预算内）。
- **设备 = 规格单（双栏网格），游戏 = 台账（单列行）**：`19-m2-plan.md` §M2-7 允许 C 层更强的视觉表达；
  两页形状不同，读者一眼能区分「机器」与「记录」。
- **序号在分组之后编号**：先编号再分组会让屏幕出现 01 02 03 05 04。
- **设备的 `since` / `until` 留空**：确切上手年月没核对过，宁可空着也不写假时间线；补上后卡片自动显示跨度。
- **游戏数据是样例**（`meta.source = "seed（待替换为真实记录）"`）：玩过什么只有站点所有者知道，
  因此条目文案直接写成「示例」，不伪造具体游戏名；页面与 schema 不受替换影响。

## 遗留（已写进卡片交接）

- `src/pages/skills/index.astro` 的 `tabler:categories` 图标**不存在**（tabler 里是 `tabler:category`），
  技能页那个 chip 一直渲染成 `?`。本卡文件边界不碰 skills 页，故只记录：改一个词即可。
- `/en/` 导航新增的两条仍显示中文（`navKeyMap` 缺 i18n 键，属 M2-12）。
- v1.1：严格键集校验（未知字段拒收），等 4 实体稳定后再收紧。

## 证据文件

- `devices-light-1440.png` / `devices-dark-1440.png`
- `games-light-1440.png` / `games-light-390.png`
- `nav-1440.png` / `nav-390.png`（新增入口的导航展开态）
