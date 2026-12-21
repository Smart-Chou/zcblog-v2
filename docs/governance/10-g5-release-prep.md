# G5 发布准备记录（2026-10-30）

G5 的学习重点是两件事：**301 矩阵**与**回滚演练**。V1 声明「URL 100% 不变」，所以 301 矩阵为空表——但空表本身要有证据。

## 1 · 301 矩阵：空，但可证伪

| 项 | 结论 | 证据 |
|---|---|---|
| 旧 URL 清单 | 399 条（`docs/_data/url-manifest.txt`，独立来源拼成：生产 sitemap ∪ 固定路由 ∪ 分页 ∪ 非文章端点） | A4 |
| 新部署实测 | **399/399 = HTTP 200**（`https://zcblog-v2.pages.dev`，8 并发，2026-10-30） | 见下 |
| 需要 301 的条目 | **0** | 路径集合完全相同 |
| sitemap URL 数 | 94（`/article/` 85 + 其他 9，`/tags/` 被插件排除，与旧站一致） | `dist/sitemap-0.xml` |
| RSS guid | 85 = 生产 85，集合完全相等 | A5 |

探活命令（注意：清单里的中文 tag 已是 `%E4..` 形态，**不要再 quote 一次**，否则 `%` 变成 `%25` 全站假 404）：

```python
url = "https://zcblog-v2.pages.dev" + path   # path 直接用清单里的原样字符串
```

> 这个坑当天踩过两次：第一次在本地文件系统检查时没解码 → 误报 152 条；第二次在预览站探活时二次 quote → 又误报 152 条。两次都是脚本 bug，不是站点问题。

## 2 · 回滚演练（Cloudflare Pages）

| 步骤 | 动作 | 耗时 |
|---|---|---|
| 0 | 记录起点：`zcblog-v2.pages.dev` 已是可用的部署 A（`bdaa3e91`） | — |
| 1 | 制造可观测差异：`public/rollback-probe.txt` 写入时间戳，重建 + 部署 B（`a8d3453d`） | 构建 1m50s + 上传 19s |
| 2 | 验证 B 生效：`/rollback-probe.txt` → 200，内容 `rollback-probe 2026-10-31T03:02:11Z` | 即时 |
| 3 | 回滚到 A：`POST /accounts/{acct}/pages/projects/zcblog-v2/deployments/{A}/rollback` | **0.6s** |
| 4 | 验证 A 生效：`/rollback-probe.txt` → **404**（A 里没有这个文件），首页 → 200 | 缓存穿透后即时 |

**RTO 结论**：从「决定回滚」到「站点服务旧版本」= **API 0.6s + 边缘生效数秒**，远低于 30 分钟上限。
（构建/上传那 2 分钟是「造差异」的成本，真实回滚不需要重新构建。）

### 演练中发现的两个真问题

1. **边缘会缓存已删除的静态文件**。回滚后直接请求 `/rollback-probe.txt` 仍返回 **200**（旧对象的边缘缓存），加 `?x=<ts>` 穿透后才 404。
   → 回滚后的验收必须带缓存穿透参数，或者等 TTL；否则会误判「回滚没生效」。
2. **回滚不会重建，但也不会清 HTML 缓存**。CF Pages 的 HTML 是 `DYNAMIC`，直接回源，所以首页立刻是新（旧）版本；静态资源按内容 hash 命名，回滚后退回旧 hash，天然一致。

## 3 · 生产切流：**改成「v2 代码合并回主仓」**（2026-11-02 00:04 已执行）

原方案是「Pages 项目加 custom domain + 改 DNS」，用户当天否掉了这条：
生产本来就是 `Smart-Chou/zcblog` 的 **GitHub Pages**（`build_type=workflow`、custom domain
`marxchou.com`、HTTPS enforced），**发版路径不变才是最小改动** —— 所以把 v2 的代码合并回主仓，
域名、DNS、缓存规则、证书全都不用碰。

### 3.1 事实（合并前核实）

| 项 | 结论 |
|---|---|
| 分支关系 | `zcblog/main` **是** `zcblog-v2/main` 的祖先 → **快进合并**，无冲突，历史完整 |
| 合并后树 | 与 `zcblog-v2/main` 完全一致（`git diff --stat` 空） |
| v1 独有目录 | `workers/` 只在 `feature/paid-reading` 分支上，`main` 本来就没有 → 不受影响 |
| 主仓 secrets | ARTICLES_PAT / BLINKO / UMAMI / DOUBAN / ENCRYPTION / FOREVERBLOG / INDEXNOW 全在；缺 CF purge 两个（见 3.3） |
| 公开性 | `zcblog` 是 public → v2 代码随之公开（用户已确认接受） |

### 3.2 执行记录（2026-11-02）

| # | 动作 | 结果 |
|---|---|---|
| 1 | 内容仓补 `features`（3 篇，保留 v1 布尔键） | 提交 `ae9b79d`，已 push |
| 2 | 主仓快进到 v2（+ 删误提交的 `__pycache__/*.pyc`） | 提交 `39a3938`，`72ab64d..39a3938` 已 push |
| 3 | `deploy.yml` 恢复生产触发条件（push main/theme、`repository_dispatch: articles-updated`、每日 21:30 UTC cron、手动） | 同上提交 |
| 4 | 触发部署 | Deploy `41324446132`（dispatch）/ `41324450777`（push）双双 success；CI `41324450815` success |
| 5 | 线上验证（机房线路） | 清单 **399/399 = 200**；`/`、文章页、`/blog/2/`、`/tags/DOCKER/`、`/archives/`、`/rss.xml` 全 **200**；RSS **85** guid；404 页真 404；`/en/*` 仍 404（与旧站一致）；umami / pagefind / waline 均在 |
| 6 | 全站 purge | `purge_everything` → success；`cf-cache-status: HIT`、`age: 0` |

### 3.3 遗留

1. ~~`CF_ZONE_ID` / `CF_PURGE_TOKEN` 未加到主仓~~ → **2026-11-02 00:14 已补**（`gh secret set` 到 `Smart-Chou/zcblog`），
   下次部署的 purge 步骤会自动生效。
2. **`zcblog-v2` 仓保留为归档**，不再作为发版源；两边 `main` 已同源，别在 v2 上继续开发。
3. **付费阅读分支**：v1 `feature/paid-reading` 基于旧 main，合并后已落后；它和 v2 的 `feature/paid-reading` 要单独收敛，不属于 G5。
4. **回滚**：GH Pages 可用 `git revert` 重新发版；或用 Actions 里上一次成功 run 的 artifact 重跑。RTO 以一次完整构建为准（约 4–7 分钟），比 CF Pages 的 0.6s 回滚慢，但路径更简单。

## 4 · 现在到哪一步

- ✅ 301 矩阵 399/399 等价（预览站）
- ✅ 回滚演练完成（CF Pages 路径，RTO 秒级）
- ✅ G4 判定 PASS（2026-11-01）
- ✅ **v2 已上生产**（2026-11-02 00:04，GitHub Pages + Cloudflare，域名未动）
- ⏭ 待办：主仓补 purge secrets；7 天 postmortem；28 天读 CrUX 判 A7
