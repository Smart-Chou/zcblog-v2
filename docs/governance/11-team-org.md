# 11 · Project staffing and role contracts (draft v0.1)

> Status: draft, not yet chartered. Before landing, log an entry in `decision-log.md` (suggest D-0099).
> Scope: all iterations after blog2.0, including new sections such as "robots".
> Relationship: does not replace the seven gates; **gates are "how far it's done"; staffing is "who does it"**. D-0001's "single-person role separation" is upgraded to "context separation + permission separation + handoff artifacts".

---

## 0. One-sentence conclusion

**No new wheels.** Use the installed **Hermes Profiles + Kanban** as the runtime, copy **MetaGPT's SOP deliverable chain** as the template; other candidates are either dead, vendor-locked, or only solve visibility for "running many agents at once", not roles and acceptance.

---

## 1. Gap: current roles are "hats", not "members"

README §1 already lists 7 hats (PO / PM / UX-IA / Content Architect / Tech Lead / QA / SRE); the rule is "wear one at a time, one hat produces one document". The rule is right, but it has three structural gaps:

1. **No input isolation**: the same person writes the implementation, then reviews their own diff for acceptance — the review inevitably follows their own line of thinking.
2. **No handoff artifacts**: roles rely on "I remember"; switching to a new session breaks the chain.
3. **No permission boundaries**: any role can modify any file; "directory ownership" is only a verbal agreement.

Formalization means adding these three: **addressable executors (profile) + acceptance-ready deliverables (artifact) + non-crossable directories (ownership)**.

---

## 2. Roster

6 standing positions + 1 human sponsor (design made independent on 2026-11-02). Names in parentheses are Hermes profile names.

| Role | One-line responsibility | Directory ownership | Primary deliverables | Veto power |
|---|---|---|---|---|
| **PO / Sponsor** (human, Zhou Cong) | Decide whether to do it, whether it's worth it; veto what not to do | — | Business goals in charter | Scope & veto: one sentence can stop effort |
| **Project Manager** (`blog-pm`) | Turn requirements into verifiable tasks; scheduling, change control, maintain decision log | `docs/` (`decision-log.md`, requirements, gate plan, retrospective) | Requirement cards, decision entries, gate plan, retrospective | No acceptance criteria → no card split; scope change not baselined → no scheduling |
| **Frontend** (`blog-fe`) | Pages, components, styles, interactions, a11y, frontend performance | `src/components/`、`src/layouts/`、`src/styles/`、`src/pages/` | Buildable pages + screenshots + metrics | Design unimplementable / breaks budget → reject proposal |
| **Platform (Backend)** (`blog-platform`) | Content model, build pipeline, CI, RSS, comments, paid Worker, image pipeline | `src/content/config.ts`、`scripts/`、`.github/workflows/`、`workers/` | schema, pipeline, interface, normalize script | Data contract changes without review → merge rejected |
| **test / quality** (`blog-qa`) | Gate, A/B comparison, Lighthouse, regression; **read-only source code** | `scripts/gates/`、`docs/_reviews/` | `PASS` / `REQUEST_CHANGES` / `ABORT` + reproduction steps | Sole sign-off authority: no release without QA PASS |
| **Ops (`blog-ops`)** | Deploy, cache rules and purge, DNS/certs, secrets, rollback drill | `deploy.yml`, CF config, GitHub secrets | Release records, rollback plan, RTO records | Rollback not drilled → release not approved |
| **Design (`blog-design`)** | M3E token, DESIGN.md, component spec, visual regression baseline | `DESIGN.md`, token files, component spec | Token table, component spec, visual baseline | Design tokens not persisted → implementation not accepted |

Mapping with README legacy roles: UX/IA split out as Design (`blog-design`); Content Architect and Tech Lead merged into Platform; SRE is Ops. **Initial 6 roles capped** — more people in the same static site inevitably means someone idle.

---

## 3. Wheel research (2026-11-02)

| Wheel | What it is | Fit assessment | Conclusion |
|---|---|---|---|
| **MetaGPT** | "Code = SOP(Team)": PM / Architect / Project Manager / Engineer — one requirement produces PRD, design, API, code, docs | Generative, one-off; no long-term repo maintenance; Python 3.9–3.11; main branch last commit 2026-01 | **Only copy SOP and artifact chain, do not adopt** |
| **ChatDev** | 1.0 is a virtual software company (CEO/CTO/developer/tester); 2.0 (DevAll, 2026-01) becomes a zero-code multi-agent platform | 1.0 demo-heavy, thin artifacts; 2.0 is a separate platform, misaligned with learning 'engineering project preparation' goal | Not used |
| **Claude Code Agent Teams** | Multiple Claude instances share task board, exchange messages, manage lifecycle (2026) | Bind to Claude Code runtime; separate from Hermes environment hosting the blog | Refer to "shared task table + direct messaging", do not migrate |
| **Cline Kanban** | CLI-agnostic multi-agent kanban; card = active task, supports dependencies | Only solves visibility for "running many agents simultaneously"; no role or acceptance semantics | Not required |
| **Vibe Kanban** | Coding agent kanban + workspace + diff review, supports 10+ CLI | Officially announced **sunsetting** | Excluded |
| **Hermes Kanban + Profiles** | Persistent SQLite kanban; profile = named agent; dispatcher; dependencies; `request_review` / `request_changes`; artifacts | Installed (`default` board currently empty); same environment as blog; official tutorial includes "role pipeline with retry" | ✅ **Adopted** |

**Conclusion**: We do not need new software; we need to **constrain existing capabilities by role**. The real cost lies in contracts and evidence, not tools.

---

## 4. Runtime carrier

### 4.1 Profiles (Members)

```bash
hermes profile create blog-pm       --clone --description "博客项目经理：拆需求、写验收标准、维护 decision-log 与门禁计划。"
hermes profile create blog-fe --clone --description "Frontend: Astro components/layout/styles/interaction, a11y, frontend perf budget."
hermes profile create blog-platform --clone --description "Platform/Backend: content schema, build & gate scripts, CI, RSS, Waline, paid Worker."
hermes profile create blog-qa --clone --description "Quality: run gates, A/B diff, Lighthouse, regression; read-only source, output PASS/REQUEST_CHANGES/ABORT."
hermes profile create blog-ops --clone --description "Ops: GitHub Pages deploy, Cloudflare cache & purge, DNS/certs, secrets, rollback drills."
hermes profile create blog-design --clone --description "Design System: M3E tokens, DESIGN.md, component specs, visual regression baseline."
```

- `--clone` will include the current profile's `config.yaml`, `.env`, and skills, eliminating redundant key configuration; **memory and sessions are not shared** (this is the desired input isolation).
- Each profile can specify a model independently: PM/QA uses strong reasoning, frontend/platform uses execution models, optimized by cost.
- **Created on 2026-11-02**: The above 6 profiles have been created and archived to the "Blog Design" partition of Desktop Bot Mode: `ui_meta.hermes-bots.sectionId=sec-mvy1cn9w-vgfz1` and `sectionName=博客设计` in `profile.yaml`.

### 4.2 Kanban (Workspace)

```bash
hermes kanban boards create blog2 \
  --name "blog2.0" \
  --default-workdir /Users/chowcong/Documents/WebSiteCode/zcblog-v2
```

- Slugs cannot contain dots, so the board identifier is `blog2` and the display name is `blog2.0`; **created on 2026-11-02**; the current CLI active board is still `default`, use `--board blog2` when calling.
- One board per project; card = task; `assignee` = role profile.
- Dependencies use `kanban_link`: implementation cards are parents of QA cards; child cards do not enter "ready" until the parent is "done".
- Use the **same card**'s review lifecycle (`kanban_request_review` → `kanban_request_changes`) for implementation and acceptance; do not create a separate "review card" — maintaining two sets will duplicate lane counts.
- Use `kanban_attach` for attachments (screenshots, gate logs); do not paste chat logs.

---

## 5. Card and Handoff Contract

### 5.1 Required Card Fields

```md
## Context
Why do this (link to requirement card / decision log entry)

## Goals and acceptance criteria
Machine-verifiable criteria (commands + expected output / metric thresholds)

## What not to do
Explicit exclusions to prevent scope creep

## Affected directories
List directories that will be modified (cross-owner requires co-sign)

## Verification methods
Which environment, what commands to run, what evidence to check
```

### 5.2 Handoff Trio (Missing One = Reject)

1. **Changes**: diff / commit / PR links;
2. **Evidence**: executed commands and actual output (build, gate, screenshots, metrics);
3. **Risks**: rollback point, known side effects, uncovered items.

QA only gets "diff + acceptance criteria + repro env", **not the implementer's explanation**. Explanations pollute judgment — this is a principle D-0001 already set, now made into process.

### 5.3 Only Three Outcomes

`PASS` / `REQUEST_CHANGES` / `ABORT`. No "let's do this for now". `REQUEST_CHANGES` must provide actionable fixes, no "optimize a bit more".

---

## 6. Permission Boundaries (Honest Version)

- **Profiles isolate config, memory, sessions — not filesystem permissions** — all profiles run under the same macOS user, so technically any can write the entire repo.
- Thus directory ownership is enforced in two layers:
  1. **Policy layer**: card's "affected directories" field; cross-owner changes require co-sign from the respective owner in card comments.
  2. **Machine layer**: add `scripts/gates/check-ownership.mjs` (pending) — CI compares diff paths against "role → directory" map; out-of-bounds = red; if cross-boundary needed, write `OWNERSHIP-OVERRIDE: <owner> <理由>` in PR description, script allows and logs.
- No kernel-level sandbox: cost > benefit. **Auto-detecting boundary violations beats pretending isolation.**

---

## 7. Single Iteration Timeline

```
PO sets target
  └─ PM creates requirement card (with acceptance criteria) → split impl sub-cards (FE / Platform parallelizable)
       ├─ FE Card ──┐
       └─ PL Card ──┴─→ QA Card (depends on impl cards; read-only verification)
                         ├─ REQUEST_CHANGES → back to impl card for rework
                         └─ PASS → Ops Release Card (canary / rollback point / observation window)
                                      └─ PM archives + one decision-log entry
```

New sections (e.g., robotics section) follow same timeline, just split "page + content model + nav" into three cards.

---

## 8. Anti-patterns

1. **One profile does all roles** — equals no staffing, just a rename.
2. **QA reads implementer's explanation** — review polluted, sign-off loses meaning.
3. **Stacking roles by textbook** — 5+ in a solo project inevitably idle; idle roles degrade into ritual.
4. **Using "members" for marketing without evidence** — every role shown externally must point to real artifacts (commits / decision entries / gate reports).
5. **PM doubles as implementer** — writes own cards, implements, accepts; all three gates collapse.
6. **Treating board as chatroom** — cards hold only verifiable facts; discussion in comments; conclusion written back to card.

---

## 9. Kickoff & Acceptance (Two Weeks)

**Week 1**
1. Create 5 profiles (start with 4: PM / FE / Platform / QA; Ops handled by Platform).
2. Create `blog2.0` board, write 4 card templates.
3. Write the "role → directory" mapping table (this file §2); schedule the CI check script in the backlog.

**Week 2 (Pilot: Robotics section)**
Run a full requirement → release cycle per §7.

**Acceptance criteria (machine-verifiable/auditable)**
- At least **1 QA `REQUEST_CHANGES`** occurs and is fixed—no rejection means the review is a rubber stamp;
- At least **1 cross-directory handoff** has an owner co-sign record;
- Every release has a **rollback point**, and at least 1 drill is performed;
- Retrospective can answer: how many reworks, where it got stuck, which role is the bottleneck.

---

## 10. Relationship with existing systems

| Existing | How this document connects |
|---|---|
| Seven Gates (G0–G6) | Unchanged. Gates define "to what extent"; regulations define "who does, who signs" |
| D-0001 Single-person role separation | Upgrade: from "one person switching hats" to "independent context + directory boundary + handoff artifacts" |
| decision-log | Still maintained by PM; one entry per decision, regulation changes also go through entries |
| Gate scripts | Still QA's signing tool; new ownership checks belong to QA's gate |
| Release runbook | Still Ops's deliverable; rollback drill is a hard prerequisite for release |

---

## Appendix: Pending items (need decision)

1. Should design be a separate role? Initially merged into frontend; split when illustration/visual workload increases `blog-design`.
2. Should Ops be independent? Split after paid Worker launches, to avoid platform both writing code and releasing.
3. Model allocation: PM/QA uses strong reasoning model, FE/Platform uses execution model—specific models and budget TBD.
4. Give each profile a separate workspace (worktree)? Kanban's `--workspace worktree` supports it; initially shared directory + directory ownership suffices.
