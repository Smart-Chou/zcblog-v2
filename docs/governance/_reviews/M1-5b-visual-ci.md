# M1-5b · CI 级视觉门禁（/design/atoms · Linux 基线）

- 日期：2026-11-03（UTC 16:11–16:22 跑 CI）· 执行/评审：`blog-qa` · 卡：`t_9d4f9b9e`（父卡 `t_a4275cb0` / M1-5）
- 上游依据：`docs/decision-log.md` D-0104（M1-5 视觉门禁降级 local-only，CI 级另开卡）、D-0105（M1 出口审计）、`_reviews/M1-5-gate.md` §3.4（本卡的四步）
- 工具版本：`@playwright/test` **1.63.0**（未变）· 镜像 `mcr.microsoft.com/playwright:v1.63.0-noble`（digest `sha256:eff16c30…`）· Node 24（镜像内）· 未新增任何运行时依赖
- **结论：视觉门禁已从 `local-only` 升级为 CI 级。CI 上真实连跑两遍 72/72 PASS；改一个 token 值 → 15 failed / job 红；恢复 → 绿。**

| # | 卡的验收项 | 结论 | 证据 |
|---|---|---|---|
| 1 | 同版本官方镜像构建 | **PASS** | `docker manifest inspect` 有 amd64+arm64；镜像内 `node -v` = v24.20.0 |
| 2 | 同镜像生成 72 张 Linux 基线到独立目录 | **PASS** | `e2e/__screenshots__/design-atoms-linux/` 72 张 / 2.1 MB（提交 `ec283c5`） |
| 3 | CI 新 job、不带 `--update-snapshots`、连跑两遍 | **PASS** | run [41671558318](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41671558318) → `72 passed (29.2s)` + `72 passed (28.2s)` |
| 4 | 负向验证：改 token → job 红 | **PASS** | run [41672633774](https://github.com/Smart-Chou/zcblog-v2/actions/runs/41672633774) → `15 failed / 57 passed`，`Visual regression · pass 1/2` failure |
| 5 | 阈值收紧到 `maxDiffPixels: 0`，按 project 分开 | **PASS** | `playwright.config.ts`：macOS project 判定未动（`maxDiffPixelRatio 0.01`），Linux project `maxDiffPixels 0` |
| — | macOS 基线仍可本地跑 | **PASS** | 本地重建 408 页 → `72 passed (56.5s)`（project `chromium`，`design-atoms/`） |
| — | 不新增运行时依赖、Playwright 版本不变 | **PASS** | `package.json` 无依赖新增；`@playwright/test` 仍 `^1.63.0` |

---

## 1. 基线与 project 划分

基线是**平台相关**的：specimen 没有 `@font-face`，字形度量来自系统字体栈。所以两套基线并存，按平台各一个 project，同一机器上只实例化其中一个（拿 macOS 像素去比 Linux PNG 没有意义）。

| 平台 | 基线目录 | Playwright project | 判定阈值 | 生成环境 |
|---|---|---|---|---|
| macOS | `e2e/__screenshots__/design-atoms/`（72 张，M1-4 原样保留） | `chromium` | `maxDiffPixelRatio 0.01`（**未改**） | 本机 Chrome，`astro build` + `astro preview` |
| Linux | `e2e/__screenshots__/design-atoms-linux/`（72 张，本卡新增） | `chromium-linux` | **`maxDiffPixels 0`** + 默认 `threshold 0.2` | `mcr.microsoft.com/playwright:v1.63.0-noble` |

实现要点（`playwright.config.ts`）：

- `PLATFORM` = `PLAYWRIGHT_BASELINE_PLATFORM` 或 `process.platform === "linux" ? "linux" : "macos"`；CI job 里显式写 `PLAYWRIGHT_BASELINE_PLATFORM: linux`。
- `projects` 里只有一个项目，其 `name` / `snapshotPathTemplate` / `expect.toHaveScreenshot` 全部取自 `BASELINE_PROJECTS[PLATFORM]`——目录和阈值一起按平台切换，避免"基线换了目录但阈值没换"这类错配。
- spec 里不再写死阈值（原来硬编码 `maxDiffPixelRatio: MAX_DIFF_PIXEL_RATIO` 会覆盖配置）；阈值只在配置里存在一处。
- spec 顶部注释改写：原 "KNOWN LIMITATION — platform-specific baselines" 换成两套基线的路径 + 一条"只能在镜像里重新生成"的命令。

## 2. CI 接线

`.github/workflows/ci.yml` 新增 `visual` job（与 `test` / `gates` 平行）：

```yaml
visual:
    name: visual (design/atoms · linux baselines)
    runs-on: ubuntu-latest
    timeout-minutes: 20
    container:
        image: mcr.microsoft.com/playwright:v1.63.0-noble
        options: --ipc=host
    env:
        PLAYWRIGHT_BASELINE_PLATFORM: linux
```

四个设计决定：

1. **镜像 tag 必须等于 `@playwright/test` 版本**。镜像里的浏览器构建号（`chromium-1243`）与 Playwright 版本绑定；跨版本截图不可比。升级 Playwright 时镜像 tag 必须同步改（见 §7）。
2. **不带 `--update-snapshots`**，且 `--retries=0`。配置里 CI 默认 `retries: 2`，那会把 flake 藏起来；"72/72" 必须是第一次就过。
3. **不 checkout 内容仓**：`/design/atoms` 不依赖文章，门禁不该被第三方 API 抖动拖红；只跑 `corepack pnpm exec astro build`（本地 30s / 带内容 2m15s）。job 实测 2m04s（安装 40s + 构建 60s + 两遍测试 57s）。
4. **失败留证**：`if: failure()` 上传 `test-results/` + `playwright-report/`（负向 run 里该 step 确实产出了 `visual-diff` 附件）。

顺带修的两处（都在本卡范围内，不碰组件/视觉）：

- `webServer.command` 从 `pnpm exec astro preview --port 4321` 改为 `./node_modules/.bin/astro preview --port 4321 --force`。理由：webServer 由 `/bin/sh` 拉起，PATH 里不一定有 pnpm（本机走 corepack shim，M1-5 §6 就撞过）；`--force` 是因为 `.astro/preview.json` 里可能残留被杀进程的 pid，没有它 `astro preview` 直接退出、门禁假红（本地实测撞到一次）。
- 首轮 CI（run `41670299522`）`test` job 红在 `format:check`：M1 的 7 个 `.astro` + 3 个 css/json **从没跑过 prettier**（这些文件此前只在工作树里，CI 第一次看见它们）。已 `prettier --write` 并对 `tokens.json` 重新生成 `tokens.css`（生成物里嵌 `tokens.json` 的 sha256，格式化即失效——`check-tokens` G-T1 会抓）。**格式化没有改变渲染**：格式化后 Linux 基线仍 72/72（0 像素容忍），无需重生成。

## 3. 证据

### 3.1 绿：run 41671558318（push `0f2b76b`，main）

- URL：https://github.com/Smart-Chou/zcblog-v2/actions/runs/41671558318 · 结论 `success`
- job 名：`visual (design/atoms · linux baselines)` · 16:11:20Z → 16:13:24Z
- 两次输出（同一 job、同一镜像、`--retries=0`）：

```
Visual regression · pass 1/2 :: success
  ✓  72 [chromium-linux] › … › viewport 1440 › dark › skeleton-dark-1440 (369ms)
  72 passed (29.2s)

Visual regression · pass 2/2 (stability) :: success
  ✓  72 [chromium-linux] › … › viewport 1440 › dark › skeleton-dark-1440 (350ms)
  72 passed (28.2s)
```

- 同 run 的 `test`（68s）与 `gates`（5m23s）也都是 success。

### 3.2 红：run 41672633774（`workflow_dispatch`，分支 `probe/visual-gate-negative`，`7b30b38`）

只有一个改动：`tokens.json` 的 `palette.accent.500` `#c84b31 → #2563eb`，并 `node src/styles/tokens/build-tokens.mjs` 重新生成 `tokens.css`（`check-tokens` 仍 10/10，所以不是别的门禁在背锅）。

- URL：https://github.com/Smart-Chou/zcblog-v2/actions/runs/41672633774
- `Visual regression · pass 1/2 :: failure` → `pass 2/2 :: skipped` → `Upload visual diff on failure :: success`
- 输出：

```
  15 failed
    … viewport 390 › light › button-light-390 / tag / input / pagination / alert
    … viewport 768 › light › button / tag / input / pagination / alert
    … viewport 1440 › light › button / tag / input / pagination / alert
  57 passed (50.1s)
```

- 单条 diff 明细（Playwright 原文）：`button-light-390` **24090 pixels (ratio 0.08 of all image pixels) are different**；`tag-light-390` 467 px；`alert-light-390` 721 px。dark 主题不受影响——深色主题这些角色走 `accent-400`，改动只落在 light。
- 该 run 的 `test`、`gates` 两个 job 均 success：变红的是视觉门禁本身，不是 lint/类型/单测/内容门禁。

## 4. 阈值收紧意味着什么（实测边界，别误读）

- 面积容忍从 `1%` 变成 `0`：M1-5 里 Alert 字色改动造成的 0.054%–0.139% 像素变化，在旧阈值下 72/72 通过；按现在的判定会红。这是本卡要的效果。
- 但**颜色容忍仍是 pixelmatch 默认 `threshold 0.2`（YIQ）**。实测：`#c84b31 → #c0402a`（每个通道差 7–11/255，ΔY≈0.04）**不会**触发失败，72/72 通过。也就是说门禁的灵敏度下限是「单像素颜色差 ≥ 0.2 且面积 > 0」，不是「任何改动」。
- 没有继续压 `threshold`：压到 0.05 以下会把抗锯齿噪声算进来，需要重新验证跨 run 稳定性；本卡不做（卡的约束是"不抬高阈值"，也没要求把 threshold 压到噪声区）。这条写进残留风险。

## 5. 复现 / 维护

重新生成 Linux 基线（只在镜像里做，别在 macOS 上生成）：

```bash
docker run --rm -v "$PWD":/work -w /work mcr.microsoft.com/playwright:v1.63.0-noble bash -lc \
  'corepack enable && corepack pnpm i --frozen-lockfile && corepack pnpm exec astro build && \
   corepack pnpm exec playwright test e2e/design-atoms.visual.spec.ts --update-snapshots'
```

- **改组件/样式的正确姿势**：先在镜像里 `--update-snapshots` 重生成 Linux 基线并提交，让 PR 的 diff 显示二进制变更；然后在 macOS 本地重生成 `design-atoms/`（`PLAYWRIGHT_BASELINE_PLATFORM=macos`，默认）。
- **升级 Playwright**：`package.json` 与镜像 tag 必须同一个版本，否则浏览器构建号变化 → 72 张全红。升级时一次性重生成两套基线。
- **复跑负向验证**：`gh workflow run ci.yml --ref probe/visual-gate-negative`（分支保留在远端，勿合并；清理用 `git push origin --delete probe/visual-gate-negative`）。
- 本地 macOS：`corepack pnpm exec astro build && corepack pnpm exec playwright test e2e/design-atoms.visual.spec.ts` → project `chromium`，阈值 1%。

## 6. 残留风险 / 未做

1. **`threshold 0.2` 的盲区**（§4）：小幅度调色（ΔY < 0.2）不会红。要更狠得单独开卡验噪声。
2. **镜像 tag 与 Playwright 版本是手工同步**：没有脚本强制两者一致。可选后续：在 `verify-atoms` 或一个小脚本里断言 `package.json` 的版本 == ci.yml 里的镜像 tag。
3. **只覆盖 `/design/atoms`**：真实页面（文章页、首页）没有像素门禁；本卡不扩范围。
4. **`gates` job 与内容仓耦合**：视觉 job 刻意不拉内容仓，所以文章相关的视觉回归不在本门禁覆盖内。
5. 探针分支 `probe/visual-gate-negative` 留在远端（本轮以无头方式运行，未执行删除），只用于复跑负向验证。

## 7. 本卡改动的文件

| 文件 | 内容 |
|---|---|
| `playwright.config.ts` | 双平台 project（目录+阈值）、`PLATFORM` 选择、webServer 改本地 bin + `--force` |
| `e2e/design-atoms.visual.spec.ts` | 阈值移到配置、注释改为两套基线 + 重生成命令 |
| `e2e/__screenshots__/design-atoms-linux/*.png` | 72 张 Linux 基线（新增） |
| `.github/workflows/ci.yml` | 新增 `visual` job（镜像 / 两遍 / `--retries=0` / 失败留证） |
| `src/components/UI/{atom,molecule}/*.astro`、`src/pages/design/atoms.astro`、`src/styles/{global.css,variables.css}`、`src/styles/tokens/tokens.json` | 只做 prettier 格式化（无渲染变化） |
| `src/styles/tokens/tokens.css` | 重新生成，仅 `sha256` 行变化 |

提交：`965a8e7`（M1 设计系统入库，此前从未提交）→ `ec283c5`（本卡：Linux 基线 + CI 接线）→ `0f2b76b`（格式化 + tokens 重生成 + `--force`）。
