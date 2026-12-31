# 治理编号注释清理：卡清单与调度（2026-12-29）

- 来源：`docs/_reviews/comment-cleanup/gov-metadata-scan-20261229.md`（639 个候选注释块，299 个文件）
- 口径：`.claude/skills/zcblog-orchestration/references/comment-cleanup.md`（D-0309 修订）
- 基准：`d58e38f2`；全部卡规格在 `.claude/state/cards/comment-cleanup-gov-*.md`
- 规模：80 张卡，299 个文件（各卡文件互不重叠），639 条条目，预估净 -4014 行

## 顺序与并行

- 各卡源文件互不重叠，可并行派发；建议按子系统分批验收，先小批（apps / packages / gates / scripts）试水，再批量（components / styles / pages / e2e）。
- 每卡走 Builder → Reviewer → Gate-runner；单卡 ≤4 源文件、≤300 行、单子系统（D-0149）。

## 卡清单

| 子系统 | 卡 slug | 源文件 | 条目 | 预估净行 |
|---|---|---|---|---|
| apps | `comment-cleanup-gov-apps-01-20261229` | 4 | 14 | -19 |
| packages | `comment-cleanup-gov-packages-01-20261229` | 4 | 8 | -46 |
| packages | `comment-cleanup-gov-packages-02-20261229` | 4 | 9 | -83 |
| packages | `comment-cleanup-gov-packages-03-20261229` | 4 | 5 | -8 |
| packages | `comment-cleanup-gov-packages-04-20261229` | 1 | 2 | -11 |
| gates | `comment-cleanup-gov-gates-01-20261229` | 4 | 16 | -111 |
| gates | `comment-cleanup-gov-gates-02-20261229` | 4 | 16 | -128 |
| gates | `comment-cleanup-gov-gates-03-20261229` | 4 | 5 | -98 |
| gates | `comment-cleanup-gov-gates-04-20261229` | 3 | 10 | -90 |
| scripts | `comment-cleanup-gov-scripts-release-01-20261229` | 4 | 4 | -46 |
| scripts | `comment-cleanup-gov-scripts-release-02-20261229` | 4 | 6 | -78 |
| scripts | `comment-cleanup-gov-scripts-release-03-20261229` | 4 | 8 | -0 |
| scripts | `comment-cleanup-gov-scripts-release-04-20261229` | 4 | 13 | -0 |
| scripts | `comment-cleanup-gov-scripts-release-05-20261229` | 4 | 7 | -0 |
| scripts | `comment-cleanup-gov-scripts-release-06-20261229` | 4 | 6 | -60 |
| scripts | `comment-cleanup-gov-scripts-release-07-20261229` | 1 | 2 | -49 |
| scripts | `comment-cleanup-gov-scripts-src-01-20261229` | 4 | 8 | -71 |
| scripts | `comment-cleanup-gov-scripts-src-02-20261229` | 4 | 5 | -58 |
| scripts | `comment-cleanup-gov-scripts-src-03-20261229` | 4 | 5 | -55 |
| scripts | `comment-cleanup-gov-scripts-src-04-20261229` | 4 | 7 | -72 |
| scripts | `comment-cleanup-gov-scripts-src-05-20261229` | 4 | 12 | -48 |
| scripts | `comment-cleanup-gov-scripts-src-06-20261229` | 1 | 2 | -16 |
| layouts | `comment-cleanup-gov-layouts-01-20261229` | 2 | 20 | -25 |
| src | `comment-cleanup-gov-src-core-01-20261229` | 4 | 22 | -83 |
| src | `comment-cleanup-gov-src-core-02-20261229` | 4 | 14 | -86 |
| src | `comment-cleanup-gov-src-core-03-20261229` | 4 | 8 | -42 |
| src | `comment-cleanup-gov-src-core-04-20261229` | 4 | 10 | -86 |
| src | `comment-cleanup-gov-src-core-05-20261229` | 2 | 2 | -7 |
| components | `comment-cleanup-gov-components-01-20261229` | 4 | 5 | -45 |
| components | `comment-cleanup-gov-components-02-20261229` | 4 | 9 | -41 |
| components | `comment-cleanup-gov-components-03-20261229` | 4 | 7 | -49 |
| components | `comment-cleanup-gov-components-04-20261229` | 4 | 7 | -14 |
| components | `comment-cleanup-gov-components-05-20261229` | 4 | 7 | -39 |
| components | `comment-cleanup-gov-components-06-20261229` | 4 | 5 | -56 |
| components | `comment-cleanup-gov-components-07-20261229` | 4 | 4 | -60 |
| components | `comment-cleanup-gov-components-08-20261229` | 4 | 4 | -51 |
| components | `comment-cleanup-gov-components-09-20261229` | 4 | 7 | -39 |
| components | `comment-cleanup-gov-components-10-20261229` | 4 | 5 | -31 |
| components | `comment-cleanup-gov-components-11-20261229` | 4 | 9 | -50 |
| components | `comment-cleanup-gov-components-12-20261229` | 4 | 9 | -34 |
| components | `comment-cleanup-gov-components-13-20261229` | 4 | 7 | -42 |
| components | `comment-cleanup-gov-components-14-20261229` | 4 | 5 | -44 |
| components | `comment-cleanup-gov-components-15-20261229` | 4 | 4 | -38 |
| components | `comment-cleanup-gov-components-16-20261229` | 4 | 5 | -34 |
| components | `comment-cleanup-gov-components-17-20261229` | 4 | 7 | -42 |
| components | `comment-cleanup-gov-components-18-20261229` | 4 | 11 | -35 |
| components | `comment-cleanup-gov-components-19-20261229` | 4 | 7 | -18 |
| components | `comment-cleanup-gov-components-20-20261229` | 4 | 4 | -27 |
| components | `comment-cleanup-gov-components-21-20261229` | 4 | 4 | -28 |
| components | `comment-cleanup-gov-components-22-20261229` | 4 | 5 | -46 |
| components | `comment-cleanup-gov-components-23-20261229` | 3 | 6 | -43 |
| styles | `comment-cleanup-gov-styles-01-20261229` | 4 | 13 | -75 |
| styles | `comment-cleanup-gov-styles-02-20261229` | 4 | 4 | -20 |
| styles | `comment-cleanup-gov-styles-03-20261229` | 4 | 14 | -70 |
| styles | `comment-cleanup-gov-styles-04-20261229` | 4 | 17 | -65 |
| styles | `comment-cleanup-gov-styles-05-20261229` | 4 | 9 | -59 |
| styles | `comment-cleanup-gov-styles-06-20261229` | 4 | 15 | -65 |
| styles | `comment-cleanup-gov-styles-07-20261229` | 4 | 10 | -57 |
| styles | `comment-cleanup-gov-styles-08-20261229` | 4 | 8 | -37 |
| styles | `comment-cleanup-gov-styles-09-20261229` | 1 | 1 | -0 |
| pages | `comment-cleanup-gov-pages-01-20261229` | 4 | 4 | -34 |
| pages | `comment-cleanup-gov-pages-02-20261229` | 4 | 4 | -34 |
| pages | `comment-cleanup-gov-pages-03-20261229` | 4 | 6 | -43 |
| pages | `comment-cleanup-gov-pages-04-20261229` | 4 | 6 | -48 |
| pages | `comment-cleanup-gov-pages-05-20261229` | 4 | 8 | -50 |
| pages | `comment-cleanup-gov-pages-06-20261229` | 4 | 4 | -22 |
| pages | `comment-cleanup-gov-pages-07-20261229` | 2 | 2 | -15 |
| e2e | `comment-cleanup-gov-e2e-01-20261229` | 4 | 4 | -53 |
| e2e | `comment-cleanup-gov-e2e-02-20261229` | 4 | 6 | -60 |
| e2e | `comment-cleanup-gov-e2e-03-20261229` | 4 | 10 | -96 |
| e2e | `comment-cleanup-gov-e2e-04-20261229` | 4 | 7 | -47 |
| e2e | `comment-cleanup-gov-e2e-05-20261229` | 4 | 9 | -76 |
| e2e | `comment-cleanup-gov-e2e-06-20261229` | 4 | 12 | -86 |
| e2e | `comment-cleanup-gov-e2e-07-20261229` | 4 | 17 | -67 |
| e2e | `comment-cleanup-gov-e2e-08-20261229` | 4 | 13 | -66 |
| e2e | `comment-cleanup-gov-e2e-09-20261229` | 4 | 10 | -131 |
| e2e | `comment-cleanup-gov-e2e-10-20261229` | 4 | 15 | -88 |
| e2e | `comment-cleanup-gov-e2e-11-20261229` | 4 | 7 | -105 |
| e2e | `comment-cleanup-gov-e2e-12-20261229` | 4 | 11 | -42 |
| e2e | `comment-cleanup-gov-e2e-13-20261229` | 3 | 4 | -21 |

## 备注

- 已有 10 张 A 层清理卡（`comment-cleanup-a01..a19`）已应用；本批覆盖剩余 639 个治理编号候选块，其中 107 块位于已清理文件中（首轮按旧口径保留的 `D-xxxx`/卡号等残留）。
- `verify-component-docs` 会把组件源码注释中的颜色/尺寸字面量当作实现来源；涉及 `Hitokoto.astro` / `TypewriterText.astro` 时保留含 `8rem`/`96px`/`64px` 的注释（当前不在候选内）。
- `verify-surface-tokens` 跳过注释行；删除注释不应改变冻结计数。
