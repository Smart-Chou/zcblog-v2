# ADR-0007 · 构建期外部抓取：保留脚本，但把静默失败变成可见

- 状态：**已接受**（2026-10-30）
- 门：G3
- 关联：`04-architecture.md` §3 第 5 步、R-18

## 背景

`pnpm build` 的实际命令是：

```
pnpm run fetch:all || true && pnpm run fetch:verify || true && astro build
```

7 个抓取脚本（talks / douban / friends / bangumi / popular / stats / icons）并发跑，**失败被 `|| true` 吞掉**，页面回退到 `src/data/*.json` 里的旧数据。

好处：上游挂了不影响发布。坏处：**数据悄悄变旧，没有任何信号**。

## 备选

| 方案 | 可靠性 | 复杂度 | 备注 |
|---|---|---|---|
| **A. 保留 + 时效断言** | 中 | 低 | 只加一道检查 |
| B. 抓取落盘 → 构建只读盘 | 高 | 中 | 抓取与构建分离成两个 job |
| C. 运行时抓取（客户端请求） | 低 | 低 | 把失败转移给读者，最差 |

## 决策

**A（V1），B 登记为 V2。**

具体做法（**纠正初稿**）：初稿写「检查 `src/data/*.json` 的 mtime，超过 7 天警告」——**这条在 CI 里恒为通过**：GitHub Actions 每次 checkout 都是全新 clone，所有文件 mtime = checkout 时刻。检查永远显示「新鲜」，比没有检查更危险（红队 G3-round1 B-03）。

正确做法：**在读 JSON 时用文件内部的 `fetchedAt` 字段**，缺失则视为陈旧。

```js
// scripts/verify-data.mjs 里加：无 fetchedAt 或超过 7 天 → 警告并列出
const age = (j.fetchedAt ? Date.now() - Date.parse(j.fetchedAt) : Infinity) / 86400000
```

**现状摸底**：10 个 `src/data/*.json` 里只有 **2 个**有时间类字段——`popular.json` 的 `syncedAt`（2026-10-09，已陈旧 21 天）和 `site-stats.json` 的 `updatedAt`（**构建期生成，不是抓取时间**）；其余 **8 个**没有任何时间戳。所以这条检查在 G4 要连带做：给 7 个抓取脚本补写 `fetchedAt`。

理由：V1 的目标是等价替换，抓取解耦属于架构优化，会牵动 CI 结构（两个 job + artifact 传递），收益是「数据新鲜度可观测」——用 `fetchedAt` + 一行检查就能拿到 80% 的收益。

## 后果

- 数据仍可能陈旧，但**不再无声**（前提是 G4 真的补上 `fetchedAt`，否则这条缓解等于没有）
- **已知未建模的竞态（红队 G3-round1 I-06）**：`fetch:all` 用 `&` 把前 6 个脚本放后台、只等最后一个，`astro build` 可能在抓取未完成时就读 JSON；且 `fetch-popular.mjs` 直接 `writeFile(OUTPUT, ...)` 覆盖，非原子写 → 理论上能读到半截文件
- 真正的解耦留到 V2，届时抓取失败不会污染构建时长

## 可逆性

**高**。
