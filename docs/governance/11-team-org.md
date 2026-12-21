# 11 · 项目编制与角色契约（草案 v0.1）

> 状态：草案，未立项。落地前需在 `decision-log.md` 记一条（建议 D-0099）。
> 范围：blog2.0 之后的全部迭代，含「机器人板块」等新板块。
> 关系：不替代七道门；**门是「做到什么程度」，编制是「谁来做」**。D-0001 的「单人角色分离」升级为「上下文分离 + 权限分离 + 交接物」。

---

## 0. 一句话结论

**不装新轮子。** 用已装的 **Hermes Profiles + Kanban** 当运行时，抄 **MetaGPT 的 SOP 产出物链**当模板；其余候选要么已死，要么锁厂商，要么只解决「同时跑很多 agent」的可见性，不解决角色与验收。

---

## 1. 缺口：现在的角色是「帽子」，不是「成员」

README §1 已经列了 7 顶帽子（PO / PM / UX-IA / Content Architect / Tech Lead / QA / SRE），规则是「一次只戴一顶，一顶产出一份文件」。这条规则是对的，但它有三个结构性缺口：

1. **没有输入隔离**：同一个人写完实现，再看自己的 diff 验收，评审必然顺着自己的思路走。
2. **没有交接物**：角色之间靠「我记得」，换一个会话就断片。
3. **没有权限边界**：任何角色都能改任何文件，「目录所有权」只是口头约定。

编制化就是补这三样：**可寻址的执行者（profile）+ 可验收的交付物（artifact）+ 不可越界的目录（ownership）**。

---

## 2. 编制表

常设 6 个岗位 + 1 个人类发起人（设计 2026-11-02 独立）。括号内是 Hermes profile 名。

| 岗位 | 一句话职责 | 目录所有权 | 主要交付物 | 否决权 |
|---|---|---|---|---|
| **PO / 发起人**（人类，周聪） | 决定做不做、值不值；否决不做什么 | — | 章程里的业务目标 | 对范围与否决：一句话即可停项 |
| **项目经理**（`blog-pm`） | 把需求变成可验收的任务；排期、变更控制、维护决策日志 | `docs/`（`decision-log.md`、需求、门禁计划、复盘） | 需求卡、决策条目、门禁计划、复盘 | 需求没有验收标准 → 不拆卡；范围变更未落盘 → 不排期 |
| **前端**（`blog-fe`） | 页面、组件、样式、交互、a11y、前台性能 | `src/components/`、`src/layouts/`、`src/styles/`、`src/pages/` | 可构建页面 + 截图 + 指标 | 设计稿不可实现 / 破预算 → 退回方案 |
| **平台（后端）**（`blog-platform`） | 内容模型、构建流水线、CI、RSS、评论、付费 Worker、图片管线 | `src/content/config.ts`、`scripts/`、`.github/workflows/`、`workers/` | schema、流水线、接口、归一化脚本 | 数据契约变更未经评审 → 拒绝合并 |
| **测试 / 质量**（`blog-qa`） | 门禁、A/B 对比、Lighthouse、回归；**只读源码** | `scripts/gates/`、`docs/_reviews/` | `PASS` / `REQUEST_CHANGES` / `ABORT` + 复现步骤 | 唯一签字权：没有 QA 的 PASS，不进发布 |
| **运维**（`blog-ops`） | 部署、缓存规则与 purge、DNS/证书、密钥、回滚演练 | `deploy.yml`、CF 配置、GitHub secrets | 上线记录、回滚预案、RTO 记录 | 回滚没演练过 → 不批准发布 |
| **设计**（`blog-design`） | M3E token、DESIGN.md、组件规格、视觉回归基线 | `DESIGN.md`、token 文件、组件规格 | token 表、组件规格、视觉基线 | 设计 token 未落盘 → 不接受实现 |

与 README 旧帽子的映射：UX/IA 独立为设计（`blog-design`）；Content Architect 与 Tech Lead 并入平台；SRE 即运维。**初期 6 个岗位封顶**——同一个静态站里再多人必然有人闲着。

---

## 3. 轮子调研（2026-11-02）

| 轮子 | 是什么 | 适配判断 | 结论 |
|---|---|---|---|
| **MetaGPT** | 「Code = SOP(Team)」：PM / 架构师 / 项目经理 / 工程师，一句需求产出 PRD、设计、API、代码、文档 | 生成型、一次性；不维护长期仓库；Python 3.9–3.11；主分支最后提交 2026-01 | **只抄 SOP 与产出物链，不引入** |
| **ChatDev** | 1.0 是虚拟软件公司（CEO/CTO/程序员/测试）；2.0（DevAll，2026-01）变成零代码多 agent 平台 | 1.0 演示味重、产出物薄；2.0 是另一套平台，和学习「工程项目编制」目标不符 | 不用 |
| **Claude Code Agent Teams** | 多个 Claude 实例共享任务表、互发消息、管理生命周期（2026） | 绑 Claude Code 运行环境；与博客所在的 Hermes 环境分离 | 参考「共享任务表 + 直连消息」，不迁移 |
| **Cline Kanban** | CLI 无关的多 agent 看板，卡片 = 活任务，支持依赖 | 只解决「同时跑很多 agent」的可见性，无角色、无验收语义 | 不需要 |
| **Vibe Kanban** | coding agents 的看板 + workspace + diff review，支持 10+ CLI | 官方已宣布 **sunsetting** | 排除 |
| **Hermes Kanban + Profiles** | 持久 SQLite 看板；profile = 命名 agent；dispatcher 派工；依赖；`request_review` / `request_changes`；artifacts | 已装（`default` 板当前为空）；与博客同一环境；官方教程自带「role pipeline with retry」 | ✅ **采用** |

**结论**：编制不需要新软件，需要的是**把已有能力按角色约束起来**。真正的成本在契约与证据，不在工具。

---

## 4. 运行载体

### 4.1 Profiles（成员）

```bash
hermes profile create blog-pm       --clone --description "博客项目经理：拆需求、写验收标准、维护 decision-log 与门禁计划。"
hermes profile create blog-fe       --clone --description "前端：Astro 组件/布局/样式/交互、a11y、前台性能预算。"
hermes profile create blog-platform --clone --description "平台/后端：内容 schema、构建与门禁脚本、CI、RSS、Waline、付费 Worker。"
hermes profile create blog-qa       --clone --description "质量：跑门禁、A/B 对比、Lighthouse、回归；只读源码，输出 PASS/REQUEST_CHANGES/ABORT。"
hermes profile create blog-ops      --clone --description "运维：GitHub Pages 部署、Cloudflare 缓存与 purge、DNS/证书、密钥、回滚演练。"
hermes profile create blog-design   --clone --description "设计系统：M3E token、DESIGN.md、组件规格、视觉回归基线。"
```

- `--clone` 会带上当前 profile 的 `config.yaml`、`.env`、技能，省去重复配 key；**记忆与会话不共享**（这正是我们要的输入隔离）。
- 每个 profile 可单独指定模型：PM/QA 用强推理，前端/平台用执行型模型，按成本调。
- **2026-11-02 已创建**以上 6 个 profile，并归档到桌面 Bot Mode 的「博客设计」分区：`profile.yaml` 里 `ui_meta.hermes-bots.sectionId=sec-mvy1cn9w-vgfz1`、`sectionName=博客设计`。

### 4.2 Kanban（工作面）

```bash
hermes kanban boards create blog2 \
  --name "blog2.0" \
  --default-workdir /Users/chowcong/Documents/WebSiteCode/zcblog-v2
```

- slug 不能含点，所以 board 标识是 `blog2`，显示名是 `blog2.0`；**2026-11-02 已创建**，当前 CLI 活动板仍是 `default`，调用时用 `--board blog2`。
- 一个 board 一个项目；卡片 = 任务；`assignee` = 岗位 profile。
- 依赖用 `kanban_link`：实现卡是 QA 卡的父卡，父卡未 done 子卡不进 ready。
- 实现与验收用**同一张卡**的 review 生命周期（`kanban_request_review` → `kanban_request_changes`），不要另开一张「评审卡」——两套并存会重复计 lane。
- 附件（截图、门禁日志）用 `kanban_attach`，不贴聊天记录。

---

## 5. 卡片与交接契约

### 5.1 卡片必填字段

```md
## 背景
为什么要做（链接到需求卡 / 决策条目）

## 目标与验收标准
可机器判断的判据（命令 + 期望输出 / 指标阈值）

## 不做什么
明确排除项，防止范围漂移

## 影响目录
列出会被改动的目录（跨 owner 需会签）

## 验证方式
在哪个环境、跑什么命令、看什么证据
```

### 5.2 交接三件套（缺一即退回）

1. **改动**：diff / commit / PR 链接；
2. **证据**：执行命令与真实输出（构建、门禁、截图、指标）；
3. **风险**：回滚点、已知副作用、未覆盖项。

QA 只拿「diff + 验收标准 + 复现环境」，**不拿实现者的解释**。解释会污染判断——这是 D-0001 已经定下的原则，现在把它变成流程。

### 5.3 结论只有三种

`PASS` / `REQUEST_CHANGES` / `ABORT`。没有「先这样吧」。`REQUEST_CHANGES` 必须给出可执行的修改项，不接受「再优化一下」。

---

## 6. 权限边界（诚实版）

- **profile 隔离的是配置、记忆、会话，不是文件系统权限**——所有 profile 跑在同一个 macOS 用户下，技术上都能写整个仓库。
- 因此目录所有权靠两层落地：
  1. **制度层**：卡片的「影响目录」字段；跨 owner 改动必须由对应 owner 在卡片评论里会签。
  2. **机器层**：新增 `scripts/gates/check-ownership.mjs`（待建）——CI 比对本次 diff 的路径与「岗位 → 目录」映射表，越界即红；确需越界时在 PR 描述里写 `OWNERSHIP-OVERRIDE: <owner> <理由>`，脚本放行并记录。
- 不做内核级沙箱：成本高于收益。**能自动发现越界，比假装隔离更有效。**

---

## 7. 一次迭代的时序

```
PO 提目标
  └─ PM 建需求卡（含验收标准）→ 拆实现子卡（FE / Platform 可并行）
       ├─ FE 卡 ──┐
       └─ PL 卡 ──┴─→ QA 卡（依赖实现卡；只读验收）
                         ├─ REQUEST_CHANGES → 回实现卡重做
                         └─ PASS → Ops 发布卡（灰度 / 回滚点 / 观察窗口）
                                      └─ PM 归档 + decision-log 一条
```

新板块（如机器人板块）走同一时序，只是把「页面 + 内容模型 + 导航」拆成三张卡。

---

## 8. 反模式

1. **一个 profile 干所有角色**——等于没编制，只是换了个名字。
2. **QA 看实现者的解释**——评审被污染，签字失去意义。
3. **按教科书堆岗位**——5 个以上在单人项目里必然闲置，闲置角色会退化成仪式。
4. **用「成员」做营销但不留证据**——对外展示的每个角色，都必须能指到真实产物（commit / 决策条目 / 门禁报告）。
5. **PM 兼实现**——自己拆的卡自己实现自己验收，三道门全塌。
6. **把看板当聊天室**——卡片只放可验收的事实，讨论放评论，结论回写卡片。

---

## 9. 起步与验收（两周）

**第 1 周**
1. 建 5 个 profile（先 4 个：PM / FE / Platform / QA；Ops 由 Platform 兼）。
2. 建 `blog2.0` board，写 4 张卡片模板。
3. 写「岗位 → 目录」映射表（本文件 §2），CI 检查脚本排进 backlog。

**第 2 周（试点：机器人板块）**
按 §7 跑一轮完整需求 → 上线。

**验收判据（可机器/可审计）**
- 至少发生 **1 次 QA `REQUEST_CHANGES`** 且被修复——没有退回，说明评审是走过场；
- 至少 **1 次跨目录交接**有 owner 会签记录；
- 每次发布有**回滚点**，且至少演练 1 次；
- 复盘能回答：返工几次、卡在哪、哪个角色是瓶颈。

---

## 10. 与既有制度的关系

| 既有 | 本文件怎么接 |
|---|---|
| 七道门（G0–G6） | 不变。门定义「做到什么程度」，编制定义「谁做、谁签字」 |
| D-0001 单人角色分离 | 升级：从「一个人换帽子」到「独立上下文 + 目录边界 + 交接物」 |
| decision-log | 仍由 PM 维护；每条决策一个条目，编制变更也走条目 |
| 门禁脚本 | 仍是 QA 的签字工具；新增 ownership 检查属于 QA 的门 |
| 发布 runbook | 仍是 Ops 的交付物；回滚演练是发布的硬前提 |

---

## 附：待定项（需要拍板）

1. 设计是否独立成岗？初期并入前端，若插图/视觉工作量上来再拆 `blog-design`。
2. Ops 是否独立？付费 Worker 上线后拆，避免平台既写代码又发版。
3. 模型分配：PM/QA 用强推理模型，FE/Platform 用执行型模型——具体型号与预算待定。
4. 是否给每个 profile 独立工作区（worktree）？kanban 的 `--workspace worktree` 支持，初期用共享目录 + 目录所有权即可。
