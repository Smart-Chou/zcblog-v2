# ADR-0002 · 内容源：v2 仓为唯一源，CI 拷贝 + 篇数断言

- 状态：**已接受**（2026-10-30）
- 门：G3
- 关联：R-18、D-0030

## 背景

现状：文章与资产都在私有仓 `zcblog-articles`，CI 覆盖式拷进代码仓。问题有两个：

1. **本地构建读的是副本**，内容仓改了不同步就看不到（R-18）
2. 现在多了一个 v2 仓（迁移产物），**副本从 2 份变 3 份**

## 备选

| 方案 | 做法 | 代价 |
|---|---|---|
| **A. CI 拷贝（现状）+ 断言** | 保持 `cp`，构建前断言篇数与资产数 | 本地仍需手动同步 |
| B. loader 直连 | `glob({ base: "../zcblog-content-v2" })` | 需验证 Vite 允许工程外路径；CI 仍要 checkout 到同级目录；路径成了隐式契约 |
| C. git submodule | 内容仓作为子模块 | 更新流程更重，冲突处理复杂 |

## 决策

**A**。理由：

- B 的收益只是省一次 `cp`，代价是把「内容在哪」从 CI 配置搬进源码路径字符串——更隐蔽，且和 Astro 内容层的资源解析（`image()` 需要文件在工程内）冲突风险高
- 断言能覆盖 R-18 的实际伤害：**篇数不对就红**，比「自动同步」更能暴露问题
- 3 份副本里，v2 是**唯一参与迁移与构建的对象**；生产仓 `zcblog-articles` 在切换前保持只读，切换后归档

## 实施（G4）

**关键前提（第一轮写错、第二轮被抓住）**：`cp -r assets/* src/assets/` 是**合并**不是同步——同名覆盖，**不同名保留**。所以 CI 里 `src/assets` 是「代码仓自带 52 个」∪「内容仓 165 个」= **171 个**。断言若写 `-eq 165`，G4 接进 CI 第一天就红。

> 52 是 **git 追踪**数；本地工作树是 79 个（27 个是历次 `cp` 留下的未追踪残留）。**171 只在干净 checkout 上成立**——本地直接跑会得 198，别以为断言写错了（红队 G3-round3 I-4）。

**另一步不能漏**：现 `deploy.yml` 拉的是 `Smart-Chou/zcblog-articles`（86 篇、1 篇 draft），而本 ADR 断言的是 **v2 仓的 89 篇**。所以 G4 必须先改 workflow：

```yaml
# .github/workflows/deploy.yml
repository: Smart-Chou/zcblog-content-v2   # 原为 zcblog-articles
```

不改这行，断言第一天就红（89 vs 86），而最省事的「修法」是把 89 改回 86——那等于悄悄回到生产仓，换源落空（红队 G3-round3 I-2）。

正确写法：**在拷贝前断言 checkout 目录，拷贝后断言代码仓自有资产还在**。

```bash
# 1) 内容仓完整性：对 checkout 出来的 _articles 断言（=165，不含 .DS_Store）
test "$(find _articles/assets -type f ! -name .DS_Store | wc -l)" -eq 165 || exit 1

# 2) 文章完整性（=89 篇：85 发布 + 4 草稿）
test "$(ls _articles/*.md | wc -l)" -eq 89 || exit 1

# 3) 拷贝（合并语义）
cp -r _articles/assets/* src/assets/

# 4) 代码仓自有资产必须还在（logo / 404 / 赞赏二维码，内容仓没有）
for f in 404.svg logo.svg logo.webp qr/alipay.jpg qr/paypal.png qr/wechat-pay.png; do
  test -f "src/assets/$f" || { echo "missing code-repo asset: $f"; exit 1; }
done

# 5) 并集 = 171（52 追踪 + 165 − 46 同名重叠）
test "$(find src/assets -type f ! -name .DS_Store | wc -l)" -eq 171 || exit 1
```

> 为什么不在拷贝后直接断言 165：那等于要求「代码仓不能有自己的资产」，与 `logo.svg` / `404.svg` / 赞赏二维码的实际用法冲突。
> 为什么不把 165 改成 171 了事：171 里含 **92 个 `assets/note/`（正文 0 本地引用）**，缺图也能凑够数——断言要盯的是「内容仓完整」，所以第 1 步必须对 `_articles` 断言。
> 实测（`git archive HEAD` + `cp` 模拟 CI）：52 → 拷贝后 171，代码仓独有正是上列 6 个（红队 G3-round2 B-01）。

## 后果

- 本地开发仍需一条同步命令（写进 README，不做魔改）
- 迁移/切换期间「改哪个仓」必须写死：**只改 v2**

## 可逆性

**高**。改成 B 只是换一行 loader 配置。
