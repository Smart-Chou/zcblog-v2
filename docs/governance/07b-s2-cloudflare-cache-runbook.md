# S2 · Cloudflare 缓存 HTML —— 操作手册

- 目标：让 `marxchou.com` 的 HTML 在 CF 边缘命中，把 CrUX p75 **TTFB 1.5s** 压到 ≤0.8s
- 现状（实测）：`cf-cache-status: DYNAMIC` → **HTML 完全没缓存**，每个请求都回源 GitHub Pages
- 风险等级：**生产变更**（会改变线上站的缓存行为）｜回滚 ≤30 秒

---

## 0. 现状：**HTML 是你自己关掉的**（2026-10-30 实测，zone `3b5c39c5…`）

`cache_level = aggressive`、`edge_cache_ttl = 7200`、`browser_cache_ttl = 14400`、`ssl = strict`。Cache Rules 里已有 **6 条**（2026-10-01 那批）：

| # | 描述 | 动作 | TTL |
|---|---|---|---|
| 1 | Legacy unhashed images (note/rss) | cache | 30d |
| 2 | Hashed static assets (`/_astro/`、`/assets/` 除 note/rss) | cache | 1y |
| 3 | Pagefind index (`/pagefind/`) | cache | 7d |
| **4** | **HTML & feeds: bypass cache** | **`cache: false`** | — |
| 5 | R2 images (`s3.marxchou.com`) | cache | 1y |
| 6 | 豆瓣封面 (`/images/`) | cache | 30d |

**第 4 条就是 `cf-cache-status: DYNAMIC` 的来源。** 不是 CF 的默认行为，是 10-01 为了「发版后立刻可见」主动加的 bypass。

规则 4 现在的表达式：

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and (ends_with(http.request.uri.path, "/") or ends_with(http.request.uri.path, ".html") or ends_with(http.request.uri.path, ".xml"))
```

### 改法：把第 4 条拆成两条

**4a · HTML：缓存 300 秒**（替代原来对 HTML 的 bypass）

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and (ends_with(http.request.uri.path, "/") or ends_with(http.request.uri.path, ".html"))
```

| 参数 | 值 |
|---|---|
| Cache eligibility | Eligible for cache |
| Edge TTL | Override origin → **300 秒** |
| Browser TTL | Respect origin（GH Pages 自带 600s）|

**4b · feeds：继续 bypass**

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and ends_with(http.request.uri.path, ".xml")
```
→ `cache: false`（RSS 读者会轮询，喂旧 feed 比慢更糟）

> 为什么是 300 秒而不是 2 小时：**当前 MCP token 没有 `cache.purge` 权限**（实测 403 `insufficient_scope`），拿不到 purge 就等于「发版后最多等一个 edge TTL」。300 秒是可接受的最坏窗口；等 purge 打通再往上提。

---

## 方式 A：Dashboard 点选（推荐，5 步）

1. **Cloudflare Dashboard → 选 `marxchou.com` → Caching → Cache Rules → Create rule**
2. **Rule name**：`HTML edge cache 2h`
3. **When incoming requests match → Custom filter expression**，填：

```
(http.host eq "marxchou.com" or http.host eq "www.marxchou.com")
and (ends_with(http.request.uri.path, "/") or ends_with(http.request.uri.path, ".html"))
```

> 用路径而非 `content-type`：`http.response.content_type` 在部分套餐的 Cache Rules 里不可用，路径表达式在所有套餐都成立。
> 本站 URL 全是目录式（`/article/xxx/`）或 `.html`，覆盖完整。

4. **Cache settings**：
   | 项 | 值 | 说明 |
   |---|---|---|
   | Cache eligibility | **Eligible for cache** | 关键开关，不选这条规则等于没生效 |
   | Edge TTL | **Override origin → 1800 秒（30 分钟）** | 先保守；一周稳定后提到 7200 |
   | Browser TTL | **Respect origin（10 分钟）** | GH Pages 本来是 `max-age=600`，不用改 |

5. **Deploy**

---

## 方式 B：API（可脚本化）

```bash
# 1) 先读
CUR=$(curl -s "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN")

# 2) 在原有 rules 末尾追加（jq 合并，别手动拼）
echo "$CUR" | jq '.result.rules + [{
  "action": "set_cache_settings",
  "description": "HTML edge cache 30m",
  "expression": "(http.host eq \"marxchou.com\" or http.host eq \"www.marxchou.com\") and (ends_with(http.request.uri.path, \"/\") or ends_with(http.request.uri.path, \".html\"))",
  "action_parameters": {
    "cache": true,
    "edge_ttl": {"mode": "override_origin", "default": 1800},
    "browser_ttl": {"mode": "respect_origin"}
  }
}]' > /tmp/rules.json

# 3) 整套 PUT 回去
jq '{rules: .}' /tmp/rules.json | curl -s -X PUT \
  "https://api.cloudflare.com/client/v4/zones/$ZONE_ID/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" -d @- | jq '.success'
```

> ⚠️ 若原本没有 entrypoint（404），第 2 步的 `.result.rules` 会是 null —— 改为直接构造 `[{...}]`。

---

## 必须配套：部署后 purge（否则最多 30 分钟旧页面）

**不做这一步，线上的 HTML 会滞后**。两种做法：

**① GH Actions 里加一步**（推荐，零维护）：

```yaml
# .github/workflows/deploy.yml，deploy-pages 之后
- name: Purge Cloudflare cache
  if: always()
  run: |
    curl -s -X POST "https://api.cloudflare.com/client/v4/zones/${{ secrets.CF_ZONE_ID }}/purge_cache" \
      -H "Authorization: Bearer ${{ secrets.CF_PURGE_TOKEN }}" \
      -H "Content-Type: application/json" \
      -d '{"purge_everything":true}' | jq '.success'
```

> 免费版支持 `purge_everything`。博客体量小，全清最简单也最稳。
> Token 只需 **Zone → Cache Purge → Purge** 权限，单独建一个，不要复用大权限 token。

**② 手动**：改完文章后在 Dashboard → Caching → Configuration → Purge Everything。

---

## 验证

```bash
# 第一次 MISS，第二次应变 HIT
curl -sI https://marxchou.com/ | grep -iE 'cf-cache-status|cache-control|age'
curl -sI https://marxchou.com/ | grep -iE 'cf-cache-status|age'

# 换缓存键，立刻验证新配置是否生效（不污染主缓存）
curl -sI "https://marxchou.com/?v=$(date +%s)" | grep -i cache-control
```

**通过标准**：第二次请求 `cf-cache-status: HIT`，`age` > 0，TTFB 明显下降。

> 注意：`DYNAMIC` / `BYPASS` 都表示「未缓存」，两者区别不重要；要看的是有没有变成 `HIT`。
> 本站有 Service Worker 预缓存，**老访客可能命中 SW 而不是 CF**——测的时候用无痕窗口或清 site data。

---

## 回滚（≤30 秒）

**Dashboard**：Cache Rules 里把该规则 **Disable** 或 Delete。

**API**：PUT 回原来的规则数组，或清空：

```bash
curl -X PUT ".../rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
  -d '{"rules": []}'
```

> 清空会连「哈希静态资源 1 年」那条一起删掉。**只想撤 HTML 那条**，就用第 2 步的 jq 过滤掉它再 PUT。

---

## 9. 执行记录（2026-10-30 22:24 UTC，**已上线**）

**凭证**：Bitwarden `cloudflare` 条目的字段 `marxchou.com Cache Rules API 令牌`（Zone: Cache Rules Edit + Zone Settings Read）

**变更**：`PUT /zones/{zone_id}/rulesets/phases/http_request_cache_settings/entrypoint`

| | 变更前 | 变更后 |
|---|---|---|
| 规则数 | 6 | **7** |
| 第 4 条 | `HTML & feeds: bypass cache`（`cache:false`） | 拆成 → `HTML: edge cache 300s`（`cache:true`, edge 300s, browser respect_origin）<br>+ `feeds: bypass cache`（`cache:false`）|
| 其余 5 条 | — | 原样保留（顺序未变）|

**落盘证据**：`docs/_data/cf-cache-rules-before-20261030.json` / `…-after-20261030.json`

**验证（走代理，2026-10-30 16:24 UTC）**：

| 目标 | 结果 |
|---|---|
| `https://marxchou.com/` ×3 | `MISS` → `HIT`（age 1）→ `HIT`（age 3）✅ |
| `https://marxchou.com/article/beszel-server-monitoring-guide/` | `HIT`，age 9，`x-cache: HIT`（Fastly）✅ |
| `https://marxchou.com/rss.xml` | `DYNAMIC`（仍不缓存）✅ |

**未达成**：

- ~~purge 权限缺失~~ → **2026-10-30 23:5x 已可用**：同一 token `POST /purge_cache` 返回 200（`files` 与 `purge_everything` 都测过）。此前 401 是权限尚未生效
- **CI 尚未接**：`deploy.yml` 已加 `Purge Cloudflare cache` 步骤（未提交），需要 `CF_ZONE_ID` / `CF_PURGE_TOKEN` 两个 secret
- **TTFB 未测出**：本机直连被 CF 限速（0.000 / 14.3s），走代理时 hysteria→hostdzire 链路占 1.5–3.0s，缓存页与不缓存页无统计差异。**只能用 `cf-cache-status` 证明缓存生效，真实 TTFB 待 CrUX 28 天窗口**

**回滚**（30 秒）：

```bash
curl -X PUT "https://api.cloudflare.com/client/v4/zones/3b5c39c50c608ef57d15495b23c86a74/rulesets/phases/http_request_cache_settings/entrypoint" \
  -H "Authorization: Bearer $CF_TOKEN" -H "Content-Type: application/json" \
  -d @~/Documents/hermes-desktop-files/blog2.0/docs/_data/cf-cache-rules-before-20261030.json
```

> 注意 `-d @` 读的是完整 GET 响应（含 `result` 包裹），回滚时用 `jq '{rules: .result.rules}'` 先拍平。

**下一步**：给 token 加 `Zone → Cache Purge → Purge`，接入 `deploy.yml`，然后 TTL 提到 3600s。

---

## 切到 2h 的条件

连续 7 天满足，再把 `edge_ttl` 从 1800 提到 7200：

- 每次部署后 purge 步骤 `success: true`
- 没有「文章已发但页面还是旧的」反馈
- CrUX TTFB 在 28 天窗口内下降

---

## 预期效果与局限

| 项 | 现在 | 缓存后（预期） |
|---|---|---|
| TTFB p75 | 1.5s | 0.1–0.3s |
| LCP p75 | 3.1s | 2.0–2.5s（CWV 转绿附近）|
| 回源次数 | 100% | 命中率取决于流量；低频站点仍会回源 |

> 这个 zone 访问量不大，边缘缓存命中率不会像大站那样高——但 **CrUX 的 p75 是按真实访问算的**，只要命中一半，TTFB 中位数就会明显下来。

---

## 我这边卡在哪

- `bw status` = **locked**，取不到 CF API Token
- `hermes mcp list` 显示 cloudflare MCP **enabled 但 34 组 excluded**，`tool_search` 拿不到 cache rules 工具

所以要我来执行的话，二选一：

1. 你解锁 BW（`bw unlock`），我用 API Token 读现有规则 → 合并 → PUT → 验证
2. 你在 Dashboard 按方式 A 点 5 步，我在旁边给验证命令
