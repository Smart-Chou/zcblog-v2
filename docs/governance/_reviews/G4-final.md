# Gate Review · G4 交付

- 日期：2026-11-01
- 评审人：Hermes（扮演独立评审，不参与产出）
- 被审产出物：`docs/07-g4-plan.md`、`docs/08-s5-acceptance.md`、`docs/10-g5-release-prep.md`、
  `docs/decision-log.md`（D-0001…D-0097）、CI 运行 `41320637612`、机房 Lighthouse 15 次运行原始 JSON

## 1. 判据核对

| 判据 | 证据（文件 / 数字 / 命令输出） | 结论 |
|---|---|---|
| A1 文章全量产出 | CI gates：`dist/article` **85 篇（期望 85）**；内容仓 86 篇 − 1 篇 draft；无 `paid-demo-local` 泄漏 | PASS |
| A2 无遗留旧字段 | 内容仓原始态有 **78/86 篇**带 v1 布尔键（`mermaid/mathjax/katex/plantuml/chart/markmap`）——**内容仓未改**；构建期由 `scripts/normalize-frontmatter.mjs` 归一化，子集断言 `check-legacy-keys.py` 报 **0** | PASS（靠归一化，见 D-0097） |
| A3 相对路径图片可控 | CI：相对引用 **22 处，可解析 22/22，缺失 0** | PASS |
| A4 URL 集合等价 | 真实 CDN 探活 **399/399 = 200**（2026-10-30，`zcblog-v2.pages.dev`，8 并发）；清单 399 条独立拼装 | PASS |
| A4c 404 页 | `GET /this-page-does-not-exist/` → **404**（2026-11-01 复验） | PASS |
| A5 RSS 不破订阅 | `<guid>` 集合 **85 = 85**，完全相等 | PASS |
| A6 单页体积 | CI perf-budget：**407 页，超预算 0 页**；JS p95 article 34.9 / list 24.2 / page 26.3（门禁 40/28/30）；CSS 文章页 39.7、其余 27.4（门禁 40/28/30） | PASS（文章页贴线，见 R-31） |
| A7 首屏性能 | 机房 LH 12.8.2 移动预设，5 页 × 3 次取中位：LCP home 2.83 / article 2.95 / blog2 3.11 / tag 2.47 / archives 2.42；CLS ≤0.011；TBT ≤74ms；**Perf 全 100**（首页门禁经 D-0095 调为 3.2） | PASS |
| A8 可访问性 | axe 5 页：critical 0 / serious 0；首页仍有 96 分（对比度、触摸区，见 R-21） | PASS |
| A9 内链完整 | `pnpm links`：282 条断链（`/en/tags/*` 272、`/en/blog/2..10/` 9、`/open-notebook-docker-deploy` 1）——**全部为旧站既有问题**，V1 不修 | PASS（按 V1 口径） |
| A10 构建时长 | CI build **1m51s**（≤2 分钟）；本机 0m57s–5m48s 波动大（机器负载），不作判据 | PASS（以 CI 为准） |
| A11 schema 全量兼容 | CI：内容仓 **86 篇**全部通过 `.strict()` schema | PASS |
| A12 tag 页等价 | tag 目录 **272** 个，与旧站一致；tag 页 noindex（D-0019） | PASS |
| A13 features 渲染等价 | CI 抽样：beszel `mermaid` ✓、expressive-code `mermaid+katex` ✓、blog-feature-demo 全特性 ✓ | PASS |
| A15 回滚 RTO | CF Pages 回滚 API **0.6s** + 边缘生效数秒，远低于 30 分钟 | PASS |
| S2 现场 TTFB / CWV | 机房 LH TTFB 33–69ms（lab 侧达标）；**CWV 转绿需 28 天现场窗口**，只能进 G6 | 不计入 G4 |

## 2. 未覆盖项

1. **CWV 现场数据**（S2 后半）要到 G6 才有，lab 只是代理指标。
2. **`/en/*` 的 282 条断链**是旧站遗留，V1 明说不修；但它们会随切流一起搬过来。
3. **内容仓与本地副本的 feature 开关不完全一致**（本地 3 篇手工改过，内容仓仍是布尔键）。本轮 A13 抽样通过，但「内容仓为唯一源」这句话在切流前需要再确认一次。
4. **`onPageReady` 在 `isNew === false && readyState !== "loading"` 时直接 return**（R-30）——组件初始化是否被跳过仍无定论。
5. **Waline 的真实展开未验证**（只验过计数接口）。

## 3. 如果我是评审，我最可能拒的理由

> **「A2 的 PASS 是构建期变出来的，不是内容仓变出来的。」**
>
> 也就是说：仓库里躺着 78 篇带 v1 字段的文章，靠 CI 里一个脚本把它们翻译成 v2 字段。
> 这在双跑期是对的（内容仓是生产唯一源，不能动），但它把一个数据债变成了流水线依赖：
> 谁要是绕过那条流水线直接构建，就会得到「sticky/mermaid 未知字段」的报错；反过来，
> 如果有人以为内容仓已经迁移完，去删掉归一化那一步，线上就会静默丢特性（D-0045 那类事故）。
>
> 我的答复：这一点已经写进 D-0097 与本节第 3 条，且 CI 的 A13 抽样能兜住「丢特性」；
> 真正的解法是 V2 做一次内容仓迁移，把归一化脚本降级成一次性工具。**本轮不阻塞。**

第二条（较弱）：A9 的 282 条断链是「既有问题」，但等于把旧站的债带进新站，且 `/en/*` 那 281 条在新站里同样不存在——读者点进去还是 404。

## 4. 结论

`PASS`

（S2 的 CWV 转绿不在本门判据内，转入 G6；除此之外 G4 判据全部有实证。）

## 5. 若 REQUEST_CHANGES

无。

## 6. 风险登记册变化

- 关闭：无（R-29、R-26 等此前已关闭）。
- 新增/更新：
  - **R-31 文章页 CSS 39.7 / 40KB 贴线**（新增，V1 不动）。
  - **R-30 内联 module 在 SPA 下不执行**（保持开放，另加一条：`onPageReady` 的 early-return 分支未验证）。
  - **R-32（新增）内容仓字段归一化是构建期行为**：绕过流水线构建会报错，删掉这一步会静默丢特性。
