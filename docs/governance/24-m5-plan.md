# 24 · M5 计划：产品化运营与发布收口（v1.1）

> **状态**：v1.1 · 2026-11-06 · 门：M5-4 起（D-0133 扩展 ui 发布与新功能/视觉选题）
> **上游**：`12-product-charter.md`（M0–M4）、`23-m4-plan.md`、D-0125（生产站不切换）
> **基线**：`zcblog-v2` `main` @ `24b8ec8`；npm `tokens` / `og-image` `2.1.1`；`ui` private
> **时间盒**：M5-4–M5-7b 合计约 **5–6 人日**；M5-8（ui 发布）约 1.5 人日；M5-9（新功能/视觉选题）约 0.5 人日，实施另拆卡。WIP=1 串行

> **⚠️ 2026-11-18 实测校正**：本计划的卡链状态与事实**不符**，需 PO 重新定序。
>
> - **七张卡（M5-4 ~ M5-9）全部没有 `docs/_reviews/<卡号>/` 产物目录** —— 按项目自身
>   规范，「产物不存在 = 卡没做」。但下面两条出口**已经达成**：
> - **M5-5 的 `0.0.0-stage` 已删除**（2026-11-18，PO WebAuthn 授权）：版本表只剩
>   `2.1.2`，直查 404。
> - **M5-8 的「ui 公开、可安装」已达成**：`@marxchou/dogeared-ui@2.1.2` 在
>   `registry.npmjs.org` **匿名可读（HTTP 200）**，干净目录 `npm i` 实测
>   `added 1 package in 3s`，`exports` 含 `.` / `./Badge.astro` / `./Button.astro` /
>   `./package.json`。但本计划仍写着「`ui` private」，且 `M5-8` 出口要求
>   「发布需 PO 批准」——**是否已获批准、何时发的，文档里没有记录**。
> - **M5-4 的真实 OIDC 发布验收**：`2.1.2` 确实在 registry 上（三包同版本、带
>   dist-tag），但 `docs/_reviews/M5-4/` 报告缺失，无法证明走的是 OIDC 还是别的手动路径。
> - **M5-7a 的 R-41 文档门禁**：已接入 `ci.yml:195`「Docs a11y · atom docs + atoms (R-41)」，
>   比计划写的「进 CI」更靠前，但同样无 M5-7a 报告。
>
> **结论**：M5 的「事实完成度」高于「文档记录度」。需要 PO 决定的是：
> ① 补七份回顾报告？② 还是确认 M5 已实质完成、直接进 M5-9 选题？

---

## 0. 定位

M4 已经证明「包能发」；M5 只解决三件事：

1. **发布链可信**：真实 OIDC 发布一次，不只配置存在。
2. **发布后可运维**：registry 复查、占位清理、token 退役。
3. **消费者可维护**：升级/文档/矩阵，以及性能和文档门禁不再欠账。

**不做**：生产站切换（D-0125）、新功能、`ui` 发布、视觉改版、价格/付费。

---

## 1. 卡链

| 卡 | 内容 | Owner | 预算 | 依赖 | 出口 |
|---|---|---|---:|---|---|
| **M5-4** | 真实 OIDC 发布验收 | blog-platform | 0.5 人日 + PO 批准 | M5-3 | `2.1.2` publish success + provenance + 干净安装 |
| **M5-5** | 发布运维收口 | blog-ops | 1 人日 | M5-4 | 24h registry 复查；stage 占位结论；token 退役计划 |
| **M5-6** | 消费者升级与文档承诺 | blog-pm | 1.5 人日 | M5-5 | 升级指南、消费者矩阵、demo 重建 |
| **M5-7a** | 列表 JS 预算 + 文档 e2e 门禁 | blog-fe | 1 人日 | M5-6 | R-44 余量恢复；R-41 进 CI |
| **M5-7b** | overlay 清单 + demo 漂移收口 | blog-platform | 1 人日 | M5-7a | R-47/R-50 关闭；`gates:all` PASS |
| **M5-8** | `@marxchou/dogeared-ui` 发布准备 | blog-platform | 1.5 人日 | M5-7b | ui 公开、可安装、docs 与 token 包一致；发布需 PO 批准 |
| **M5-9** | 新功能 / 视觉改版选题 | blog-pm | 0.5 人日 | M5-8 | 候选清单、成本、验收标准；PO 选完才拆实施卡 |

> WIP=1：上一张卡 done 后才启动下一张；不并行改 `src/**` 与 `release.yml`。

---

## 2. 各卡验收

### M5-4 · 真实 OIDC 发布验收

- 版本：`2.1.2`（tokens + og-image lockstep；ui 仍 private）
- 触发：`release.yml` workflow_dispatch
  - `dry_run=false`
  - `confirm_publish=PUBLISH`
  - `npm-publish` environment 人工批准
- 验收：
  - run success；两包 `2.1.2` 可安装
  - npm registry 显示 provenance
  - workflow 无 `NPM_TOKEN` / `NODE_AUTH_TOKEN`
  - 干净目录 `npm i @marxchou/dogeared-tokens@2.1.2` 成功
- **停点**：真正发布前必须 PO 明确批准；卡初始为 blocked，不自动跑。

### M5-5 · 发布运维收口

- 24h 后 registry 复查：版本、dist-tag、404、权限
- `0.0.0-stage` 占位：只做只读核查；若需 unpublish，单独向 PO 申请
- `NPM_TOKEN`：确认 workflow 不读取后，给出删除/保留 30 天的建议与操作单
- 产出：`docs/_reviews/M5-5/report.md` + 运维清单

### M5-6 · 消费者升级与文档承诺

- `docs/npm-consumer.md` 增加：从 `2.1.x` 升级到下一 minor 的步骤、回滚方式
- 消费者矩阵：Node 22 / 24，macOS / Linux；记录安装耗时与 peer 警告
- `apps/demo` 用当前 registry 版本重建一次；`demo.zcblog-v2.pages.dev` 更新
- 不修改主题源码；只改文档、示例与验证脚本

### M5-7a · 列表 JS 预算 + 文档 e2e 门禁

- **R-44**：`perf-budget.py` 实测 list JS p95 从 27.3KB 降到 **≤26.0KB**；优先动态 import / 路由拆包，不允许直接抬预算
- **R-41**：`e2e/design-atom-docs.a11y.spec.ts` 并入 CI（独立 job 或现有 a11y job），36 条用例可复跑
- 验收：`perf-budget` PASS、目标 e2e 在 CI 绿

### M5-7b · overlay 清单 + demo 漂移收口

- **R-47**：`verify-overlay` 无 `unclassified`；`site.manifest.json` 为唯一清单；禁止 `--force`
- **R-50**：`create-site --overlay apps/demo --build` 与 demo CI 同口径；身份串扫描 0
- 验收：`gates:all` PASS、demo workflow 绿

### M5-8 · `@marxchou/dogeared-ui` 发布准备

- 取消 D-0120 的「暂不发布」限制，但首发范围仍只有当前 `packages/ui` 的 Badge / Button，不临时扩原语
- 完成 `private:false`、`publishConfig.access=public`、LICENSE/NOTICE、README、exports 与 peer `astro`
- 登记 `@marxchou/dogeared-ui` 的 GitHub Trusted Publisher；与 tokens/og-image 同一 `release.yml` / `npm-publish`
- 干净消费者安装 + 构建 + 渲染 Badge/Button
- **停点**：真正 publish 前必须 PO 明确批准；卡初始为 blocked，不自动跑

### M5-9 · 新功能 / 视觉改版选题

- 只做选题，不写功能代码：
  - 新功能候选：目标用户、范围、依赖、性能/JS 预算影响
  - 视觉改版候选：基线页面、改动范围、视觉回归成本
- 每项给出：人日、风险、验收标准、是否需要新 decision
- 产出 `docs/_reviews/M5-9/options.md`；PO 选完后另拆实施卡，不塞进 M5 主线
- **约束**：任何视觉改动必须过现有 screenshot baseline；新功能不得突破 40KB JS 预算（文章页）与 28KB 列表预算

---

## 3. 明确不做 / 后置

- **生产切换**：D-0125 已取消；只有 PO 重新立项才重开。
- **`@marxchou/dogeared-ui` 发布**：已由 PO 放开（覆盖 D-0120 的「暂不发布」），但首发范围仍只有 Badge/Button；真正 publish 仍需 PO 批准。
- **R-40 / R-42 文档漂移**：进 M5-9 之后的候选，不在本轮 7 卡内。
- **`0.0.0-stage` unpublish**：涉及 registry 写操作，单独确认，不塞进常规卡。
- **新功能 / 视觉改版实施**：M5-9 只做选题；实施卡等 PO 选定后另开，不塞进 M5 主线。
- **付费阅读**：仍不在 M5；按原章程，先作为站点特性单独评估。

---

## 4. 出口

M5 出口不要求生产切换；只要求：

- [ ] `2.1.2` 真实 OIDC 发布成功（或 PO 决定暂不发布，并记录例外）
- [ ] registry 24h 复查有记录
- [ ] 消费者能从文档完成一次升级
- [ ] `perf-budget`、docs e2e、`verify-overlay`、demo CI 全绿
- [ ] `gates:all` PASS，`unclassified=0`
- [ ] `@marxchou/dogeared-ui` 发布（或 PO 记录暂缓理由）
- [ ] 新功能/视觉改版有一份可决策的候选清单（M5-9）


---

## 5. M5-9 选题结果与实施卡（v1.2，2026-11-07）

PO 选定 **组合 A**：`N-3 图标 sprite + V-0 页面基线 + N-1 系列`，总 6.5 人日。
为满足 WIP=1 与卡粒度 ≤2 人日，拆成 4 张串行卡：

| 卡 | 范围 | 人日 | 依赖 | 执行者 |
| --- | --- | ---: | --- | --- |
| `t_196b2d0c` M5-10 | N-3 图标 sprite + 文章 HTML 减重 | 2 | — | blog-fe |
| `t_eadb50e3` M5-11 | V-0 页面级 screenshot 基线（6 页 × 2 主题 × 3 视口） | 1.5 | M5-10 | blog-qa |
| `t_46b4923a` M5-12 | N-1a 系列 schema + 索引/列表页 | 1.5 | M5-11 | blog-fe |
| `t_3943016c` M5-13 | N-1b 文章系列导航 + 内容回填 | 1.5 | M5-12 | blog-fe |

- 顺序冻结：N-3 → V-0 → N-1a → N-1b；一次只放一张卡。
- N-3 必须先把 article HTML p95 压到 ≤150KB，后续系列导航才有余量。
- V-0 只加基线，不改视觉；N-1a 先做 schema/列表，N-1b 再做文章导航与内容回填。
- **npm 只读窗口**：2026-11-10 12:18 CST 前不做任何 registry 写操作；以上卡均不需要 npm 写。
- 出口追加：4 卡 `done` + 各自报告；M5-8a 的 trust/stage 仍是独立 blocked 项。
