# zcblog-v2 · AI Task Skills (`.claude/skills/`)

This directory contains skill packages triggered by tasks (`SKILL.md` + YAML frontmatter). **Claude Code only automatically discovers `.claude/skills/`**; `.agents/skills/` maintains symbolic links with the same names for other tools that read that path; both sides point to the same file and no duplicates are maintained.

**This is not a second spec**: The body only answers "what to read for this task, which red lines to follow, and which commands to run"; all acceptance criteria are delegated to the repository's `rules/`, `docs/`, and root `AGENTS.md`.

## Three-layer division of labor

1. `AGENTS.md` — General Principles: mandatory rules, required document lists, verification commands, and what to preserve during compression.
2. `rules/*.md` + `docs/*.md` — Hard Rules and Contract Body (authoritative; takes precedence in case of conflict).
3. `.claude/skills/*` — Task Entry: converges a "complete task" into ordered steps; `.claude/roles/` defines the Orca bot team executing these steps (roles, playbooks, gate quick-reference; `soul-sync.py` syncs them into each bot's `SOUL.md`).

## Skill List

| Skill | When to use |
|---|---|
| [zcblog-dev-workflow](zcblog-dev-workflow/SKILL.md) | Daily development: modify code → run gate → commit; cache cleaning and false red troubleshooting |
| [zcblog-new-feature](zcblog-new-feature/SKILL.md) | Add feature / page / component: decision deduplication → read DESIGN → define card granularity → gate → visual baseline → decision log |
| [zcblog-content-ops](zcblog-content-ops/SKILL.md) | Content operations: modify local articles in `src/content/article/`, frontmatter contract, normalization, A2b, data freshness |
| [zcblog-orchestration](zcblog-orchestration/SKILL.md) | Multi-agent card split: spec → dispatch → independent review → re-run gate → merge; resuming state after compression |

## Maintenance

- **Single source of truth**: `SKILL.md` is placed only in `.claude/skills/<name>/`; `.agents/skills/<name>` is a symbolic link to it. When adding new skills, create them in both places to ensure Claude Code can see them.
- **Naming**: Directory name = frontmatter `name`, unified with `zcblog-` prefix to avoid name collisions with other projects in multi-repo scenarios.
- **Language**: `name` / `description` use English (description is used for trigger matching), body text is Chinese.
- **Budget**: `SKILL.md` < 500 lines; details go into `references/` and are read via links as needed. Keep description within 1,536 characters.
- **Commands must exist**: Verify in the repository root before writing them in the body, e.g., `python3 -c "import json;print(list(json.load(open('package.json'))['scripts']))"`. For gates that have been run, write the actual test output (pass count, test case count) in the body instead of writing "should pass".
- **Paths must be resolvable**: Repository paths are relative to the repository root; external archive paths are marked "local only".
- **Classification in place**: `.claude/**` and `.agents/skills/**` are both categorized as **X** in `site.manifest.json`; new files in these two locations do not need to be added to the list. Do not place skills or state files in other uncategorized directories (O1 of `verify-overlay` only scans `git ls-files`; uncategorized is a red state, D-0144).
- **State files**: `.claude/state/` is the local live state and is gitignored; templates are in `zcblog-orchestration/references/state.md`.
- **Sync here when gates or scripts change**: Required documents in `AGENTS.md` point to this page, and readers will follow it; document drift is more expensive than having no documentation.
