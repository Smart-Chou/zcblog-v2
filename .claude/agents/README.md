# zcblog-v2 · subagent 团队（`.claude/agents/`）

Claude Code 启动时自动发现本目录。定义只写「这个角色怎么干」，判据一律委托给 `AGENTS.md`、`rules/`、`docs/DESIGN.md`；编排流程见 `.claude/skills/zcblog-orchestration/SKILL.md`。

| agent | 用在什么时候 | 模型 / 隔离 | 不能做什么 |
|---|---|---|---|
| `zcblog-card-builder` | 卡片规格已写好，需要改代码 | sonnet / `isolation: worktree` | push、切 main、改基线、扩范围 |
| `zcblog-card-reviewer` | worker 交付后、合入前 | sonnet / 只读 | 改代码、跑 build |
| `zcblog-gate-runner` | 需要跑门禁 / 测试并要原始输出 | sonnet / 只读 | 改文件、`|| true`、跳步骤 |

## 用法

```
用一个 zcblog-card-builder 执行 .claude/state/cards/<slug>.md。
完成后让 zcblog-card-reviewer 审 diff，再让 zcblog-gate-runner 按规格复跑。
```

## 维护

- 一个 agent 只做一个角色；不要把 builder、reviewer、gate-runner 合成一个「全能 agent」。
- `description` 是路由信号：写清「什么时候用」和「什么时候不用」，不要写宣传语。
- 改完跑 `claude plugin validate .claude/agents`，确认 frontmatter 能被解析。
- 新增/改名后同步本表与编排技能的角色表。
