# ADR-0001 · Framework selection: keep Astro

- Status: **Accepted** (2026-10-30)
- Gate: G3
- Related: Charter D-0005 "Allow one formal selection run, expect to retain Astro"

## Context

Current site: Astro 7.3.6 + Tailwind v4; 89 content items migrated to the v2 repo. The charter stipulates that one formal tech-stack evaluation is allowed—not to switch, but to ground the decision not to switch.

## Alternative

| Solution | Description |
|---|---|
| **A. Astro 7 (current)** | Content-layer zod validation + islands + zero-JS baseline |
| B. Next.js 15 App Router | SSG/ISR hybrid, largest ecosystem |
| C. Hugo | Single binary, fastest build |
| D. Eleventy 3 | Minimal, template freedom |

## Score (1–5, weighted per this project's actual conditions)

| dimension | Weight | Astro | Next | Hugo | Eleventy |
|---|---|---|---|---|---|
| Migration cost (existing 12 remark plugin files + 1 rehype plugin + expressive-code + pagefind integration) | 30% | **5** | 1 | 2 | 2 |
| Default JS size (core blog metric) | 25% | **5** | 2 | **5** | **5** |
| Content schema validation capability | 15% | **5**（zod）| 4 | 1 | 1 (requires self-building)|
| Ecosystem and long-term maintenance | 15% | 4 | **5** | 4 | 3 |
| Learning value | 15% | 3 | **5** | 2 | 2 |
| **Weighted total score** | | **4.55** | **2.90** | **2.90** | **2.75** |

> Recalculation: `0.30×迁移 + 0.25×JS + 0.15×schema + 0.15×生态 + 0.15×学习`.
> The draft had Astro at 4.70 and Hugo at 3.05; both rows were miscalculated (corrected via red team G3-round1 I-01 recalculation). **Conclusion unchanged**: Astro still first, with a larger lead than in the draft (1.65 vs 1.50).

> ⚠️ **Note on the 'zod validation capability' item**: Astro's content layer supports zod, but **the current repo has not enabled `.strict()` yet** (`src/content.config.ts` is the old schema, 24 fields). This 5-point score is for 'framework capability', not 'implemented'—`.strict()` implementation is a G4 TODO (see `04-architecture.md` §6).

## Decision

**Keep Astro 7.** Migration cost alone decides the outcome: with 12 existing remark plugin files and 11 integrations, switching frameworks means spending the entire G3/G4 budget on rewrites, with 'learning a new framework' as the payoff—but that goal can be met elsewhere (the seven gates are themselves the learning vehicle).

## Consequences

- Continue bearing Astro upgrade adaptation costs (we already know v6→v7 requires handling the Vite 7 environment model)
- Benefit from the A11 criterion enabled by the zod content layer (switching to Hugo = no such layer)

## Reversibility

**Low**. Switching frameworks = full-site rewrite + 8 plugins reimplemented. The value of this decision is not "choosing right" but "never discussing it again".
