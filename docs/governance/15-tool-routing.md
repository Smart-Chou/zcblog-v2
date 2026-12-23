# 15 · Tool routing and implementation approach (draft v0.1)

> Status: draft, updated as tools change; **M0 charter only references this doc, does not bake tool names into charter**.
> Date: 2026-11-02
> Relation: `11-team-org.md` defines "who owns what"; this doc defines "what tool, who accepts, what counts as evidence".

---

## 0. Conclusion

1. **Control plane stays**: Hermes Kanban is already the best-fit control plane in this category (persistent tasks, profile dispatch, dependencies, review lifecycle, artifacts). Conductor / Claude Squad / Nimbalyst / Emdash all solve "parallel run agent overlap with Kanban; adding them equals another state source."
2. **Implementation split**: Claude Code leads complex multi-file refactors; Codex handles scoped patches and cross-reviews; OpenCode / Aider / Goose as alternatives, not preinstalled.
3. **Review plane build first**: cross-agent + Hermes gate; only bring in Greptile / CodeRabbit when "review becomes bottleneck".
4. **Model routing not applicable**: RouteLLM / Not Diamond / OpenRouter route "prompt → model"; we route "task → tool → acceptance", not the same layer.
5. **Design plane code as source of truth first**: `DESIGN.md` + tokens + Playwright `toHaveScreenshot`; Figma MCP only introduced after Figma becomes design source of truth.

---

## 1. Three routings easily conflated

| Layer | Judgment | Our approach |
|---|---|---|
| **Task routing** | Who does this card? | Hermes Kanban: PM breaks down cards, assignee assigns to role profile |
| **Tool routing** | Which agent/CLI for this role? | This doc's routing table; tools swappable, card contract unchanged |
| **Model routing** | Which model for this prompt? | Not done separately; bind model at profile level (Claude Code/Codex built-in) |

Model routing tools (RouteLLM, Not Diamond, OpenRouter) solve layer three; cannot answer "who accepts, what is evidence" for us.

---

## 2. Wheel Survey (2026-11)

### 2.1 Orchestration / Control Plane

| Wheel | What it is | Decision |
|---|---|---|
| **Hermes Kanban + Profiles** | Persistent SQLite board; profile dispatch; deps; `request_review` / `request_changes`; attachments; cron | ✅ **Adopted**. Existing `kanban-codex-lane` rule: "Hermes owns lifecycle, Codex is just implementation channel" |
| **Conductor** | Mac/cloud parallel run Claude Code, Codex, each agent independent worktree, visual dashboard; commercial product, team collab | ⛔ Rejected. Overlaps with Kanban and lacks our acceptance/gate semantics; adds a redundant dashboard state source |
| **Claude Squad** | Terminal-native multi-agent manager (Go, 8.7k stars, AGPL-3.0), worktree + tmux, wraps any CLI | ⛔ Rejected. Function is "parallel session management," already covered by Kanban; AGPL is unsuitable for product embedding |
| **Nimbalyst / Crystal** | Local visual workspace + agent wiki, supports Claude Code/Codex; free for individuals | 👀 Watch. Its "agent writes wiki" concept overlaps with Obsidian knowledge base; re-evaluate if Kanban documentation accumulation is insufficient |
| **Emdash / Orca / Agent Orchestrator** | Open-source desktop/terminal orchestrator, worktree isolation, status panel; Orca covers the widest range of CLIs | 👀 Watch. Solves parallel visibility, not role contracts |
| **GitHub Agent HQ** | GitHub's agent control plane: mission control, multi-vendor agents (Anthropic/OpenAI/Google/Cognition/xAI), agentic code review; requires paid Copilot subscription | 👀 Watch. PR-centric, cloud-based, tied to Copilot; suitable for teams, not for current single-user local repository |
| **Cline Kanban** | CLI-agnostic multi-agent Kanban, cards = active tasks, dependency links | ⛔ Not needed. No role/acceptance semantics |
| **Vibe Kanban** | Coding agents Kanban + workspace + diff review | ⛔ Sunsetting announced |

**Conclusion**: The control plane is the most crowded layer, but we already have the best fit; do not install a second one.

### 2.2 Implement agent

| Tool | Strengths | Usage |
|---|---|---|
| **Claude Code** (local 2.1.286) | Complex multi-file refactoring, long context, terminal/MCP, structured output | Frontend/platform main implementation; one card at a time, independent worktree |
| **Codex** (local 0.159.3) | Bounded patches, batch fixes, code review, cheap and fast | Small task implementation; or as cross-review for Claude Code |
| **OpenCode / Aider / Goose** | Open-source, BYOK, terminal | Alternative; install only when Claude/Codex unavailable, no pre-install |
| **OpenHands** | Self-hostable, platformized | Not adopted; over-infrastructure for solo blog |

### 2.3 Review

| Wheel | What it is | Decision |
|---|---|---|
| **Cross-agent** | Claude Code ↔ Codex mutual review, Hermes runs gate adjudication | ✅ **Use this first**; zero added cost, naturally satisfies "implementer ≠ acceptor" |
| **Greptile** | Full repo context review; free Starter (1 active dev, 50 credits/mo, unlimited repos), OSS free, Pro $1/credit | 👀 Observe. Add when review backlog or missed bugs |
| **CodeRabbit / Qodo / Cursor BugBot** | PR-level AI review | 👀 Alternative; private repos paid, not worth at current scale |
| **Hermes Gate** | `astro check`、build、A1–A13、Playwright、Lighthouse | ✅ Must run; no agent self-attestation counts as evidence |

### 2.4 Design / Visual

| Wheel | Decision |
|---|---|
| **DESIGN.md + tokens** | ✅ Use now; design source of truth is in the repo, not in tools |
| **Playwright `toHaveScreenshot`** | ✅ Use now; Playwright exists, just add baselines |
| **Figma MCP / Figma Design Agent** | 👀 Only introduce when Figma becomes the design source of truth; currently design lives in code, integration would be debt |
| **Chromatic / Lost Pixel** | 👀 Only consider after adopting Storybook; not needed at current scale |

### 2.5 Other

- **Writing**: Hermes + humanizer + you as final reviewer; no wheels worth adopting.
- **Research**: Hermes web/browser; Perplexity/Exa optional, does not change the workflow.
- **Images**: `image_gen` (Volcano/Seedream); isolated from the code pipeline.

---

## 3. Routing table (final recommendation)

| Work | Primary implementation | Alternative | Acceptance | Evidence | Notes |
|---|---|---|---|---|---|
| Requirement card breakdown / scheduling / decision records | Hermes（PM） | — | You | Card acceptance criteria, decision-log | Criteria must be machine-verifiable |
| Frontend / components / design system | Claude Code | Codex | Hermes + gate | diff, screenshots, visual regression, JS/CSS metrics | Prefer Claude Code for complex multi-file work |
| Platform / CI / scripts / data pipelines | Claude Code | Codex | Hermes rerun commands | Command output, CI runs, build artifacts | Use Codex for small patches |
| Testing / browser regression | Hermes（Playwright） | — | Independent review | Test reports, screenshots, console logs | Implementers cannot self-verify |
| Ops / release / rollback | Hermes + scripts | — | You sign off | Deploy runs, RTO records, rollback drills | High-risk tasks not handed to fully automated CLI |
| Design / Layout | Hermes + your aesthetic judgment | Claude Code (CSS implementation) | You | DESIGN.md cross-check, screenshots | Visual appeal is human judgment |
| Content writing / editing | Hermes + humanizer | — | You | Final draft, fact-checking | Final pass must be human-read |
| Research / references | Hermes | — | — | Source links, excerpts | Web/browser is a strong suit |
| Images | image_gen | — | You | Original images, dimensions, copyright sources | Separate from code pipeline |

---

## 4. Five hard rules

1. **One card, one Hermes owner**: they break down work, track progress, handle acceptance, write `kanban_complete`. Claude Code / Codex are merely subprocesses it invokes; they cannot modify the board directly.
2. **Implementer ≠ Acceptor**: For code written by Claude Code, Hermes must review diff and run tests themselves; for code written by Hermes, hand to Codex/Claude Code for cross-review. **Agent self-reports are not evidence**.
3. **External CLIs always run in independent worktree/branch**; Hermes handles cherry-pick, cleanup, and final merge.
4. **Handoff quartet**: diff + command output + screenshots/metrics + rollback point. Tools change, handoff artifacts don't.
5. **High-risk not outsourced**: secrets, production releases, payments, cache rules — must be executed by Hermes + you sign off.

---

## 5. Tool replacement test

Same card, swap implementation tool from Claude Code to Codex — **card content must not change**. If it must, the contract is bound to the tool; fix the contract first.

---

## 6. When to re-evaluate new tools

| Trigger Conditions | What to watch next |
|---|---|
| ≥3 coding cards in parallel, Kanban queueing visible | Conductor / Claude Squad (but confirm review is not the bottleneck first) |
| Review backlog > 1 day, or missed real bugs | Greptile (free Starter first) |
| Need cloud/remote agent, or multi-user collaboration | GitHub Agent HQ / Conductor Cloud |
| Figma becomes design source of truth | Figma MCP / Design Agent |
| Unify multi-model costs | LiteLLM / OpenRouter (model layer, not task layer) |

---

## 7. Relationship with M0 charter

- Charter writes **principles**: decouple tools and roles, separate implementer and acceptor, evidence first, tools replaceable.
- This doc writes **tool names and versions**; tool changes only modify this doc + decision-log, not charter.
- Any new tool entering routing table must answer: which line it replaces, what is acceptance evidence, who handles failure.
