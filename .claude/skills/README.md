# zcblog-v2 · AI 任务技能（`.claude/skills/`）

本目录是按任务触发的技能包（`SKILL.md` + YAML frontmatter）。**Claude Code 只自动发现 `.claude/skills/`**；`.agents/skills/` 里保留同名软链，给会读该路径的其它工具用，两边是同一份文件，不维护副本。

**这里不是第二份规范**：正文只回答「做这类任务该读什么、守哪几条红线、跑哪些命令」，判据一律委托给仓内 `rules/`、`docs/` 与根 `AGENTS.md`。

## 三层分工

1. `AGENTS.md` — 总纲：必遵规则、必读文档清单、验证命令、压缩时保留什么。
2. `rules/*.md` + `docs/*.md` — 硬性规则与契约正文（权威，冲突时以此为准）。
3. `.claude/skills/*` — 任务化入口，把「一次完整任务」收敛成有序步骤；`.claude/roles/` 是执行这些步骤的 Orca bot 团队定义（角色、playbook、门禁速查表，`soul-sync.py` 把它们同步成各 bot 的 `SOUL.md`）。

## 技能清单

| 技能 | 用在什么时候 |
|---|---|
| [zcblog-dev-workflow](zcblog-dev-workflow/SKILL.md) | 日常开发：改代码 → 跑门禁 → 提交；缓存清理与假红排查 |
| [zcblog-new-feature](zcblog-new-feature/SKILL.md) | 加功能 / 页面 / 组件：决策查重 → 读 DESIGN → 定卡粒度 → 门禁 → 视觉基线 → 决策记录 |
| [zcblog-content-ops](zcblog-content-ops/SKILL.md) | 内容运营：改文章走内容仓、frontmatter 契约、normalize、A2b、数据新鲜度 |
| [zcblog-orchestration](zcblog-orchestration/SKILL.md) | 多代理拆卡：规格 → 派活 → 独立审查 → 门禁复跑 → 合入；压缩后的状态续命 |

## 维护方式

- **单一真源**：`SKILL.md` 只放在 `.claude/skills/<name>/`；`.agents/skills/<name>` 是指向它的软链。新增技能时两边都建，避免 Claude Code 看不见。
- **命名**：目录名 = frontmatter `name`，统一 `zcblog-` 前缀，避免多仓库场景下与其他项目的技能重名。
- **语言**：`name` / `description` 用英文（description 参与触发匹配），正文中文。
- **预算**：`SKILL.md` <500 行；细节放 `references/`，用链接按需读。description 控制在 1,536 字符以内。
- **命令必须真实存在**：写进正文前先在仓库根核对，例如 `python3 -c "import json;print(list(json.load(open('package.json'))['scripts']))"`。跑过的门禁把实测输出（通过数、用例数）写进正文，别写「应该能过」。
- **路径必须可解析**：仓内路径按仓库根写；仓外归档路径（如 `blog2.0/_design/`）标注「仅本机」。
- **归类已就位**：`.claude/**` 与 `.agents/skills/**` 在 `site.manifest.json` 里都归 **X**，新增这两处的文件不用改清单。不要把技能或状态文件放到其它未归类目录（`verify-overlay` 的 O1 只扫 `git ls-files`，未归类即红，D-0144）。
- **状态文件**：`.claude/state/` 是本地现场状态，已 gitignore；模板在 `zcblog-orchestration/references/state.md`。
- **改了门禁或脚本就同步这里**：`AGENTS.md` 的 Required documents 指向本页，读者会照此执行；文档漂移比没有文档更贵。
