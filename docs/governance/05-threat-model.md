# 05 · 威胁模型（G3）

- 门：G3
- 方法：STRIDE 分类 + 本项目实际攻击面
- 范围：**V1 的静态站 + 构建流水线**；付费网关不在 V1 范围（在未合并分支），单列 §4

> 原则：只列「这个系统里真实存在」的威胁。教科书式全覆盖对单人博客没有价值，**能落到一个具体文件或一行命令的才算**。

---

## 1. 资产（要保护什么）

| 资产 | 在哪 | 泄露/损坏的后果 |
|---|---|---|
| 文章内容 | v2 仓（私有） | 未发布内容外泄；草稿误发 |
| CI 密钥 | GitHub Secrets | 内容仓被写、第三方 API 被滥用 |
| 读者数据 | Waline 数据库（自托管） | 邮箱/IP 泄露 |
| 站点可用性 | GitHub Pages + CDN | 读者打不开 |
| 域名与证书 | Cloudflare DNS | 钓鱼/劫持 |

## 2. 威胁表

| ID | 类别 | 威胁 | 可能性 | 影响 | 缓解 | 状态 |
|---|---|---|---|---|---|---|
| **T-01** | Tampering | 内容仓被写入恶意 md（含 `<script>`），构建后进 HTML | 低（私有仓 + PAT） | 高（XSS 全站） | 文章正文是**作者可控**，`sanitize-html` **只用于 feed 生成**（实测 4 个文件：`src/pages/rss.xml.ts`、`feed.json.ts`、`en/rss.xml.ts`、`en/feed.json.ts`），正文渲染完全不过滤；PAT 最小权限 + 2FA | 接受（单人作者） |
| **T-02** | Spoofing | 评论接口被机器人刷 | **高** | 低（噪音） | Waline 侧验证码/审核；V1 不改 | 待 G4 确认配置 |
| **T-03** | Information disclosure | CI 日志泄漏 secrets（`echo $TOKEN`、错误堆栈带 URL 参数） | 中 | 高 | secrets 只经 `env:` 注入；抓取脚本失败日志需检查是否打印完整 URL | **G4 逐脚本审一遍** |
| **T-04** | Tampering | XSS 经第三方脚本 / CSP 不足 | 中 | 高 | **已有 meta CSP**（实测 `default-src 'self'; script-src 'self' 'unsafe-inline' …`），但 `'unsafe-inline'` 让脚本策略形同虚设，且 meta 管不到 `frame-ancestors` / `report-to`；站点在 **Cloudflare 代理**后面（实测 `cf-ray` + `x-github-request-id`），可用 Transform Rules 下发**响应头级** CSP | **V1 可缓解**（ADR-0004） |
| **T-05** | Elevation | 供应链：依赖被投毒（40+ 直接依赖，含 `sanitize-html`、`sharp`） | 低 | 高 | `pnpm-lock.yaml` + `--frozen-lockfile`；无自动升级 bot | 接受 |
| **T-06** | DoS | 构建期抓取把上游打死，或上游限制我们 | 中 | 中 | 7 个脚本并发、无重试退避 | ADR-0007 只加时效检查，**V2 再解耦** |
| **T-07** | Availability | `s3.marxchou.com`（R2）失效 → 59 张正文图全挂 | 低 | 高 | 自定义域 + immutable 缓存；无本地兜底 | 接受（监控归属 G6） |
| **T-08** | Tampering | 草稿误发布（`draft` 字段漏标） | **中** | 中 | v2 仓已修 3 篇；**产物断言能拦住**：`ls -d dist/article/*/ \| wc -l` = **85**（main；`feature/paid-reading` 上会多一个 `paid-demo-local`，故 86）。注意 ADR-0002 的「md 文件数 = 89」拦不住这个——漏标 draft 不改变文件数，两个断言各管一件事 | 已缓解 |
| **T-09** | Information disclosure | 私有内容仓 PAT 泄露 → 全量草稿外泄 | 低 | 中 | 单仓细粒度 token 优先；当前是 `ARTICLES_PAT` | **G4 核对 scope** |
| **T-10** | Repudiation | 迁移/切换无审计（谁在什么时候改了什么） | 中 | 中 | v2 仓 git 历史 + decision-log 只增不改 | 已缓解 |
| **T-11** | Tampering | Service Worker 缓存旧页面/旧付费内容 | 低 | 中 | PWA 预缓存 414 个 HTML / 总量 25.2MB（见 06 §2 预算）；`/api/` 走 NetworkOnly | 接受（V1 无付费） |
| **T-12** | Spoofing | 域名劫持 / DNS 投毒 | 低 | 高 | Cloudflare + 2FA（`cloudflare` token 在 BW） | 接受（G6 年度复核）|

---

## 3. G4 必做项（进检查清单）

1. **T-03**：把 7 个抓取脚本的错误输出过一遍，确认不打印含 token 的 URL（Blinko / Umami 的 URL 可能带 query）
2. **T-09**：确认 `ARTICLES_PAT` 是 fine-grained token，只给 `Smart-Chou/zcblog-articles` 的 `contents: read`
3. **T-02**：确认 Waline 后台开启了评论审核或验证码
4. **T-04**：用 **Cloudflare Transform Rules** 下发 `Content-Security-Policy-Report-Only`（ADR-0004 已确认站点在 CF 代理后）；**必须先有 `report-to` 端点**，否则「观察一周」观察不到任何东西——端点用 CF 的 Worker 或第三方 collect 服务
5. **T-04 兜底**：即使 CF 规则没配好，也可以用 `<meta http-equiv="Content-Security-Policy">` 做弱缓解（不能管 `frame-ancestors`），并把这个缺口写进 G5 的清单

## 4. 付费网关（不在 V1，但架构要留位）

| ID | 威胁 | 说明 |
|---|---|---|
| P-01 | 正文进构建产物 | 付费文章若在构建期渲染全文，任何人 `curl` 都能拿到——必须在构建期就把正文剔除，只留空壳 |
| P-02 | 密钥泄露 | 文章解密密钥若在客户端生成并缓存，清除缓存即失去访问权；设计要明确「重新验证」路径 |
| P-03 | 接口被刷 | `/api/` 必须绕开 SW 缓存（已做），但要限流 |

**结论：付费能力在 G5 之前不合并。** 合并的前置条件是 P-01 有可验证的实现（构建产物里 grep 不到付费正文）。

---

## 5. 明确不做的事

- 不做 WAF / DDoS 防护（静态站 + GH Pages 已有基础防护）
- 不做内容加密（除付费分支）
- 不做 CSP nonce（纯静态页面无法为内联脚本生成 nonce；只能 hash 或宽松策略）
