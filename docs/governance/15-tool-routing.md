# 15 · 工具路由与实现方案（草案 v0.1）

> 状态：草案，随工具变化更新；**M0 章程只引用本文，不把工具名写进章程**。
> 日期：2026-11-02
> 关系：`11-team-org.md` 定义「谁负责什么」，本文定义「用什么做、谁验收、拿什么当证据」。

---

## 0. 结论

1. **控制面不换**：Hermes Kanban 已经是这一类工具里最贴合我们场景的控制面（持久任务、profile 派工、依赖、review 生命周期、artifacts）。Conductor / Claude Squad / Nimbalyst / Emdash 都解决「并行跑 agent」，与 Kanban 重叠，引入等于多一个状态源。
2. **实现面分工**：Claude Code 主攻复杂多文件改造；Codex 负责有界补丁和交叉评审；OpenCode / Aider / Goose 作为备选，不预装。
3. **评审面先自建**：交叉 agent + Hermes 门禁；只有「评审成为瓶颈」时才上 Greptile / CodeRabbit。
4. **模型路由不适用**：RouteLLM / Not Diamond / OpenRouter 路由的是「prompt → 模型」，我们路由的是「任务 → 工具 → 验收」，不是同一层问题。
5. **设计面先用代码真源**：`DESIGN.md` + tokens + Playwright `toHaveScreenshot`；Figma MCP 只在 Figma 成为设计真源后再引入。

---

## 1. 三个容易混在一起的路由

| 层 | 决策 | 我们的做法 |
|---|---|---|
| **任务路由** | 这张卡该由谁做？ | Hermes Kanban：PM 拆卡，assignee 派给角色 profile |
| **工具路由** | 这个角色用哪个 agent/CLI？ | 本文的路由表；工具可替换，卡片契约不变 |
| **模型路由** | 这个 prompt 用哪个模型？ | 不单独做；profile 级别绑定模型即可（Claude Code/Codex 自带） |

模型路由工具（RouteLLM、Not Diamond、OpenRouter）解决的是第三层，不能替我们回答「谁验收、证据是什么」。

---

## 2. 轮子调查（2026-11）

### 2.1 编排 / 控制面

| 轮子 | 是什么 | 判断 |
|---|---|---|
| **Hermes Kanban + Profiles** | 持久 SQLite 看板；profile 派工；依赖；`request_review` / `request_changes`；附件；cron | ✅ **采用**。已有 `kanban-codex-lane` 把「Hermes 拥有生命周期，Codex 只是实现通道」写成规则 |
| **Conductor** | Mac/云端并行跑 Claude Code、Codex，每个 agent 独立 worktree，可视化 dashboard；商业产品，团队协作 | ⛔ 不采用。与 Kanban 重叠，且没有我们的验收/门禁语义；会多一个 dashboard 状态源 |
| **Claude Squad** | 终端原生多 agent 管理器（Go，8.7k star，AGPL-3.0），worktree + tmux，包装任意 CLI | ⛔ 不采用。功能是「并行会话管理」，Kanban 已覆盖；AGPL 也不适合嵌进产品 |
| **Nimbalyst / Crystal** | 本地可视化 workspace + agent wiki，支持 Claude Code/Codex；个人免费 | 👀 观察。它的「agent 写 wiki」思路和 Obsidian 知识库重叠；等 Kanban 的文档沉淀不够再评估 |
| **Emdash / Orca / Agent Orchestrator** | 开源桌面/终端编排器，worktree 隔离、状态面板；Orca 覆盖 CLI 最广 | 👀 观察。解决的是并行可见性，不是角色契约 |
| **GitHub Agent HQ** | GitHub 的 agent 控制面：mission control、多厂商 agent（Anthropic/OpenAI/Google/Cognition/xAI）、agentic code review；走付费 Copilot 订阅 | 👀 观察。PR 中心、云端、绑定 Copilot；适合团队，不适合当前单人本地仓库 |
| **Cline Kanban** | CLI 无关的多 agent 看板，卡片=活任务，依赖连线 | ⛔ 不需要。无角色/验收语义 |
| **Vibe Kanban** | coding agents 看板 + workspace + diff review | ⛔ 已宣布 sunsetting |

**结论**：控制面是竞争最拥挤的一层，但我们已经有了最合适的；不要再装第二个。

### 2.2 实现 agent

| 工具 | 强项 | 用法 |
|---|---|---|
| **Claude Code**（本机 2.1.286） | 复杂多文件改造、长上下文、终端/MCP、结构化输出 | 前端/平台主实现；一次一张卡，独立 worktree |
| **Codex**（本机 0.159.3） | 有界补丁、批量修复、代码评审、便宜快 | 小任务实现；或作为 Claude Code 的交叉评审 |
| **OpenCode / Aider / Goose** | 开源、BYOK、终端 | 备选；Claude/Codex 不可用时再装，不预装 |
| **OpenHands** | 可自托管、平台化 | 不采用；对单人博客是过度基础设施 |

### 2.3 评审

| 轮子 | 是什么 | 判断 |
|---|---|---|
| **交叉 agent** | Claude Code ↔ Codex 互评，Hermes 跑门禁裁决 | ✅ **先用这个**；零新增成本，且天然满足「实现者 ≠ 验收者」 |
| **Greptile** | 全代码库上下文评审；免费 Starter（1 活跃开发者、50 credits/月、无限仓库），OSS 免费，Pro $1/credit | 👀 观察。评审积压或漏 bug 时再上 |
| **CodeRabbit / Qodo / Cursor BugBot** | PR 级 AI 评审 | 👀 备选；私有仓要付费，当前规模不值 |
| **Hermes 门禁** | `astro check`、build、A1–A13、Playwright、Lighthouse | ✅ 必跑；任何 agent 的自述都不算证据 |

### 2.4 设计 / 视觉

| 轮子 | 判断 |
|---|---|
| **DESIGN.md + tokens** | ✅ 现在就用；设计真源在仓库，不在工具里 |
| **Playwright `toHaveScreenshot`** | ✅ 现在就用；已有 Playwright，补基线即可 |
| **Figma MCP / Figma Design Agent** | 👀 只有 Figma 成为设计真源时才引入；目前设计在代码里，接入是负债 |
| **Chromatic / Lost Pixel** | 👀 只有上 Storybook 后才考虑；当前规模不需要 |

### 2.5 其他

- **写作**：Hermes + humanizer + 你终审；没有值得引入的轮子。
- **研究**：Hermes web/浏览器；Perplexity/Exa 可选，不改变流程。
- **图片**：`image_gen`（火山/Seedream）；与代码链路隔离。

---

## 3. 路由表（最终建议）

| 工作 | 主实现 | 备选 | 验收 | 证据 | 备注 |
|---|---|---|---|---|---|
| 需求拆卡 / 排期 / 决策记录 | Hermes（PM） | — | 你 | 卡片验收标准、decision-log | 标准必须可机器判断 |
| 前端 / 组件 / 设计系统 | Claude Code | Codex | Hermes + 门禁 | diff、截图、视觉回归、JS/CSS 指标 | 复杂多文件优先 Claude Code |
| 平台 / CI / 脚本 / 数据管线 | Claude Code | Codex | Hermes 重跑命令 | 命令输出、CI run、构建产物 | 小补丁用 Codex |
| 测试 / 浏览器回归 | Hermes（Playwright） | — | 独立评审 | 测试报告、截图、控制台日志 | 实现者不能自验 |
| 运维 / 发布 / 回滚 | Hermes + 脚本 | — | 你签字 | 部署 run、RTO 记录、回滚演练 | 高风险不交给全自动 CLI |
| 设计 / 排版 | Hermes + 你的审美 | Claude Code（CSS 实现） | 你 | DESIGN.md 对照、截图 | 「好不好看」是人判断 |
| 内容写作 / 润色 | Hermes + humanizer | — | 你 | 终稿、事实核对 | 最后一遍必须人读 |
| 研究 / 资料 | Hermes | — | — | 来源链接、摘录 | web/浏览器是强项 |
| 图片 | image_gen | — | 你 | 原图、尺寸、版权来源 | 与代码链路分开 |

---

## 4. 五条硬规则

1. **一张卡只有一个 Hermes owner**：它负责拆活、盯进度、验收、写 `kanban_complete`。Claude Code / Codex 只是它调起的子进程，不能直接改看板。
2. **实现者 ≠ 验收者**：Claude Code 写的代码，Hermes 必须自己看 diff、自己跑测试；Hermes 写的，交给 Codex/Claude Code 交叉评审。**agent 的自述不是证据**。
3. **外部 CLI 一律独立 worktree/branch**，Hermes 负责 cherry-pick、清理、最终合并。
4. **交接四件套**：diff + 命令输出 + 截图/指标 + 回滚点。换工具不换交接物。
5. **高风险不外包**：secrets、生产发布、支付、缓存规则，必须 Hermes 执行 + 你签字。

---

## 5. 工具替换测试

同一张卡，把实现工具从 Claude Code 换成 Codex，**卡片内容不应该需要改**。如果需要改，说明契约绑死在工具上了，先修契约。

---

## 6. 什么时候再评估新工具

| 触发条件 | 再看什么 |
|---|---|
| 同时并行 ≥3 张编码卡，Kanban 排队明显 | Conductor / Claude Squad（但先确认不是 review 瓶颈） |
| 评审积压 > 1 天，或漏过真实 bug | Greptile（免费 Starter 先试） |
| 需要云端/远程 agent，或多人协作 | GitHub Agent HQ / Conductor Cloud |
| Figma 成为设计真源 | Figma MCP / Design Agent |
| 多模型成本需要统一 | LiteLLM / OpenRouter（模型层，不是任务层） |

---

## 7. 与 M0 章程的关系

- 章程写**原则**：工具与角色解耦、实现者与验收者分离、证据优先、工具可替换。
- 本文写**工具名与版本**；工具变化只改本文 + decision-log，不改章程。
- 任何新工具进入路由表，必须回答：它替代哪一行、验收证据是什么、失败时谁接。
