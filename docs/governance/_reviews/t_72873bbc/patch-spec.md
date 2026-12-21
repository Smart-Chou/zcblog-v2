# t_72873bbc · DESIGN.md 补丁规格（给 blog-design 执行）

**依据**：`docs/_reviews/t_72873bbc/evidence.md`、`docs/decision-log.md` D-0154 / D-0155
**边界**：本文件只是**待执行规格**；`docs/DESIGN.md` / `tokens.json` 在本卡内**一字未改**。

---

## 1. 变更清单

| # | 位置 | 动作 | 级别 |
|---|---|---|---|
| 1 | `docs/DESIGN.md` §3.4.7 表 | **替换 9 行数值**（见 §2 全表） | 文档勘误 |
| 2 | `docs/DESIGN.md` §3.4.7 | 表后**新增 2 行契约 + 反例表 + 三条规则**（见 §3） | 文档补契约 |
| 3 | `docs/DESIGN.md` §3.4.7 首段 | 「任一行 FAIL 就是 token 错」→ 改成三种来源（见 §3.1） | 表述修正 |
| 4 | `docs/DESIGN.md` §3.4.1 / §3.4.2 / §3.4.3 | 用途列补一句（见 §4） | 文档 |
| 5 | `docs/DESIGN.md` §3.8 | 新增第 3 条规则 Surface-Text Rule（见 §4） | 文档补契约 |
| 6 | `docs/DESIGN.md` §3.13、§3.12.1 | 两处过期示例值（见 §5） | 文档勘误 |
| 7 | `zcblog-v2/docs/DESIGN.md` + `docs/DESIGN.vendor.json` | 快照重同步（见 §6） | 同步 |
| 8 | `tokens.json` | **不动**（键与值都不变） | — |

**版本判定**：`DESIGN.md` 与 `tokens.json` 都**不升版**（保持 1.1.0），在 §3.4.7 记一行勘误（`2026-11-10 按附录 C 重算 9 行；规则增补见 §3.4.7-A/B`）。
理由：§8.1 的 semver 按**契约破坏面**定义，本次没有任何键的新增/删除/改名，也没有任何色值变化；升版会误导消费者以为 `@marxchou/tokens` 的值变了、并逼着重发包重出全站基线。真正的值改动（下图 §7 的 palette 中间调）应一次性升 minor 并全量重算。

---

## 2. §3.4.7 全表（可直接替换；**粗体** = 本次变动的 9 行）

> 数字来源：`python3 scripts/probe-surface-matrix.py` / DESIGN.md 附录 C 对 `tokens.json` 的实跑。25 行仍全部 PASS。

| 场景 | light | dark | 门槛 | 判定 |
|---|---|---|---|---|
| fg-default / bg-canvas | 8.95 | 10.57 | ≥4.5 | PASS |
| fg-default / bg-surface | 9.39 | 9.69 | ≥4.5 | PASS |
| fg-heading / bg-canvas | 16.29 | 15.89 | ≥4.5 | PASS |
| fg-muted / bg-canvas | 4.64 | 5.14 | ≥4.5 | PASS |
| fg-muted / bg-surface | 4.87 | 4.71 | ≥4.5 | PASS |
| fg-subtle / bg-canvas | 4.64 | 6.89 | ≥4.5 | PASS |
| fg-link / bg-canvas | **8.02** | 5.15 | ≥4.5 | PASS |
| fg-link / bg-surface | **8.42** | 4.72 | ≥4.5 | PASS |
| fg-code / bg-sunken | 8.49 | 8.73 | ≥4.5 | PASS |
| fg-code-accent / bg-sunken | **9.35** | 5.37 | ≥4.5 | PASS |
| fg-on-accent / accent-solid | **6.75** | 5.15 | ≥4.5 | PASS |
| fg-on-accent / accent-solid-hover | **8.42** | 6.51 | ≥4.5 | PASS |
| fg-default / bg-selected | **7.93** | 9.39 | ≥4.5 | PASS |
| fg-inverse / bg-inverse | 16.29 | 15.89 | ≥4.5 | PASS |
| ring-focus / bg-canvas | **6.43** | 5.15 | ≥3.0（非文本） | PASS |
| border-default / bg-canvas | 3.04 | 3.32 | ≥3.0（非文本） | PASS |
| border-default / bg-surface | 3.19 | 3.04 | ≥3.0（非文本） | PASS |
| border-strong / bg-canvas | 4.64 | 5.14 | ≥3.0（非文本） | PASS |
| status-success-fg / status-success-bg | 4.60 | 5.62 | ≥4.5 | PASS |
| status-warning-fg / status-warning-bg | 4.58 | 4.97 | ≥4.5 | PASS |
| status-danger-fg / status-danger-bg | **8.19** | 5.63 | ≥4.5 | PASS |
| status-info-fg / status-info-bg | 8.49 | 8.73 | ≥4.5 | PASS |
| status-success-solid / bg-canvas | 4.89 | 6.68 | ≥3.0（非文本） | PASS |
| status-warning-solid / bg-canvas | 3.05 | 5.80 | ≥3.0（非文本） | PASS |
| status-danger-solid / bg-canvas | **6.43** | 5.15 | ≥3.0（非文本） | PASS |

**豁免项不变**：`fg-disabled` 2.59 / 2.71；`border-subtle` 1.20 / 1.37。
**「三行值得记住的边界」可保留原文**：`border-default / bg-canvas` light 3.04、`status-warning-solid / bg-canvas` light 3.05、`fg-muted / bg-canvas` light 4.64 —— 三行都与 accent 无关，本次未动，仍是全表最紧的三处。

---

## 3. §3.4.7 增补（B 段）

### 3.1 首段表述修正

原文：「**任一行 FAIL 就是 token 错，不是文档错。**」
改为（三种来源，处置不同——本次 9 行过期正是因为没有这句话）：

> 任一行 FAIL，先判它属于哪一种：
> ① **token 错**——按本节口径重算仍 FAIL，说明色值本身不达标，改 `tokens.json`；
> ② **文档数字过期**——表里的数与附录 C 实跑不一致，说明改过 token 没重算表，改本文（D-0154 就是这样）；
> ③ **组合非法**——单个 token 都合法，但「这个表面 + 这个档位」本来就不该同时用，见下方 B 段反例表。
> ②③ 都不许靠调 token 掩盖。

### 3.2 新增契约行（加进 25 行主表，变成 27 行，仍 0 FAIL）

| 场景 | light | dark | 门槛 | 判定 |
|---|---|---|---|---|
| fg-subtle / bg-raised | 4.87 | 5.39 | ≥4.5 | PASS |
| border-strong / bg-raised | 4.87 | 4.02 | ≥3.0（非文本） | PASS |

### 3.3 三条规则（B 段正文）

> **B1 · 浮层文本与边界**：`bg-raised` 上的次级文本**一律 `fg-subtle`**，控件边界**一律 `border-strong`**。
> 理由：`fg-muted` 与 `border-default` 在 dark 的 `bg-raised`（`ink-800`）上分别是 4.02 / 2.59，都低于自己的门槛；而 `fg-subtle`(5.39) / `border-strong`(4.02) 两主题都过。light 下 `fg-subtle` 与 `fg-muted` **同值**（`paper-600`），所以这条在浅色是零视觉变化。
>
> **B2 · `border-default` 的适用面**：只在 `bg-canvas` / `bg-surface` 上承担「识别控件」（3.04/3.32、3.19/3.04）。落在 `bg-raised` / `bg-hover` / `bg-sunken` / `bg-muted` 上一律改用 `border-strong`（4.18–4.87 全过）。`border-subtle` 始终是装饰性，不承担 3:1。
>
> **B3 · 深色底纹不承载次级文本**：`bg-hover` / `bg-sunken` / `bg-muted` 上**不写 `fg-muted` 也不写 `fg-subtle`**（light 只有 4.41 / 4.41 / 4.18，没有合法档位）；这些表面上的文字升到 `fg-default`（8.05–8.49）。若产品必须要「底纹上的弱化说明」，走 §7 的 palette 中间调修正，不要就地违规。

### 3.4 反例表（不得使用；数值只作证据，**不计入 0 FAIL 集合**）

| 禁止组合 | light | dark | 违反 |
|---|---|---|---|
| fg-muted / bg-raised | 4.87 | **4.02** | 4.5 |
| border-default / bg-raised | 3.19 | **2.59** | 3.0 |
| fg-muted / bg-hover | **4.41** | **4.24** | 4.5 |
| fg-muted / bg-sunken | **4.41** | **4.24** | 4.5 |
| fg-muted / bg-muted | **4.18** | **4.34** | 4.5 |
| fg-subtle / bg-hover | **4.41** | 5.69 | 4.5 |
| fg-subtle / bg-sunken | **4.41** | 5.69 | 4.5 |
| fg-subtle / bg-muted | **4.18** | 5.83 | 4.5 |
| border-default / bg-hover | **2.88** | **2.74** | 3.0 |
| border-default / bg-sunken | **2.88** | **2.74** | 3.0 |
| border-default / bg-muted | **2.74** | **2.81** | 3.0 |

---

## 4. §3.4.1 / §3.4.2 / §3.4.3 / §3.8 的补语

| 位置 | 现用途列 | 改为 |
|---|---|---|
| §3.4.1 `--color-bg-raised` | 浮层：下拉、弹窗、toast | 浮层：下拉、弹窗、toast —— **其上二级文本用 `fg-subtle`、控件边界用 `border-strong`（§3.4.7-B1）** |
| §3.4.2 `--color-fg-subtle` | 三级文本：placeholder、脚注 | 三级文本：placeholder、脚注；**浮层（`bg-raised`）上的次级文本** |
| §3.4.2 `--color-fg-muted` | 次级文本：日期、meta、说明 | 次级文本：日期、meta、说明 —— **只在 `bg-canvas` / `bg-surface` 上**（§3.4.7-B3） |
| §3.4.3 `--color-border-default` | **UI 控件边界**（输入框、复选框、按钮描边）——≥3:1 | **仅 `bg-canvas` / `bg-surface` 上的** UI 控件边界 ——≥3:1（其它表面见 §3.4.7-B2） |
| §3.4.3 `--color-border-strong` | 控件 hover / 已聚焦边界 | 控件 hover / 已聚焦边界；**以及 `bg-raised` / `bg-hover` / `bg-sunken` / `bg-muted` 上的默认控件边界** |

§3.8 在「两条规则」后追加第 3 条：

> 3. **Surface-Text Rule**：文本/边框档位由**所在表面**决定，不由「看起来够不够灰」决定。合法组合见 §3.4.7-B 的三条规则与反例表；浮层一律 `fg-subtle` + `border-strong`。

---

## 5. 两处过期示例值（顺手改，各自一行）

1. §3.13：`| --color-text-secondary | --color-fg-muted | 2 | \`#78716c\` → \`#635d59\`（略深，视觉无感） |`
   → 箭头值改为 `#866b66`（`paper-600` 现值，`§3.3.1` 与 `tokens.json` 一致）。
2. §3.12.1 示例 JSON：`"accent": { "300": …, "500": …, "700": … }`
   → 补 400/600 或加 `/* … 5 档 */` 省略号（实际 palette 有 300/400/500/600/700）。

---

## 6. 快照同步（同一 PR 内）

```bash
cp ../../hermes-desktop-files/blog2.0/docs/DESIGN.md docs/DESIGN.md
md5 docs/DESIGN.md                                    # 填进 DESIGN.vendor.json 的 md5
wc -c docs/DESIGN.md; wc -l docs/DESIGN.md            # bytes / lines 同步
# 更新 syncedAt / syncedBy / previousMd5，然后：
node scripts/gates/check-tokens.mjs                   # G-T1..G-T4 + G-S6 全绿才算完成
```

`DESIGN.vendor.json` 的 `resyncWhen` 要补一句：**§3.4.7 的数值或行集合变动后也必须重同步**（原文说「只改数值不需要重同步」，那是就 G-T3 只认键名而言；快照被下游当证据引用时这句话会误导）。

---

## 7. 不在本补丁内、需要单独决策的一项

`bg-muted` / `bg-sunken` / `bg-hover` 在 **light** 下没有任何合法的次级文本档（4.18 / 4.41 / 4.41）。两条路：

| 方案 | 做法 | 代价（实测） |
|---|---|---|
| 保持 B3 禁令（本补丁的默认） | 这三类表面上的文字一律 `fg-default` | 视觉上弱化文本变「正常正文」，层级少一档 |
| palette 中间调修正 | `paper-600` `#866b66` → 约 `#816661`（需留余量，4.49 就是不够）；dark 的 `ink-300` `#8c867a` → `#958f83` | patch 级值改动，但 `paper-600`/`ink-300` 同时是 `border-strong` 与 `status-info-solid`，25 行要重算、双平台视觉基线全量重出、`@marxchou/tokens` 发包 |

已另立卡给 **blog-design**（决策）→ **blog-platform**（落值）执行。

---

## 8. 建议补的机器门禁（给 blog-platform）

`check-tokens.mjs` 现在只有 G-T3「键集合相等」，所以 D-0148 改 accent 后 §3.4.7 静默过期了 9 行。建议加 **G-T7 · 对比度表数值一致**：

1. 解析 `docs/DESIGN.md` §3.4.7 主表（`| <a> / <b> | light | dark | …`）；
2. 用与附录 C 同口径的实算（`check-tokens.mjs` 里已有 tokens 解析，补 lum/ratio 即可）；
3. 任一 |Δ| > 0.01 或行集合不等 → CI 红，报「文档数字过期（改表）」而不是「token 错（改 JSON）」。
4. 反例表（§3.4.7-B4）同样解析，但反向断言：这些组合**不得**出现在 `src/` 的同一 CSS 块里（初版可用白名单 + 人工复核）。

这道门禁的价值在本卡已经证明：9 行过期在 4 个既有门禁下全部「绿」。
