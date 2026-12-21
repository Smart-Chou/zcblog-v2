# G1 门评审记录 · 第 1 轮

- 日期：2026-10-29
- 评审角色：红队架构评审（独立会话，不参与产出）
- 输入：仅文件（README / charter / inventory / requirements / schema / decision-log / risks），要求自行跑命令复核数字
- **结论：`REQUEST_CHANGES`**

## 复核数字（评审方自行复算）

| 声称 | 复核结果 |
|---|---|
| 86 篇真实文章 / 282 tag / 221 单例 / top8 计数 | 一致 |
| summary 从未被代码读取（74 篇） | 成立 |
| 无封面 63 篇 | **错，实为 60**（空串 57 + 无字段 3） |
| render 开关 8 个 | **错，实为 6 个**（tabs/fancybox/reveal 各 0 篇） |
| ≥3 篇 tag 26 个 | **错，实为 27**（≥2 篇实为 61） |
| A1 用 dist/article=86 | **错，集合不对**（含 paid-demo-local，缺 draft 篇） |

## 提出的问题与整改

| ID | 级别 | 问题 | 整改 |
|---|---|---|---|
| B-01 | blocking | schema 会让 57 篇空封面 / 12 篇描述过短 / 5 篇 summary 超限直接炸构建；旧默认封面回退被删 | 契约 v2：硬约束分层（desc 20–200、summary ≤300、空串预处理器 + 站点默认图回退）；D-0014 |
| B-02 | blocking | `/tags/` 是否全量生成，需求书与 D-0012 两个口径 | 需求书 §1.1 改为「全部生成 + 27 个进导航 + 其余 noindex」 |
| B-03 | blocking | A2/A3 指向不存在的 `content/`，grep exit 2 会假绿 | 改为真实路径 + 覆盖 frontmatter 与正文两种相对路径 |
| B-04 | blocking | A1 的 86 是巧合（含付费 demo、缺 draft） | 改为 = 85 且显式断言 paid-demo 不出现；D-0017 |
| B-05 | blocking | 没有任何验收标准验证「新 schema 吃下 86 篇」 | 新增 A11（astro sync + build 零 schema 错误）；另补 A12–A15 |
| I-01 | important | 8 开关字段清单是编的，tabs/fancybox 默认 true 被静默关闭，reveal 凭空消失 | D-0015：features 只留 6 个；tabs/fancybox/reveal 归站点级配置 |
| I-02 | important | 否决 category 的尺子没用在自己身上：kind 默认 guide → 77% 单桶；「约 20 篇」无出处 | D-0013：kind 必填 + A14 分布判据（guide ≤ 70%） |
| I-03 | important | C-03 说 V1 做 OG 生成，P2 说不做 | D-0016：V1 不做 OG 生成 |
| I-04 | important | C-06「用 summary 补足 description」与 max(160) 冲突 | C-06 改为 12 篇人工改写，不自动截断 |
| I-05 | important | 「86/86 都要改」的理由（每篇都有开关）不成立 | 改为 84 篇（去重）→ kind 必填后 86/86 |
| I-06 | important | 所有 NFR 带数字是假的：A10 无通过线、M5 仍 TBD、A7 未点名页面 | M5 实测 62.97s；A10 = ≤2 分钟；A7/A8 固定 5 页；新增 A15 回滚 RTO ≤30 分钟 |
| I-07 | important | 风险登记册全是通用 PM 风险，无项目风险、无触发条件 | 重写：新增 R-11～R-17，加「触发条件 / 责任人 / 复审」列 |
| I-08 | important | `z` 不是 `astro:content` 的导出，照抄编译不过 | 修正为 `import { z } from "astro/zod"` |
| I-09 | important | 基线未定义：工作树在 feature 分支，产物含付费 demo | D-0017：基线 = 生产域名，生产 sitemap 快照入库 |
| M-01～M-03 | minor | 数字偏差 / V1 契约塞了 series+paid / 无现状性能基线 | D-0018 勘误表；schema 移除 series+paid；性能基线列入 G2 首日任务 |

## 这一轮学到的（写进制度）

1. **自评的勾不能自己打**：G0 我勾了「M1–M7 数字不再 TBD」，而 M5 当时还是 TBD。红队一句话就抓到了。
2. **「可机器验证」不等于「验证对了对象」**：A1/A2/A3 都是可执行的命令，但 A1 数错了集合、A2/A3 指向空目录。判据必须能被证伪。
3. **默认值是隐形的功能承诺**：`tabs: default(true)` 改成 `features: default([])`，看似只是字段整理，实际是全站行为回退。
