# Entity contract v2 (C layer: projects / skills / devices)

> Status: **real data backfilled** (M8-1c), contract version `ENTITY_CONTRACT_VERSION = 2`.
> The sole source of truth is code, not this doc: types + validation + normalization in `src/types/entities.ts`,
> Gate in `scripts/gates/verify-entities.mjs`. This doc only covers "spec" and "this accounting".

---

## 1. Version and three states

| Item | Value |
|---|---|
| Contract version | `2` (M8-1a introduced; M8-1b gate added; M8-1c real data backfilled) |
| Version increment rules | Only schema **breaking** changes increment +1; v2 relative to v1 is purely additive (17 optional fields + `EntityLink.kind?`) |
| State machine | `ok` data available / `empty` file exists but no entries / `error` invalid shape or all discarded |
| Runtime spec | Bad entries **discarded** and counted in `dropped`, page no 500 (`normalizeCollection` never throws) |
| CI spec | `dropped > 0` means **FAIL** (E11 hard assertion), lenient/strict boundary is the contract's core |
| Data freshness | `meta.updated` exceeds `ENTITY_FRESHNESS_DAYS = 180` days only WARN |

**v2 overarching principle: all fields present-only.** Absent = v1 render behavior, legacy data passes through as-is;
Validate shape and range only when value present. Therefore "no real value" can always be **omitted**, not written as 0 / empty array placeholder.

---

## 2. Field table

### 2.1 Project（`src/data/entities/projects.ts`）

| Field | Type | Boundaries | Default Behavior |
|---|---|---|---|
| `category` | `string` | kebab slug, ≤24 chars (**open set**, not enum-gated) | Does not render category chip |
| `featured` | `boolean` | — | `false` |
| `coverImage` | `string` | Internal `/images/…` (with extension) or **https** absolute URL; blocks `data:` and relative paths | v1 no-cover layout |
| `metrics` | `ProjectMetric[]` | ≤6 items; `label` bilingual required, `value` non-empty ≤12 chars, `unit?` non-empty | Page fallback derived values (status / stack count / start year) |

`ProjectMetric.value` is an **established numeric string** (`52` / `1.2k` / `40h`); the contract does not perform unit conversion —
Conversion is a page-level concern; storing it requires choosing one format, which will inevitably conflict with the other.

### 2.2 Device（`src/data/entities/devices.ts`）

| Field | Type | Boundaries | Default Behavior |
|---|---|---|---|
| `model` | `string` | Non-empty ≤48 characters | Page displays `name` |
| `image` | `string` | Same as `Project.coverImage` | No-image layout |
| `rating` | `number` | **1–5**, 0.5 step (`4.3` flags red) | Do not display rating (**not 0 score**) |
| `affiliateLink` | `string` | **HTTPS only** | No promo slots rendered |
| `affiliateDisclosure` | `LocalizedText` | Bilingual required | No disclosure bar rendered |
| `specPairs` | `DeviceSpecPair[]` | ≤8 items, both `label`/`value` non-empty | Continue rendering `specs[]` |
| `featured` | `boolean` | — | `false` |

### 2.3 Skill (`src/data/entities/skills.ts`, item-level)

| Field | Type | Boundaries | Default Behavior |
|---|---|---|---|
| `percent` | `number` | 0–100 | Do not render percentage bar (`level` four-tier remains sole semantics) |
| `years` | `number` | 0–60 | Page computes `since` **on the fly**, no field persisted |
| `icon` | `string` | `collection:name` shape (e.g. `tabler:gauge`) | Do not render icon |
| `highlight` | `boolean` | — | `false` |
| `relatedProjects` | `string[]` | Element is a slug | Do not render related projects |
| `relatedArticles` | `string[]` | Element is a slug | Do not render related posts |

### 2.4 EntityLink (shared across four `links`)

`label` + `href` (http(s) absolute URL) + `kind?` (`github` / `demo` / `docs` / `other`).
`kind` only for visual grouping, default = plain external link.

---

## 3. Conditional constraints (gate and validator share source, not doc convention)

| # | Constraints | Trigger | Criterion |
|---|---|---|---|
| C1 | `affiliateLink` ⇒ `affiliateDisclosure` | Has referral link | Single missing disclosure = **FAIL** (compliance: page must be visible); pair missing = legal default (E2b passes) |
| C2 | `specPairs` and `specs` cannot both be missing | `alternatives: ["specs"]` | Both missing = FAIL; coexistence legal (this WARN not implemented, see §6) |
| C3 | `relatedProjects ⊂ projects.id` | Dangling id | **FAIL** (E10, includes self-check: dangling must be caught, valid refs must not be false-positives) |
| C4 | `relatedArticles` hits content repo | Post does not exist | **WARN** (E10). Content repo `src/content/article` is gitignored private content, CI cannot fetch → each downgraded to WARN, never FAIL |
| C5 | `icon` hits sprite manifest | Manifest lacks this name | **Not closed loop**: contract only validates `collection:name` shape, `verify-icon-sprite` only validates list self-consistency; backfill relies on manual reconciliation (this time 11 IDs individually grepped `ICON_VIEWBOXES`) |
| C6 | `rating` 0.5 step | `4.3` | FAIL (`*2` integer judgment, avoid floating-point noise) |
| C7 | Numeric overflow / Enum overflow / Regex mismatch | — | E9 gate **generates** 47 bad samples, all of which must be caught; sample data has zero hard-coding in the gate. |

**Why boundary declaration in type file instead of gate**: `spec.optionalFields` (`name` / `path` / `invalid` /
`requires` / `alternatives`) symmetric with `requiredFields`. Contract declares 'what is a bad value', gate only responsible
assemble fixture and assert red — assertions won't drift from validator, nor pile fake data in gate.

---

## 4. Backfill scope (M8-1c, real content only)

Backfill date: 2026-11-10. Per-item stats (`grep -c` reproducible):

| Entities | Scale | Backfilled |
|---|---|---|
| Project | 5 items | `category` 5/5 · `featured` 3/5 · `metrics` 2/5 (total 8 KPIs) |
| Device | 5 items | `model` 1/5 · `specPairs` 1/5 · `featured` 1/5 |
| Skill | 4 groups / 19 items | `icon` 11/19 · `highlight` 3/19 · `relatedProjects` 19/19 · `relatedArticles` 13/19 |

### 4.1 `category` Four values used

Open set; this time using `website` / `agent` / `infrastructure` / `tool`.
Adding values does not require contract change (only kebab slug shape enforced), but **the same thing must not appear in two forms**.

### 4.2 Criteria for `featured`

Not "important", but "current mainline": `zcblog-2` / `hermes-agent-stack` / `selfhost-stack` —
Exactly the three items named in the `/projects/` page lede (blog, Agent foundation, machines that hold them up).
Device side only has `nuc9` (24×7 service nodes). 3 items = within the unrealized "> 3 WARN" threshold.

### 4.3 Source for each number (`metrics` no estimates allowed)

| Projects | Metrics | Value | Sources (measured this run) |
|---|---|---|---|
| `zcblog-2` | Semantic color tokens | 52 | `grep -oE '^\s+--color-[a-z0-9-]+:' src/styles/tokens/tokens.css \| sort -u \| wc -l` |
| `zcblog-2` | Atom components | 10 | `ls src/components/UI/atom \| wc -l` |
| `zcblog-2` | Build gates | 10 | `gates:all` chain of 10 `node scripts/gates/*.mjs` |
| `workbench` | Lines of code | 577 | `wc -l workbench.py` (stdlib single file, out-of-repo `~/Documents/hermes-desktop-files/workbench`) |
| `workbench` | Runtime dependencies | 0 | Files import only stdlib, no `requirements.txt` / `pyproject.toml` |

> Project summary old copy still says "52 tokens, 12 atom components, seven gates" — actual is 10 atoms, 10 gates.
> Summary is copy (outside this card's file boundary); numbers follow `metrics`; copy alignment in a separate card.

### 4.4 `specPairs` and `specs` coexistence is intentional

`specs[]` is required short tag (`i9-9980HK · 8C16T`), `specPairs[]` is key-value form of the same facts
(`CPU → i9-9980HK · 8C16T`). If render consumes `specPairs`, page shows same sentence plus one extra tag,
no new facts added, none dropped. C2 allows coexistence; when §6 coexistence WARN lands, this becomes its first hit.

---

## 5. Unfilled fields list (with reasons)

| Field | Unfilled | Reason |
|---|---|---|
| `Project.coverImage` | 0/5 | No project screenshots in repo: `public/images/` only has Douban cover; `public/cover.png` is 1920×600 site OG banner, using it as project cover would be fabricating data |
| `Project.metrics` | 3/5 items not written | `selfhost-stack` service count varies with deploy, `hermes-agent-stack` skill count varies with skill library — hard-coded today, fake tomorrow; `arch-deploy-image` only has verbal values like "half day → ten-odd minutes", no verifiable samples |
| `Device.image` | 0/5 | No device real-shot images |
| `Device.rating` | 0/5 | Personal ratings are subjective; no recorded scoring facts exist. Adding 4 stars would be speaking for the user. |
| `Device.affiliateLink` / `affiliateDisclosure` | 0/5 | No rebate/promotion relationship exists. Writing one would be a forged compliance statement, which is far more dangerous than leaving it blank. |
| `Device.model` | 1/5 | Only the English model of `nuc9` (NUC9 Extreme Kit · Ghost Canyon) can be confirmed. `iMac` reports `iMac19,1` via SMBIOS, but it cannot be confirmed if "the machine running Hermes" is the same as the "iMac (keyboard/mouse host)" in the data; do not write it. |
| `Skill.percent` | 0/19 | The data file README states "skills are not exam scores"; design spec `26-m8-2-entities-design-spec.md` §A5 explicitly states the skills page does not read `percent` this round. Filling it would create a second source of truth for the four-tier semantic tokens. |
| `Skill.years` | 0/19 | Can be calculated on-the-fly by `since` (contract original text: if default, page calculates based on `since` without persisting to a field). Persisting to a field creates a second source of truth for the same fact, which will drift across years. |

---

## 6. Known gap (not blocking, but do not treat as completed).

1. **Page has not yet consumed v2 fields.** Three C-layer cards (`ProjectCard` / `SkillGroup` / `DeviceCard`).
   Currently, no v2 fields have been read (grep check: `featured` / `category` / `coverImage` / `metrics` /
   `specPairs` / `icon` / `highlight` / `relatedProjects` have zero hits in `src/components/C/**`).
   Data has entered the rendering data stream (`normalizeCollection` fidelity, `type-check` passed, gate `dropped=0`),
   but "seeing it on the page" depends on the consumption cards for M8-3 / M8-5 / M8-6.
2. **`Skill.icon ⊂ sprite` has not passed the gate** (§3 C5). This round relies on manual reconciliation; to close the loop, the most efficient place is
   adding "icon reference ⊂ `ICON_VIEWBOXES`" next to `verify-entities`'s E10.
3. **Two WARN conditions not implemented**: `featured=true` exceeding 3, and `specPairs` coexisting with `specs`. The mechanism
   (`alternatives`) is in place; only the pure warning branch needs to be added.
4. **Copy and data out of sync**: `zcblog-2` summary says "12 atoms, seven gates," but actual test shows 10 / 10.

---

## 7. Acceptance record (M8-1c)

```
node scripts/gates/verify-entities.mjs   →  14/14 PASS · 0 FAIL · 0 WARN
                                            Contract v2 · E10 5 project.id / 89 articles
                                            E11 seven entities dropped = 0
node scripts/gates/verify-atoms.mjs      →  exit 0
verify-icon-sprite / component-inventory →  exit 0（8/8 PASS）
pnpm run type-check                      →  exit 0
prettier --check (4 files) → pass
astro build → 479 pages / 2m35s
                                            /projects/ 5 cards · /devices/ 5 cards
                                            /skills/ 4 groups 19 items · page zero dropped markers
```

Boundary of page evidence: the three pages above render **item counts** and `data-*`, not the v2 fields themselves —
In the build artifacts, the hit counts for `Semantic colour tokens` / `NUC9 Extreme Kit` / `tabler:gauge` are all **0**,
meaning the gap in the first item of §6 is measurable, not speculative.

Scope of change: `src/data/entities/{projects,devices,skills}.ts` + this document, 4 files total (80 lines of data + this document).
