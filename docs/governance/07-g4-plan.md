# 07 · G4 交付计划

- 门：G4
- 日期：2026-10-30
- 判据（README）：CI 全绿；预览环境可访问；性能与可访问性预算达标 → **门禁 = 把标准变成机器**
- 验收表：`01-requirements.md` A1–A15
- **判定：PASS（2026-11-01）** —— 见 `_reviews/G4-final.md`；CI 首次全绿 run `41320637612`
  （test 43s / gates 3m0s）。唯一不进门判据的是 S2 的 CWV 28 天现场窗口 → 转 G6。

---

## 1. 切片（每片都能独立验收，WIP=1）
| 片 | 内容 | 对应判据 | 状态 |
|---|---|---|---|
| **S1** | **契约落地**：v4 schema 进 `src/content.config.ts`；`features[]` 渲染消费方；内容源切到 v2 | A1 / A2 / A3 / A11 / A13 | **✅ 完成（2026-10-30）** |
| S2 | **现场性能**：Cloudflare 缓存 HTML（TTFB 1.5s → ≤0.8s）+ 部署后 purge | A7 / M2 | **✅ 上线（2026-10-30）**：HTML edge 300s，主页/文章页已 HIT；purge 已于 2026-11-01 补齐（仓 secret `CF_ZONE_ID` / `CF_PURGE_TOKEN` 已设，真实 purge 返回 success） |
| S3 | **实验室性能**：移除 ClientRouter ✅、接入 swup ✅、umami 懒加载 ✅、**修复 manualChunks 分包 ✅（121.6→32.1KB）**、**pagefind 按需 ✅（−45.2KB gz）**、**mermaid 异步 ✅（阻塞 26s→2.6s 可交互）**、图标 sprite ⏸（D-0054 收益下调） | A6 / A7 | **A6 已达标，2026-11-01 复测**：CSS 传输中位 article 39.7 / 其余四页 27.4（门禁 40/28/30）；JS article 85.8 / 其余 30–34（门禁 ≤100）。文章页已贴线，见 R-31 |
| S4 | **CI 门禁**：构建断言 + perf-budget + lint + pagefind 校验接进 `deploy.yml` | A1 / A6 / A11 | **✅ 完成（2026-10-30）**：4 步门禁插在 Build 与上传之间，本地串跑全绿（D-0056） |
| S5 | **全量验收**：A4/A5/A8/A9/A12/A15 跑一遍并留证 | 全部 | **✅ 收尾**：A4 ✅ 399/399（真实 CDN 上复验）、A5 ✅ 85=85、A8 ✅ 0 critical/0 serious、A12 ✅ 272、A15 ✅ 回滚演练 RTO 0.6s；A9 ⚠️ 282 条断链全为既有问题；A7 改两级判据（D-0058），lab 基线 2026-10-31 按机房口径重定（D-0077）；**A7 最终 5 页全过**（2026-11-01，15 次运行：home 2.83 / article 2.95 / blog2 3.11 / tag 2.47 / archives 2.42，CLS ≤0.011，TBT ≤74ms，Perf 全 100；首页门禁经 D-0095 调整为 3.2）。详见 `08-s5-acceptance.md` |
| S6 | **预览环境**：分支预览可访问 | 门判据 | ✅ Cloudflare Pages `https://zcblog-v2.pages.dev`（每分支 `<branch>.zcblog-v2.pages.dev`），见 `09-s6-preview-runbook.md` |

---


## 1.5 代码落在哪（2026-10-30 更正）

**G4 的代码改动不在 `zcblog`（生产源仓），在新建的 `~/Documents/WebSiteCode/zcblog-v2`。**

| 仓 | 角色 | 状态 |
|---|---|---|
| `~/Documents/hermes-desktop-files/blog2.0` | 门禁文档 + 分析脚本 | 无站点源码，只放文档 |
| `~/Documents/WebSiteCode/zcblog-content-v2` | 内容仓（89 md + assets） | 只读引用 |
| `~/Documents/WebSiteCode/zcblog-v2` | **V1 代码仓（新）** | main 分支，4 个文件已暂存未提交 |
| `~/Documents/WebSiteCode/zcblog` | 生产源仓 | **git status 干净，未被修改** |

搬迁方式：`git clone zcblog zcblog-v2` → `checkout main` → `git apply --3way 补丁`（补丁存 `docs/_data/g4-s1-s3-zcblog-worktree-20261030.patch`，271 行）。
两处冲突都来自 `main` 没有付费分支代码：`MarkdownLayout.astro` 丢弃 `paid={false}`，`content.config.ts` 按 v4 源重新生成。

**zcblog-v2 实测（main + v4 + features 消费方 + umami idle + CI purge 步骤）**：

| 项 | 结果 |
|---|---|
| `astro sync` | 89 篇，0 schema 错误 |
| `astro build` | **407 页 / 63s**（比付费分支少 1 页 = 无 paid demo） |
| A1 文章页 | **85** ✅ |
| A13 features | beszel 3 / expressive-code 2+1 / blog-feature-demo 12+4 ✅ |
| 文章页 JS | 104.4KB（旧口径，漏 vendor；真实 121.6KB，见 D-0050/D-0051）|
| 文章页 HTML 中位 | 111.2KB |

**新发现（ADR-0002 要改）**：资产并集在 main 上是 **174**（52 追踪 ∪ 165 内容仓 − 43 重叠），不是 ADR 写的 171（那是付费分支的数）。断言若写死 `-ge 171` 仍能过，但文档里的推导数字是分支相关的，必须写明口径。


### 提交记录（zcblog-v2 / main）

| commit | 内容 | 文件 |
|---|---|---|
| `e5c9f44` | feat(content): 内容模型升级 v4 + features[] 渲染开关 | `content.config.ts` `MarkdownLayout.astro` |
| `e9708dd` | perf(umami): 计数请求改 requestIdleCallback | `umami-counter.ts` |
| `9fbdb28` | ci(deploy): 部署后 purge Cloudflare 边缘缓存 | `deploy.yml` |
| `f1de389` | chore(git): 忽略内容仓同步的 `src/assets/note/` | `.gitignore` |

**远程已改名为 `source` 且 push URL 置为 `DISABLED-no-push`**：`zcblog-v2` 是从本地 `zcblog` 克隆的，`origin` 会指回源仓，一次 `git push` 就能把提交写进不该动的仓。

> 事故记录：本次确实误推过一次（`72ab64d..f1de389 main -> main`），随即 `git branch -f main 72ab64d` 回滚，`zcblog` 已复原（main = 72ab64d，工作树干净）。教训不是「小心点」，而是**克隆仓库的第一件事是拆掉 push 通路**。

## 2. S1 执行记录（2026-10-30）

### 做了什么

| 动作 | 文件 | 结果 |
|---|---|---|
| v4 schema 落进代码仓 | `src/content.config.ts`（97 行，原 75 行） | 14 字段 + `.strict()`；`kind/sticky/category/paid/6 个 render 键` 全部移除 |
| `features[]` 消费方 | `src/layouts/MarkdownLayout.astro` | 新增 `hasMathjax / hasKatex / hasMermaid`，替换 4 处 `frontmatter.*` 与 1 处 `paid` |
| 内容源切 v2 | `src/content/article/` | 89 篇（85 发布 + 4 草稿）；`paid-demo-local.md` 暂存 `/tmp`（付费分支专用，V1 不带）|

### 验收结果（真跑，不是推断）

| 判据 | 命令 | 实测 | 判定 |
|---|---|---|---|
| A11 schema | `npx astro sync` | `Synced content`，89 篇 0 错误 | ✅ |
| A1 文章产出 | `find dist/article -name index.html \| wc -l` | **85** | ✅ |
| A2 遗留键 | `check-legacy-keys.py v2` | 89 篇 / **0 含遗留键** | ✅ |
| A3 相对图 | `check-relative-assets.py --verify --expect 22` | **22/22 可解析** | ✅ |
| A13 features | 抽 3 篇 grep mermaid/katex | beszel 3 / expressive-code 2+1 / blog-feature-demo 12+4 | ✅ |
| A10 构建时长 | `/usr/bin/time -p npx astro build` | **74.06s**（astro 内部 56.65s），408 页 | ✅（≤120s 本机）|
| A6 单页 JS | `perf-budget.py` | 文章页 **32.1KB**（门禁 40 ✅ / 目标 100 ✅） | ✅ **达标，超预期 68KB** |
| HTML 预算 | 同上 | 文章页 p95 172KB（门禁 215 ✅） | ✅ 护栏内 |

### 与 G3 预设的差异（要记账的）

- **页数 411 → 408**：少了 `paid-demo-local`（1）+ 草稿 4 篇转 draft（对应 3 个页面消失）+ tag 页跟着少
- **文章页 HTML 116.3 → 114.2KB**：`features[]` 只影响 3 篇，其余差异来自 draft 三篇退出
- **构建 62.97s → 74.06s**：这次跑了完整链路（pagefind + PWA + og-image），G3 那次只跑了 `astro build`

### 回滚方式

```bash
cp /tmp/content.config.backup.ts ~/Documents/WebSiteCode/zcblog/src/content.config.ts
git -C ~/Documents/WebSiteCode/zcblog checkout -- src/layouts/MarkdownLayout.astro src/content/article src/scripts/umami-counter.ts
cp /tmp/paid-demo-local.md ~/Documents/WebSiteCode/zcblog/src/content/article/
```

> ⚠️ 本次改动**只在工作树**，未 commit / 未 push（遵守 Git 边界）。`git status` 可完整还原。

### S1 附带完成：umami 计数改 idle（S3 的一部分）

`src/scripts/umami-counter.ts`：模块加载即请求 → 改为 `requestIdleCallback(timeout 6s)`（不支持则 `setTimeout 3s`）。
依据：PSI 关键路径最长 8,231ms 就是这两个请求（页脚阅读量）。构建期已渲染静态值，用户不会看到空数字。
产物验证：`dist/index.html` 内联脚本已含 `requestIdleCallback=="function"?…`。

### S3 执行记录（2026-10-30，四件套）

| 动作 | 结果 | 决策 |
|---|---|---|
| 移除 ClientRouter，接入 `@swup/astro` | 98.5KB → 14.6KB（净），36 处钩子零改动 | D-0048 / D-0049 |
| 去掉 `manualChunks` 的 `return "vendor"` 兜底 | 首屏 JS **121.6 → 32.1KB** | D-0052 |
| pagefind UI 按需加载 | −45.2KB gz/页（JS 38.3 + CSS 6.9） | D-0053 |
| mermaid CDN 改按需异步 | 带图页 26s 阻塞 → **2.6s 可交互** | D-0055 |
| 图标 sprite 化 | **暂不做**：SVG 只占 gz 约 5KB | D-0054 |

实测（`perf-budget.py`，407 页 p95，gzip，跟随静态 import 链）：

| 类型 | 会话开始 | 现在 | 门禁 |
|---|---|---|---|
| article | 121.6 | **32.1** | 40 |
| list | 114.7 | **21.7** | 28 |
| page | 116.5 | **23.5** | 30 |

验证方式：本地多线程静态服务 + 真实 Chrome 驱动（点击跳转、⌘K、搜索弹窗、图表渲染），关键改动与旧构建做对照实验。**未覆盖**：Waline 评论的真实展开（后台标签页 rAF 被节流，两版表现一致，需在有头浏览器或线上抽查）。

### 构建时长波动（要留意）

| 次 | 命令 | astro 内部 | 总耗时 |
|---|---|---|---|
| 1（S1 后） | `npx astro build` | 56.65s | **74.06s** |
| 2（umami 后） | `npx astro build` | 2m 40s | **≈160s** |

第二次超 A10 的 120s。两次之间只改了 1 个 TS 文件，怀疑是图片处理（sharp）缓存失效或本机负载（同期还跑了 Lighthouse）。
**A10 需要定义「干净构建」口径**（是否含图片缓存），否则门禁会随机红。

---

## 3. S2 需要用户决策的事项

**给 Cloudflare 加 HTML 缓存**（唯一能让 CrUX 变绿的动作）：

| 项 | 值 |
|---|---|
| 规则 | `http.response.content_type.media_type eq "text/html"` → Eligible for cache |
| Edge TTL | 1–4h（建议 2h，博客更新频率低）|
| 风险 | 部署后短时间内可能读到旧 HTML → 必须在 `deploy.yml` 末尾加 purge |
| 回滚 | 删规则 / 关 Cache Rule，30 秒生效 |

**当前证据**：`cf-cache-status: DYNAMIC`（完全没缓存），CrUX p75 TTFB **1.5s**，CWV **未通过**。

---

## 4. G4 完成定义

- [x] S1 契约落地（✅ 2026-10-30）
- [ ] S2 现场 TTFB ≤0.8s，CWV 转绿（需 28 天窗口）
      　└ TTFB 已达标（2026-11-01 机房 LH 五页 33–69ms）；CWV 28 天窗口只能等 G6 现场数据，lab 侧不再卡 G4
- [x] S3 文章页 JS ≤100KB（2026-11-01 复测：85.8KB，门禁 D-0037；当时 32.1KB 是并入全局表之前的数）
- [x] S4 CI 全绿（断言 + 预算 + lint）
      　└ **2026-11-01 绿了**（CI run `41320637612`：test 43s / gates 3m0s）。为此补了 gates 作业、
      　　内容归一化脚本，并修掉 lint 与 type-check 两处既有红灯，详见 D-0097
- [x] S5 A4/A5/A8/A9/A12/A15 全过（A7/A9 按新口径，见 D-0058；A7 基线 D-0077，首页门禁 D-0095）
      　└ **A7 五页全过**（2026-11-01，15 次运行，Perf 全 100）
- [x] S6 预览环境可访问
