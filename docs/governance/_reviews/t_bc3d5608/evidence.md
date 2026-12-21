# t_bc3d5608 · G-T7 对比度表数值一致（证据）

**落地物**：`zcblog-v2/scripts/gates/check-tokens.mjs`（+413 行，纯新增；`docs/DESIGN.md` / `tokens.json` / `tokens.css` / `src/**` 一字未改）
**依据**：D-0157（口径唯一 = 附录 C 实跑）、D-0158（§3.4.7-B 反例表）
**背景**：D-0148 换 `accent-500` 后 §3.4.7 静默过期 9 行，G-T1/G-T2/G-T3/G-S6 四道门禁全绿（G-T3 只认键名、G-S6 只保证快照 md5）。

---

## 1. 口径：oklab 真插值，不是 sRGB 近似

`color-mix(in oklab, A p%, B)` 在本门禁里的实现与 DESIGN.md 附录 C 的 Python 脚本**逐位同口径**：

```
oklab(A) / oklab(B) 线性插值 → to_srgb → 8 位取整（to_hex）→ WCAG 2.x 相对亮度 → ratio
```

- 现行 tokens 下最大分歧点是 `bg-selected`：oklab **7.93** vs 附录 B 的 sRGB 线性近似 **7.90**（差 0.03，> 0.01 容差）。
  若用 sRGB 近似，正确的表会被反复误报，所以 G-T7 只接受 oklab。
- 前景带 alpha 时先合成到底色（附录 C 的 `pair()`），与表里「25 个场景没有以 alpha 为底」的约定一致。

**互证**：本实现算出的 27 行 + 11 条反例组合，与 `t_72873bbc` 用独立 Python 探针（`scripts/probe-surface-matrix.py`）产出的数字**逐行一致（Δ < 0.01）**。

## 2. 门禁做了四件事

| # | 断言 | 失败归属 |
|---|---|---|
| ① | §3.4.7 主表行集合 == 附录 C 脚本里 `PAIRS = [...]` 的行集合（不硬编码 25/27，按 `≥` 门槛列自适应） | 文档（补 PAIRS 或补/删表行） |
| ② | 每行 light/dark 与实算 `|Δ| ≤ 0.01` | 见下方分流 |
| ③ | 判定列：写 FAIL 但实算达标 → 文档错 | 文档 |
| ④ | §3.4.7-B 反例表：数值与实算一致、且**仍必须真的不达标**、且不得与允许表重叠 | 文档（§3.4.7-B） |

失败信息按「两种修法」分流（本卡验收要求）：

- 实算 **< 门槛** → `token 不达标（…）：实算 light 1.20 < 门槛 3 —— 改 tokens.json 的 --color-border-default / --color-bg-canvas，不要改文档数字`
- 实算 **达标但表里数字不符** → `文档数字过期（…）：表里 6.60 / 5.15，实算 6.75 / 5.15，Δ 0.15 > 0.01 —— 改 DESIGN.md §3.4.7（参考 D-0157），不要改 tokens.json`
- 键名对不上 → `算不出来：semantic.light 里没有 --color-xxx`（先判哪边是准的）

初版**不做** `src/**` 的「反例组合不得同块出现」静态扫描（本卡允许留人工/后续卡），避免误报把 CI 卡死。

## 3. 负向测试（全部在临时副本上跑，未提交）

测试台：`scripts/probe-gt7-fixtures.py`（新建临时仓库根 + 复制 tokens/DESIGN/门禁脚本，跑真门禁）。
`clean` 用 t_72873bbc 的 `patch-spec.md` 全量补丁造 fixture（27 行 + 反例表 + PAIRS 27），其余在它上面单点改坏。

| fixture | 改动 | 退出码 | G-T7 结论 |
|---|---|---|---|
| `clean` | 无（正确补丁后的文档） | **0** | `PASS … §3.4.7 27 行（实算 27）· 反例 11 行`，整轮 **11/11 PASS** |
| `doc-stale` | 6.75 → **6.60** | 1 | `文档数字过期（fg-on-accent / accent-solid）：表里 6.60 / 5.15，实算 6.75 / 5.15，Δ 0.15 > 0.01` |
| `row-drop` | 只删表里的 `fg-code / bg-sunken` 一行（PAIRS 仍 27） | 1 | `行集合不等：附录 C 的 PAIRS 有、§3.4.7 主表没有 —— fg-code / bg-sunken` |
| `accent-old` | `tokens.json` 的 `accent-500` 改回 **#C84B31**（D-0148 之前） | 1 | 5 行被抓：`fg-on-accent/accent-solid 6.75→4.66`、`bg-selected 7.93→8.09`、`ring-focus 6.43→4.44`、`status-danger-fg 8.19→8.49`、`status-danger-solid 6.43→4.44` |
| `token-low` | `paper-450` 压到 `paper-200`（border-default 与纸底同浅） | 1 | `token 不达标（border-default / bg-canvas）：实算 light 1.20 < 门槛 3 —— 改 tokens.json …`（同时反例表 4 行数字漂移被抓） |

两条验收要求的负向测试都在：**改文档数字 → 红且说「文档过期」**；**改 token → 红**（达标但数字不符说「文档过期」，真不达标说「token 不达标」）。

## 4. 真实文档上的验证（不是 fixture）

对 `blog2.0/docs/DESIGN.md` 真源（t_78e662c8 正在落地的 27 行 + 11 条反例版本，md5 `7b0938e0…`）跑：

```
TOKENS_DESIGN_DOC=/Users/chowcong/Documents/hermes-desktop-files/blog2.0/docs/DESIGN.md \
  node scripts/gates/check-tokens.mjs
→ PASS G-T7   §3.4.7 27 行（实算 27）· 反例 11 行 · |Δ|≤0.01 · 行集合已与附录 C 交叉
```

即：27 行与 11 条反例的**每一个数字**都与 tokens.json 实算一致 —— 这套口径对 D-0157/D-0158 的结论是收敛的。

## 5. 顺序依赖（必须知道）

G-T7 读的是**仓库快照** `zcblog-v2/docs/DESIGN.md`（CI 只 checkout 代码仓）。

- 快照同步前（md5 仍是 `2e780157…`，25 行旧值）：G-T7 会红 9 行 —— 这正是 D-0157 描述的历史缺陷，不是新门禁的误报；
- t_78e662c8 若已 `cp` 真源 → 快照并更新 `DESIGN.vendor.json`，G-T7 自动转绿（§4 已用真源验证过）。

本卡未改快照（边界：DESIGN 补丁归 t_78e662c8）。

## 6. 复跑

```bash
cd zcblog-v2
node scripts/gates/check-tokens.mjs               # 11 道门禁，含 G-T7
python3 /Users/chowcong/Documents/hermes-desktop-files/blog2.0/scripts/probe-gt7-fixtures.py \
  "$PWD" "$HOME/.hermes/profiles/blog-platform/cache/scratch/gt7/work"   # 5 个 fixture
```

其它 9 道门禁在本次改动后逐个跑过，退出码与改前一致（`verify-atom-docs` 的红是 M8-6 其它卡的在途改动，与本卡无关）。
