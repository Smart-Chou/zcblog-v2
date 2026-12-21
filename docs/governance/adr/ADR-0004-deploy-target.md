# ADR-0004 · 部署目标：V1 保留 GitHub Pages

- 状态：**已接受**（2026-10-30）
- 门：G3
- 关联：`04-architecture.md` §3

## 背景

现站部署是 **GitHub Actions → GitHub Pages**（`deploy.yml` 里 `upload-pages-artifact` + `deploy-pages`）。仓库里还留着一份 `vercel.json`（4 条 301 规则），是历史遗留。

V1 的 301 矩阵是**空表**（URL 全等），所以「能不能做服务端 301」这件事暂时不紧急——但威胁模型里的 CSP 需要响应头。

## 备选

> **关键事实（实测）**：`marxchou.com` 的响应头是 `server: cloudflare` + `cf-ray`，而源站是 GitHub Pages（`x-github-request-id`、`x-served-by: cache-bur-*`）。也就是说**站点已经在 Cloudflare 代理后面**——「GH Pages 不能下发自定义响应头」这句话只对源站成立，对最终响应**不成立**：Cloudflare 的 Transform Rules / Worker 可以直接改写响应头。

| 方案 | 301/响应头 | 成本 | 迁移风险 |
|---|---|---|---|
| **A. GitHub Pages + Cloudflare Transform Rules（推荐）** | 响应头可注入（CSP/HSTS/X-Frame-Options）；301 仍只能靠 `_redirects` 不行 → 用 Rules 的 Redirect 功能 | 0（已有 CF 代理 + 已配缓存规则） | **0（不改源站）** |
| B. Cloudflare Pages | `_redirects` + `_headers` 原生 | 0 | 中（构建与域名重配） |
| C. Vercel | 全功能（`vercel.json` 只有 4 条 301，说明当年没真用） | 免费额度 + 带宽限制 | 中 |

## 决策

**A：源站保持 GitHub Pages，V1 用 Cloudflare 层补响应头。**

- 301 矩阵为空，V1 不需要重定向能力
- CSP/HSTS 通过 CF Transform Rules 下发，**不需要迁移托管**
- 只有在「需要大量 301」或「CF 规则不够用」时才升级到 B

> 原稿写的是「V1 保留 GH Pages，接受无 CSP」——把「源站限制」误当成「最终响应限制」。实测响应头后更正。

## 后果

- `vercel.json` 是死配置，**G4 删除**（否则下一个人会以为生产在 Vercel）
- Cloudflare 规则成为发布面的一部分，要写进 G5 的切换 runbook
- CSP 以 `Content-Security-Policy-Report-Only` 起步，观察一周再收紧

## 可逆性

**中**。换 CDN 不影响内容与 URL，但要重跑一遍 A4 探活与缓存验证。
