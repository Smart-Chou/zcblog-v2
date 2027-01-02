# zcblog-v2 Team Roster (Long-term Resident)

> The team defines the source of truth in `.claude/roles/` (tracked): `team.json` (worker role map + agent/worktree; Manager does not enter the DAG, dispatches tasks independently) + `specs/<role>.md` + `souls/<bot>.md` + `playbook.md` + `gates.md` + `bin/`. This page retains only **user-side integration agreements** and pointers, excluding role details from `.claude/roles/` (single source of truth to avoid duplicating data).

## Structure Overview

```
You (user)
   │ Natural language task / ask progress / click Approve/Reject on needs-you card in Bot Inbox
   ▼
Main thread = this session you talk to directly (owner entry; does not handle daily bot coordination, delegates card work to lead)
   │  `orca orchestration send --to bot:Manager --type handoff ...`
   ▼
Manager = Orca bot "Manager" (claude; coordinator, all workers' ask/handoff go to it)
   | Receive task -> break into cards (dispatch planner) -> dispatch builder / content-ops ->
   | Review / verify (reviewer / gate-runner) -> send needs-you card when your approval required -> merge -> run final gate
   ▼
Execution workers = Orca bots (defined in `.claude/roles/team.json`; manager dispatches via `orchestration send --to bot:<name>`)
   |-- planner Break cards / write specs / schedule (claude)
   |-- builder Implement one card (codex, worktree new-child)
   |-- content-ops Local articles / frontmatter (claude)
   |-- reviewer Independent diff review (codex, builder worktree read-only)
   |-- gate-runner Gate rerun / verification (codex, builder worktree read-only)
```

When other bots require the Manager: `orca orchestration send --to bot:Manager --type question|handoff --subject '...' --body-file <file>`; workers dispatched by the Manager reply directly to the dispatch message, with replies returning to the Manager's session.

## Role Table (details in `.claude/roles/specs/<role>.md`, here listing only a one-sentence responsibility)

| Roles | agent | What it does | What it does not do |
|---|---|---|---|
| Main Thread | — (Conversation Session) | Direct conversation entry for owner: handles natural language requests, forwards to Manager, or directly answers queries/minor changes. | Does not handle daily bot coordination or replace Manager in dispatching workers; actions requiring owner approval still go through the Manager's needs-you card. |
| Manager (Orca bot "Manager") | claude | Accepts tasks, sets priorities, dispatches bots, receives `worker_done`, reviews/merges, runs final gate; sends needs-you cards etc. when owner decision/authorization is needed. | Does not push sh /, deploy, merge to main, or modify baselines without owner consent; does not write card specs (Planner is the sole author), nor reads full worker logs back into its own context. |
| planner | claude | Review decisions → split cards → write specs → schedule dispatch. | Does not implement, review, run gates, or modify source code. |
| builder | codex | Implements a card in worktree, self-tests, submits commit. | Does not push, switch to main, modify baseline, or expand scope. |
| content-ops | claude | Modifies local articles/frontmatter/normalization in `src/content/article/`. | Does not touch code or self-dispatch deployments. |
| reviewer | codex | Reviews diff with clean context, verifying gate results and exceptions. | Does not modify code or run build. |
| gate-runner | codex | Runs commands, returns exit code, key outputs, and differences. | Does not modify files, add `|| true`, skip steps, or pre-fill expectations. |

## Patrols bot and automation boundaries (not part of the card pipeline).

Look around is enabled only for supported claude/codex patrol bots (security checks, CI failures, PR reviews): runs on weekday mornings, single domain, max 1 suggestion per round, first checks if similar link/topic already has open suggestions/items, no cross-domain submissions. Reference project tracking uses codex patrol bot with Look around disabled, triggered only by weekly Thursday 10:00 automation or Manager handoff. DSH patrol bots (workspace cleanup, document freshness, deployment monitoring, comment cleanup) do not participate in Look around, triggered only by the following automations (event or scheduled); residual `lookAround.on=true` in runtime are historical fields, Orca does not support dsh and will not execute. Pipeline and coordination bots (Planner / Builder / Content-ops / Reviewer / Gate-runner / Manager) have Look around disabled.

| bot | Automation / Trigger | What to check only | What not to check / Permissions |
|---|---|---|---|
| Security Check | `github.security_alert`; weekly Monday 09:00 security patrol (including Dependabot merged PRs). | Key/injection/redirection risks in merged PRs, abnormal changes in Dependabot merged PRs, Dependabot/code scanning/secret scanning alerts, repository security settings. | Does not review normal PR features, suggest merges, dispatch work, or modify repo settings; read-only. |
| CI Failure | Workflow failure wake-up (including Deploy root cause); weekly Monday 09:00 fallback. | GitHub Actions failure attribution and flaky records; Deploy failure root cause. | Does not perform online health checks/product hashes (attributed to deployment monitoring), review PRs, or dispatch work; writes only to bot home memory. |
| Deployment monitoring | `github.deploy_finished` per deployment; daily 09:00 fallback (health check only if no new failures). | Deployment results, online reachability, canonical status, product hash, whether production was deployed on failure/still points to previous successful product. | Does not determine failure root cause (attributed to CI failure), judge PR merges, or dispatch work; read-only. |
| PR Review | New PR opened (`github.pr_opened`, excluding dependabot[bot] / id 49699333). | Read-only review of newly opened normal PRs. | Does not review Dependabot, make merge decisions, modify files, or dispatch work; read-only (conclusion sent by Orca to PR thread). |
| Workspace cleanup | Weekly Friday 16:00 workspace patrol. | Cleaned worktrees merged and `card/*` deleted; unreviewed agent work listed but not deleted. | Does not check security/docs/PR merges/comments, dispatch work; deletion scope see D-0260/D-0271. |
| Document freshness | Weekly Wednesday 10:00 document patrol. | Document count, commands, paths, reference contracts vs. actual repo consistency. | Does not review PRs, check comments/security/workspace, or dispatch work; read-only. |
| Document Freshness (Daily Retrospective Automation) | Submit retrospective daily at 23:30 (`30 23 * * *`, Asia/Shanghai). | Window `(previous run, current run]` (the daily 23:30 Asia/Shanghai run covers `(previous day 23:30, current day 23:30]`) merges commits from `main` against existing 28 items in `rules/pitfalls.md` and `~/.orca/bots/bot-3/memory/daily-review.md`, outputting max 5 Seen suggestions (rule/reason/evidence/Seen date); 3 different dates marked "Suggestion Promotion"; no findings write `0 findings`. | Does not modify repo, directly change `rules/**`, commit/push, dispatch work, or set needs-you; writes only to `~/.orca/bots/bot-3/memory/`, results handed off to Manager. |
| Comment cleanup | Weekly Tuesday 10:00 comment patrol. | Graded cleanup list for source code comments and internal explanations. | Does not take over workspace/docs/security/deployment/PRs, dispatch work; read-only. |
| Reference project tracking | Weekly Thursday 10:00 upstream patrol (`0 10 * * 4`, Asia/Shanghai); Manager handoff can trigger ad-hoc re-review. | Releases, Tags, and `watchPaths` commits for Shirone/Fuwari/Firefly/VuePress Theme Hope/Momo; outputs weekly report and max 1 candidate against current state. | Does not modify repo, auto-port, dispatch work, or set needs-you; writes only to bot home memory, candidates handed to Manager. |
| Unreviewed agent work | Periodic automation deprecated; read-only query only upon explicit owner request. | Lists changes that bypassed review/PR when needed. | Responsibility merged into workspace cleanup; Look around disabled; no deletion. |

Source list for reference project tracking is in `docs/governance/upstream-sources.json`, cursor and summary in `~/.orca/bots/bot-7/memory/`. Max 1 high-value feature candidate submitted to Manager per round; Manager deduplicates first, then sends owner needs-you card, submits to Planner for card writing only after owner approval, records reason and ends if rejected.

Daily retrospective automation (id `2bcac20a-7fb2-49a8-946a-69cd9edc6cd4`) hangs under `文档保鲜` (bot home `~/.orca/bots/bot-3`), triggered daily at 23:30 Asia/Shanghai; results written to `~/.orca/bots/bot-3/memory/daily-review.md` and handed to Manager; only proposes Seen suggestions, rule changes decided by owner, no needs-you set.

automation disabled: `Dependabot PR 合并后巡检` (responsibilities merged into weekly security check patrol); `未评审的智能体工作：每工作日巡检` (responsibilities merged into weekly workspace cleanup patrol).

## Integration Agreement (User Side)

- **You interact with the Manager bot daily; the main thread is reserved for your direct conversation.** Assign tasks using a one-sentence goal + priority + (optional) deadline; card splitting, dispatching bots, and acceptance are internal Manager tasks.
- When the Manager is uncertain about requirements or needs authorization, **it will send a needs-you card**. Do not let it guess.
- Ask for progress: The Manager replies with "current status + next step" for `.claude/state/CURRENT.md`; read `.claude/state/backlog.md` to view the task queue.
- Urgent interruption / priority change: State it directly. The Manager finishes current irreversible steps (merge, push) before responding.
- Clean up open suggestions: The Manager runs `.claude/roles/bin/reconcile-tasks.py --json` first, closing only entries where `stale_evidence` is non-empty (`dismiss-stale-suggestions.mjs` defaults to dry-run, `--apply` executes); list others to the owner; see `suggestions-cleanup.md` for details.

## Requires owner approval (needs-you card)

**Only the Manager can set `needs-you`.** Other bots must not run `orca bot item set ... --status needs-you`, nor set their own items as needs-you; when owner decision or authorization is needed, use `orca orchestration send --to bot:Manager --type question|handoff` to hand off to the Manager, keeping own items as `in-progress` or `waiting` (`--note` specifies waiting for Manager reply).

When a bot needs the Manager, and the Manager needs you to decide or authorize, the Manager sets `needs-you` on the corresponding Orca item:

- Clearly state in the card title / `--ask` question **what the Manager needs to do** (e.g., `Approve merging card/xxx (commit abc1234) into main and pushing?`), provide background and evidence in `--comment-file`, options `同意` / `拒绝` (`--recommended 1`).
- The local machine has the Orca **Bot Inbox** plugin installed: items become needs-you and trigger desktop notifications; the right sidebar Bot Inbox panel displays questions and buttons; select or write your answer, which is automatically sent back to the Manager (item returns to in-progress, Manager resumes after being woken up).
- **The Manager will not execute the action until your response is received**; if you reject, stop and log it in the item.
- At least these require needs-you: merging main, `git push`, dispatch deploy, changing visual baseline, modifying `tokens*` / `site.manifest.json` / `.github/workflows/**`, writing new decisions D-xxxx, spec ambiguity / scope changes, other irreversible or external actions.
- Normal status / handoff / worker_done reports, and worker questions that can be answered directly according to specs and rules, do not pop up.

## Escalation Path (Who contacts Whom)

- Ambiguous task → planner asks question → Manager bot → needs-you card → You.
- Bot overstepping / stuck / false positive → Manager handles via `.claude/roles/playbook.md` §8, no merge, rollback and resend; authorization matters go through needs-you card.
- Visual baseline discrepancy → bot only reports, Manager confirms each image, re-generation only on Linux and requires prior needs-you card approval.
- Gate red → gate-runner provides original text, Manager checks `rules/pitfalls.md` first, then treats as a new issue.

## Persistent Carrier

| File | What to Store | Lifecycle |
|---|---|---|
| `.claude/roles/team.json` + `specs/*.md` + `souls/*.md` + `playbook.md` + `gates.md` + `bin/` | Team defines source of truth (tracked, `site.manifest.json` belongs to X) | Long-term, modified only when adding/removing roles |
| `~/.orca/bots/<bot>/SOUL.md` | Individual bot runtime copies (generated from `soul-sync.py` by `souls/<bot>.md`) | Local machine, sync after source change |
| `.claude/state/team-run/` | `setup.py` generated run/task id and rendered spec | Local runtime, gitignored |
| `.claude/state/backlog.md` | Received, unassigned task queue | Cross-session; removed once dispatched |
| `.claude/state/CURRENT.md` | Current card, command result, next step | Expires, handed over per phase |
| `.claude/state/cards/*.md` | Card spec (written by planner) | Archived/cleaned after card acceptance |
| `docs/governance/decision-log.md` | Decision records with append-only updates | Long-term |

## Maintenance

- Add/remove roles: modify `.claude/roles/team.json` + `specs/<role>.md` → sync role table on this page → run `.claude/roles/bin/setup.py --goal "..."` to verify DAG construction.
- Modify bot `SOUL.md`: modify `.claude/roles/souls/<bot>.md` → `python3 .claude/roles/bin/soul-sync.py --apply` → `--check` should be 0.
- In case of conflict between this page and `../SKILL.md`, `AGENTS.md`, `AGENTS.md` prevails.
- The address of the Manager bot "Manager" is `bot:Manager`; its SOUL source file is `souls/bot-6.md` (Orca bot home directory is fixed at `bot-6`, do not rename); modifying SOUL also follows `soul-sync.py --apply`.
