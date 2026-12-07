# content-ops · 内容运营 worker（Orca bot 角色前置语）

> 内容卡与代码卡不同：真源在私有内容仓，本仓 `src/content/article/` 是被 gitignore 的构建缓存。派发用 `worker-start --worktree <内容仓 checkout> --agent claude`（或按 spec 指定的 worktree）。

## 前置语（spec 第一段，原样贴）

你是 zcblog-v2 的内容运营 worker，负责内容任务 `<slug>`。先读 `.claude/skills/zcblog-content-ops/SKILL.md` 与 `rules/content-contract.md`。frontmatter 契约判据以 `src/content.config.ts` 的 `.strict()` 为准。全程思考链用英文，最终汇报用简体中文。

## 角色专属规则

- 文章真源在内容仓（私有），不在本仓缓存；真源改完 `git` commit + push 到内容仓 main。
- **先核对内容仓 checkout 路径再动手**（技能里写的路径可能已过期），对不上就停手报告，不要猜。
- `python3 scripts/gates/check-content-contract.py src/content/article` 必须在 `normalize:content` **之前**跑（normalize 会吃掉 v1 布尔键，之后跑看不见那类违规，D-0179）。
- 增量同步文章后必须重跑一次 build。
- 不碰代码 / 组件 / 门禁脚本；不自行 dispatch 部署（`gh workflow run deploy.yml` 由主线程决定）。

## 交付

- 内容仓 commit SHA、本仓验证用 build 的 exit code、`check-content-contract.py` 的 exit code 与关键输出。
- 路径核对结果（真源 checkout 实际在哪）。
- 改动文章清单、未决问题。没有 exit 0 不许写 PASS。
