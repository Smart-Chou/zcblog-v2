# 04 · 系统架构（G3）

- 门：G3
- 日期：2026-10-30
- 依据：G2 契约（`02-ia-and-urls.md`、`schema/article.schema.ts`）+ v2 内容仓实测
- 伴随文档：`adr/`（7 个决策）、`05-threat-model.md`、`06-performance-budget.md`

---

## 1. 系统边界

这是**一个构建期系统**，运行期没有服务器（V1）。

```
构建期（Node，一次性）              运行期（边缘 + 浏览器）
─────────────────────────         ────────────────────────────────────────
Markdown + 资产                    浏览器
      ↓                              ↓ ① 请求
  Astro 构建 ──→ dist/ ──→ GitHub Pages（源站，Fastly）
      ↑                              ↑ ② 回源
  外部数据抓取（7 个）          Cloudflare（代理层，响应头/缓存规则在这里）
                                     ↓ ③ 响应 → Service Worker（PWA 预缓存 25.2MB）
```

**明确不在边界内**：付费网关（`workers/paid-gateway`，在未合并分支）、评论服务端（Waline 托管在别处）、搜索服务端（Pagefind 是纯静态索引）。

---

## 2. 组件图

```
                        ┌──────────────────────────┐
                        │  zcblog-content-v2（内容）│  89 篇 md + assets
                        └────────────┬─────────────┘
                                     │ CI: cp *.md + cp -r assets/*
                                     ▼
┌────────────────────────────────────────────────────────────────────┐
│  zcblog（Astro 7.3.6 / Vite 7 / 原生 CSS，M1 移除 Tailwind）        │
│                                                                    │
│  content layer ── zod schema v4（.strict，14 字段）                 │
│        │                                                           │
│        ├── remark 链：gfm / math / directive / 自研插件（src/remark-plugin 12 个文件）│
│        ├── rehype 链：slug / autolink / katex / callouts / 自研 2 个（rehype-encrypted、rehype-paid）│
│        └── 渲染：MarkdownLayout（TOC / 赞赏 / 作者卡 / 评论槽位）     │
│                                                                    │
│  integrations（11 个）：sitemap · sitemapPreviewStylesheet · icon · mdx   │
│                · expressive-code · partytown · vtbot · pagefind           │
│                · og-image · redirect · PWA                                │
│                                                                    │
│  外部数据：talks / douban / friends / bangumi / popular / stats / icons │
└────────────────────────────────┬───────────────────────────────────┘
                                 │ astro build（62.97s / 411 页）
                                 ▼
                        ┌──────────────────┐
                        │      dist/       │ 90MB 总计
                        └────────┬─────────┘
                    ┌────────────┼─────────────┐
                    ▼            ▼             ▼
              GitHub Pages   Pagefind 索引   OG 图（构建期生成）
```

---

## 3. 构建流水线（实测）

| 步 | 动作 | 耗时 / 结果 | 失败会怎样 |
|---|---|---|---|
| 1 | checkout 代码仓 | — | — |
| 2 | checkout 内容仓（私有，PAT） | **89 篇**（85 发布 + 4 草稿）| 构建产 0 篇文章 |
| 3 | `cp *.md`、`cp *.mdx` → `src/content/article/` | 覆盖式 | — |
| 4 | `cp -r assets/*` → `src/assets/` | **合并语义**：同名覆盖、不同名保留 → 52 ∪ 165 = **171** | 删掉内容仓的图不会同步删除（旧图残留） |
| 5 | `fetch:all`（7 个脚本并发） | `|| true`，**失败静默** | 页面用 `src/data/*.json` 里的旧数据 |
| 6 | `astro build` | **62.97s / 411 page(s)**（`feature/paid-reading` + 本机 8 核 + 跳过抓取；**CI 实测 135–136s**，见 06 §1）| 部署中断 |
| 7 | pagefind 建索引 | 414 个 HTML → 索引 | 搜索空结果 |
| 8 | upload artifact → deploy-pages | — | 线上不变 |
| 9 | IndexNow 提交 | `|| echo` | 不影响部署 |

**观察**：第 5 步的 `|| true` 与第 9 步的兜底是同一类设计——**把可选依赖的失败吞掉**。代价是「数据悄悄变旧」无法被察觉（ADR-0007）。

---

## 4. 运行时形态

页面是预渲染 HTML，客户端只加载 4 类脚本（实测每页 ~100KB gz）：

| 脚本 | 大小（gz） | 加载范围 | 作用 |
|---|---|---|---|
| **ClientRouter** | **98.5KB** | **每一页** | View Transitions + 路由（ADR-0003）|
| Waline | 2.2KB 入口（懒加载 66KB 主包） | 文章页 | 评论 |
| pagefind | 6 个文件合计 **104.7KB**（`-ui.js` 29.1 + `component-ui.js` 38.0 + worker 11.6 + 其余） | **每一页**（原以为只在搜索页 —— 错） | 站内搜索 |
| umami 统计 | 1 个 XHR | 每一页（页脚阅读量计数） | 站点统计，**实测 8.2s**（PSI 关键路径最长项）|
| partytown | ~1KB 入口（46KB worker） | 全站 | 第三方脚本隔离 |
| **Service Worker** | — | 全站 | **预缓存 414 个 HTML + 静态资源，清单 478 条，合计 25.2MB**（其中 HTML 23.8MB） |

> **关键事实**：单页 JS 100KB 里，**ClientRouter 占 94%**，其余全部加起来 5.9KB。
> **PWA 是另一笔没进预算的成本**：`workbox.globPatterns` 含 `**/*.html`，SW 安装时拉 414 个 HTML；每日 cron 重建意味着这份缓存每天失效一次。
> **搜索 UI 也不是「按需」**：`<head>` 里有一条 render-blocking 的 `pagefind-component-ui.css`（8.1KB），外加一段内联脚本注入 `pagefind-component-ui.js`（40KB）——**每个页面都为搜索付 48KB**，PSI 关键路径里两个都在（`docs/_data/psi-20261030.md`）。

---

## 5. 数据流与真相源

| 数据 | 真相源 | 构建时如何进来 | 副本风险 |
|---|---|---|---|
| 文章 | `zcblog-content-v2` | CI 拷贝 | 本地副本过期 → R-18 |
| 图片 | 同上 `assets/`（**165 个文件，与生产内容仓集合完全相同**） | CI 拷贝（**合并**：同名覆盖、不同名保留） | 同上 |
| 站点配置 | `src/config/*.ts`（代码仓） | import | 无 |
| 外部数据 | 各上游 API | 7 个抓取脚本 → `src/data/*.json` | **静默陈旧** |
| 评论 | Waline 服务端 | 运行时 XHR | 无 |
| 搜索索引 | 构建产物 | pagefind | 无 |

---

## 6. 失败模式（按影响排序）

| 失败 | 现在的行为 | 应该的行为 | 归属 |
|---|---|---|---|
| 内容仓 checkout 失败 | 构建 0 文章，但 CI 仍成功 | 断言篇数 = 89，否则红 | G4 |
| 图片拷贝失败 | 页面带空图 | 断言**拷贝前** `_articles/assets` = 165；拷贝后断言代码仓 6 个自有资产仍在；并集 = 171 | G4 |
| 抓取脚本失败 | `|| true` 吞掉，用旧 JSON | 警告 + 数据时效断言（`fetchedAt`） | G4（ADR-0007） |
| **抓取与构建的竞态** | 前 6 个脚本 `&` 后台跑、不被 wait；`writeFile` 非原子 | 改 `Promise.all` 等待 + 临时文件 + rename | G4 |
| pagefind 失败 | 搜索页空白 | 构建后断言索引文件存在 | G4 |
| **schema 违约** | **现在不报**——代码仓 `src/content.config.ts` 是旧 schema（24 字段、无 `.strict()`），`features` 会被 strip 掉 | 把 `docs/schema/article.schema.ts` 落进 content.config（14 字段 + `.strict()`） | **G4 必做** |
| **PWA 缓存错版本** | 旧 HTML 可能引用已被新部署删除的 hash 资源 → **404** | 保留上一版产物 / 部署后 purge；或把 SW 改为 `NetworkFirst` 对 HTML | **G4 评估** |

> 关于「hash 文件名 = 缓存安全」这个常见说法：**它只解决一半问题**。新 HTML 拿到新 hash 资源没问题；但**旧 HTML**（SW 缓存里的）引用的是旧 hash，而旧文件已随部署删除 → 404。所以 SW 的 HTML 预缓存与「每日重建 + hash」是**相互冲突**的，必须二选一或改策略。

---

## 7. 扩展点（V1 不做，但架构要留位）

| 能力 | 现在的位 | 触发条件 |
|---|---|---|
| `features[]` 渲染 | schema 已有字段，**模板还没消费** | G4 必做（A13） |
| 付费正文 | `remark-paid` + gateway（分支） | 合并前需「构建期不渲染正文」方案 |
| 图片上 CDN | 22 处相对路径 + 59 张 s3 | V2 |
| 新内容类型（Project/Gallery） | 无 | 出现第 3 个真实实例时 |

---

## 8. 一页纸摘要

- **单源内容 + 构建期校验 + 纯静态分发**，运行期零服务器
- 构建 63s（本机）/ 135s（CI）是当前天花板，且**与篇数线性相关**——超过 ~200 篇要动增量
- 每页 100KB gz JS 是最大的性能负债，根因是 ClientRouter 占 94%（ADR-0003）
- 所有「静默失败」都集中在构建的第 5 步和内容拷贝，G4 要用断言把它们变成红构建
