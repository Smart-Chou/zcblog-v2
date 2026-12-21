# M2-7a · C-1 项目 / 技能（entity schema + 两页）

日期：2026-11-04 · 执行：`blog-fe` · 卡：`t_37b42f82` · 父卡：M2-6b

## 一句话

`/projects/`、`/skills/` 两页 + `src/types/entities.ts` 的 C 层实体契约（类型 + 校验 + 归一化同源）+ `verify-entities.mjs` 八条门禁；空数据可构建、数据超 180 天只 warning；导航新增两个入口。

## 门禁（全部实跑）

| 门禁 | 结果 |
|---|---|
| `node scripts/gates/verify-entities.mjs` | **4/4 PASS · 0 FAIL · 0 WARN**（projects 5 条 / skills 4 组 19 项；E6 空数据、E8 负向自检 11 个坏样例） |
| `node scripts/gates/check-tokens.mjs` | **10/10 PASS** |
| `node scripts/gates/verify-surface-tokens.mjs` | **PASS** · pages_hits=7（存量冻结，新增 0）· baseline 47/84 不变 |
| `npx astro check` | **0 errors / 0 warnings / 6 hints**（与基线一致，未新增） |
| `npx astro build` | **424 页**（原 420 + 4 新路由） |
| `dist/{projects,skills}/index.html` | 均存在（验收命令里的 for 循环） |
| `npx playwright test e2e/pages-c1-projects-skills.spec.ts` | **18 passed（2.3m）** |
| `python3 scripts/gates/perf-budget.py dist` | **0 页超预算**（list HTML p95 65.2KB / JS 27.1KB；page 74.1 / 29.3） |
| `npx playwright test e2e/design-atoms.visual.spec.ts` | **72 passed** |

## 页面实测

- 路由：`/projects/` `/en/projects/` `/skills/` `/en/skills/` 全部 200；`<html lang>` 分别为 `zh-CN` / `en`。
- 产物：`projects` 60.1KB raw / **16.5KB gz**；`skills` 59.1KB raw / 15.6KB gz；页面 CSS `assets/entities.*.css` 12.1KB raw / **2.07KB gz**；新增 0 个 JS chunk。
- axe（wcag2a/aa + wcag21a/aa + wcag22aa，页面主体 `.entities--*`）：projects/skills × light/dark **violations=0 · incomplete=0**。
- 横向溢出：light/dark × 390/768/1440，六组 **0 越界元素**，`scrollWidth ≤ clientWidth+1`。
- 键盘：Tab 可达项目外链，焦点环 **2px solid rgb(200,75,49) = `--color-ring-focus`**（`#c84b31`）。
- 布局实测（1440）：双栏网格 590+590；同一行卡片等高（340/340、398/398）；5 张卡时最后一张跨两列 1200×274（`:last-child:nth-child(odd)`，项目数为偶数时自动失效）；技能行「名称 / 分档 / 刻度」三列，刻度左缘全部对齐在 x=1234。

## 空数据（真实构建，不是 mock）

`PUBLIC_PROJECTS_STATE=empty PUBLIC_SKILLS_STATE=empty` 跑真实 `astro build`：

- 两页状态 `data-*-status="empty"`、路由 200、空态块可见；
- `.project-card` = 0、`.skill-group` = 0；
- 用例结束在 `finally` 里重建常规产物，避免污染后续 perf / visual。

## 契约要点（`src/types/entities.ts`，v1）

- 三态 `ok/empty/error`；`normalizeCollection()` **永不抛异常**；坏条目丢弃并计入 `dropped`。
- **运行时宽容、CI 严格**：页面 `dropped>0` 仍渲染好条目；门禁 `dropped>0` 即 FAIL。
- `LocalizedText = { zh, en }` 双语必填；`Project` / `SkillGroup` 字段见契约文件。
- `EntityMeta { updated, owner?, source? }` 作为新鲜度锚点；`ENTITY_FRESHNESS_DAYS = 180`，超期 WARN（exit 0）。
- `EntityKind` 已含 `devices|games`，M2-7b 只往门禁 `ENTITIES` 注册表加两条。

## 文件

新增：`src/types/entities.ts` · `src/data/entities/{projects,skills}.ts` · `src/components/C/{ProjectCard,SkillGroup}.astro` · `src/pages/{projects,skills}/index.astro` · `src/pages/en/{projects,skills}/index.astro` · `src/styles/pages/entities.css` · `scripts/gates/verify-entities.mjs` · `e2e/pages-c1-projects-skills.spec.ts`
修改：`src/config/ui.ts`（只追加 2 个导航项）

## 与卡的偏差（需要审阅的只有第 1 条）

1. **EN 页面不复制 markup**：`src/pages/en/{projects,skills}/index.astro` 直接渲染中文页模块，locale 由 `Astro.currentLocale` 从 `/en/` 路由推出（实测 `<html lang="en">`、标题 `Projects - Marx's Blog`、卡片标签 `Stack`）。理由：卡片「一个子系统」的预算里，两份 90 行 markup 各自漂移比一个 import 更贵。若评审不接受这种写法，改成 `components/Pages/*Content.astro` 需要多加 2 个文件。
2. 卡里「10 个源文件」与文件边界（13 个）自相矛盾，按边界执行：实际 12 个源文件 + 1 个门禁脚本 + 1 个 e2e spec。
3. e2e 含 2 次真实构建（空态 + 恢复，共 ~2.3 分钟 / 次整轮）。

## 会签（blog-platform）

- 结论：**通过**（契约 v1 可作 C 层共同契约，M2-7b 可开工）；会签意见见本卡评论。
- 依会签建议在本卡补的三处（不改变已签形状）：`isIsoDay` 加日历 round-trip（`2026-02-31` 判出，E8 坏样例 10→11）；`updatedOf` 注释与实现对齐（集合级取最新 / 条目级逐条 WARN）；`entry-dropped` 在页面渲染 `.entities-notice` 降级提示（`data-*-dropped` 带条数），不再静默少一条。
- 转 M2-7b 的两个开工前置（已写进 `t_7c497b5e` 评论）：E8 改数据驱动 + devices/games 的 validator/spec 进主干；`EntityMeta.owner` 改必填。
- 另开卡：`t_709359e4`（CI 接 `check-tokens` / `verify-surface-tokens` / `verify-entities` + `gates:*` npm script）。

## 待办 / 跟进

- M2-12：导航两个新入口在 `/en/` 仍显示中文（`Nav.astro` 的 `navKeyMap` 没有对应 i18n 键，`data/i18n` 不在本卡边界）。要么补 `nav.projects/nav.skills` 键，要么给 `NavLink` 加 `labelEn`。
- M2-7b：`devices/games` 复用本契约时，`ENTITIES` 注册表加条目之外还要在主干追加 validator/spec（会签条件 ①）。
- 观察项：`--color-fg-muted` 在 `bg-muted/bg-sunken` 上仍 4.0–4.4（本卡所有小字已改用 `--color-fg-default`），根因留给 M2-12 的 token 审查。
- v1.1（会签建议 ④）：严格键集校验（未知字段拒收），等 4 个实体齐了再收紧。
