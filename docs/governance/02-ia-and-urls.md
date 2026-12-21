# 02 · 信息架构与 URL 契约（G2）

- 门：G2 契约
- 日期：2026-10-30
- 依据：`src/pages/**` 实测路由、生产探活（`docs/_data/prod-sitemap-20261030.xml`）、`docs/schema/article.schema.ts` v4
- 判据：**三个不可逆契约全部签字**（§3），且迁移影响面有统计数字（§8）

---

## 1. 站点树（实测，不是设想）

```
/                              首页
├── /blog/                    分页桩（meta-refresh → /blog/1/，300 字节）
│   └── /blog/1/ … /blog/10/  列表分页（85 篇 / 每页 9 篇）
├── /article/<slug>/          文章页（slug = 文件名，85 篇）
├── /tags/                    tag 索引（全量列出，noindex）
│   └── /tags/<TAG>/          tag 聚合页（272 个，全量 noindex）
├── /archives/                按年归档
├── /albums/                  相册（P1，可空态）
├── /services/                服务状态（P1）
├── /talks/  /douban/  /bangumi/   外部数据页（P1，依赖抓取脚本）
├── /culture/                 **M2 新增**：书影音聚合页（D-0101；不属于 V1 URL 对等集合）
├── /friends/                 友链（D-0101：产品内置页）
├── /donate/                  赞赏（D-0101：产品内置页）
├── /cookies/  /copyright/    静态页（`[...custom].astro` 从 `src/content/pages/*.md` 渲染）
├── /privacy-policy/          同上
├── /redirect/                站内跳转页（robots 已 Disallow）
├── /404  /500
├── /unlock/                  **例外**：只存在于未合并的付费分支，生产 404，V1 不实现
└── /en/**                    以上主要路由的英文镜像（内容为空集）
```

**V1 不新增任何页面类型**，也不删除任何现有路由（见 D-0011）。

> **D-0101 产品化例外**：M2 新增 `/culture/` 聚合页（书影音），它不属于 V1 URL 对等集合；M2 上线前必须补 IA 与重定向表，旧 `/bangumi/`、`/douban/` 的保留/301 方案在设计时定。

---

## 2. URL 规范（写死的规则）

| 规则 | 值 | 依据 |
|---|---|---|
| 尾斜杠 | **一律带**（`trailingSlash: "always"`） | 现站 `astro.config.mjs` |
| slug 来源 | 文件名**转小写**（Astro glob loader 行为）；**不改名、不转写** | 内容仓 `typoraImg-tool.md` → 实际 URL `typoraimg-tool`（D-0036）；85 篇文章的 slug 已在外链与收录中 |
| 大小写 | tag 路由**大写**（`/tags/DOCKER/`），文章路由原样保留 | `normalizeTag()` = `toUpperCase`；`/tags/Docker/` 实测 404 |
| 中文 | **文章 slug 一律 ASCII**；tag 路由允许中文，但以百分号编码出现（`/tags/%E4%B8%AD%E6%96%87/`，实测 200）。清单里 151 条含 `%` | 85 篇实测无中文 slug；tag 是内容层词汇，不做转写 |
| 分页 | `/blog/<n>/`，n≥1；`/blog/` 只做跳转 | 实测 `/blog/11/` = 404 |
| 英文 | 前缀 `/en`，slug 相同；文件名 `<slug>-en.md`，**禁用 `.en.md`** | Astro 内容层会吞句点（`foo.en` → `fooen`） |
| 查询串 | 不参与路由判定；分页/筛选不上 query | 保持静态可缓存 |

---

## 3. 三个不可逆契约（签字栏）

### 契约 A · URL

- **内容**：V1 输出与生产站 URL 集合 100% 等价；改 URL 必须配 301 且永久保留
- **验证**：`scripts/build-url-manifest.py` 生成的 **399 条**清单（sitemap 94 + 探活固定路由 9 + `/en` 镜像 5 + tag 272 + 分页 11 + 端点 9，去重后 399），逐条探活
- **判定口径**：**只有 HTTP 非 200 算失败**；超时/网络错误单列并单独复测（生产慢页实测 38–45s，8 并发下约 10% 抖动）
- **签字**：✅ 2026-10-30（D-0011 / D-0027 / **D-0033**）
- **改动成本**：一旦公开即不可逆，只能加映射表

### 契约 B · 内容模型

- **内容**：`docs/schema/article.schema.ts` **v4**——**14 个字段**（title/description/pubDate/tags/summary/upDate/lang/image/features/draft/waline/toc/donate/author），`.strict()`，硬约束只保构建不炸
- **验证**：`astro sync` + `build` 零 schema 错误（A11）
- **签字**：✅ 2026-10-30（D-0020 / D-0023 / D-0028）
- **改动成本**：每加一个字段要迁移全量内容并重跑 A2/A11

### 契约 C · 多语言

- **内容**：机制保留（`<slug>-en.md` + `lang: en` → `/en/article/<slug>/`），**V1 不新增任何英文内容**；`/en/**` 继续输出，空集也必须 200
- **验证**：`/en/`、`/en/blog/`、`/en/tags/` 三条（均在 A4 清单 ⑥ 端点组内、`docs/_data/url-manifest.txt` 第 106/110/115 行；生产实测 200）
- **签字**：✅ 2026-10-30（D-0007）
- **改动成本**：翻译本身是内容工作，不影响架构；但**日后再加 hreflang 会改 sitemap 与全部页面 head**

> 三个契约的共同点：**错了没法用代码修**。其余一切（组件、样式、主题）都在 G3/G4 可自由重构。

---

## 4. 多语言细则（V1）

| 情形 | 行为 |
|---|---|
| 有 `<slug>-en.md` | 生成 `/en/article/<slug>/`，与中文页互链 |
| 无英文版 | 不生成 `/en/article/<slug>/`；`/en/` 列表只显示已有英文文章（V1 = 空） |
| hreflang | **V1 只在成对存在时输出**；空集不输出，避免指向 404 的 alternate |
| sitemap | 英文 URL 只在存在时进入；V1 的 `/en/` 保留（实测生产有 4 条 `/en/` 页面） |
| 语言标记 | `lang: en` 必填于 `-en` 文件；中文文件可省略（默认 zh） |

---

## 5. 导航与列表规则

- **首页**：Hero + 最新文章 + 标签云（沿用现站结构，V1 不重排）
- **列表**：按 `pubDate` 倒序，每页 9 篇，共 10 页
- **tag 索引页**：全量列出 272 个；**所有 tag 页 `noindex`**（现站行为，`TagPostsContent.astro:32`），sitemap 不含
- **导航链接**：只链 ≥3 篇的 29 个 tag，其余仅存在于 URL 空间
- **不做体裁分流**：`kind` 已从契约移除（D-0028），V1 列表结构与现站一致

---

## 6. 404 与重定向

- **301 矩阵：空表**（`docs/redirects.csv` 只有表头）
- `/404`：必须返回真实 404 状态码，不许 200 软 404（A4c）
- `/500`：保留
- `/redirect/`：现站已有的站内跳转页，`robots.txt` 已 Disallow，V1 保留
- 任何新增跳转必须进 `redirects.csv` 并注明 `reason`，否则视为未授权变更

---

## 7. 内容与资产的存放契约（实测，容易踩）

| 项 | 现状 | 影响 |
|---|---|---|
| 文章 | 私有仓 `Smart-Chou/zcblog-articles`，CI checkout 到 `_articles/` 后 `cp *.md` **与 `cp *.mdx`** 到 `src/content/article/` | 内容仓是文章唯一源（当前 0 个 mdx） |
| 图片 | **同一份 CI 也把资产拷进来**：`cp -r _articles/assets/* src/assets/`（deploy.yml:48-50），**合并语义**（同名覆盖、不同名保留；实测 52 追踪 ∪ 165 = 171） | 内容仓是资产主源，但代码仓自有 6 个资产（404/logo/qr）不被覆盖；**删掉内容仓的图也不会同步删**。见 D-0039 |
| 规模 | 内容仓 `assets/` 165 个（不含 .DS_Store）；代码仓 `src/assets/` 79 个。**集合差 92**（全在 `assets/note/`），代码仓另有 6 个内容仓没有的资产（`404.svg`、`logo.svg`、`logo.webp`、`qr/*`） | 差集不能做减法（165−79≠92），有双向差 |
| `assets/note/` 的实际用途 | 86 篇正文里 **0 处本地引用**；note 图全部走 `https://s3.marxchou.com/note/...` 远程 URL（10 处） | 那 92 个是**历史残留**，不是构建输入；C-02 仍按「无引用」处理 |
| 依赖 | 22 处相对路径从 `src/content/article/` 解析到 `src/assets/`，实测全部存在 | 目录结构若变，会静默断图 → 用 A3 + 构建断言兜 |

> 这条契约不是「设计出来的」，是**逐行读 CI 配置读出来的**。第一版读漏了 48–50 行，把「资产也走内容仓」写成了「资产在代码仓」，被红队用同一份文件当场推翻（`G2-round1.md` B-01）。

---

## 8. 迁移影响面（全部为实测）

| 变更 | 篇数 / 处数 | 方式 |
|---|---|---|
| 删除 `sticky` | 77 | 脚本 |
| 6 个 render 键（**73 篇含键**，其中 **70 篇全是 false → 只删键**，**3 篇 → 生成 `features[]`**） | 73 | 脚本 |
| 删除 `category` | 1 | 脚本 |
| `description` 过短（<60，其中 7 篇 <20） | 12 | **人工改写** |
| `summary` 超 200 字 | 5 | 保留（新上限 300） |
| 相对路径图片 | 22 | **不改**，靠 A3 与构建断言 |
| `image.url: ""` | 57 | **不改**，schema 已合法化并回退默认图 |
| `kind` | 0 | **字段已移除**（D-0028），省掉 86 篇标注 |
| **合计需改动的文件** | **78 / 86** | 脚本 dry-run 实测 |

---

## 9. 未决（进 G3）

1. **内容拷贝 vs 直接指向内容仓**：CI 现在是「checkout 后 cp」，本地开发要手动同步，存在副本过期风险。备选：把 loader `base` 指到 `../zcblog-articles`（需验证 Vite 允许工程外路径 + 图片相对解析）。
2. **本地内容/资产副本的同步**：CI 已经两样都拷，缺的是本地开发时的同源保障（R-18）。备选：加 `scripts/sync-content.sh` 并在构建前断言篇数与文件数；或让 loader `base` 直指内容仓（需验证 Vite 允许工程外路径）。
3. **构建期依赖 7 个外部抓取脚本**（talks/douban/friends/bangumi/popular/stats/icons）：`build` 里 `fetch:all || true` 掩盖了失败，需要在 G3 决定解耦方式。
