# 生产切换计划：v2.1.0 预览先行

- 状态：预览已上线（2026-11-06）；**生产站不切换（PO 决定，2026-11-06）**；本阶段及后续均**不碰生产**
- 日期：2026-11-06
- 主题版本：`v2.1.0`（发布点 `7c57b92`，代码 HEAD `7b19ca6`）
- 适用仓：开发 `Smart-Chou/zcblog-v2`；内容 `Smart-Chou/zcblog-articles`；生产 `Smart-Chou/zcblog`（**只读，保持现状**）

## 0. 本阶段不做

- 不 push `Smart-Chou/zcblog` 的 `main` / `v2-merge`；
- 不改 `marxchou.com` DNS、GitHub Pages、Cloudflare 生产缓存规则；
- 不部署 Cloudflare Pages 的 **production branch**，只发 preview branch；
- 不合并 M4 npm 发布。

## 1. 起点事实（已实测）

| 项 | 事实 |
| --- | --- |
| 生产仓 `zcblog/main` | `1d6843b`（灯箱修复，旧 v2 基线） |
| 开发仓 `zcblog-v2/main` | `7b19ca6`，tag `v2.1.0` 指向 `7c57b92` |
| 代码差距 | `git rev-list --count main..v2/main` = **95**；`git diff --stat` = **533 files / +61,867 / −3,284** |
| 内容冲突 | `src/content` / `src/assets` 变更 **0**（内容由 `zcblog-articles` 在构建期灌入） |
| 预览站 | `https://zcblog-v2.pages.dev` 可访问（Cloudflare Pages 项目 `zcblog-v2`） |
| 生产站 | `https://marxchou.com` 正常（GitHub Pages + CF 边缘缓存） |

## 2. 预览策略

**不在 `zcblog` 仓做合并**。预览阶段只从开发仓的 `v2.1.0` 构建，内容用生产内容仓，产物直传 Cloudflare Pages 的 preview branch：

```text
zcblog-v2 @ v2.1.0
  + zcblog-articles（只读 checkout，构建期拷贝）
  + SITE_URL=https://<preview-branch>.zcblog-v2.pages.dev
  → pnpm build:ci
  → wrangler pages deploy dist --project-name zcblog-v2 --branch preview/v2.1.0
```

- preview branch 部署不会替换 `zcblog-v2.pages.dev` 的 production 版本；
- 生产仓、生产域名、GH Pages 均不变；
- 预览 URL 作为唯一审核入口，验收通过后才讨论生产合并。

### 2.1 凭据前置

直传需要以下之一：

1. `CLOUDFLARE_API_TOKEN`（Pages:Edit，最小作用域 `Cloudflare Pages:Edit`）；或
2. 交互式 `npx wrangler login`（OAuth，当前 `~/.wrangler/config/default.toml` 的 token 已过期）。

本机当前只有 DNS/Cache 权限的 CF token，**不能**用于 Pages 部署；执行前需补 Pages:Edit token 或完成一次 OAuth。不得把 token 写进仓、聊天或 `.env` 提交。

## 3. 执行步骤

### P0 · 预检（只读）

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
git fetch origin --tags
git status -sb
git rev-parse v2.1.0^{}
git show -s --format='%H %s' v2.1.0
```

- 工作树必须干净；`v2.1.0^{}` 应为 `7c57b92`；
- 若 main 已前进，记录新 HEAD，但预览仍以 tag 为准。

### P1 · 装配生产内容

```bash
# 在 scratch 目录，不污染开发仓
git clone --depth 1 --branch v2.1.0 https://github.com/Smart-Chou/zcblog-v2.git /tmp/zcblog-preview
cd /tmp/zcblog-preview
# 按生产 deploy.yml 的方式拿内容：
#   zcblog-articles checkout → src/content/article/*.md + src/assets
# 注意：src/content/article 与 src/assets 的本地副本不提交
```

内容拷贝必须与 `.github/workflows/deploy.yml` 的步骤一致；构建前确认文章数为生产数量（当前约 89 篇），不是 0。

### P2 · 构建 + 本地门禁

```bash
SITE_URL="https://preview-v2-1-0.zcblog-v2.pages.dev" \
NODE_OPTIONS=--max-old-space-size=4096 \
pnpm build:ci

node scripts/gates/verify-deploy-artifacts.mjs dist --target cloudflare \
  --expect-site "https://preview-v2-1-0.zcblog-v2.pages.dev"
node scripts/gates/verify-package-boundary.mjs
node scripts/gates/check-tokens.mjs
node scripts/gates/verify-overlay.mjs
```

门禁必须全绿；`verify-deploy-artifacts` 的 `RESULT PASS` 行留档。

### P3 · 部署 preview branch

```bash
npx wrangler pages deploy dist \
  --project-name zcblog-v2 \
  --branch preview/v2.1.0 \
  --commit-dirty=true
```

- 只允许 `--branch preview/...`；**禁止**不带 branch 直接发 production；
- 记录 wrangler 输出的 preview URL 与 deployment id；
- 若项目被 Git 集成接管、CLI 直传被拒，改用 Git push preview branch，等待 Pages 构建，仍不得推 `main`。

### P4 · 预览验收

至少覆盖：

| 类别 | 检查 |
| --- | --- |
| 首页 | `/`、`/en/` 200；标题/导航/主题切换正常 |
| 文章 | 随机 5 篇中文 + 2 篇英文，正文、TOC、代码块、图片、评论占位 |
| 列表 | `/blog/1/`、`/archives/`、`/tags/`、`/culture/` |
| 路由 | `/tag/<tag>/` → `/tags/<tag>/`，`/blog`、`/en/blog` 跳转 |
| 移动端 | 375px 首页、文章、导航无横向滚动 |
| 质量 | `AUDIT_ROUTES` 11 条 axe strict；`perf-budget` 0 超支；72 张视觉基线 |
| SEO | canonical、sitemap origin、RSS/Atom、404 |

验收证据：截图、axe 输出、perf 表、curl 头、preview URL。

### P5 · 回滚 / 清理

- 预览失败：删除 preview deployment 或在 CF Pages 控制台回滚该 preview；不影响 production；
- 不改生产，无需生产回滚；
- scratch clone 与临时内容在验收后清理。

## 4. 生产阶段（已取消）

> 2026-11-06 PO 决定：**生产站不切换**。以下步骤仅作为历史预案保留，不再执行；
> 生产仓、DNS、GitHub Pages、Cloudflare 生产缓存均保持现状。

只有将来 PO 重新立项并明确说「上线」才进入：

1. 在 `zcblog` 的 `v2-merge` worktree 合并 v2.1.0（按 `references/release-v2-merge.md`，不直接改主工作树）；
2. 构建前打 `prod-pre-2.1.0` 回滚 tag；
3. `git push origin v2-merge:main`，盯 GitHub Pages deploy + CF purge；
4. 线上抽查 + 监控 24h；异常回滚到 `prod-pre-2.1.0`。

## 5. 风险

| 风险 | 缓解 |
| --- | --- |
| 533 文件大 diff 带入生产仓冲突 | 预览阶段不合并；生产阶段单独 worktree + 冲突清单 |
| CF Pages 项目被 Git 集成自动构建 production | 只用 preview branch；核对 deployment environment |
| 内容仓私有，预览构建缺文章 | 按 deploy.yml 的 checkout 步骤，构建前断言文章数 |
| 预览 URL 被缓存/旧版本 | 用 deployment id 对应 URL；必要时 purge preview |
| 生产缓存未清导致「上线没生效」 | 生产阶段按 release runbook 执行 CF purge |

## 6. 出口判据

- [ ] preview URL 可访问，文章数 = 生产数量；
- [ ] `verify-deploy-artifacts` PASS（cloudflare）；
- [ ] axe 11 路由 strict 0 违规；
- [ ] perf 0 超支，移动端无横向滚动；
- [ ] 预览截图与验收记录归档；
- [ ] 生产仓 `git ls-remote origin main` 未变化。

## 7. 预览执行记录（2026-11-06）

- 源码：`zcblog-v2` `main` `7b19ca6`（内容与 `v2.1.0` 一致），本地 89 篇文章
- 构建：`SITE_URL=https://preview-m3.zcblog-v2.pages.dev corepack pnpm build:ci` → **748 HTML**，exit 0
- 产物门禁：`verify-deploy-artifacts.mjs --target cloudflare` → `RESULT PASS ... stubs=272/272 fails=0`；`verify-package-boundary` PASS；`check-tokens` 10/10；`verify-overlay` PASS
- 部署：`npx wrangler pages deploy dist --project-name zcblog-v2 --branch preview-m3` → deployment `3092cd1f`
- 预览 URL：<https://preview-m3.zcblog-v2.pages.dev>
- 线上抽查：`/`、`/blog/1/`、`/culture/` 200；`/tag/docker/` → 301 `/tags/docker/`；canonical 指向 preview 域
- 生产未动：`Smart-Chou/zcblog` `origin/main` 仍为 `1d6843b`
- 凭据：本次使用 `wrangler login` OAuth（未写入任何文件）；后续 CI 直传需 Pages:Edit token

**结论**：预览站点已可用；**生产站不切换（PO 2026-11-06 决定）**，生产仓与域名保持现状。v2 作为独立预览/产品主题继续维护。
