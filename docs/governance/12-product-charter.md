# 12 · 产品章程（M0）

> **状态**：v1.0 · M0 PASS（2026-11-02）· PO 签字：周聪
> **日期**：2026-11-02
> **关系**：`00-charter.md` 是「重建 marxchou.com」的项目章程（G0 已 PASS）；本文是「把 zcblog-v2 产品化」的产品章程（M0）。两者不冲突：前者交付一个站，后者交付一套可复用的产品。
> **原则**：本文只定「做什么、不做什么、怎么算成功」；工具与角色见 `11-team-org.md`、`15-tool-routing.md`。

---

## 1. 一句话产品定义

> **zcblog 是一套面向中文内容型个人站点的 Astro 主题与组件系统：一份内容 schema、一套 M3E 设计 token、一组可复用页面/组件、一条带门禁的构建流水线。**
>
> 第一个客户是 marxchou.com；第一个版本不追求服务几百个用户，追求「陌生人能安装、能配置、能升级」。

三个关键词：

- **主题**：页面、布局、导航、C 层展示页开箱可用。
- **组件系统**：64 个 atom + UI 组件，有文档、有契约、有依赖禁令。
- **产品设施**：内容 schema、i18n、搜索、RSS、评论、图片管线、构建门禁、升级说明。

**它不是**：CMS、SaaS、多租户平台、多作者投稿系统、移动端 App、社区产品。

---

## 2. 为什么现在做

事实基线（2026-11）：

| 项 | 现状 |
|---|---|
| 生产站 | marxchou.com 已跑 v2 代码；GitHub Pages 发版，Cloudflare 缓存/purge |
| 内容 | 86 篇真实文章，约 407 页构建 |
| 质量 | `astro check` 0 error；构建通过；CI 门禁全绿 |
| 性能 | 文章页 JS p95 34.9KB（门禁 40KB） |
| 代码 | `zcblog-v2` 是开发主线；`zcblog` 是生产发版仓；v1 只读 |

站点已经过了「能不能跑」的阶段。再往下有两种走法：

1. 继续当个人 fork：每次改样式、加页面都只服务 marxchou.com，代码越来越难复用。
2. 产品化：把页面、组件、token、schema、门禁抽成有契约的东西，marxchou.com 成为第一个客户。

选 2。理由不是「想做大」，而是**只有产品化才能逼出文档、契约、升级路径和可验证的质量**——这些正是「真实工程项目」和「个人项目」的分界线。

---

## 3. 用户与场景

### 3.1 第一用户（客户零）

- 周聪本人：写中文长文、维护 C 层展示页、在意性能与设计一致性。
- 使用方式：内容在 `zcblog-articles`，代码在 `zcblog-v2`，发布到 marxchou.com。

### 3.2 第二用户（产品用户）

- 有 50–500 篇内容的中文个人站长。
- 会 `git`、能跑 `pnpm`，不想从零搭 Astro。
- 在意：中文排版、深色模式、搜索、RSS、评论、图片优化、SEO、可访问性。
- 不需要：CMS 后台、多人协作、会员体系、复杂电商。

### 3.3 非用户

- 想开箱即用、不碰代码的人（那是 WordPress/Notion 的客户）。
- 需要多租户/多作者的团队。
- 只要一个单页作品集的人（用更轻的模板）。

---

## 4. 价值主张

| 痛 | zcblog 的答案 |
|---|---|
| 主题好看但不可维护 | 设计 token 单一真源；组件有依赖禁令；升级有 changelog |
| 内容一多就乱 | 类型化 content schema + 归一化脚本 + 迁移清单 |
| 中文排版靠感觉 | M3E 排版基线 + 可执行的字体/行高/间距 token |
| 性能靠事后优化 | 构建期预算门禁（JS/CSS/LCP/CLS），超了 CI 红 |
| 换语言要重做 | 10 locale 的 i18n 骨架 + fallback 规则 |
| 展示页每次手写 | C 层页面（项目/技能/设备/游戏/时间线/音乐/相册）产品化 |

---

## 5. 成功度量

产品级指标，不是「站点能打开」：

| # | 维度 | 指标 | 目标 | 验证阶段 |
|---|---|---|---|---|
| P1 | 可安装 | 从 template 到本地可构建（不含内容迁移） | ≤ 30 分钟 | M3 |
| P2 | 可配置 | 新站只改配置/内容即可上线，不改组件源码 | 成立 | M3 |
| P3 | 可升级 | 跨一个 minor 版本升级 + 迁移说明 | ≤ 30 分钟，无手工 diff | M3 |
| P4 | 文档 | 导出的组件 100% 有文档页（props/slots/a11y/示例） | 100% | M2 |
| P5 | 设计契约 | `src/components` 内硬编码颜色/间距/圆角 | 0（门禁检查） | M1 |
| P6 | 性能 | 文章页 JS gzip p95；LCP p75 移动端；CLS | ≤ 40KB；< 2.0s；< 0.05 | M2 |
| P7 | 质量 | clean clone 上 `install + build + gates` | 全绿 | M3 |
| P8 | i18n | 10 locale 构建；缺失回退 zh-CN 不破版 | 100% 构建通过 | M2 |
| P9 | 原子库 | 64 atoms 目录完整；依赖禁令 0 违规 | 100% | M2 |
| P10 | 客户零 | marxchou.com 使用产品发布版；站点特有内容走 overlay | 无私有 fork 分叉 | M3 |
| P11 | 时间 | M1–M4 总工期 | 12 周 | M0 |
| P12 | 可部署 | 同一构建产物在 GitHub Pages / Cloudflare Pages / Vercel 三目标构建通过；平台差异只在配置层 | 3/3 | M3 |

> 指标的解释权在 QA：数字必须来自命令输出、CI run 或截图，不接受「我本地试过」。

---

## 6. 范围与里程碑

### M0 · 立项与编制（当前）

产出：本文件、`11-team-org.md`、`15-tool-routing.md`、`13/14` 基线审计、`blog2` 看板、6 个角色 bot 与入口 skill。

**不做**：设计、代码、打包。

### M1 · 设计系统骨架（建议 3 周）— ✅ PASS 2026-11-03

> 出口 9/9 达标；视觉门禁 CI 已接线（`41671558318` / `41677155120`）。证据见 `16-m1-brief.md` §5、`_reviews/M1-5-gate.md`、`_reviews/M1-6-atom-docs.md`、`decision-log.md` D-0107。

- `DESIGN.md`：视觉叙事、token 表、组件层级、禁止项。
- Token：颜色、字体、字号、行高、间距、圆角、阴影、动效、断点。
- 12 个核心 atom（按钮、链接、标签、输入、卡片、图标、头像、分隔线、面包屑、分页、提示、骨架）。
- 视觉回归基线（Playwright `toHaveScreenshot`）；a11y 对比度/焦点/reduced-motion。
- **不做**：全站改版、64 atoms、npm。

**出口**：token 可编译；12 atoms 有文档与截图基线；0 硬编码设计值；用户对视觉方向签字。

### M2 · 组件库完整化（建议 4 周）✅ PASS（2026-11-05）

- 64 atoms + 23 个 UI 组件，全部有文档页。
- C 层 7 个展示页：项目 / 技能 / 设备 / 游戏 / 时间线 / 音乐 / 相册。
- **核心页面模式**：首页 / 文章 / 归档+标签 / 404 / 友链 / 随笔 / 赞助，按 Stitch v1.1 统一（见 `18-stitch-coverage.md` §5 的 P-01–P-07）。
- **`/culture/` 聚合页**：Bangumi / 豆瓣 / 音乐统一入口；旧路由保留或重定向在 M2 设计时定（D-0101）。
- **Overlay 组**：搜索 / 分享 / 跳转守卫 / 快捷键 / 手势 / 灯箱（O-01）；加密解锁延到付费功能立项，不进 M2。
- 10 locale i18n 骨架 + fallback；`zh-CN` / `en` 人工维护，其余 best-effort。
- 文档站骨架（组件页 + 3 篇教程：开始、写内容、部署）。
- 性能预算进 CI。

**出口**：P4–P6、P8、P9 达标；marxchou.com 关键页面在预览环境通过 QA；P-01–P-08 + O-01 有页面级验收（移动 P-09 / 暗色逐页 V-01 可后置）。

**M2 出口证据（2026-11-05，D-0114；CI 接线补记 D-0115）**：`I18N_LOCALES=all` 构建 **586 页**；全量严格审计 `AUDIT_BASELINE=0` → **611 passed / 0 failed**，axe serious/critical **0 规则 / 0 节点**；V-01 586/586 暗色结构 PASS；P-09 24 组合 0 溢出；`perf-budget` 0 页超支。**axe 审计已接 CI**：PR smoke + nightly 全量（run 41990663519 / 41990680450 均绿）；I7b 门禁矛盾已修正（R-45 关闭）。剩余边界：list JS p95 27.3KB / 28KB（余量 0），nightly 未接自动通知。

### M3 · 双仓产品化（建议 3 周）

- pnpm workspace：`packages/tokens`、`packages/ui`、`packages/og-image`（先内部包）。
- Packaging contract：什么能进包、什么必须留在主题、版本与依赖规则。
- 内容 overlay：站点内容与主题代码分离；配置覆盖而非 fork。
- 示例站 + 升级指南 + changelog。
- 部署适配：GitHub Pages / Cloudflare Pages / Vercel 三套配置与文档；CI 至少构建三目标。
- **不做**：公开发布 npm（M4）。

**出口**：P1–P3、P7、P10 达标；clean clone 可构建；一次 minor 升级演练通过。

### M4 · npm 发布（建议 2 周，可后置）

- 公开 2–3 个包（优先 `tokens`、`og-image`；`ui` 视消费者数量）。
- semver、Changesets、release workflow、安装测试、LICENSE/NOTICE。
- **出口**：发布 dry-run + 第三方安装测试通过；不满足则保持 GitHub template 分发，不硬发。

> 超时规则：**砍范围，不砍门禁**。M4 可以后置；M1 的 token 与 M2 的文档不能省。

---

## 7. 约束

1. **单人 + AI**：没有外部团队；WIP = 1，同一时间只推进一个 M。
2. **生产站不能断**：marxchou.com 在线优先；v1 分支不碰；v2 代码是生产代码。
3. **技术栈**：Astro + 原生 CSS（CSS variables + `src/styles/` 分模块）；**不使用 Tailwind**；**暂不引入 Svelte 5**，除非交互实测顶不住且不破 40KB 预算。
4. **构建预算**：300 篇内容 ≤ 2 分钟；当前 86 篇 / 407 页约 63s。
5. **设计权威**：用户（PO）对「好不好看」有最终判断；设计 bot 只给方案与证据。
6. **许可证**：代码 MIT（沿用现有 LICENSE）；站点内容单独授权；借鉴 Shirone 的机制要写 NOTICE 与致谢，不复制其皮肤/文案/示例。
7. **工具可替换**：角色契约不绑工具；实现者 ≠ 验收者；见 `15-tool-routing.md`。
8. **部署目标**：GitHub Pages（marxchou.com 生产）、Cloudflare Pages（预览/备选）、Vercel（官方支持）三目标；共用一套构建产物，平台差异只放配置/适配层，不把某家特性写死。Waline 继续用 Vercel。

---

## 8. 治理

| 角色 | 谁 | 关键职责 |
|---|---|---|
| PO / 发起人 | 周聪（人类） | 范围、审美、发布、高风险签字 |
| 主管 | 主线程 Claude 会话 | 给目标、派活、验收、合入、记 D-xxxx；不写卡规格（D-0261） |
| Planner | Orca bot `Planner`（claude） | 卡规格唯一作者：拆卡并写 `.claude/state/cards/<slug>.md` |
| Builder | Orca bot `Builder`（codex） | 按卡规格实现，在独立 worktree 提交，只 commit 不 push |
| Content-ops | Orca bot `Content-ops`（claude） | 内容运营：文章、frontmatter、内容仓 |
| Reviewer | Orca bot `Reviewer`（kimi） | 独立评审：对照卡规格与硬规则，在 builder worktree 只读 |
| Gate-runner | Orca bot `Gate-runner`（dsh） | 门禁复跑：在 builder worktree 给出命令与 exit code，先跑后写结论 |
| 巡检 bot（9 个，含 1 个已停用） | 安全检查 / 工作区清理 / 文档保鲜 / 注释清理 / 部署监控 / CI 失败 / PR 评审 / 未评审的智能体工作 / 参考项目跟踪 | 按 automation 触发巡检；不领取卡。除工作区清理经 owner 授权执行删除外，均为只读或只写各自 bot home（D-0260）；参考项目跟踪每轮最多交 1 条上游功能候选，owner 经 needs-you 同意后由 Manager 交 Planner |

- 每张卡只有一个 builder worktree；Builder 负责实现，Reviewer 与 Gate-runner 在同一个 worktree 只读运行；主管负责 cherry-pick 与最终合入，Gate 回复未到不合入（D-0261）。
- 团队真源：`.claude/roles/`（`team.json`、`specs/`、`playbook.md`、`gates.md`、`souls/`、`bin/soul-sync.py`）；名册与巡检 bot 职责见 `.claude/skills/zcblog-orchestration/references/team-roster.md`。
- 交接三件套：diff + 命令输出/截图 + 回滚点；缺一退回。
- 高风险（secrets、生产发布、支付、缓存规则）不外包给全自动模式。

---

## 9. 风险

| 风险 | 影响 | 概率 | 缓解 |
|---|---|---|---|
| 64 atoms + 10 i18n + C 层一起上，范围膨胀 | M2 烂尾 | 高 | 按 M 门推进；「目录完整」不等于「每页都用」；WIP=1 |
| 性能预算被功能压爆 | 产品卖点消失 | 高 | 预算进 CI；不引入 Svelte 5；每卡测 JS/CSS |
| 双仓分叉（zcblog-v2 vs zcblog） | 生产与主线漂移 | 高 | 产品主线唯一；生产只 cherry-pick 发布提交；CI 同口径 |
| 三部署目标配置漂移 | 某目标构建/缓存行为不一致 | 中 | 共用构建产物；CI 三目标矩阵；平台差异只在适配层 |
| 过早 npm 化 | 维护成本压过收益 | 中 | M4 可后置；先 GitHub template，等第二个消费者 |
| 设计系统脱离真实内容 | token 好看但不好用 | 中 | 客户零先用；每轮用真实文章/相册验证 |
| 10 locale 维护不动 | 翻译腐烂 | 中 | zh/en 人工；其余 best-effort + fallback；不承诺全量人工 |
| AI agent 质量不稳 | 返工/漏 bug | 中 | 实现/评审/门禁三角；高风险交叉评审；QA 只读 |
| 借鉴项目的许可/署名 | 法律与声誉 | 中 | MIT 保留声明；NOTICE；不复制皮肤与文案 |
| 单人时间不够 | 项目停摆 | 高 | 12 周时间盒；超时砍范围；M4 可砍 |

---

## 10. M0 待决事项

| # | 决策 | 建议默认 | 截止 |
|---|---|---|---|
| D1 | 公开产品名 | 工作名 `zcblog`；公开名 M1 前定 | M1 |
| D2 | 许可证 | 代码 MIT；内容 CC BY-NC-SA 4.0；第三方 NOTICE（M0 已采纳） | M0 |
| D3 | 分发方式 | 先 GitHub template，M4 再 npm（M0 已采纳） | M0 |
| D4 | 部署目标 | **已决**：GitHub Pages 生产 + Cloudflare Pages 预览/备选 + Vercel 官方支持；共用构建产物，平台差异只在适配层 | M0 |
| D5 | 10 locale 清单 | `zh-CN, zh-TW, en, ja, ko, fr, de, es, pt-BR, ru`；zh/en 人工（M0 已采纳） | M1 |
| D6 | 文档站 | `docs.marxchou.com` 或 `marxchou.com/docs`，M2 定 | M2 |
| D7 | 付费阅读 | 先作为站点特性，不进产品核心；M2 评估 | M2 |
| D8 | 64 atoms 清单 | `blog-design` 出清单，M1 冻结 | M1 |
| D9 | C 层页面归属 | 产品内置 + 可关闭；M2 决定哪些留主题 | M2 |
| D10 | 支持策略 | Astro 最近两个 major；Node 22 LTS | M3 |

> 未决事项不阻塞 M0 签字；但必须在对应阶段开始前落进 `decision-log.md`。

---

## 11. M0 出口判据

- [x] PO 签字（2026-11-02）：产品定义 + 不做清单 + 12 周时间盒。
- [x] 6 个角色 bot + 入口 skill 已创建（桌面「博客设计」分区可见）。
- [x] `blog2` 看板已创建，默认工作目录 `zcblog-v2`。
- [x] `15-tool-routing.md` 接受：Hermes 控制面、Claude Code/Codex 实现面、交叉评审 + 门禁。
- [x] `13-package-boundaries.md`、`14-feature-parity.md` 基线接受（随 M0 签字）。
- [x] D1 延至 M1；D2/D3/D4 已决；D5 已采纳（D6–D10 随阶段）。
- [x] M1 brief 已写：`16-m1-brief.md`（12 atoms、token schema、DESIGN.md 提纲、视觉基线）。
- [x] `decision-log.md` 记录 D-0099。
- [x] `risks.md` 增加 R-33–R-38（产品化风险）。
- [x] 看板创建第一张 M1 卡：`t_ed3d642f`（M1-1 · DESIGN.md + token schema，triage）。

**M0 结论：PASS（2026-11-02）**。PO 签字：周聪。章程 v1.0 生效；后续变更走 `decision-log.md`。

---

## 12. 参考

- `00-charter.md` — 站点重建章程（G0 PASS）
- `01-requirements.md` — 需求与 NFR
- `04-architecture.md` — 架构与分层
- `06-performance-budget.md` — 性能预算
- `11-team-org.md` — 6 岗位编制与目录所有权
- `13-package-boundaries.md` — 包边界审计
- `14-feature-parity.md` — Shirone 功能对照（42 项）
- `15-tool-routing.md` — 工具路由与验收
- `16-m1-brief.md` — M1 设计系统骨架开工说明
- `decision-log.md` — 只增不改的决策记录（D-0099 = M0 PASS）

---

## 13. 签字

| 角色 | 人 | 结论 | 日期 |
|---|---|---|---|
| PO / 发起人 | 周聪 | **M0 PASS**（聊天确认，含 Vercel 补充） | 2026-11-02 |
| 记录 | Hermes（default） | 章程落盘、决策记录、首张 M1 卡 | 2026-11-02 |
