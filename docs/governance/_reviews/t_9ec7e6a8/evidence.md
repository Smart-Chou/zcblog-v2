# t_9ec7e6a8 · 「底纹表面没有合法次级文本」：palette 中间调改，还是契约禁令

**日期**：2026-11-10 · **执行**：blog-design · **决定**：`docs/decision-log.md` **D-0159**
**真源**：`zcblog-v2/src/styles/tokens/tokens.json` v1.1.0（md5 `626d588741561c8af1de4db1e340b94d`，本卡**一字未改**）
**上游**：`docs/_reviews/t_72873bbc/`（evidence §2 / patch-spec §7）+ D-0158 B3

---

## 0. 结论

**选 A · 保持禁令**（D-0158 B3 原文不动，补一句「已知限制」+ 指向本条）。

三条支撑结论（都是本次实跑出来的，不是估算）：

1. **这不是「规则太严」，是 palette 的结构事实**：`bg-canvas` 本身就是 `fg-muted` 在**两个主题里最暗的合法表面**（light 4.64 / dark 5.14，余量只有 **0.14 / 0.64**）。任何比 canvas 更暗的底纹（`bg-hover`/`bg-sunken`/`bg-muted` 按定义都比它暗）**必然**掉到 4.5 以下——与「是不是 warm paper 调得不好」无关。
2. **B（改中间调）的技术上可行，但收益是未来的、代价是全局的**：`paper-600 #866b66 → #7f645f`、`ink-300 #8c867a → #938d80`（保留余量 0.13，见 §3）能让三类底纹过线；但全站最常用的次级文本色在**两个平台**同时位移（ΔE(ok) 2.4 / 2.3），§3.4.7 的 27 行里 **6 行**重算，`tokens.json` 4 份副本 + 包版本 + 16 处 DESIGN 数字 + **17 处既有代码注释作废** + 双主题视觉基线全量重出。
3. **A 早就被执行过 17 次了**：代码里已有 **16 处页面级注释 + 1 处外壳别名**在用「底纹上不写弱化文本，改用 `fg-default`，层级交给字号字重」，每条都写明了 4.17 / 4.41 / 4.24 这些实测值（§7）。A 只是把这套实践从「每个人各写一遍注释」升成「一条契约」。B 会让这 17 处注释**变成错的**（值变了，注释里的数字不再成立），而它们背后的代码一行都不用改。

**B 唯一还站得住的理由**是「未来组件不必想这件事」。但现状证明：真需要弱化的地方，`fg-default` + 小字号已经解决了 16 次，没有人卡住。用一次全站色位移换一条「不用想」的规则，不划算。

---

## 1. 结构事实：canvas 就是最暗的合法表面

`probe-palette-tone-candidates.py` §0 输出（完整见 `tone-candidates.txt`）：

| 主题 | 表面 | 相对亮度 L | `fg-muted` 比值 | 距 4.5 |
|---|---|---|---|---|
| light | bg-canvas | 0.9504 | **4.64** | +0.14（最紧的合法面） |
| light | bg-surface / bg-raised | 1.0000 | 4.87 | +0.37 |
| light | bg-hover / bg-sunken | 0.8993 | **4.41** | −0.09 |
| light | bg-muted | 0.8505 | **4.18** | −0.32 |
| dark | bg-canvas | 0.0065 | **5.14** | +0.64（最紧的合法面） |
| dark | bg-surface | 0.0117 | 4.71 | +0.21 |
| dark | bg-raised | 0.0223 | **4.02** | −0.48 |
| dark | bg-hover / bg-sunken | 0.0185 | **4.24** | −0.26 |
| dark | bg-muted | 0.0168 | **4.34** | −0.16 |

两条推论，都能直接判掉两个「看起来更便宜」的方案：

- **表面侧不可解**：要让 `fg-muted` 在底纹上过 4.5，底纹的 L 必须 **≥0.9194（light）/ ≤0.0145（dark）**。light 的 canvas 才 0.9504、surface 已经是纯白 1.0000 —— 也就是说「把底纹调亮到能承载文本」等价于「让底纹比 canvas 还亮」，那正是 D-0158 否决 B 时用的同一条理由（层级反转）；dark 侧同构（底纹要比 canvas 更暗）。附录 C 的反解在 `surface-matrix-after-B.txt` §5 里也给了这条：`或底色需 L≥0.8254`、`或底色需 L≤0.0207`，**两个方向都要求底纹越过 canvas**。
- **「换一档文本」不可解**：light 只有一档次级文本（`fg-muted` 与 `fg-subtle` 同值 `paper-600`）；再上一档是 `fg-disabled`（`paper-400` 2.59）。B 改完之后仍然是同一档（本次实测：light 两键同变 4.18 → 4.63），**B 并不会给 light 造出第四级**。

---

## 2. 改动前后对照（`scripts/probe-surface-matrix.py`，官方口径）

- 改前：`surface-matrix-before.txt`（md5 `5a2f07c4…`，与 t_72873bbc 证据包逐字节相同，说明复跑可对齐）
- 改后：`surface-matrix-after-B.txt`（对 **scratch 副本** `tokens.candidate-b.json` 跑；真源 md5 前后都是 `626d5887…`）

| 文本 | 主题 | canvas | surface | raised | hover | sunken | muted |
|---|---|---|---|---|---|---|---|
| fg-muted 改前 | light | 4.64 | 4.87 | 4.87 | 4.41 ⚠ | 4.41 ⚠ | 4.18 ⚠ |
| fg-muted 改后 | light | 5.14 | 5.40 | 5.40 | **4.88** | **4.88** | **4.63** |
| fg-muted 改前 | dark | 5.14 | 4.71 | 4.02 ⚠ | 4.24 ⚠ | 4.24 ⚠ | 4.34 ⚠ |
| fg-muted 改后 | dark | 5.63 | 5.16 | **4.40 ⚠** | **4.65** | **4.65** | **4.76** |
| fg-subtle 改前 | light | 4.64 | 4.87 | 4.87 | 4.41 ⚠ | 4.41 ⚠ | 4.18 ⚠ |
| fg-subtle 改后 | light | 5.14 | 5.40 | 5.40 | 4.88 | 4.88 | 4.63 |
| border-strong 改前 | 双 | 4.64/5.14 | 4.87/4.71 | 4.87/4.02 | 4.41/4.24 | 4.41/4.24 | 4.18/4.34 |
| border-strong 改后 | 双 | 5.14/5.63 | 5.40/5.16 | 5.40/4.40 | 4.88/4.65 | 4.88/4.65 | 4.63/4.76 |

**B 都不足以让 `fg-muted` 6 面通用**：改后 dark 的 `bg-raised` 仍是 **4.40**（< 4.5），D-0158 的 B1（浮层用 `fg-subtle`）**必须保留**。想连浮层一起救，`ink-300` 得再亮一档到 `#979184`（Δoklab-L +0.035、ΔE(ok) **3.6**）——这是卡里没算的隐藏加价项（`tone-candidates.txt` §1b）。

---

## 3. 候选值求解（只沿 oklab L 轴动，色相/彩度不变）

| 主题 | 键 | 现值 | 目标 margin | 新值 | Δoklab-L | 最差底纹实测 | ΔE(ok) |
|---|---|---|---|---|---|---|---|
| light | paper-600 | `#866b66` | 4.50 | `#806661` | −0.019 | 4.51 | 1.8 |
| dark | ink-300 | `#8c867a` | 4.50 | `#918b7f` | +0.016 | 4.53 | 1.7 |
| light | paper-600 | `#866b66` | **4.60**（推荐） | **`#7f645f`** | −0.023 | 4.63 | 2.4 |
| dark | ink-300 | `#8c867a` | **4.60**（推荐） | **`#938d80`** | +0.022 | 4.65 | 2.3 |
| light | paper-600 | `#866b66` | 4.70 | `#7d635e` | −0.029 | 4.72 | 2.9 |
| dark | ink-300 | `#8c867a` | 4.70 | `#948e81` | +0.025 | 4.71 | 2.6 |

**卡里的两个候选逐个核对**（`card-candidates-check.txt`）：

| 候选 | 落点 | 实测 | 判定 |
|---|---|---|---|
| `paper-600 #816661` | bg-muted(light) | **4.495** | **不够**（<4.5，PM 的提醒成立；精确解是 `#806661` = 4.51） |
| `ink-300 #958f83` | bg-raised(dark) | 4.52 | 够，但它是**浮层**的解（DOM 里 B1 已经不用 `fg-muted`），对三个底纹是过量（4.77） |

**为什么推荐 4.60 而不是 4.50**：8-bit 量化本身就能吃掉 0.01（`#816661` 精确解 4.5 落到 4.495 就是活证据）；4.60 保留 0.13 余量，与 light canvas 现有的 0.14 余量同量级，且能容忍未来 `paper-150` 的 1 阶微调。**这是给「万一选 B」预备的数**，不是本次采纳的方案。

---

## 4. 消费方逐行（改一个 palette 值同时动到的语义键）

`paper-600`（light）被 4 个语义键消费，`ink-300`（dark）被 3 个。按 margin 4.60 逐行（完整表见 `tone-candidates.txt` §2）：

| 主题 | 语义键 | 门槛 | 3 个底纹改前 → 改后 | 判定变化 |
|---|---|---|---|---|
| light | `fg-muted` | 4.5 | 4.41 / 4.41 / 4.18 → 4.88 / 4.88 / 4.63 | FAIL×3 → PASS |
| light | `fg-subtle` | 4.5 | 同上（同值同变） | FAIL×3 → PASS |
| light | `border-strong` | 3.0 | 4.41 / 4.41 / 4.18 → 4.88 / 4.88 / 4.63 | PASS×3 → PASS（更高） |
| light | `status-info-solid` | **3.0**（实心块，非文本） | 4.41 / 4.41 / 4.18 → 4.88 / 4.88 / 4.63 | 本来就 PASS → PASS |
| dark | `fg-muted` | 4.5 | 4.24 / 4.24 / 4.34 → 4.65 / 4.65 / 4.76 | FAIL×3 → PASS |
| dark | `border-strong` | 3.0 | 4.24 / 4.24 / 4.34 → 4.65 / 4.65 / 4.76 | PASS×3 → PASS |
| dark | `status-info-solid` | 3.0 | 同上 | PASS → PASS |

两点必须写清楚：

- 脚本对非 `border*` 键一律按 4.5 判，所以 `status-info-solid` 那几行会显示 FAIL——**这是脚本的粗判**：它是实心块/分隔件，门槛是 3:1，现状 4.18–4.41 本来就达标。别把这行当违规读。
- dark 的 `bg-raised` 列（`fg-muted` 4.02 → 4.40）**改后仍 FAIL**；`fg-subtle` 在 dark `bg-raised` 是 5.39（改前改后都不变，因为 dark `fg-subtle` 用的是 `ink-200`）。→ **B1 不能退役**。

---

## 5. §3.4.7 的 27 行里，B 会动 6 行；「三行刚过线」只动第 3 行

| 变动行 | light 改前 → 后 | dark 改前 → 后 |
|---|---|---|
| `fg-muted / bg-canvas` | 4.64 → **5.14** | 5.14 → **5.63** |
| `fg-muted / bg-surface` | 4.87 → **5.40** | 4.71 → **5.16** |
| `fg-subtle / bg-canvas` | 4.64 → **5.14** | 6.89（不变） |
| `border-strong / bg-canvas` | 4.64 → **5.14** | 5.14 → **5.63** |
| `fg-subtle / bg-raised`（B1 契约行） | 4.87 → **5.40** | 5.39（不变） |
| `border-strong / bg-raised`（B1 契约行） | 4.87 → **5.40** | 4.02 → **4.40** |

其余 21 行一字不变（`tone-candidates.txt` §3 逐行，含 accent ramp 的 8 行——顺带复核了 D-0157 重算后的值：8.02 / 8.42 / 9.35 / 6.75 / 8.42 / 7.93 / 6.43 / 8.19 / 6.43 全部逐位吻合）。

**§3.4.7 末段「三行值得记住的边界」**：

| 行 | 源 | light 改前 → 后 | 结论 |
|---|---|---|---|
| `border-default / bg-canvas` 3.04 | `paper-450` | 3.04 → 3.04 | **不动**（`paper-450` 没改） |
| `status-warning-solid / bg-canvas` 3.05 | `warning-550` | 3.05 → 3.05 | **不动**（`warning-550` 没改） |
| `fg-muted / bg-canvas` 4.64 | `paper-600` | 4.64 → **5.14** | **会变**（dark 5.14 → 5.63） |

也就是说：那条「动任何中间调，先看这三行」的提示里，**三行只有一行受牵连**——但这正是它存在的意义（`paper-600` 是这三行里唯一与中间调同源的值）。

---

## 6. B 的完整代价（逐项，可核对）

### 6.1 版本语义：按 §8.1 是 **patch**，不是卡里写的 minor

§8.1 的判据是「契约破坏面」：**键不变、无新增删除** = patch（原文例子就是「某色 ±2 亮度」）。B 只改两个 palette 键的值，27 行的 PASS/FAIL 判定**一条都不翻**（全表仍 0 FAIL）。所以：

- `DESIGN.md` 与 `tokens.json` → **1.1.1**（不是 1.2.0）
- 不触发 §3.13 迁移映射；但要「更新基线截图 + QA 看 diff」（patch 的必做项，与 minor 一样躲不掉）

### 6.2 落值文件（真源有 4 份副本，不是 1 份）

| 文件 | 现状 md5 | B 要做什么 |
|---|---|---|
| `zcblog-v2/src/styles/tokens/tokens.json` | `626d5887…` | 改 `paper.600` / `ink.300` + `$comment.derived` 两处 |
| `zcblog-v2/packages/tokens/tokens.json` | `626d5887…`（与上面逐字节相同） | 同步 |
| `zcblog-v2/src/styles/tokens/tokens.css` | `09aab4c3…` | `node packages/tokens/scripts/build-tokens.mjs` 重生成（G-T1 逐字节） |
| `zcblog-v2/packages/tokens/tokens.css` | `09aab4c3…` | 同上 |

另外：`packages/tokens/package.json` 的版本号。**注意真名**是 **`@marxchou/dogeared-tokens` 2.1.2**（卡里和 DESIGN 里写的 `@marxchou/tokens` 不存在于本仓），发包对象、`CHANGELOG.md` 都要跟着改。
（上表 4 个文件里只有 **2 份 `tokens.json`** 是真源副本，另外 2 份 `tokens.css` 是生成物；G-T1 要求生成物与 JSON 逐字节一致，所以不能手改。）

### 6.3 文档要跟着变的数字（16 行 + 2 处 JSON 注释）

`docs/DESIGN.md`：L201（§3.3.1 的 `600` 行）、L212（`ink-300` 行）、L323（§3.4.2 `fg-subtle` 同值说明）、L404/406/418（§3.4.7 三行）、L435（三行边界）、L846（§3.14.2 的派生理由「4.27 → 4.64」）、L858（§3.14.3 第 1 条）、L871/873/883（§3.14.4 存档表）、L1809（Breadcrumb 规格）、L1889（Pagination 规格）、L2125/2127（§5.6.13 自检表）。
`tokens.json`：`$comment.derived[0]`（`paper-600` 的 `why` 与 `contrast: 4.64`）、`$comment.notes.--color-fg-subtle`。
再加 `zcblog-v2/docs/DESIGN.md` 快照 + `DESIGN.vendor.json` 的 md5/bytes/lines。

### 6.4 「已经按 A 做过的 17 处」会集体变成过期注释

见 §7 的清单。B 之后这些注释里的 4.17 / 4.41 / 4.24 全部失效，**代码下的行需要重写注释**（行为仍合法，但解释不再成立）。这是 B 最容易被漏算的一项：不动代码 ≠ 不改文件。

### 6.5 视觉基线

`fg-muted`（light）/ `fg-muted`（dark）是全站第二常用的文字色（`src/` 里 `var(--color-fg-muted|--color-fg-subtle)` 共 **217 处引用**），改值后**两个平台、两个主题的全部页面基线**都要重出并人工 diff。ΔE(ok) 2.4 / 2.3 属于「并排看能看出、单看说不出」的量级——恰恰是最费 QA 的那种 diff。

---

## 7. A 的真实成本：4 处现存违规 + 17 处既有先例

### 7.1 现存违规（渲染实测，来自 t_72873bbc 的 census）

| 页面 | 主题 | 元素 | 表面 | 实测 | 门槛 |
|---|---|---|---|---|---|
| `/music/` | light | `pagefind-modal-trigger > button.pf-trigger-btn.search-trigger-fallback > span.pf-trigger-text`（「搜索文章…」14px） | bg-hover | **4.41** | 4.5 |
| `/music/` | light | `button.nav-menu-btn > span.nav-menu-btn-label`（「菜单」14px） | bg-hover | **4.41** | 4.5 |
| `/friends/` | light | 同上两处 | bg-hover | **4.41** | 4.5 |

同两份 census 里 **dark 0 条文本 FAIL**——原因不是 dark 更安全（token 层 dark 是 4.24/4.34，更差），而是 `src/styles/base.css:43-47` 早就做了就地补救：

```css
/* M6-3：外壳 muted 文字在暗色半透明 header 上只有 4.24:1（#8c867a on #22252c），
   axe 全站 dark smoke 会判 serious。只提外壳别名，不改 palette / 正文 token。 */
html[data-theme="dark"] { --shell-fg-muted: var(--color-fg-subtle, #a39d91); }
```

**这条注释就是 A 的先例**：遇到同一缺口，项目的既有选择是「提别名，不动 palette」，并且明确写了理由。

修复成本：把 `--pf-text-muted` / `--shell-fg-muted` 在**底纹 hover 场景**映射到 `fg-default`（`Header.astro:180/202/203`、`base.css:26` 一带，1–2 行），或按 §3.8 Border Ground Rule 让 hover 不用 `bg-hover`。属组件卡（blog-fe），不是 token 卡。

### 7.2 静态普查：底纹上还剩 2 条文本要改，7 条图标不用动

`scripts/probe-tinted-surface-text.py`（新探针，块级解析 `src/**.css|**.astro` 266 个文件）：

| 类别 | 数量 | 明细 |
|---|---|---|
| 同块 / 后代命中 | 9 | `.share-qr-help`、`.share-url`（**文本，4.41/4.24，要改**）；`.entities-state__icon`、`.talks-state__icon`、`.entity-state__icon`、`.donations-state__icon`、`.friends-state__icon`、`.share-icon`、`.share-platform svg`（**图标，门槛 3:1，4.18–4.41 达标，不动**） |
| `:hover` 内换底纹的 | 0 | 静态扫不到（census 抓到的 4 处来自继承，不是同块声明） |

即 A 的执行面 = **6 处**（4 处 header 继承 + 2 处 share 文本），全部是 1 行级改动。

### 7.3 已有 16 处页面级先例（全部写着实测值）

| 文件:行 | 注释要点 |
|---|---|
| `pages/friends.css:103-104` | bg-muted：4.17 / 4.34，差 0.16~0.33，「用默认前景色，层级由字号/字重承担」 |
| `pages/friends.css:225` | sunken：4.41 / 4.24「差一点点，用默认前景色」 |
| `pages/friends.css:331` | 「同 .friends-count：fg-muted 在 bg-muted 上不达 4.5:1」 |
| `pages/entities.css:103` | bg-muted：4.17 / 4.34 |
| `pages/talks.css:102` | bg-muted：4.17 / 4.34 |
| `pages/talks.css:257` | Tag 底色 bg-muted：4.17 |
| `pages/talks.css:314` | 状态块 bg-sunken：≈4.3 |
| `pages/donate.css:98` | bg-muted：4.17 / 4.34 |
| `pages/donate.css:259` | bg-sunken：≈4.3 |
| `pages/archives.css:285` | sunken：4.41「要用 default」 |
| `pages/archives.css:677` | 「这张卡自己就是 sunken 底：muted 在 paper-100 上只有 4.41」 |
| `pages/article.css:457` | sunken：4.4 / 4.24 |
| `pages/article.css:554-555` | sunken：4.41 / 4.24「刻意不铺底色…留白 + 细线」 |
| `pages/timeline.css:170` | bg-muted：4.17 |
| `pages/share.css:63` | sunken：4.4 / 4.24 |
| `pages/redirect.css:244` | light 4.4 / dark 4.24 |
| `styles/base.css:43-46` | 外壳别名：4.24 → 只提别名（M6-3） |

> 另外 3 处是 `bg-selected`（4.11，不是本次三类表面）：`entities-projects.css:248`、`entities-devices.css:222`、`skills.css:253`。
> 注释里写 4.17、本次实跑 4.18，差 0.01 —— 历史四舍五入，不影响任何判定。

---

## 8. 决定

**保持 D-0158 的 B3 禁令**，并把它从「禁令」补成「带原因的已知限制」。

理由按权重：

1. **结构决定**：`bg-canvas` 就是 `fg-muted` 的最暗合法表面（4.64 / 5.14）。「底纹上无合法次级文本」是这条前提的推论，不是独立缺陷。要不产生这个推论，只能动最常用的文本色——而它同时是 `border-strong`、`status-info-solid` 的源。
2. **收益是未来的，代价是全局的**：B 让「未来不用想」，现状却是 16 处已经用 `fg-default` + 字号解决、无人受阻；代价是 217 处引用同色、双主题基线重出、17 处注释作废、4 份 token 文件 + 发包。
3. **与既有决定一致**：D-0158 用「不许反转表面层级」否决了 `bg-raised` 改值；`base.css` M6-3 用「只提别名不动 palette」解决同一缺口；A 与这两条同向。B 会让 M6-3 那条别名成为多余，且要反向解释「为什么现在又允许 palette 动了」。
4. **边际收益小**：即使按 B 落地并留到 4.60，底纹上也只有 **4.63 / 4.65**（余量 0.13–0.15）——依然是「贴着地板」的合法，任何一次表面微调就会重新掉线。A 的「不要这么用」反而更稳。

### 8.1 落到文档上的改动

`t_78e662c8`（并发执行 §3.4.7 补丁）已经把 B1/B2/B3 与反例表写进 `docs/DESIGN.md`，所以本卡在它落完之后**直接改了 B3 那一段**（它原先写的「走 palette 中间调修正这条路」是 B 方案的入口，与本决定冲突）：

1. 标题「B3 · **深色**底纹不承载次级文本」→「B3 · **底纹表面**不承载次级文本」——原名的「深色」在 light 语境下不成立（light 的底纹是暖白），而规则本身是双主题的；顺带把 dark 的 4.24 / 4.24 / 4.34 也写进括号（原文只给了 light 的三个数）。
2. 末句「走 palette 中间调修正这条路（…→ 升版），不要就地违规」→ 改为「不要就地违规——先看下面这条已知限制」，并新增一段：

> **已知限制（D-0159）**：这三类表面**没有**合法的次级文本档，是 `bg-canvas` 本身的位置决定的——`bg-canvas` 已经是 `fg-muted` 在两个主题里**最暗的合法表面**（4.64 / 5.14，余量只有 0.14 / 0.64），而底纹按语义必须比它更暗，于是必然掉到 4.5 以下；light 又只有一档次级文本（`fg-muted` 与 `fg-subtle` 同值），所以「换一档」也无解。唯一出路是改 `paper-600` / `ink-300`：已实测可行（`#7f645f` / `#938d80`，底纹 4.63 / 4.65），但代价是全站最常用的次级文本色在**两个平台同时位移**（ΔE(ok) 2.4 / 2.3）、本表 6 行重算、17 处既有就地注释作废，**已否决**（D-0159）。翻案条件与候选数值见 `blog2.0/docs/_reviews/t_9ec7e6a8/evidence.md` §3 / §9。

快照同步（同一 PR 的第二次）：`cp` 真源 → `zcblog-v2/docs/DESIGN.md`（md5 `b06eb434ba34012bc527918d10bb1698` / 185601 bytes / 2670 行），`DESIGN.vendor.json` 的 md5/bytes/lines 与 `syncedBy` 一并更新。`node scripts/gates/check-tokens.mjs` → **11/11 PASS**（含 G-T7 的 27 行 + 反例 11 行、G-S6 快照指针）。

### 8.2 与并发卡 t_78e662c8 的协调方式

同一批次里 `t_78e662c8` 也在写 §3.4.7。处理方式：**等它把 B1/B2/B3 落盘并完成首次快照同步之后**再动那一段，并且只改 B3 一处（它不会再回写同一段）；同时把替换原文作为 comment 贴到那张卡上，双向留痕。这样既没有并发抢写，也没有留下「两张卡各写一半」的歧义。


---

## 9. 翻案条件（写下来，免得下次重新吵）

出现下面任一情形时，按 §3 的数值一次性走 B（patch 1.1.1，两个值、余量 0.13）：

1. 出现 **≥3 个新组件**确实必须在底纹上承载弱化文本（而不是用 `fg-default` + 字号），且被设计评审认可；
2. 因**其它理由**要让 `paper-600` 变深 / `ink-300` 变亮（例如正文可读性、配色基线换版）——那时顺带把这三类表面一起救，增量成本接近 0；
3. 新增第四档文本 token（那会先触发 minor），且定位就在 `fg-muted` 与 `fg-disabled` 之间。

反过来，**任何时候都不许**用「把底纹调亮/调暗到跨过 canvas」来解——那会反转层级（D-0158 同款否决）。

---

## 10. 复跑与自检

```bash
cd /Users/chowcong/Documents/hermes-desktop-files/blog2.0
TOK=../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json

python3 scripts/probe-surface-matrix.py $TOK                       # 改前矩阵（md5 5a2f07c4…）
python3 scripts/probe-surface-matrix.py docs/_reviews/t_9ec7e6a8/tokens.candidate-b.json  # 改后矩阵
python3 scripts/probe-palette-tone-candidates.py $TOK              # 候选求解 + 消费方 + 27 行
python3 scripts/probe-tinted-surface-text.py ../../WebSiteCode/zcblog-v2/src  # 底纹文本静态普查
python3 docs/_reviews/t_9ec7e6a8/check-card-candidates.py          # 核对卡里两个候选
```

自检结论：

- 真源 `tokens.json` md5 `626d588741561c8af1de4db1e340b94d` **本卡前后一致**（未改）。
- 改前矩阵 md5 `5a2f07c4bfa5c4cf0043a7de072eb0ef`，与 t_72873bbc 证据包**逐字节相同**。
- 27 行表里 D-0157 重算的 9 个 accent 值，本卡独立复算**逐位吻合**（8.02 / 8.42 / 9.35 / 6.75 / 8.42 / 7.93 / 6.43 / 8.19 / 6.43）。
- 候选值只活在 `tokens.candidate-b.json`（副本），没有进 `src/**`。
- 静态普查覆盖 266 个 `src/**.css|**.astro` 文件；`:hover` 继承型违规静态扫不到，这类由渲染 census 兜底（4 处，见 §7.1）。

**本卡改动清单**：`docs/decision-log.md`（+D-0159）、`docs/DESIGN.md`（仅 §3.4.7-B3 一处：标题 + 已知限制段）、`zcblog-v2/docs/DESIGN.md` 快照 + `DESIGN.vendor.json`（md5/bytes/lines/syncedBy）、本目录 4 个证据文件 + 3 个脚本输出、`scripts/` 下 2 个新探针。**未改**：`tokens.json`（含 `packages/tokens/`）、`tokens.css`、`src/**`。
