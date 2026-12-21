# 01 · 需求与范围冻结令（G1）v3

- 门：G1 需求
- 日期：2026-10-30（v3：红队第 3/4 轮 R3-01～R3-09、G4-01～G4-11 整改）
- 依据：`content-inventory.md`（实测）+ `docs/schema/article.schema.ts` **v4**（G2 移除 kind）
- 范围：**V1 = 等价替换**，不是功能升级

---

## 0. 基线定义（先定「现站」是谁）

红队 I-09：工作树在 `feature/paid-reading` 分支，`dist/` 里有付费 demo 页并进了 feed，而付费功能明确不进 V1。若不说清「等价对象」，A4「100% 200」永远有两种解释。

**基线 = 生产域名 `marxchou.com`（apex，无 www；www 会 301 到 apex）的实际输出。**

实测（2026-10-30）：
- `https://marxchou.com/sitemap-0.xml` = **94 条**（85 篇文章 + 4 个 `/en/` + 5 个固定页：`/`、`/archives/`、`/douban/`、`/privacy-policy/`、`/services/`），快照存 `docs/_data/prod-sitemap-20261030.xml`
- 本地 `feature/paid-reading` 产物是 **96 条**，差集恰为 `/article/paid-demo-local/` 与 `/unlock/` —— 两者都不属于 V1
- 生产探活（HTTP 200）：`/tags/DOCKER/`、`/blog/2/`、`/archives/`、`/en/`、`/friends/`、`/donate/`、`/albums/`、`/talks/`、`/bangumi/`、`/tags/`、`/privacy-policy/`
- 生产 404：`/unlock/`、`/about/`、`/tags/Docker/`（tag 路由是**大写**，见 D-0025）

规则：
- 分支产物**不是**基线，`paid-demo-local.md` 与 `/unlock/` 不属于 V1
- 对照集只用**生产快照**与**内容仓推算的路由**，绝不用本地 `dist/` 反推
- 本地 `dist/` 只用于开发期自检

---

## 1. 三条前置决定

### 1.1 URL 契约：V1 保持现站 URL 100% 等价

| 现状 | V1 | 说明 |
|---|---|---|
| `/article/<slug>/` | 不变 | slug = 文件名，不改名 |
| `/blog/<n>/` | 不变 | 分页参数不变 |
| `/tags/`、`/tags/<tag>/` | **全部照常生成，且全部 `noindex`**（现站行为：`TagPostsContent.astro:32` 对每个 tag 页 `noindex={true}`，sitemap 也不含任何 tag URL） | 与现站**完全一致**；V1 不改索引策略。归一化后 272 个 tag 页 |
| `/archives/` | 不变 | |
| `/albums/`、`/services/`、`/talks/`、`/douban/`、`/bangumi/`、`/friends/`、`/donate/`、`/privacy-policy/`、`/[custom]` | 不变（可降级为空态） | 生产实测均 200，**不许 404** |
| `/unlock/` | **不进 V1** | 生产站 404，只存在于未合并的付费分支 |
| `/en/*` | 不变（继续输出，内容为空） | 机制不动，必须返回 200 |
| `/rss.xml`、`/atom.xml`、`/feed.json` | 不变 | `<guid>` 必须逐条一致 |

**推论：V1 的 301 矩阵是空表。** 不改 URL 就不会丢流量。任何「顺手优化 URL」的提议在 V1 一律驳回。

> v1 曾写「只给 ≥3 篇的 tag 生成页面」，与 D-0011 直接冲突（会产生 248 个 404）。已按 D-0012 改为「全部生成 + 薄页 noindex」。

### 1.2 页面分级

| 级别 | 页面 | 判据 |
|---|---|---|
| **P0** | `/`、`/article/<slug>/`、`/blog/<n>/`、`/tags/`、`/tags/<tag>/`、`/archives/`、`/rss.xml`、`/atom.xml`、`/feed.json`、`/robots.txt`、`/sitemap*`、`/404` | 缺一个就不算 V1 |
| **P1** | Pagefind 搜索、Waline 评论、`/friends/`、`/donate/`、About | 可以第二天补，不阻塞切流 |
| **P2（V1 不做）** | `series` 系列页、OG 图构建期生成、时间线、Gallery 重构 | 记入 V2 路线图 |

### 1.3 功能冻结（V1 明确不做）

- 新增内容类型（Project / Note / Gallery）
- 新的 CMS 后台、评论系统替换、搜索服务替换
- 多语言**内容**（机制留，翻译不做）
- 付费功能合入主线（继续留在 `feature/paid-reading` 分支）
- **OG 图构建期生成**——与 P2 一致，V1 不做（v1 的 C-03 曾写成 V1 做，已更正）
- 视觉重做

---

## 2. 内容债处置（C-01～C-11，数字已按实测校正）

| # | 债务 | 数量 | V1 处置 | 门 |
|---|---|---|---|---|
| C-01 | `article/` 子目录下 2 个 0 字节空文件 | 2 | **G2 执行前删除**（`rm -rf article/`；未清理则迁移脚本的目标保护会拒绝执行，禁止用 `--force` 绕过） | G2 |
| C-02 | 无 frontmatter 素材文件被 glob 覆盖 | 1 | glob 加 ignore 规则（排除 `assets/**`） | G4 |
| C-03 | 无封面 | **60**（57 空串 + 3 无字段） | **不手工补、不生成**。列表用文字卡；社交分享共用一张站点默认 OG 图 | G4 |
| C-04 | 相对路径图片 | **22**（封面 16 + 正文 6） | **不改**（D-0029：V1 保留相对路径，靠构建断言兜底；A3 的通过线是「22 处且全部可解析」） | G2 |
| C-05 | `img.yourdomain.com` 示例坏图 | 3 | 改成行内代码块文本 | G1 |
| C-06 | description 过短（<60） | 12（最短 4 字） | **人工改写**。不用 summary 截断——summary 是钩子式长文本，5 篇超 200，截断毁语义 | G2 |
| C-07 | 固定 6 tag 的模板强制 | 86 | schema 放开 0..6 | G1 |
| C-08 | render 开关落盘 | **6 个键**，每个键 71–73 篇含键；**仅 3 篇有 true** | 合并为 `features[]`，只写 true（70 篇只删键） | G2 |
| C-09 | `summary` 从未被渲染 | 74 | 不删除，V1 渲染为导语 | G4 |
| C-10 | `/en/` 无英文内容 | 全部 | 机制保留，输出空集，必须 200 | G4 |
| C-11 | 2020–2024 短备忘与长文同列 | 16 | **V1 不做**（`kind` 已移除，D-0028）；V2 用渲染位置驱动再引入 | V2 |

**机械改动总量**：**78 / 86 篇**（dry-run 实测，全部为删遗留键与合并 render 开关）；`kind` 移除后不再需要任何人工标注。详见 `03-migration-plan.md`。

---

## 3. V1 验收标准（全部可机器验证）

| # | 标准 | 验证方式（可复制执行） | 通过线 |
|---|---|---|---|
| A1 | 文章全量产出 | `find dist/article -name index.html \| wc -l`（产物是目录格式 `article/<slug>/index.html`，`*.html` 通配恒为 0） | = **85**（v2 仓 89 篇 − 4 篇 draft）；且 `dist/article` 中**不得**出现 `paid-demo-local` |
| A2 | 无遗留旧字段 | `python3 scripts/check-legacy-keys.py <内容仓>`（**不要用 grep**：写进 Markdown 表格时 `\|` 被转义，直接复制会搜字面量 `sticky\|mermaid` → 命中 0 → 假绿）；schema 已 `.strict()`，同类问题构建也会报错 | 0 个文件 + 构建 0 条 unknown-key 错误 |
| A3 | 相对路径图片**可控** | `python3 scripts/check-relative-assets.py <内容仓> --verify <代码仓> --expect 22`（覆盖 `![]()`、`<img src>`、frontmatter `url:`；`--verify` 从 `src/content/article/` 解析每条目标是否存在，`--expect` 断言处数） | **22/22 全部可解析**（实测通过；新增相对图 → 处数不符即红） |
| A4 | URL 集合等价 | **固定清单，由 `scripts/build-url-manifest.py` 生成**（不由产物反推）：<br>① 生产 sitemap 快照 **94**<br>② 生产探活固定路由 **9**（`/tags/`、`/friends/`、`/donate/`、`/albums/`、`/talks/`、`/bangumi/`、`/cookies/`、`/copyright/`、`/redirect/`）<br>③ `/en` 镜像 **5**（friends/donate/albums/talks/bangumi）<br>④ tag 页 **272**（`normalizeTag` 大写）<br>⑤ 分页 **11**（`/blog/1..10` + `/blog/` 跳转桩）<br>⑥ 非文章端点 **9**<br>相加 400，`/en/` 重复 1 → **去重 399 条**，见 `docs/_data/url-manifest.txt`<br>⚠️ 探活方法：**新站可高并发；现站必须串行（并发 1–2 + 间隔 ≥1s + 超时 90s）**，否则会被限流<br>⚠️ 判定：**只有 HTTP 非 200 算失败**；`[网络]` 单列并复测（实测全量 399 条 HTTP 非 200 = 0，125 条超时复测 5/5 恢复 200） | 399 条里 **HTTP 非 200 = 0**（2026-10-30 实测，见 `docs/_data/probe-20261030.md`） |
| A4c | 404 页 | `curl -o /dev/null -w '%{http_code}' https://<新站>/this-page-does-not-exist/` | **必须返回 404**（不能是 200 软 404），且渲染出 404 模板 |
| A5 | RSS 不破订阅 | 生产站 `rss.xml` 与新站 `<guid>` 集合比对（85 条，实测无 paid-demo） | 完全相等 |
| A6 | 单页 JS 体积 | 构建产物 gzip 统计（跟随静态 import 链，搜索页除外）**（2026-10-30 修订：目标 ≤100KB 不变，另设防回归门禁，见 D-0051）** | ≤ 100KB（目标）；门禁 article 40 / list 28 / page 30（D-0052 收紧） |
| A7 | 首屏性能 | Lighthouse 12 **移动预设**，机房线路（hostdzire，D-0077），**固定 5 页**：`/`、`/article/self-hosted-git-platform-guide/`、`/blog/2/`（**3 次中位数**，封面是随机图）、`/tags/DOCKER/`（**大写**，`/tags/Docker/` 是 404）、`/archives/` | 门禁（D-0077 定基线、D-0095 调整首页）：LCP ≤ **3.2 / 3.8 / 3.8 / 3.2 / 2.8s**，CLS ≤0.05，TBT ≤250ms；目标（M2）：移动 LCP ≤2.0s；最终判据：现场 CrUX p75 LCP ≤2.5s（D-0044） |
| A8 | 可访问性 | axe-core 扫同上 5 页 | critical + serious = 0 |
| A9 | 内链完整 | `pnpm links` | 0 broken |
| A10 | 构建时长 | `/usr/bin/time -p pnpm exec astro build` | **≤ 2 分钟**（基线实测 62.97s，411 页） |
| **A11** | **schema 全量兼容**（G1 的正事） | `pnpm exec astro sync` + `pnpm exec astro build`（内容用 v2 仓 89 篇；schema 用 `docs/schema/article.schema.ts`） | 0 条 schema 错误（`.strict()` 下未知键同样报错）；**89 篇全部通过校验**——2026-10-30 已在 scratch 实跑 `astro sync` = `Synced content` |
| A12 | tag 页与现站等价 | `find dist/tags -mindepth 1 -maxdepth 1 -type d \| wc -l`；`grep -o '<loc>[^<]*</loc>' dist/sitemap-0.xml \| grep -c '/tags/'`；抽 3 页 `grep -c noindex`<br>**前置条件**：只能在「未合入付费 demo」的 V1 构建上跑 | 目录数 = **272**；当前含付费 demo 的工作树是 274（多 2 个 tag）。sitemap 中 tag URL = **0**；抽检 3/3 含 noindex |
| A13 | features 渲染等价 | 全站只有 **3 篇**带 feature，抽样如下（归属按真实 frontmatter）：<br>`beszel-server-monitoring-guide` = mermaid<br>`expressive-code` = mermaid + mathjax<br>`blog-feature-demo` = **6 类全开**（mermaid + mathjax + katex + plantuml + chart + markmap） | 3/3 页面里上述 6 类组件全部正常渲染 |
| A14 | ~~kind 标注质量~~ | **已作废**：`kind` 字段在 G2 被移除（D-0028，实测 78% guide + V1 无消费方） | — |
| A15 | 回滚 RTO | 切流演练：回滚到上一版本 | ≤ 30 分钟 |

> A4 / A5 是「错了不可逆」的两条：切流前一天跑一次，当天再跑一次。
> A11 是这次红队补上的核心判据——**没有它，契约本身有 74 篇级不兼容也能全绿通过**。

---

## 4. G1 通过判据

- [x] 内容实况表落盘（86 篇，10 项指标）
- [x] schema 契约落盘 **v4**（`docs/schema/article.schema.ts`）
- [x] 迁移映射表按字段给出篇数（sticky 77 / 6 个 render 键各 71–73 篇含键、仅 3 篇有 true / 封面空串 57 / 相对 16 / desc<60 12 / summary>200 5）
- [x] URL 契约冻结（V1 等价替换，301 为空表）+ 基线定义（生产域名）
- [x] 页面分级 P0/P1/P2 明确，且与 C-03 口径一致
- [x] 11 条内容债全部有处置与归属门
- [x] 验收标准 15 条，全部可机器验证（含 A11 schema 兼容）
- [x] 红队复核：**第 1–4 轮 REQUEST_CHANGES，第 5 轮 PASS**（2026-10-30）；台账见 `docs/_reviews/G1-round1..5.md`，遗留 9 条备注已清（见 D-0027）

## 5. 遗留到 G2 的待决

1. **图片引用策略**：V1 已定为「保留相对路径 + 构建断言」（D-0029），待 G4 落地断言。
2. **`kind` 标注方案**：**取消**——字段已在 G2 移除（D-0028）。
3. **现站性能基线**：G2 首日抓生产站 LCP / CLS / JS 体积，作为 M2「比现在更快」的对照（红队 M-03）。

> 生产 URL 清单快照**已完成**（`docs/_data/prod-sitemap-20261030.xml`，94 条，与线上集合完全相同），不再列为待决。
