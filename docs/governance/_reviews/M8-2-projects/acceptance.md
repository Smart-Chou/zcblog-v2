# M8-2 · 项目页 — 验收结果（t_bedb46d0）

环境：macOS 15.7.7 · Chromium（Playwright 1.63）· 2026-11-10 本地
构建产物：`dist-m8*`（本卡临时目录，`.gitignore` 已忽略；三张叶卡共用工作树，互相不抢 `dist/`）

## 1. 构建

| 命令 | 结果 |
|---|---|
| `astro build` | 478 页，与基线一致（无页数回退） |
| `tsc --noEmit` | exit 0（0 错误） |

## 2. 门禁（10 个，逐个跑）

| 门禁 | 结果 |
|---|---|
| verify-atoms | PASS 18/18 |
| verify-atom-docs | PASS 8/8 |
| verify-component-inventory | PASS（total 47，dup 0） |
| verify-doc-drift | **FAIL mismatch=16** —— 与本卡无关：`docs/DESIGN.md` / `DESIGN.vendor.json` / `check-tokens.mjs` 正被并行卡 t_72873bbc（accent 重算）修改，原子文档里的对比度实测值还没同步。本卡改动的文件不在该门禁的 mismatch 列表里。 |
| check-tokens | PASS 11/11（DESIGN 快照过期 WARN，同上，来自并行卡） |
| verify-surface-tokens | PASS（src/pages 新增 px = 0） |
| verify-entities | PASS 9/9 |
| verify-package-boundary | PASS |
| verify-overlay | PASS |
| verify-icon-sprite | PASS 8/8 |

裸值审计（规格 §8.3）：`entities-projects.css` + 5 个新 C 组件 + 页面 + 脚本 → 颜色字面量 0 命中、白名单外尺寸字面量 0 命中。

## 3. e2e

`e2e/projects-redesign.spec.ts`（新增，11 条）+ `e2e/pages-c1-projects-skills.spec.ts`（既有，本项目相关 17 条）

| 套件 | 结果 |
|---|---|
| projects-redesign（不含三态） | 11/11 passed（axe 0 violations / 0 incomplete；375 展开筛选 axe 0） |
| projects-redesign「三态」 | 1/1 passed（5.0m；3 次真实构建 empty / error / loading + 1 次恢复构建） |
| pages-c1-projects-skills（除内嵌构建用例） | 17/17 passed（h1 层级、溢出 6 档、axe 双主题 0、焦点环 2px、契约、导航、证据截图） |

合计 **28 passed**（既有 spec 的那次运行里含 skills 页，属并行卡范围，此处只作未回退证据）。

## 4. 视觉基线

### 页面级（规格 §7.1，`e2e/pages.visual.spec.ts` 已有 `/projects/` 行）

`e2e/__screenshots__/pages/projects-{light,dark}-{375,768,1280}.png` —— 6 张全部重生成（macOS 平台，阈值 `maxDiffPixelRatio 0.001`）。

- 生成：`--grep "projects-" --update-snapshots --project=chromium-pages`
- 复核：**连续两次不带 `--update-snapshots` 跑，6/6 通过（0 diff）**，无漂移。
- 未改动其它页面的基线；Linux 基线（`pages-linux`）需在 CI 镜像内单独生成，由三页收口卡执行。

### 状态级（规格 §7.2）

`docs/_reviews/M8-2-projects/states/` 6 张：`projects-{empty,error,loading}-{1280,375}.png`。
同目录另有筛选无结果的 e2e 断言（`[data-empty="filtered"]`），未单独出图。

**像素门禁未接**：状态基线需要「每个状态一次独立构建 + 独立静态服务」，现有 `playwright.config.ts` 只有一个 webServer（单个 `dist/`）。补齐方式（留给三页收口卡 t_1ded9be6）：状态 spec 里 `beforeAll` 起 4 个静态服务（端口 4401–4404），构建脚本 `astro build --outDir .visual-states/<state>` 预生成 4 份产物；再把状态 spec 纳入 `chromium-pages`。本卡不擅自改 `playwright.config.ts` / `ci.yml`（并行卡正在改同一文件）。

## 5. 未覆盖 / 已知偏差

| 项 | 说明 |
|---|---|
| B-2 极端计数（≥1000）千分位 | 代码用 `Intl.NumberFormat` 实现，但真实数据 5 条无法触发；按规格 §6 需构造数据，不在真数据页造假，故无 e2e。 |
| B-6 密度档（≥24 条） | 同上：`[data-density="compact"]` 已实现，真实数据不触发。 |
| 状态级像素门禁 | 见上，交给收口卡。 |
| `docs/DESIGN.md` 门禁红 | 并行卡 t_72873bbc 进行中，与本卡无关。 |
| 既有 `.project-card*` 旧规则仍在 `entities.css` | 本卡未删（并行卡在改同一文件；项目页不 import 冲突来源已通过作用域覆盖解决），收口时统一清理。 |

## 6. 证据

- 页面截图：`e2e/__screenshots__/pages/projects-*.png`
- 状态截图：`docs/_reviews/M8-2-projects/states/*.png`
- 变更说明：`docs/_reviews/M8-2-projects/change-note.md`
