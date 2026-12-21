# M8-2 三页收口验证报告（项目 / 设备 / 技能）

卡：`t_1ded9be6`（`blog-qa`）　日期：2026-11-10　工作树：`~/Documents/WebSiteCode/zcblog-v2`
上游：`t_bedb46d0`（项目页）、`t_ac163da2`（设备页）、`t_0edb8cfb`（技能页）
HEAD：`3f3ce0c`（含并发卡 M7-4b 的 WIP）+ 三页未提交改动

---

## 0. 结论

**REQUEST_CHANGES**

| 项 | 结果 |
|---|---|
| `gates:all` | **9/10 PASS**；唯一红 `verify-doc-drift D3`（mismatch=16）**已证明与 M8-2 无关**，责任卡 `t_72873bbc`（同时改了 `scripts/gates/check-tokens.mjs` 新增 G-T7）。证据见 §1.2 |
| 三页页面 e2e（新增 3 个 spec，35 条） | **35/35 PASS** |
| 既有 C-1 契约 e2e（2 个 spec，36 条） | **35 passed / 1 failed** ← 阻塞项 |
| 视觉基线 macOS | **54/54 × 2 遍，0 diff** |
| 视觉基线 Linux | **54/54 × 2 遍，0 diff**（本轮新生成 18 张） |
| 真实数据不回退 | PASS（无 mock 回退路径，三态只走构建期开关） |
| a11y 抽查 | PASS（axe 0 violations / 0 incomplete，键盘 + 焦点环 + 44px） |

### 阻塞项（1 条，责任页：设备页）

**B-1 设备页把分组容器类名从 `.entities-section` 改成 `.entity-group`，打红既有 C-1 契约用例——修法二选一：**

```
e2e/pages-c1-devices-games.spec.ts:276
  await expect(page.locator(`${DEVICES.shell} .entities-section`)).toHaveCount(groups);
  → Expected: 2   Received: 0
```

- HEAD 上 `src/pages/devices/index.astro` 的分组 `<section>` 是 `class="entities-section"`（`git show HEAD:src/pages/devices/index.astro | grep -c 'class="entities-section"'` = 1 处模板 → 渲染 2 个分组），重做后改成 `class="entity-group"`；同一测试文件里只更新了一处选择器（`.device-card__status-dot` → `.status-pill__dot`），漏了这条。
- 同一契约在 `/games/` 仍然用 `.entities-section` 计分组（`e2e/pages-c1-devices-games.spec.ts:312`，通过），所以这是**设备页单方面改名**，不是测试过时。
- 修法 A（推荐，零像素影响）：把断言改成 `[data-entity-group]`——实测该选择器在 `/devices/` 命中 2 个，等于 `data-devices-groups=2`，且它本来就是 `entity-filter.ts` 的筛选挂点。代价：契约从「section 类名」变成「数据挂点」，语义更强。
- 修法 B：给分组 `<section>` 同时挂 `class="entity-group entities-section"`。注意 `.entities-section { gap: var(--space-6) }` 而 `.entity-group { gap: var(--space-4) }`，两者同时存在会改间距 → 必须同步重生成 `/devices/` 的 6 张 macOS + 6 张 Linux 基线。
- 验收：`playwright test e2e/pages-c1-devices-games.spec.ts` 全绿 +（选 B 时）`pages.visual` 54/54 两遍。

### 非阻塞项（3 条，已各自开卡）

| # | 问题 | 影响 | 处理 |
|---|---|---|---|
| N-1 | `playwright.config.ts` 的 webServer 用了 `astro preview --force`，但 astro 7.3.6 的 preview **没有 `--force` 这个 flag**（只有 `--ignore-lock`），残留 `.astro/preview.json` 时整轮直接报 `Another astro preview server is already running` | 本机假红（本轮实测撞了两次）；CI 容器无残留故不受影响 | **已修（`t_510a202e`）**：改 `--ignore-lock` + `PW_PREVIEW_PORT` 端口覆盖，README 写清真实机制；证据见 §4.4.1 |
| N-2 | 状态级像素基线（规格 §7.2，三页 × 空/错/加载 × 2 主题 × 3 视口 = 54 张）仍只有截图、未接像素门禁 | 状态态回归只能靠 DOM 断言 | **已修（`t_510a202e`）**：`build-state-baseline.mjs` + `pages-states.visual.spec.ts` + 独立 project/快照目录 + `ci.yml` 独立条数断言；证据见 §4.4 |
| N-3 | 三页共享 `src/scripts/entity-filter.ts`，其 `init()` 每次 `onPageReady` 都往 `document` 上再挂一个 click 委托；swup 换页不清理 | 预期是多选 chip 被切两次（看起来点不动）。**实测无害**：`root.contains(chip)` 守卫让旧监听对新 DOM 空转，3 轮 swup 往返后 chip 仍正常翻转（§5.2）。属潜在债，不阻塞 | 记录，不排期 |

---

## 1. 门禁结果（`gates:all`）

### 1.1 逐条

| 门禁 | 结果 | 摘要 |
|---|---|---|
| `verify-atoms` | PASS | 18/18（P1–P10 + A1–A8） |
| `verify-atom-docs` | PASS | 8/8（12 份文档 × 7 section × 5 table） |
| `verify-component-inventory` | PASS | `total=47 dup=0`（atoms 12 / ui 23 / page-organisms 11 / layout 1） |
| `verify-doc-drift` | **FAIL** | `mismatch=16`（D1/D2/D4 PASS，仅 D3 对比度数字） |
| `check-tokens` | PASS | 11/11 |
| `verify-surface-tokens` | PASS | `new_hits=0`（页面新增硬编码 px = 0） |
| `verify-entities` | PASS | 9/9，0 WARN |
| `verify-package-boundary` | PASS | `packages=3 violations=0` |
| `verify-overlay` | PASS | `classified=1437 unclassified=0` |
| `verify-icon-sprite` | PASS | 8/8 |

命令（`pnpm` 不在本会话 PATH，直接跑等价 node 脚本；`gates:all` 就是这 10 条顺序执行）：

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
for g in verify-atoms verify-atom-docs verify-component-inventory verify-doc-drift \
         check-tokens verify-surface-tokens verify-entities verify-package-boundary \
         verify-overlay verify-icon-sprite; do node scripts/gates/$g.mjs; done
```

### 1.2 D3 FAIL 归因（与本卡无关，已用三次实验证明）

失败项全是附录 §5.6.13-B 的对比度数字，涉及 `alert / breadcrumb / button / input / link / pagination / tag` 七份 atom 文档 —— **三页一个都不在里面**；设备页/技能页新增 token 数为 0。

| 实验 | 做法 | 结果 |
|---|---|---|
| E1 | 当前工作树（三页改动 + 并发卡的 DESIGN 改动） | `RESULT FAIL mismatch=16` |
| E2 | `git archive HEAD`（`3f3ce0c`，三页改动都不在） | `RESULT PASS mismatch=0` |
| E3 | 当前工作树 + 把 `docs/DESIGN.md` / `docs/DESIGN.vendor.json` 还原成 HEAD 版 | `RESULT PASS mismatch=0` |

E2 说明 HEAD 干净；E3 说明**红的唯一来源是 `docs/DESIGN.md` 的未提交改动**。`git diff docs/DESIGN.md` 显示 `fg-link / bg-canvas 5.76 → 8.02`、`fg-on-accent / accent-solid 4.66 → 6.75`、`ring-focus / bg-canvas 4.44 → 6.43` 等一行行重算，并新增 `fg-subtle / bg-raised`、`border-strong / bg-raised` 两行；同卡还在 `scripts/gates/check-tokens.mjs` 里加了 G-T7「§3.4.7 对比度表逐行实算」。`src/styles/tokens/tokens.json` 与所有 token CSS **未改**（`git status` 无相关文件），因此三页的像素输出不受影响（视觉基线全绿可反证）。

结论：`gates:all` 的 9 个绿色门禁覆盖了 M8-2 的全部机器判据；第 10 条红是 `t_72873bbc` 的半成品文档改动，该卡收尾把 `_docs/data/*.json` 的实测值同步后即回绿（应重跑 E1 验证）。

---

## 2. 三个新 spec（本轮实跑）

| spec | 条数 | 结果 | 覆盖重点 |
|---|---|---|---|
| `e2e/projects-redesign.spec.ts` | 12（11 功能 + 1 三态） | **12 passed** | KPI 实数、单选/多选 OR/跨组 AND/清除/无结果、键盘 Tab+Enter+焦点环、375 折叠 + KPI 2×2、375/768/1280 双主题无溢出、axe 1280 light/dark + 375 展开、三态真实构建（4.0m） |
| `e2e/pages-devices.spec.ts` | 14（13 功能 + 1 截图） | **14 passed** | 双语路由/单 h1、KPI 4 块绝对值、零计数不渲染、跨组 AND、无结果两套文案、375 折叠 + 44px + 卡片单列、axe 桌面双主题 + 375 展开、超长名/未知枚举边界、三态真实构建（`PUBLIC_DEVICES_STATE`，4 次构建） |
| `e2e/pages-m8-skills.spec.ts` | 9 | **9 passed** | KPI 实数且无相对时间、领域单选取、领域×等级 AND、无结果空态、键盘、dl/ul/刻度 aria-hidden、390 折叠 + 44px、loading/error 构建期开关 |

- 三张 spec 共 **35 条，0 失败，0 skip**（`grep -c skipped` = 0）。
- 空态与边界态**不是跳过**：`PUBLIC_PROJECTS_STATE / PUBLIC_DEVICES_STATE / PUBLIC_SKILLS_STATE` 驱动**真实 `astro build`**（各自写私有 outDir），断言读构建产物 HTML；`empty` 走 `normalizeCollection(..., {force:"empty"})` 的真实返回，`loading` 在归一化之前分叉（不伪造条目），`error` 输出 `role=alert` + 原因码 + 重试链接。
- 唯一一处条件 skip：`projects-redesign.spec.ts:236` `test.skip(plan === null, "当前数据里不存在「必然为空」的状态×技术组合")`。本轮真实数据下未触发（35 passed / 0 skipped），但它是「数据一变就静默少测一条」的写法，建议后续改成硬断言或去掉。

---

## 3. 既有 C-1 契约 spec（回归）

| spec | 条数 | 结果 |
|---|---|---|
| `e2e/pages-c1-projects-skills.spec.ts` | 18 | **18 passed**（axe 双主题 0/0、焦点环 2px `rgb(166,51,27)` = `#a6331b`、项目 5 卡/2 外链、技能 4 组 19 项、空数据真实构建 2.2m） |
| `e2e/pages-c1-devices-games.spec.ts` | 18 | **17 passed / 1 failed** ← 阻塞项 B-1 |

失败原文（`e2e/pages-c1-devices-games.spec.ts:276`）：

```
Error: expect(locator).toHaveCount(expected) failed
Locator:  locator('.entities--devices .entities-section')
Expected: 2   Received: 0   Timeout: 5000ms
```

---

## 4. 视觉基线：清单与判定

### 4.1 口径与隔离（重要）

本仓 2026-11-10 有 4 张卡在同一 worktree 并行。本轮第一次在**主工作树**跑 `pages.visual` 时，18 张（home / archives / 404 × 3 视口 × 2 主题）报红，逐张取证后确认是**兄弟卡用真实内容重写了 `dist/`**（截图里页脚从 fixture 的 `6 文章 / 14 标签 / 4.8k 字数` 变成真实的 `85 文章 / 272 标签 / 134.4k 字数`，404 推荐卡也从 fixture 文章换成真实文章）。**这不是实现偏差，是构建目录竞争**：`pages.visual.spec.ts` 的可复现性建立在「preview 由 `scripts/visual/build-pages-baseline.mjs` 的 fixture 构建产出」之上，dist 被换掉前提就没了。

因此本报告的所有视觉结论都来自**隔离副本**（rsync 一份不含 `/dist`、`/.git` 的副本，副本内构建 + 跑测）：

```bash
S=~/Documents/.../scratch/macos-m82
rsync -a --exclude '/dist' --exclude '/dist-*' --exclude '/.git' --exclude '/.astro' \
      --exclude '/test-results' --exclude '/playwright-report' ./ "$S"/
# 注意：`--exclude dist`（不带斜杠）会把 node_modules/.pnpm/*/dist 一起排掉，副本里 astro 起不来
```

`fixture-markers: 4.8k` 作为「本次 preview 确实是 fixture 内容」的自检串，跑测前后各查一次。

### 4.2 macOS（`e2e/__screenshots__/pages/`，`maxDiffPixelRatio 0.001`）

| 结果 | 明细 |
|---|---|
| pass 1 | **54 passed**（9 页 × 2 主题 × 3 视口） |
| pass 2（不带 `--update-snapshots`） | **54 passed** |

新增/变更基线全部由三张叶卡在各自卡内生成并复跑过，本轮只做「不改基线、连跑两遍 0 diff」的确认 —— 结论：**macOS 侧无遗留 diff，全部基线为当前实现**。

### 4.3 Linux（`e2e/__screenshots__/pages-linux/`，`maxDiffPixels 0`）

在官方镜像 `mcr.microsoft.com/playwright:v1.63.0-noble` 内（与 `ci.yml` 的 `visual` job 同一镜像）跑。第一次全量得到 **48 passed / 6 failed**，6 张全是 `/projects/`；取证：旧基线 1280×1843、新渲染 1280×2537（旧版式是列表，新版是 hero+KPI+筛选+卡片网格），即 **Linux 侧 `/projects/` 基线还停留在重做前**。

处置（本轮已执行并落盘）：

| 页面 | Linux 基线状态 | 判定 |
|---|---|---|
| `/projects/` | 旧基线（重做前版式）→ **重生成 6 张** | 预期变更，更新基线 |
| `/devices/` | 缺 6 张 → **新建 6 张** | 补齐基线 |
| `/skills/` | 缺 6 张 → **新建 6 张** | 补齐基线 |
| 其余 6 页（home/article/archives/albums/culture/404） | 已有 → **未动，0 diff** | 无变化 |

重生成后连跑两遍：**54 passed / 54 passed，0 diff**，`pages-linux` 目录 54 个文件（= 9 页 × 6）。文件已复制回主工作树：`projects-*.png` 6 张为修改（`M`），`devices-*`、`skills-*` 12 张为新增（`??`）。

```bash
docker run --rm --ipc=host -v "$S":/repo -w /repo \
  -e PLAYWRIGHT_BASELINE_PLATFORM=linux mcr.microsoft.com/playwright:v1.63.0-noble \
  bash -lc 'corepack pnpm install --frozen-lockfile && node scripts/visual/build-pages-baseline.mjs &&
            ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --update-snapshots -g "projects-|devices-|skills-" &&
            ./node_modules/.bin/playwright test e2e/pages.visual.spec.ts --retries=0'   # 再跑一遍验稳定
```

### 4.4 状态级像素基线（规格 §7.2）：已接入（follow-up 卡 `t_510a202e`）

三页的空/错/加载态原先只有截图（`blog2.0/docs/_reviews/M8-2-projects/states/` 6 张 + 设备/技能各若干），**没有进像素门禁**。原因是它要求「每个状态一份独立构建 + 每个状态一个静态服务」，而 `playwright.config.ts` 当时只有一个 `webServer`、条数断言（`ci.yml` 的 54）会随之变化，收口轮按「不扩大改动面」原则登记为 follow-up。**该缺口已在 `t_510a202e` 关闭**：

| 层 | 文件 | 做法 |
|---|---|---|
| 构建 | `scripts/visual/build-state-baseline.mjs` | 每个状态构建一份整站到 `.visual-states/<state>/`（`PUBLIC_{PROJECTS,DEVICES,SKILLS}_STATE` 同时置位：每页只读自己的开关，合并构建与分页构建产物等价，成本 1/3）；沿用 fixture 文章（页脚印文章数，否则基线随内容仓漂移）；构建后断言三份 HTML 真带 `data-<page>-status="<state>"`（HTML 被压缩成无引号属性，故用正则兼容两种写法）——开关失效时失败，而不是把 ok 态录成「状态」基线 |
| 服务 | `e2e/_support/static-server.ts` | stdlib `node:http` 只读静态服务，spec 内 `beforeAll` 起三个（4401–4403，`PW_STATES_PORT_BASE` 可平移）、`afterAll` 关；不碰 `dist/`、不碰 `astro preview`、不写 lock；端口被占即报错而不是比对别人的构建 |
| 快照 | `e2e/pages-states.visual.spec.ts` | 3 页 × 3 态 × 3 视口（375/768/1280）× 2 主题 = **54 张/平台**；`beforeAll` 缺构建时直接报「先跑 `visual:build:states`」；每条用例先断言 `data-<page>-status=<state>` 与横向溢出 ≤1px，再截图 |
| 配置 | `playwright.config.ts` | 第三 project：`chromium-pages-states`（`pages-states/`，macOS 0.1%）与 `chromium-linux-pages-states`（`pages-states-linux/`，Linux 0 px）；atoms 的 `testIgnore` 同时排除两套页面级 spec；`PW_SKIP_PREVIEW=1` 时不起 `dist` 预览服务器 |
| CI | `.github/workflows/ci.yml` | 新增构建步 + 两遍 `grep -qE "^ +54 passed"` **独立**断言（与页面级 54 分账：目录与数据源都不同，合并计数会让其中一套整体跳过时仍然绿）；job 名改 `atoms 72 + pages 54 + states 54`；`timeout-minutes` 25 → 35 |

实测（本机 macOS + `mcr.microsoft.com/playwright:v1.63.0-noble`）：

| 运行 | 结果 | 备注 |
|---|---|---|
| macOS 生成基线（`--update-snapshots`） | 54 张，1.6m | 抽检 `skills-empty-light-1280`（虚线空态容器 + 扳手图标 + 「还没有技能条目」）与 `skills-loading-light-1280`（骨架块）确认录的是真状态，页脚 `6 文章 / 14 标签 / 4.8k` = fixture |
| macOS 复核 pass 1 / pass 2（项目阈值 0.1%） | 54 passed ×2 | 1.3m / 1.4m |
| macOS **严格 0 像素** pass 1 / pass 2（临时配置把 states 阈值收到 `maxDiffPixels: 0`） | 54 passed ×2 | 这才是「两遍 0 diff」的证据，不是「0.1% 以内」 |
| Linux 生成（容器内） | 54 张 | 3.1M，与 macOS 集独立 |
| Linux 复核 pass 1 / pass 2（0 px） | 54 passed ×2 | 1.2m / 1.2m |
| 真实工作树：`.visual-states` 重建 + `corepack pnpm test:visual:states`（脚本入口，默认端口 4401–4403） | 54 passed | 构建 35.5s；另一次 `PW_STATES_PORT_BASE=4411` 也 54 passed（端口平移可用） |

**规模口径**：规格 §7.2 写的 24 张只算了部分状态；按「三页 × 三态 × 两主题 × 三视口」实际是 **54 张/平台**，与页面级 54 是两笔账，三处数字（`PAGES × STATES × THEMES × VIEWPORTS`、`ci.yml` job 名与两处断言、README 表格）当前一致。

#### 4.4.1 顺带修掉的服务器假红（§0 N-1）

`webServer.command` 里的 `astro preview --force` 在 7.3.6 **不存在**（`astro preview --help | grep -c -- --force` = 0；`--force` 是 `astro build` 的清缓存开关）。旧配置因此在有其它 preview 实例时启动即退出、整轮零用例。取证（`.scratch-audit` 外的 scratch 目录，日志见卡）：

| 实验 | 结果 |
|---|---|
| A 在 4450 活着（lock 指向它），跑旧命令 `--port 4451 --force` | **exit 1**：`Another astro preview server is already running. URL: http://127.0.0.1:4450 PID: … Run astro preview stop … or use astro preview --force to replace it` —— 报错自己推荐了一个不存在的 flag，这就是当初写错的来源 |
| 同上，跑新命令 `--port 4451 --ignore-lock` | 正常启动，`HTTP 200`，且**不改写** lock（`Starting a new preview server alongside the one already running at …`） |
| 验收态 1：兄弟 preview（4450）活着，`playwright test e2e/pages.visual.spec.ts`（默认 4321） | **54 passed**，跑完兄弟 preview 仍 `HTTP 200`（没被误杀） |
| 验收态 2：无 preview 运行（`.astro/preview.json` 仍留旧 pid） | **54 passed** |
| 端口覆盖 `PW_PREVIEW_PORT=4337` | **54 passed**（本机 4321 被并行卡占用时的逃生口，不再需要 fork 一份 config） |

复现（`t_510a202e`）：

```bash
# 状态级：构建 + 两遍（macOS）
pnpm visual:build:states
pnpm test:visual:states                       # = PW_SKIP_PREVIEW=1 playwright test e2e/pages-states.visual.spec.ts
pnpm test:visual:states

# 状态级 Linux（CI 同镜像）
docker run --rm --ipc=host -v "$PWD":/work -w /work -e PLAYWRIGHT_BASELINE_PLATFORM=linux \
  mcr.microsoft.com/playwright:v1.63.0-noble bash -lc 'corepack enable && \
  corepack pnpm install --frozen-lockfile && node scripts/visual/build-state-baseline.mjs && \
  PW_SKIP_PREVIEW=1 corepack pnpm exec playwright test e2e/pages-states.visual.spec.ts --retries=0'

# 页面级未受影响（本机 4321 被占时换端口，不要 fork config）
PW_PREVIEW_PORT=4331 pnpm test:visual:pages
```

改动文件：`playwright.config.ts`（第三 project + `--ignore-lock` + `PW_PREVIEW_PORT`/`PW_SKIP_PREVIEW`）、`scripts/visual/build-state-baseline.mjs`（新）、`e2e/pages-states.visual.spec.ts`（新）、`e2e/_support/static-server.ts`（新）、`.github/workflows/ci.yml`（job 名 + 构建步 + 两遍 54 断言 + timeout 35）、`package.json`（`visual:build:states` / `test:visual:states`）、`.gitignore`（`.visual-states/`）、`README.md`（三套基线与并发说明）、`e2e/__screenshots__/pages-states{,-linux}/`（各 54 张，新）。`.visual-states/` 为构建产物（已 gitignore，可随时删）。


### 4.5 `ci.yml` 条数核对

`PAGES` = 9 条（home / article / archives / albums / culture / projects / devices / skills / 404）× 3 视口 × 2 主题 = **54**；`ci.yml` 的 job 名与两处 `grep -qE "^ +54 passed"`、两处错误提示都是 54 —— **一致**。设备页 change-note 里「三页落地后要 bump 到 60」是算术错误（把 `/projects/` 重复计了一次），以技能页 change-note 的 54 为准。

`t_510a202e` 之后多了一笔同值不同账的 **54**：`PAGES(3) × STATES(3) × VIEWPORTS(3) × THEMES(2)` = 54 状态级快照。`ci.yml` 的 job 名现在是 `visual (atoms 72 + pages 54 + states 54 · linux baselines)`，两套各有一对 `grep -qE "^ +54 passed"` 断言（**不合并成一个 108**：目录与数据源不同，合并会让其中一套整体跳过仍然绿）。README 的视觉基线表也是三行三数（72 / 54 / 54）。快照目录实数核对：`pages` 54、`pages-linux` 54、`pages-states` 54、`pages-states-linux` 54。

---

## 5. 真实数据不回退抽查

### 5.1 无 mock 回退路径

| 检查 | 结果 |
|---|---|
| 三页数据源 | `~/data/entities/{projects,devices,skills}`（仓库内 TS 模块）→ `normalizeCollection()` → 视图；无 fetch、无 JSON 兜底 |
| `grep -i "mock\|dummy\|fake"` 三页 + C 层组件 | 仅命中注释里「不做 mock 回退」字样；`src/data/entities/games.ts` 的 `sample-*` 是既有示例数据，与三页无关 |
| `normalizeCollection` 的 `force` 参数 | 只返回 `{status:"empty"}` / `{status:"error"}` 两种**状态**，`items` 恒为空数组，不合成任何条目 |
| 筛选实现 | `entity-filter.ts` 只切 `hidden` / `aria-pressed` / 文本，不发请求、不改 URL、不写 localStorage、不排序 |
| 三态触发 | `PUBLIC_*_STATE` 构建期环境变量，仅 e2e 用；`loading` 在取数**之前**分叉，不伪造条目 |

### 5.2 实数与 KPI 自洽

| 页 | 数据文件 | 页面断言（e2e 实跑日志） |
|---|---|---|
| 项目 | `projects` 5 条，`updated 2026-11-02` | `[projects] 5 张卡 · 3 进行中 · 21 项技术 · 更新 2026-11-02` |
| 设备 | `devices` 5 条，`updated 2026-11-04` | `[i18n] devices: 设备 / Devices · total 5 · groups 2`；`[devices] 5 台 · 2 个分类 · id 唯一` |
| 技能 | `skills` 4 组，`updated 2026-11-01` | `[kpi] 4 · 19 · 2 · 2026-11-01`；`[skills] 4 组 · 19 项`；`领域 5/19`、`领域+等级 3/19` |

空态由**真实空返回**触发：C-1 的空数据用例用真实 `astro build` 把内容置空后断言 `0 卡片 / 0 分组 + 路由 200`，三页共用同一套路；筛选无结果是纯前端另一套文案（`frontend × exploring` 组合可复现可清除）。

### 5.3 swup 换页后筛选项仍可用（针对 §0 N-3 的实测）

读源码时怀疑「`document` 上的 click 委托每次换页 ++，多选 chip 会被切两次」。实测（`window.swup.navigate` 往返 `/projects/ ↔ /skills/` 3 轮后点技术栈 chip）：

| 轮次 | chip `aria-pressed` | 可见条目 | 结论 |
|---|---|---|---|
| 直接打开 | false → true | 5 → 2 | 正常 |
| 往返 1 次 | false → true | 5 → 2 | 正常 |
| 往返 2 次 | false → true | 5 → 2 | 正常 |
| 往返 3 次 | false → true | 5 → 2 | 正常 |

原因：旧闭包持有的是**已被 swup 卸载的 root**，`root.contains(chip)` 为假 → 旧监听对新 DOM 空转。探测脚本：`.scratch-audit/t_1ded9be6/swup-chip-probe.mjs`。

---

## 6. a11y 抽查

| 项 | 证据 |
|---|---|
| axe（wcag2a/aa + 21a/aa + 22aa） | `/projects/` 1280 light/dark + 375 展开 → 0 violations / 0 incomplete；`/devices/` 桌面双主题 + 375 展开 → 0；`/skills/` light/dark → 0；C-1 套件里 devices/games/projects/skills 双主题同样 0 |
| 键盘可达筛选控件 | `Tab` 可达 chip、`Enter` 切 `aria-pressed`（项目/技能/设备三页各有用例） |
| 焦点可见 | `[focus] outline 2px solid rgb(166, 51, 27)`，即 `--color-ring-focus`；筛选 chip 与项目外链均有断言 |
| 触控目标 | 375/390 折叠态 chip ≥ 44px（三页各一条） |
| 语义结构 | 单 h1 不跳级（双语言）、读数用 `<dl>`、列表用 `<ul role=list>`、刻度/状态点 `aria-hidden`、状态文字必在（不只靠色点） |
| 对比度 | 三页 0 新 token；`--color-fg-*` 用法都在 DESIGN 既有组合内（`gates:tokens` G-T7 与 `verify-surface-tokens` 均绿） |

---

## 7. 遗留与后续

| # | 事项 | 建议责任 | 阻断收口 |
|---|---|---|---|
| 1 | 设备页 C-1 契约红（§0 B-1） | `blog-fe` | **是** |
| 2 | `playwright.config.ts` 的 `--force` → `--ignore-lock`（astro 7.3.6 无 `--force`）；顺手把 `reuseExistingServer` 策略写进 README | `blog-fe` | 否（本机假红）——**已关：`t_510a202e`（§4.4.1）** |
| 3 | 状态级像素基线 + 多构建/多静态服务管线（规格 §7.2） | `blog-fe` | 否 ——**已关：`t_510a202e`（§4.4）** |
| 4 | `entity-filter.ts` 的 `document` 监听累积（实测无害，但应在 `init` 前 `removeEventListener` 或改用 `AbortController`） | `blog-fe` | 否 |
| 5 | 设备页 `.entity-group` vs 项目/技能 `.entities-section` 命名收敛；`.entity-kpi*/.entity-filter*` 三份 CSS 各存一份应抽共享表 | `blog-fe` | 否 |
| 6 | `docs/DESIGN.md` + `_docs/data/*.json` 的对比度同步（D3 回绿） | `t_72873bbc` 所属卡 | 否（非 M8-2） |
| 7 | 旧 `.project-card*` 规则仍在 `entities.css`；`SkillGroup.astro` 已无引用 —— 删除属破坏性操作，留 operator | operator | 否 |

复现材料（本卡临时目录，未入库）：`.scratch-audit/t_1ded9be6/`
`gates-all.log`、`e2e-c1.log`、`e2e-pages.log`、`build-real.log`、`linux-visual*.log`、
`swup-probe.log`、`pw-4323.config.ts`（备用 Playwright 配置：端口 4323 + `--ignore-lock`，用于避开兄弟卡占用的 4321）。

---

## 8. 其它事实核对

| 项 | 实测 | 判定 |
|---|---|---|
| `tsc --noEmit` | 0 error | PASS |
| 真实内容完整构建 | `479 page(s) built`（49.9s） | 与三卡报告的 478 差 1 —— 多出来的是并发卡 M7-4b 新增的 `src/pages/design/components/annotations.astro`，**不是 M8-2 回退** |
| `pages-linux` 文件数 | 54 | 与 `ci.yml` 断言一致 |
| 三张 spec 的 skip | 0 | 空态/边界态真实执行 |
