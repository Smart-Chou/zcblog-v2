---
name: zcblog-orchestration
description: Multi-agent card orchestration for zcblog-v2 - split work into card-sized tasks, dispatch to Orca bots (team defined in .claude/roles/), enforce independent review and gate acceptance, integrate results, and keep state across context compaction. Use when a task spans more than one file or route, when parallel workers are wanted, or when resuming after a long or compacted session.
---

# zcblog-v2 Multi-Agent Card Splitting and Acceptance

This page answers four things only: **how to split, who to dispatch to, how to accept, and how to reconnect after compression**. Hard rules still follow `AGENTS.md`, `rules/`, `docs/DESIGN.md`; this page does not copy criteria.

Execution workers are always **Orca bot**; the team defines the source of truth in `.claude/roles/` (`team.json` + `specs/*.md` + `souls/*.md` + `playbook.md` + `gates.md` + `bin/`, tracked, `site.manifest.json` maps to X). The local runtime state is in `.claude/state/` (gitignored). Dispatch goes via `.claude/roles/bin/setup.py` / `.claude/roles/bin/start.py`; this page covers zcblog-specific card splitting/acceptance guidelines only.

## 0. When to use / not use

Use:

- A change touches multiple files, multiple routes, or requires parallel progress.
- There is a clear acceptance command ready; only execution remains.
- The session is long or just compressed, requiring reconnection of the current state.

Do not use:

- Minor fixes that can be done in one sentence (do it directly; do not create a team for a single card).
- Specs are not yet defined: first go through `zcblog-new-feature` to clarify the card, then dispatch work.
- Changes requiring visual baseline judgment: workers can only report differences; baselines must be regenerated on Linux and confirmed by the Manager (get owner needs-you approval before regeneration).

## 1. Roles

Team overview and "Owner Handover / Needs-You Card" agreement see `references/team-roster.md`; role details (editable scope / deliverables / completion evidence) see `.claude/roles/specs/<role>.md`, not copied here.

| Roles | Carrier | Responsibility |
|---|---|---|
| Main Thread | Session where the owner interacts directly | Owner entry: receives natural language requests, forwards to Manager bot, directly answers queries/minor changes; does not handle daily bot coordination. |
| Manager | Orca bot「Manager」（claude，`bot:Manager`） | Receives tasks, sets priorities, dispatches bots, collects `worker_done`, reviews conclusions, sends needs-you cards when owner approval is needed, merges, runs final gate, writes `CURRENT.md` and decision logs. |
| planner (Planning) | Orca bot（claude） | Checks decisions, reads contracts, splits cards, writes card specs, schedules (sole author of card specs, D-0261). |
| builder (Implementation) | Orca bot（codex，worktree new-child） | Implements one card, self-tests per acceptance commands, submits commit. |
| content-ops (Content) | Orca bot（claude） | Modifies local articles in `src/content/article/`, frontmatter contracts, normalizes, updates freshness. |
| reviewer (Review) | Orca bot (codex, builder worktree read-only) | Reads clean context diffs, provides conclusions against specs and hard rules. |
| gate-runner (Verification) | Orca bot (codex, builder worktree read-only) | Runs specified gates/tests, returns 'command → exit code → key output'. |

Dispatch commands and DAG construction methods see `.claude/roles/playbook.md`; only zcblog-specific rules recorded here.

Pipeline/coordination bots disable Look around; domain boundaries for patrol bots and automation see [`references/team-roster.md`](references/team-roster.md), no cross-domain checks.

## 2. Card Splitting

One card = **one route or one component family + one e2e spec**; source files ≤4, net additions ≤300 lines, touching only one subsystem (D-0149). If exceeded, split further:

1. **Build foundation cards first**: `tokens.json` / `base.css` / `components.css` / shell / shared tools.
2. **Leaf cards in parallel**: File sets for each card must be disjoint.
3. **Dispatch only independently verifiable cards at a time**: Cards whose acceptance commands cannot run must have tests or fixtures added first.

After splitting, check for duplicates: search keywords in `docs/governance/decision-log.md`. Execute previously approved items as-is; if overturning, write new D-xxxx.

## 3. Writing Specs

Card specs are written **only by the planner** (D-0261); Managers provide only goals, priorities, and constraints. If the planner is unavailable, dispatch a planner first; do not write on their behalf. Use [`references/card-spec.md`](references/card-spec.md). Must clearly specify:

- One-sentence goal and why now.
- **Allowed files/directories** (whitelist) and **off-limits** (blacklist).
- Basis: D-xxxx / `DESIGN` §x / `rules/x.md`.
- Acceptance commands must be **copied verbatim**; do not write 'run relevant tests'.
- Definition of Done and delivery format.
- Prohibitions: push, switch main, modify baselines, modify `site.manifest.json`, modify tokens, expand scope.

If there is ambiguity in the spec, stop and ask; do not let workers guess.

## 4. Dispatching Work (All Orca bots)

1. Have the planner split tasks into cards, writing `.claude/state/cards/<slug>.md` and scheduling plans.
2. Build DAG: `.claude/roles/bin/setup.py --goal "..."` (read `team.json` to build run + 5 tasks, topological order based on deps, `{{GOAL}}` auto-renders into spec).
3. Dispatch ready workers: `.claude/roles/bin/start.py <role>` (builder / content-ops; reviewer / gate-runner with `--card <slug>` parsed as builder's `branch:card/<slug>`).
   - **Content task shortcut**: When modifying only articles/frontmatter, no full DAG is needed; directly `"$ORCA_CLI_COMMAND" orchestration send --to bot:content-ops --type handoff --chat new --subject "<subject>" --body-file <file>`.
4. One worker per card; disjoint independent cards can start in parallel, then **end turn**, waiting for Orca to wake you.
5. After collecting `worker_done`, verify whitelist, submit to reviewer, re-run gates, then merge.

- Merging uses `git cherry-pick <sha>` (same repo object store) or `git show <sha> | git apply`.
- Switching `--agent` backends does not change acceptance criteria.
- Managers should not read back the worker's full logs; let it return summaries only per `references/handoff.md`.
- reviewer / gate-runner runs read-only on the builder's worktree (`/home/marxchou/orca/workspaces/zcblog-v2/<slug>`), does not create new worktrees; provide paths in dispatch messages.
- Dispatch and Reply: worker's ask/handoff/worker_done return to the dispatch session (Manager); other bots require the Manager to use `--to bot:Manager --type question|handoff`.

### Owner approval (needs-you card)

**Only the Manager can issue needs-you cards.** Other bots must not set item to `needs-you`; when owner decision or authorization is required, use `orca orchestration send --to bot:Manager --type question|handoff` to hand off to the Manager, keeping own item at `in-progress` or `waiting` (`--note` states waiting for Manager reply).

For actions requiring owner decision or authorization, **issue a needs-you card first and end the turn awaiting a response**; do not act first and report later. Minimum scope: merge to main, merge PRs from `dev` → `main`, `git push` (including pushing `origin/dev`), dispatch deploy, modify visual baseline, modify `tokens*` / `site.manifest.json` / `.github/workflows/**`, write new decisions D-xxxx, spec ambiguity / scope changes, other irreversible or external-facing actions.

```bash
"$ORCA_CLI_COMMAND" bot item add --title '<what the Manager must do, one sentence>' --done-means '<definition of done>'
"$ORCA_CLI_COMMAND" bot item set <n> --status needs-you --comment-file <context-file> \
  --ask '<one-sentence question, <=140 characters, ending with ?>' --option 'Approve' --option 'Reject' --recommended 1
```

Card title / `--ask` clearly state "what the Manager needs to do"; `--comment-file` contains background and evidence (acceptance command → exit code, commit SHA); reuse existing items rather than creating new ones. The Orca Bot Inbox plugin triggers desktop notifications with buttons; after the owner selects an answer, the response returns as item mail to the Manager, and the item moves back to in-progress. Standard reports and worker questions answerable per rules do not trigger popups.

**Reviewer pause**: When a reviewer encounters sensitive changes within the whitelist (`.github/**`, release chain, container/deployment entry points, new outbound requests/telemetry/uploads, new dependencies, binaries/blobs, credential literals, `tokens*` / `site.manifest.json` / visual baseline), they pause review and return `STOPPED — sensitive change awaiting owner authorization` (checklist and actions see `.claude/roles/specs/reviewer.md`). You verify hit items and decide whether to issue a needs-you card per this section; only resume review for the reviewer after owner approval. Files outside the whitelist remain out-of-scope and are directly `CHANGES_REQUESTED`.

## 5. Acceptance (sequence cannot be skipped)

1. **reviewer**: Clean context diff review. It only checks specs, diffs, and rules, ignoring the builder's self-description; verifies gate-runner results and exceptions where gates do not judge. Stops review if sensitive changes hit the stop-review list, handing off to you (see §4 owner approval).
2. **gate-runner**: Run commands per card spec, returning exit codes, key outputs, and differences from builder self-tests.
3. **Manager re-run**: After merge, re-run `pnpm gates:all`, `pnpm lint`, `pnpm type-check` on the integration tree, plus targeted e2e specified by the card. **Worker PASS does not count; only exit 0 here is accepted.**

**No merge if Gate reply not received**: Do not cherry-pick if reviewer/gate-runner conclusions haven't returned; if Manager must run on behalf, record reason and result in `CURRENT.md`, and fully re-run corresponding gates on the integration tree (D-0261).

Gate selection quick reference maintains one source of truth: `.claude/roles/gates.md` (select commands by change type; criteria per `rules/ci-gates.md` and `rules/project-rules.md` §7).

## 6. Merge

1. Confirm worker commits contain only files within the spec whitelist.
2. **Merge/push only after owner approval**: Issue needs-you card first, wait for owner response, then proceed upon approval.
3. `git cherry-pick <sha>` to main workspace's `dev` branch; resolve conflicts manually with worker or Manager on conflict, no force. Push `origin/dev` after `dev`, open `dev` → `main` PR; `main` accepts only PR merges (D-0275). `reviewed sha` = head SHA of `origin/dev` when reviewer and gate-runner pass (i.e., PR head at that time for `dev` → `main` PR); merge uses `gh pr merge <n> --merge --match-head-commit <reviewed sha>` (merge commit, no squash).
4. Re-run acceptance on integration tree (`dev`); update phase of `CURRENT.md` only after passing. After PR merges into `main`, align `dev` using `git fetch origin && git merge --ff-only origin/main && git push origin dev` (merge commit, no squash). If new commits pushed to `origin/dev` after opening PR (PR head changed), old review conclusions are void; must re-run reviewer + gate-runner on new head before merging, do not reuse old `reviewed sha`.
5. Visual baseline: Worker only reports which images changed; intentionality confirmed by Manager image-by-image (re-generate only after owner needs-you approval), re-generation only on Linux (`pnpm visual:build:pages` / `visual:build:states`), then re-verify on same image.
6. New decisions to be recorded appended to `docs/governance/decision-log.md` (append-only, numbers from command output).
7. Clean worktree after merge: `.claude/roles/bin/sweep-worktrees.sh` check dry-run first; confirm then `--apply --delete-branches`. Judgment uses patch-equivalence from `git cherry`; keep dirty or unmerged; `--delete-branches` deletes only `card/*` local branches, lists candidates but always keeps non-`card/*` branches; workspace cleanup bot performs same actions per D-0260 / D-0271.

## 7. Compression for survival

- `.claude/state/CURRENT.md` is the **sole entry point for live state**; read it at session start, after compression, and before each phase switch.
- Template see [`references/state.md`](references/state.md). Only write expiring live state: current cards, modified/pending files, run commands and results, failure text, pending issues, next steps.
- Do not include full logs, entire diffs, or repetitive exploration; keep ≤40 lines.
- Write key conclusions in `docs/governance/decision-log.md`; `CURRENT.md` only indicates "where we are now".
- For long tasks, prioritize handing exploration/test-running to bots; Manager only receives summaries to avoid context explosion from tool outputs.
- What to retain during compression constrained jointly by `# Compact instructions` and `.claude/hooks/pre-compact.sh` of `AGENTS.md`; do not rely on memory.

## 8. Failure handling

Check `rules/pitfalls.md` first, then treat as a new issue if unresolved.

- `unclassified=N`: Add rules and append `changeLog` (with D-xxxx) in `site.manifest.json`; do not add `|| true`.
- Visual diff: Determine intentionality first; if uncertain, re-run on same platform; forbidden to 'update baseline to make it green'.
- Cache false positives: retry after `pnpm dev:clean` / clearing `node_modules/.vite`; only count as true red if still failing.
- Worker out-of-scope: Do not merge; revert and re-issue card, adding out-of-scope files to spec blacklist.
- Worker stuck beyond agreed time: Terminate, Manager takes over or switches backend; do not wait infinitely.

## 9. Team maintenance

- If the same class of problem appears a second time, solidify it into a card template placed in `references/`, and add a line to this page.
- Keep `SKILL.md` <500 lines; details in `references/` or `.claude/roles/`, read on demand.
- Add/remove roles modify `.claude/roles/team.json` + `specs/<role>.md`, then sync `references/team-roster.md` role table; modify bot `SOUL.md` only change `.claude/roles/souls/<bot>.md`, then `python3 .claude/roles/bin/soul-sync.py --apply` (`--check` check drift).
- When this page conflicts with `AGENTS.md`, `AGENTS.md` prevails; fix drift by modifying this page first.

## 10. Operations / Cleanup open suggestions

**Fixed templates** (details see [`references/suggestions-cleanup.md`](references/suggestions-cleanup.md)):

1. Run `.claude/roles/bin/reconcile-tasks.py --json` first, read only to get `open_suggestions`.
2. Only close entries where `stale_evidence` is non-empty: First `node .claude/roles/bin/dismiss-stale-suggestions.mjs` (default dry-run), confirm then `--apply`; do not close without expiring evidence, list them for owner.
3. `--id <id>` used only for explicitly specified exceptions by owner; if `active_evidence` non-empty, considered still valid, do not close.

**Stop-loss rules**: Ops/management requests first find existing entry points (`.claude/roles/bin/` → `references/` → Orca CLI / RuntimeClient), try max two candidate routes; stop if 2 consecutive tool calls show no state change, report verified facts, candidate plans, and blockers. Orca side has no 'no progress / round limit' switch; close such conversations with `ultracode`, `effort` use `medium` / `low` (`ultracode` reserved for code dev blocks), hard-code judgment first before acting. Do not modify `/opt/stably-orca`, do not perform GUI coordinate clicks.

## References

- [`references/team-roster.md`](references/team-roster.md) — Team roster: Role panorama, contact agreements, escalation lines, persistent carriers
- [`references/card-spec.md`](references/card-spec.md) — Card spec template
- [`references/handoff.md`](references/handoff.md) — Worker delivery format
- [`references/state.md`](references/state.md) — `CURRENT.md` template and update timing
- [`references/suggestions-cleanup.md`](references/suggestions-cleanup.md) — open suggests cleaning up templates, `stale_evidence` consensus, and stop-loss rules
- [`references/comment-cleanup.md`](references/comment-cleanup.md) — Comment and internal note scan scope, grading, retention items, and card conversion methods
- `.claude/roles/team.json` + `.claude/roles/specs/*.md` + `.claude/roles/playbook.md` + `.claude/roles/gates.md` — Team-defined source of truth (tracked)
