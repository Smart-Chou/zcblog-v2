# t_78e662c8 · DESIGN.md 补丁执行记录（D-0157 / D-0158）

**执行者**：`blog-design` · 2026-11-10
**规格**：`docs/_reviews/t_72873bbc/patch-spec.md`（8 项）
**改动文件**：`blog2.0/docs/DESIGN.md`（真源）、`zcblog-v2/docs/DESIGN.md`（快照）、`zcblog-v2/docs/DESIGN.vendor.json`（清单）
**未动**：`packages/tokens/tokens.json`（键与值均未变）、`src/**`、`package-lock.json`

`DESIGN.md` 与 `tokens.json` 版本均保持 **1.1.0**，只在 §3.4.7 记一行勘误日期。

---

## 1. 八项变更落点

| # | 项 | 落点 | 状态 |
|---|---|---|---|
| 1 | §3.4.7 主表替换 9 行 | `fg-link/bg-canvas` 8.02、`fg-link/bg-surface` 8.42、`fg-code-accent/bg-sunken` 9.35、`fg-on-accent/accent-solid` 6.75、`fg-on-accent/accent-solid-hover` 8.42、`fg-default/bg-selected` 7.93、`ring-focus/bg-canvas` 6.43、`status-danger-fg/status-danger-bg` 8.19、`status-danger-solid/bg-canvas` 6.43 | ✅ |
| 2 | 加 2 行契约证据（→27 行） | `fg-subtle/bg-raised` 4.87 / 5.39、`border-strong/bg-raised` 4.87 / 4.02；附录 C 的 `PAIRS` 同步增同名 2 条（G-T7 要求两处清单相等） | ✅ |
| 3 | 首段「任一行 FAIL 就是 token 错」 | 改为三类来源（token 错 / 文档数字过期 / 组合非法）+ 「②③ 不许靠调 token 掩盖」 | ✅ |
| 4 | B1/B2/B3 + 11 行反例表 | 新开 `#### 3.4.7-B 表面—文本契约（B1–B3 + 反例表）`，位于 §3.4.7 附属说明之后、§3.5 之前 | ✅ |
| 5 | §3.4.1/2/3 用途列补语 | `bg-raised`、`fg-muted`、`fg-subtle`、`border-default`、`border-strong` 五行 | ✅ |
| 6 | §3.8 第 3 条规则 | 「两条规则」→「三条规则」，新增 Surface-Text Rule | ✅ |
| 7 | 两处过期示例值 | §3.13 `#78716c → #866b66`（并修正备注：亮度接近、暖度提高）；§3.12.1 accent 补齐 400/600（5 档） | ✅ |
| 8 | 快照重同步 | `cp` 真源 → `zcblog-v2/docs/DESIGN.md`；`DESIGN.vendor.json` 更新 md5/bytes/lines/syncedAt/syncedBy/previousMd5，`resyncWhen` 补「§3.4.7 数值或行集合变动也要重同步」 | ✅ |

**规格外的连带修正（同一勘误的自我一致性）**

- 附录 C 的 `PAIRS` 增 2 条 —— G-T7 要求「主表行集合 == PAIRS」，不加则门禁红（收口硬约束优先）。
- 「25 行」→「27 行」的 4 处计数引用（§3.14.4 存档说明、§6.3 V7、附录 C 导语、附录 C 脚本 docstring）。

---

## 2. 验收命令与实跑结果

### 2.1 逐行数值（27 行 + 11 条反例）

`scripts/verify347.py` 从 DESIGN.md 抽出**附录 C 的 python 脚本**并实跑（读 `packages/tokens/tokens.json`），再与 §3.4.7 主表、§3.4.7-B 反例表逐行比对：

```
$ python3 scratch/verify347.py docs/DESIGN.md ../../WebSiteCode/zcblog-v2/packages/tokens/tokens.json scratch
OK   fg-default / bg-canvas                 doc   8.95 /  10.57   实跑   8.95 /  10.57   Δmax 0.000
...
OK   border-strong / bg-raised              doc   4.87 /   4.02   实跑   4.87 /   4.02   Δmax 0.000
...
OK   border-default / bg-muted              doc   2.74 /   2.81   实跑   2.74 /   2.81   Δmax 0.000

主表 27 行 / 反例 11 行 ; 附录 C 退出码 0
结论: PASS —— 逐行 |Δ|≤0.01，行集合相等
```

38 行全部 Δ=0.000；附录 C 自身 `FAIL 行数 = 0`（退出码 0）。

### 2.2 门禁（zcblog-v2）

```
$ node scripts/gates/check-tokens.mjs
PASS G-T1 生成物一致 · G-T2 深浅键对齐 · G-T3 表—码一致（§3.4 52 / semantic 52，差集 0）
PASS G-T7 对比度表数值一致 — §3.4.7 27 行（实算 27）· 反例 11 行 · |Δ|≤0.01 · 行集合已与附录 C 交叉
PASS G-T4 / G-S1..G-S6
结果：11/11 PASS · 0 FAIL
```

### 2.3 快照一致性

```
$ md5 docs/DESIGN.md        → b06eb434ba34012bc527918d10bb1698
$ md5 ../../hermes-desktop-files/blog2.0/docs/DESIGN.md → b06eb434ba34012bc527918d10bb1698
$ wc -c / wc -l            → 185601 bytes / 2670 行（清单同值）
```

### 2.4 硬约束

| 约束 | 实测 |
|---|---|
| `tokens.json` 一字不改 | `git diff -- packages/tokens` 空；`version` 仍 `1.1.0` |
| `package-lock` 未动 | `git diff -- package-lock.json` 空 |
| 不碰 `src/**` | 本卡只写 3 个文档文件（真源 + 快照 + 清单） |
| `DESIGN.md` 版本 | 头部仍 `v1.1.0`，§8.1 版本判定未改 |

---

## 3. 并发与遗留

1. **同一 PR 内的二次同步**：`t_9ec7e6a8`（palette 中间调决策，D-0159）在我同步后追加了 §3.4.7-B3 的标题修正与「已知限制」一段，并重算了清单的 md5/bytes/lines。当前快照 md5 `b06eb434…` 已含双方内容，G-T7 仍 27 行 / 11 条反例全绿。**§3.4.7 是并发热点**（两张卡同时改同一节）。
2. **未清扫的同源过期引用**（不在本卡 8 项内，另立卡）：`§3.14.4` 存档表与 `§5.6.x` 组件规格里的对比度引用仍是 D-0148 之前的数（4.66 / 5.76 / 6.04 / 6.21 / 8.09 / 4.44），与 §3.4.7 现在的值自相矛盾。属同一勘误的传播面，需一次机械清扫。
