# S6 预览环境 runbook（2026-10-30）

## 是什么

`zcblog-v2` 的构建产物推到 **Cloudflare Pages**，得到一个和生产（GitHub Pages + CF 代理）**互不影响**的预览站：

- 固定入口：https://zcblog-v2.pages.dev
- 每次部署另有一个不可变地址：`https://<hash>.zcblog-v2.pages.dev`
- 每个分支一个别名：`https://<branch>.zcblog-v2.pages.dev`（分支名里的 `/` 会变成 `-`）

生产站（marxchou.com）在这一步**没有被改动**。

## 为什么不用 GitHub Pages

私有仓不支持 Pages（免费账号，`422 Your current plan does not support GitHub Pages for this repository`）。
要开就得把仓改成公开——为了预览把代码仓公开不划算。
Cloudflare Pages 既能保持私有仓，又天然给每分支域名，且本机 wrangler 的 OAuth 已有 `pages:write`。

## 怎么发一次预览

```bash
cd ~/Documents/WebSiteCode/zcblog-v2
npx astro build                       # 或 pnpm build
BRANCH=feature-xxx pnpm preview:deploy
```

`preview:deploy` = `wrangler pages deploy dist --project-name=zcblog-v2 --branch=$BRANCH --commit-dirty=true`。

- 不传 `BRANCH` 时分支名是 `local`，会得到 `local.zcblog-v2.pages.dev`
- `--branch=main` 会覆盖固定入口 `zcblog-v2.pages.dev`
- 首次使用需 `npx wrangler login`（本机已完成，OAuth scope 含 `pages:write`）

## 已验证（2026-10-30）

| 项 | 结果 |
|---|---|
| 首页 | `200` / 84,108B |
| `/tags/DOCKER/` | `200` / 76,465B |
| `/rss.xml` | `200` / 85,725B（85 条，与生产一致） |
| 资源引用 | `/assets/BaseLayout.*.css`、`/assets/logo.*.webp` 均为根路径（无 base 前缀问题） |
| 本地 Lighthouse（走代理） | home LCP 2.88–3.58s / FCP 1.16–1.25s / CLS 0.005 |

FCP 1.25s 明显好于本地静态服务的 2.26s —— CDN 边缘 + HTTP/2 的真实链路，比 `127.0.0.1:8899` 更接近用户。

## Service Worker：预览站特意不装（2026-10-30）

⚠️ 2026-10-30 更正：真正的无样式原因见 **D-0063**——`:root` 块被插到 `@import` 之前，
导致 `components.css` / pagefind / search-global 等 8 个样式文件整份没进构建（构建不报错）。
下面这段 Service Worker 的处理**基于错误归因**，保留的是加固措施（预览站本就不该装 SW），
但它不是那次故障的原因，因为 PWA 的 `sw.js` 从来就没被注册过（D-0064）。

- 站点 PWA 预缓存了 **408 个 HTML 页面** + 全部 hashed 资源
- 预览站重新部署后 hash 全变，已注册的旧 SW 仍返回缓存里的旧 HTML，它引用的 CSS 已经不在新部署里
- 删掉 `sw.js` 只会更糟：浏览器拿不到新 SW，永远卡在旧缓存

现在的做法：`PREVIEW_BUILD=1` 时**不加载 PWA 插件**，并写一个 **470B 自毁 sw.js**（activate 时清空全部 cache → 注销自己 → 重载所有窗口）。旧 SW 在首次访问时自愈，之后预览站不再装 SW。

```bash
PREVIEW_BUILD=1 npx astro build && npx wrangler pages deploy dist --project-name=zcblog-v2 --branch=main
```

**如果还是没样式**：硬刷新（`Cmd+Shift+R`），或 DevTools → Application → Service Workers → Unregister。
生产站有同样的问题（R-26），切流前必须先决定 HTML 要不要预缓存。

## 已知限制

- **不改 DNS**：`preview.marxchou.com` 没建，CF API 的 DNS 写入这条路当前不可用（MCP 写调用三次都在传输层断开、BW 处于锁态）。用 `*.pages.dev` 就够了。
- **封面图仍走生产 CDN**：文章 frontmatter 里的封面是 `https://marxchou.com/cdn-cgi/image/...` 绝对地址，预览站也要经过 CF 图片变换，冷取约 4s（见 R-25）。
- **评论/统计**：Waline、umami 指向生产服务，预览站的访问会计入生产统计，测完记得忽略那几天的异常量。
- **CI 不自动发预览**：本仓 `deploy.yml` 只留 `workflow_dispatch`，预览一律本地手动推，避免每次 push 都产出一个新部署。
