# t_03abe89d · 验证记录（D-0157 传播面清扫）

**范围**：`blog2.0/docs/DESIGN.md`（doc-only）。`tokens.json` 零改动，版本仍 1.1.0，§3.4.7 仍 27 行。
**做法**：一次性脚本读 `tokens.json` 实算，不手抄数字。
**分支**：§3.14.4 选「改数」而不是「贴存档标签」——它的 6 个旧数不对应任何已发布的 token 状态（是 §3.14.2 换 accent 前的旧品牌红 ramp 算出来的，D-0157 已归因），标成「快照」等于把错数写成史实。改数后本表与 §3.4.7 同源同值（20/27 行抽样）。

## 1. 改动清单（29 行，全部来自实算）

### §3.14.4 抽样表（6 行）
| 场景 | 旧 | 新 |
|---|---|---|
| `fg-link / bg-canvas` | 5.76 / 5.15 | **8.02** / 5.15 |
| `fg-code-accent / bg-sunken` | 6.83 / 5.37 | **9.35** / 5.37 |
| `fg-on-accent / accent-solid` | 4.66 / 5.15 | **6.75** / 5.15 |
| `fg-on-accent / accent-solid-hover` | 6.04 / 6.51 | **8.42** / 6.51 |
| `ring-focus / bg-canvas` | 4.44 / 5.15 | **6.43** / 5.15 |
| `status-danger fg / 状态底` | 6.21 / 5.63 | **8.19** / 5.63 |

同段末注追加「2026-11-10 二次订正」，并把末段「浅色 `#C84B31` 上 4.66」改为「`#a6331b` 上 **6.75**」——`#C84B31` 早已不是 palette 里的值（D-0148 换成 `#a6331b`），这句里的 4.66 就是同一批过期数。

### §5.6.13-B 对照表（8 行）
Button primary 字 / hover / danger（4.66、6.04 → 6.75、8.42）、Button secondary 字与描边（6.04→8.42、4.66→6.75）、Link inline（5.76→8.02）、Tag selected（8.09→7.93）、Tag accent（6.04→8.42）、**Tag accent 若用 `accent-subtle` 底（5.47→7.47；dark 3.53 不变，仍不达标 → 结论「因此改底」不变）**、Pagination 当前页（8.09→7.93）、Alert danger 正文（6.21→8.19）、焦点环（4.44→6.43）。

### §5.6.1 / 5.6.2 / 5.6.3 / 5.6.10 / 5.6.11 的对比度叙述行（6 行）
同步为实算值（含 `border-accent / bg-surface` 4.66→6.75、`fg-code-accent` 6.83→9.35、`fg-default / bg-selected` 8.09→7.93、Accent Tag 在 `accent-subtle` 上 5.47→7.47）。§5.6.4 与 §5.6.13-B 第 3 条里「4.76 待订正」的表述改成「已于 2026-11-10 订正」。

### 连带（同一勘误的另两处落地文档）
- `26-m8-2-entities-design-spec.md` A.3 表两行（`fg-link / bg-surface` 6.04→8.42、`ring-focus / bg-canvas` 4.44→6.43）——两行出处都写「§3.4.7」，不改就与真源打架。
- `26-m8-4-player-spec.md` §8.2：把「§3.4.7 与 tokens.json 不一致」改成「曾不一致 / 已于 2026-11-10 修正」，保留归因（D-0148 换 accent）作为当时记录。

## 2. 验收

| # | 验收项 | 结果 |
|---|---|---|
| 1 | §3.4.7 仍 27 行 | 27（awk 计数）· G-T7「27 行（实算 27）· 反例 11 行」 |
| 1 | 门禁 `node scripts/gates/check-tokens.mjs` | **11/11 PASS · 0 FAIL**（含 G-T7 |Δ|≤0.01、G-S6 快照指针） |
| 2 | `grep -n '5\.76\|6\.83\|8\.09\|6\.21\|4\.66\|6\.04\|4\.44'` | **0 命中**（选「改数」支，故不是「只剩 §3.14.4」） |
| 3 | 快照重同步 | `docs/DESIGN.md` md5 == 真源 == `317838d22421b867d53aad9d1464af4c` · 2670 行 · 186027 bytes；`DESIGN.vendor.json` 的 md5/bytes/lines/previousMd5 均已更新 |

补充校验：
- 全文档表格逐行复算：`fix_doc.py` 干跑 **表格差异 0 行**（§3.4.7 27 行 + §3.14.4 20 行 + §5.6.13-B 37 行）。
- 叙述引用抽查：22 处「`X`/`Y` a / b」全部与实算一致（另 2 处匹配是正则误捕 `bg-canvas`/`bg-surface` 的并列写法，非缺陷）。
- `packages/tokens`、`src/styles/tokens` 的 `git diff` **为空**；`tokens.json` sha256 `f0e394b26df9…` 与门禁记录一致。
- 未改：`decision-log.md`（D-0157 里 5.76→8.02 这类“旧→新”对是历史记录，不是过期引用）、`docs/_reviews/**` 下的按卡证据。

## 3. 复现

```bash
cd ~/Documents/hermes-desktop-files/blog2.0
python3 docs/_reviews/t_03abe89d/fix_doc.py docs/DESIGN.md ../../WebSiteCode/zcblog-v2/src/styles/tokens/tokens.json   # 干跑，应输出「表格差异行数 = 0」
cd ~/Documents/WebSiteCode/zcblog-v2 && node scripts/gates/check-tokens.mjs                                       # 11/11 PASS
```
