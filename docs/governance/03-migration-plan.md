# 03 · 迁移计划（G2）

- 门：G2
- 日期：2026-10-30
- 脚本：`scripts/migrate-frontmatter.py`（默认 dry-run，`--apply` 才写盘）
- 迁移对象：**新建的 v2 内容仓 `~/Documents/WebSiteCode/zcblog-content-v2`**（不改动生产内容仓 `zcblog-articles`）
- 实测：**81 篇需要改动 / 89 篇**（v2 仓）；生产内容仓口径为 78 / 86

## 0. 迁移对象：v2 仓怎么来的

生产内容仓有 86 篇，知识库（`~/Documents/Obsidian-MIFSH/博客/articles`）有 88 篇。逐篇比对后按下表合并成 v2 仓（89 篇：**85 发布 + 4 草稿**）：

| 情况 | 处理 | 依据 |
|---|---|---|
| 84 篇同名（正文一致，仅 frontmatter 不同） | 取**知识库版**（含 `upDate` 更全：84 篇 vs 38 篇） | 用户指定以知识库为准 |
| `typoraimg-tool` 两边同名不同文 | **取生产版**（PicList 版），文件名统一小写 | 线上标题实测为「Typora + PicList 图床联动」，知识库里是旧版 |
| `hermes-agent-memory-optimization` 只在内容仓 | **从内容仓补入** | 线上 200、在 sitemap，知识库缺失 |
| 3 篇有 `pubDate` 但生产 404、不在 sitemap | **标 `draft: true`** | `custom-arch-deploy-image`、`nuc9-opencore-arch-linux`、`vps-rebuild-recovery` 实测 404 |
| 5 篇 frontmatter 有两条 `upDate` | **去重保留较新值** | 知识库数据缺陷；YAML 解析器会报重复键 |

> 四步都可复核：`git log` 在 v2 仓里是 4 个独立 commit（同步 / 标草稿 / 去重 / 迁移）。

---

## 1. 做什么，不做什么

**做**：把 frontmatter 从旧 schema 迁到 v4——删遗留键、render 开关转 `features[]`。

**不做**：
- 不改 slug、不改 URL、不改正文一个字（URL 契约 = 等价替换）
- 不批量改 description（12 篇要人工写，脚本截断会毁语义）
- 不动图片路径（22 处相对路径保留，靠 A3 + 构建断言兜底）

---

## 2. 逐项影响面

| 变更 | 篇数 | 脚本动作 | 验证 |
|---|---|---|---|
| `sticky: 0` | 77 | 删除 | A2 / `.strict()` |
| 6 个 render 键（mermaid/mathjax/katex/plantuml/chart/markmap） | **73 篇含键**：70 篇全是 false（只删键）、3 篇生成 `features[]` | true → `features: [...]`，false 直接删 | A13 渲染抽样 |
| `category` | 1 | 删除 | `.strict()` |
| `tabs` / `fancybox` / `reveal` | 0 | 无需处理（本来没有） | — |
| `description` < 60 字 | 12 | **人工改写**（G2 后段） | lint 报告 |
| `summary` > 200 字 | 5 | 保留（上限 300） | A11 |
| 相对路径图片 | 22 | **不改** | A3 脚本 |
| **合计改动文件** | **78** | dry-run 实测 | — |

> 迁移后 **57** 篇仍含 `image.url: ""`——脚本完全不碰 `image` 块，这不是债，schema 已把空串合法化并回退站点默认图。

> **78/86 这个数字的前提**：只统计**有 `pubDate` 的文章**（86 篇；其中 1 篇 draft 但仍计入迁移）。若将来新增无 `pubDate` 的 md（素材文件），分母不变、分子可能变——重跑 dry-run 即可。

---

## 3. 执行顺序（每一步都有验证）

> **前置条件（红队 G2-round5 I-01/I-02）**：本方案的第 5b/6 步默认**代码仓已装 v4 schema 并实现 `features[]` 渲染**。
> 当前代码仓 `src/content.config.ts` 仍是旧 schema（无 `.strict()`、不认识 `features`），模板只读 `frontmatter.mermaid` 等旧键。
> 因此：**迁移（第 0–5 步）可以现在做；5b/6 必须等 G4 把 `docs/schema/article.schema.ts` 落进 `src/content.config.ts` 之后再做**，否则 5b 会用旧 schema 校验出假绿、6 步会看到图表消失。

```bash
# 0. 备份 + 清理工作树（内容仓是 git，但先留一份工作区快照）
cd ~/Documents/WebSiteCode/zcblog-articles && git status --short && git stash list
#    若有未跟踪的 article/ 目录（C-01：2 个 0 字节文件），**必须删掉**：
rm -rf article/          # 2 个 0 字节文件，无内容损失
#    ⚠️ 不要用 `git add` 把它们提交掉：那只把「未跟踪」变成「已跟踪」，
#       2 个空文件仍在，属于给门禁开未报口子（红队 G2-round4 M05）。
#    ⚠️ 不处理会让第 3 步的 --apply 被「工作树不干净」拒绝；
#       也不要加 --force 绕过——它同时关掉「非 git 目录」与「脏工作树」两道保护。

# 1. dry-run，确认改动面
cd ~/Documents/hermes-desktop-files/blog2.0
python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles \
  --json docs/_data/migration-dryrun.json
#    期望：78 篇需要改动

# 2. 抽样 diff（至少 10 篇，覆盖 5 种形态；下面是具名清单）
#    形态清单：只有 sticky / 全 6 开关 / 部分开关 / 有 category / 无遗留键
for f in blog-feature-demo.md expressive-code.md beszel-server-monitoring-guide.md \
         pagefind-search-practice.md handsome-beautify-record.md reset-network.md \
         php-random-picture.md vps-command.md docker-proxy-migration.md \
         hermes-memory-cleanup-backup.md; do
  python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles \
    --doc "$f" --diff
done
#    期望：有遗留键的篇目 diff ≤ 8 行；reset-network 这类应是 0 改动

# 3. apply（内容仓是 git，改动可逐篇 review）
python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles --apply

# 4. 结构校验
python3 scripts/check-legacy-keys.py ~/Documents/WebSiteCode/zcblog-articles   # 期望 0
python3 scripts/check-relative-assets.py ~/Documents/WebSiteCode/zcblog-articles # 期望 22（不变）

# 5. 同步到代码仓副本（本地构建读的是 src/content/article/，不是内容仓！）
rsync -a ~/Documents/WebSiteCode/zcblog-articles/*.md \
  ~/Documents/WebSiteCode/zcblog/src/content/article/
#    注意：不带 --delete，`paid-demo-local.md` 仍会留在副本里；
#    V1 等价性测试前需手工移除，否则 A1 的 85 会变成 86

# 5b. schema 校验（⚠️ 必须先把 docs/schema/article.schema.ts 落进 src/content.config.ts，
#     否则旧 schema 无 .strict()、不认识 features，一定是假绿）
cd ~/Documents/WebSiteCode/zcblog && pnpm exec astro sync && pnpm exec astro build

# 6. 渲染等价（A13）：3 篇带 feature 的页面逐一看
#    ⚠️ 依赖 G4 实现 features[] 消费方；在此之前跑只会看到 mermaid/mathjax 消失
# 7. URL 等价（A4）：对新站的 399 条清单逐条探活
#    新站（静态）可高并发；对现站必须串行，否则会被限流（R-19）
python3 scripts/build-url-manifest.py ~/Documents/WebSiteCode/zcblog-articles \
  --check https://<新站域名> --workers 8
#    只看输出里的 [HTTP] 行；[网络] 用 scripts/reprobe.py 低并发复测
```

---

## 4. 回滚

| 层级 | 手段 | 耗时 |
|---|---|---|
| 单篇 | `git checkout -- <file>` | 秒级 |
| 全部 | `git reset --hard <migration-start-sha>` | 秒级 |
| 站点 | 重新部署上一个 commit | ≈ 1 分钟（构建实测 63s） |

> 迁移只改 frontmatter，**不触发任何不可逆动作**，这是它敢批量跑的前提。

---

## 5. 人工任务（脚本不碰）

| 任务 | 数量 | 估时 | 说明 |
|---|---|---|---|
| description 改写 | 12 篇（7 篇 <20 字） | 25 分钟 | 目标 60–160 字，参考该篇 summary |
| 无封面文章 | 60 篇 | **不做** | 用文字卡 + 站点默认 OG（D-0016） |
| `kind` 标注 | 0 篇 | 0 | 字段已移除（D-0028） |

---

## 6. dry-run 实测输出

```
$ python3 scripts/migrate-frontmatter.py ~/Documents/WebSiteCode/zcblog-articles \
    --json docs/_data/migration-dryrun.json
将改动 78 篇 | 已写入 0 篇 | 目标 /Users/chowcong/Documents/WebSiteCode/zcblog-articles
[saved] docs/_data/migration-dryrun.json
（dry-run，未写任何文件；加 --apply 才落盘）
```

抽样 diff（`pagefind-search-practice.md`）：

```diff
@@ -14,5 +14,4 @@
   - 前端
   - 折腾记录
-sticky: 0
 ---
```

抽样 diff（`blog-feature-demo.md`，6 个开关全 true；原样输出）：

```diff
--- a/blog-feature-demo.md
+++ b/blog-feature-demo.md
@@ -11,12 +11,6 @@
   - Astro
   - 技术
-sticky: 0
+features: [mermaid, mathjax, katex, plantuml, chart, markmap]
 waline: true
-mathjax: true
-mermaid: true
-plantuml: true
-katex: true
-chart: true
-markmap: true
 image:
   url: ""
```

改动都是「删一个键 / 合并一行」，没有重排 YAML、没有改引号风格 —— 满足 R-16 的「单篇 diff ≤ 20 行」。

---

## 7. 与风险的对应

| 风险 | 缓解 |
|---|---|
| R-07 全量重写 frontmatter | 已量化：78/86，脚本 + 抽样 |
| R-11 schema 不兼容 → 二次迁移 | 硬约束只保命，`description` min(1)，空封面合法 |
| R-12 默认值语义回退 | `toc/donate/author` 保留；tabs/fancybox 走站点配置 |
| R-16 迁移破坏 YAML 格式 | 只改必要键，保留顺序与引号；dry-run + 抽样 diff |
