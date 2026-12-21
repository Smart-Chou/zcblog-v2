# M1-1 设计契约评审 · 第 1 轮

- 日期：2026-11-02 · 评审：`blog-pm` · 卡：`t_a825d6d2`
- 被评审版本（钉住）：`DESIGN.md` 2444 行 / 162,349 B / md5 `ac3852db14d67cc6a5af9e9480de2808`（mtime 23:26:16）；`tokens.json` 339 行 / 16,343 B / sha256 `a2e00da9…938b4`
- **结论：`REQUEST_CHANGES`**（2 blocking / 0 important / 6 minor）
- 说明：`t_15455edf` 正在并行重写 §3.3–§3.12（v1.1 值表同步）。本记录的 §3.x 观察针对上述 md5；两个阻塞项都在该卡的「不动」范围（§1、§2），因此不会被它的重写顺带修掉。

## 1. 卡片验收项逐条映射

| # | 验收项 | 判据 | 证据（我独立跑的） | 结论 |
|---|---|---|---|---|
| 1 | DESIGN.md 覆盖叙事/原则/token 表/层级/模板/禁止/流程 | §1、§2、§3.1–§3.14、§4、§5、§6、§8 全部存在且非空壳 | `## ` 一级节 15 个；§3 子节 14 个；§2 七条原则 7/7 带「判据」列；§6.1 十二条 12/12 带检查命令 + 现状基线；§6.2 例外 5 条（X1–X5）带 owner 与时点；§8.2 五步、§8.4 四件套、§8.5 回滚、§8.6 六类必记 | PASS |
| 2 | 命名约定与深浅色覆盖明确 | §3.2 语法闭集 + §3.12 结构约束 + 深浅覆盖唯一写法 | §3.2 给出 target/role/emphasis 闭集与 4 条命名细则；§3.12 六条结构约束 + 四道门禁（G-T1…G-T4）；§3.2「深色覆盖四条规则」；`tokens.json` 实测 light/dark 键集差集 = ∅ | PASS（m-3 是闭集的两处缺字） |
| 3 | tokens.json 含 8 类 token 且 palette/semantic 分层 | color / typography / space / radius / shadow / motion / breakpoint / zIndex 齐全，且 palette 与 semantic 两层都在 | 见 §2 证据表：palette 43 键 6 色相；semantic 52/52；primitive 80；`$comment.families` 与实测逐项相等 | PASS |
| 4 | 12 atom 含 props/slots/states/a11y/token | 12 个小节 × 5 个字段，且 token 名必须能在 `tokens.json` 里解析 | §5.6 12/12 小节齐全，5 字段 12/12；57 个不同 token 名 **0 未解析**；0 字面颜色；`--palette-` 仅出现在禁令与检查命令里 | PASS |
| 5 | 有 JSON 校验证据 | `python -m json.tool` 退出码 0 | 见 §2 第 1 行 | PASS |

`DESIGN.md` §9.2 的 16 项细化验收（V1–V16）同轮逐条核过：V1 §1.3 拒绝 6 行全部有「替代做法」、§1.4 三条记忆点；V2 七条带判据；V3 三层词汇 + 正则式语法；V4 四个色族（3.3.1–3.3.4）；V5 52 键分 6 组（+ 3.4.7 证据）；V6 四条深浅规则；V7 25 行对比度表（旧 palette，见 m-2）；V8 八节齐全；V9 D1–D4；V10 §4.4 十一目录合计 90；V11 模板覆盖 V11 要求的九个必需格（用途/props/slots/states/a11y/token/禁止/依赖/基线）外加 层级/何时不用/尺寸 等附加格 + §5.2 示例；V12 八状态带触发/视觉/ARIA；V13 十二条带基线；V14 X1–X5；V15 §8 五步/四件/回滚/六类；V16 §7 七项上限带现状数字。**16/16 可勾**。

## 2. 机器证据（不采信自述，全部本轮重跑）

| 检查 | 命令/方法 | 结果 |
|---|---|---|
| JSON 合法 | `python3 -m json.tool src/styles/tokens/tokens.json` | **exit 0**，输出 20,185 B 规范化 JSON |
| 顶层结构 | 解析 | `version` / `designDoc` / `$comment` / `palette` / `semantic` / `primitive` / `responsive` 七键 |
| palette 分层 | 解析 | 6 色相 43 键：paper 11 / ink 15 / accent 5 / success 3 / warning 3 / viz 6；**0 个非 hex 值** |
| semantic 覆盖 | 解析 | light 52 / dark 52，**键集差集 ∅**（两个方向都空） |
| semantic 取值合法性 | 对 §3.12 约束 4 逐值匹配 | 每主题 49 键为 `var(--palette-*)` 或 `color-mix(in oklab,…)`；3 键（`bg-surface-translucent` / `overlay-hover` / `bg-scrim`，× 2 主题 = 6 个值）是带 alpha 的字面量，`$comment.alphaLiterals` 已逐一说明；**0 处引用其它 `--color-*`** |
| 8 类 token | 按前缀归类 primitive | color 52(+43 palette) / typography 24(+measure 1) / space 16 / radius 7 / shadow 5 / motion 7（4 duration + 3 ease）/ breakpoint 6 / zIndex 8；另有 layout 6 —— 与 `$comment.families` 逐项相等（合计 175 = 43+52+80） |
| 表—码一致（G-T3） | 从 §3.4 抓行首键 vs semantic 键集 | 文档 52 / JSON 52，**两个方向差集都是 ∅** |
| 空间/圆角/断点契约 | 值对照 | space 16 键全为 n×4px；radius 4/6/8/12/16/28/9999；bp 450/640/768/1024/1280/1440 六值；z 8 档 |
| 12 atom 字段 | 逐小节数 Props/Slots/States/可访问性/消费的 token | 12 × 5 = 60 格，缺格 0 |
| atom token 解析 | 本文 §5.6 出现过的全部 token 名 vs JSON | 57 个不同名，**未解析 0** |
| 白名单自洽（P10） | 每组件「非禁止段」token − 白名单 | 0 越界（Tag 的 `accent-subtle`、Avatar 的 `fg-muted` 各一次，均为「禁止这样用」的句子，不是消费） |
| 字面颜色 / utility / 实现代码 | 正则扫描 §5.6 | 0 hex/rgb/hsl；0 utility 类名；0 `<style>` 块、0 `.astro` 片段（`<style>` 5 处、`class=` 1 处全是散文引用） |
| 对比度复算（独立实现） | 自写 oklab 解析 `color-mix` + WCAG 相对亮度，抽样 9 对 × 2 主题 | 与 §3.14.4 逐行一致，仅 `fg-muted/bg-surface` light **4.87 vs 文档 4.76**（m-1）；`fg-on-accent/accent-solid` 4.66 / 5.15 复现 |
| 交付边界 | `git status`（zcblog-v2） | 本卡未产生任何改动；`src/components/`、`src/pages/` 无改动 |

## 3. 阻塞项（2）

### B-1 · §1 视觉叙事与 §2 原则仍写 v1.0 数值，与 `tokens.json` 实值冲突（4 处）

§3.14 把 palette 换成 Stitch 基线后，§3.x 的值表靠「以 §3.14 / tokens.json 为准」兜着，但 **§1 / §2 这两节没有兜底条目，也不在 `t_15455edf` 的修改范围**（该卡明写「不动 §1/§2，改要 PO 签字」）。它们现在是错的：

| 位置 | 现文 | `tokens.json` 实值 | 差 |
|---|---|---|---|
| §1.4-1 | 暖纸底色 `#fbf8f4` | `bg-canvas` = `paper-50` = **`#fdf9f2`** | 色差可见；`#fbf8f4` 根本不在新 palette 里 |
| §1.4-1 | 「深色是**暖炭** `#1c1917`」 | `bg-canvas` dark = `ink-950` = **`#121316`**，**hue 225°（冷）** | 叙事与取值相反：v1 的 `#1c1917` hue 24°（暖），新值是冷墨 |
| §1.4-2 | 朱红 `#c2413b` | `accent-solid` = **`#c84b31`**（dark `#e05d43`） | 三个记忆点里两个 hex 已过期 |
| §1.2 / §2 P3 | 正文行高 **1.75** | `--leading-relaxed` = **1.8**（五档 1/1.25/1.4/1.65/1.8，没有 1.75） | 判据不可执行：照 P3 写 1.75 = 字面量违规，照 token 写 1.8 = 违反 P3 |

为什么这算 blocking 而不是 minor：§0 写「本文出现的数字都是契约」，§1.4 又写「评审时最先看」。现在最先看的三条记忆点里两条 hex 过期、一条色温说反了，PO 签的视觉方向与实际产出不是同一个东西。**M1-3 的实现方按 §1 写视觉基线、M1-5 的 QA 按 §2 判 PASS，都会判错。**

**修法（需 PO 一句话确认，§8/§9：改 §1/§2 要 PO 签字）**：把 §1.4 三个 hex 与「暖炭/冷墨」的措辞、§1.2 与 §2 P3 的 1.75 改成与 §3.14/tokens.json 一致；若 PO 认为「深色必须是暖炭」才是品牌底线，则该改 palette 的 ink 色相而不是改叙事——**二选一必须在 M1-2 出 `tokens.css` 之前定**。

### B-2 · §2 P7 的 `tokens.css ≤ 8KB` 与 §7 的 `≤ 12KB` 是同一契约的两个数

| 位置 | 数字 |
|---|---|
| §2 P7 | `tokens.css` **≤ 8KB（raw）** |
| §7 预算表 | `tokens.css`（raw）**≤ 12KB**，现状 13,005B（旧 tokens.css 5,037 + variables.css 7,968） |
| §9.2 V16 | 「其中 tokens.css **≤12KB** 有现状对照」 |

这不是纸面问题：M1-2 已生成 `src/styles/tokens/tokens.css` = **11,380 B**——**过 §7、不过 §2 P7**。三条独立证据（§7 表、V16 判据、实际生成物）都指向 12KB，P7 的 8KB 是唯一孤例（全文 grep `8KB` 仅此一处）。

**修法**：把 §2 P7 的 8KB 改为 12KB，并在 §7 表脚注一句「P7 与本节同数」；若 PO 要保留 8KB 作为硬目标，则须同时改 §7 与 V16，并接受 M1-2 的 tokens.css 当前不达标（差距 3.4KB，需要砍 30% 的键）。

## 4. 次要项（6，不阻塞）

- **m-1** `§3.14.4` 的 `fg-muted / bg-surface` light 写 **4.76**，独立复算 **4.87**（dark 4.71 一致）。结论不变（都 PASS），数字要改。已由 `t_1680bfbb` 报给 `t_15455edf`。
- **m-2** `§3.3–§3.12` 值表仍是 v1.0 现站值，`§3.4.7` 的 25 行是**旧 palette** 实测（表下有「以 §3.14.4 为准」的警示）。`t_15455edf` 正在重写；重写完成前，**任何取值只认 `tokens.json`**。
- **m-3** `§3.2` 的闭集少了两个词：`--color-overlay-hover`（target `overlay`）与 `--color-bg-surface-translucent`（emphasis `translucent`），52 键里有 2 个按现文语法解析不出来。`t_15455edf` 已列 `overlay`，请把 `translucent` 一并收进去（或改名）。
- **m-4** 3 个带 alpha 的 semantic 值是字面量（`bg-surface-translucent` / `overlay-hover` / `bg-scrim`），结构约束 4 允许、`$comment` 已解释（palette 不许存 alpha）。代价是**换 palette 不会传导**到这三个键；M2 要不要引入 alpha token 再定。
- **m-5** `tokens.json.version` = `1.0.0`，内容已是 v1.1 delta。与 §8.1「同版本号」暂时自洽（文档标题也还是 v1.0），但语义错位；`t_15455edf` 升版时两处一起到 `1.1.0`。
- **m-6** `§5.6.13` 的自检 P5/P7/P9/P10 引用 `verify-atoms.py`，该脚本还在 worker 的 scratch 里没进仓。M1-5 搬运时请顺带把 P1–P10 做成一条可跑命令（否则「文档即契约」要靠人肉）。

## 5. 交付边界核对（本卡没越界）

- 未改 `zcblog-v2/` 任何文件（`git status` 的改动全部来自 M1-2/D-0100 等并行卡，与本卡无关）。
- 未改 `DESIGN.md`（设计产出归 `blog-design`）、未改 `tokens.json`、未改 `src/components/`、`src/pages/`。
- 本卡只产出本文件 + decision-log `D-0102` + 一张阻塞项修复卡。

## 6. 下一步

1. `blog-design` 修 B-1（需 PO 确认色温与 hex）与 B-2（§2 P7 8KB→12KB）→ 回到本卡第 2 轮。
2. `t_15455edf` 完成后，§3.3–§3.12 与 `tokens.json` 只应剩一个真源；本轮的 m-1/m-2/m-3/m-5 应随之关闭。
3. M1-1 通过后，M1-2 的 `build-tokens.mjs --check`（G-T1）与 G-T3 表—码一致才具备验收前提。
4. `D-0101` 的 M2 页面卡（P-01–P-08 + O-01）在 M1 整体验收后由 `blog-pm` 拆，不在本轮。
