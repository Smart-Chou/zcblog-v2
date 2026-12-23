# 14 · Shirone Feature Mapping and Implementation Sequence (Draft v0.2)

> Basis: Shirone `main` (2026-11-01, 1,055 commits) README / docs / rules; zcblog-v2 current state (2026-11-02, production live).
> Usage: this is not a wishlist, it's a schedule. Every line must have owner, dependencies, priority; **no owner, no work**.

---

## 0. Conclusion

Out of 42 features: **8 existing, 14 partial, 20 missing**.

Gaps not in features themselves, concentrated in two layers:

- **A Design System** (tokens / layering / manifest / motion / accessibility) — foundation; skipping it means rework on every later feature;
- **D Product Facilities** (dual-repo CLI / config overlay / packaging contract / docs site / AI skills) — decides "can others use it", the line between "product-grade" and "personal site".

C-layer showcase pages (projects / skills / devices / games / timeline / music / gallery) **all under long-term maintenance**, each must have a data contract (see §7), no longer "optional deep dive".

One-sentence sequence: **A → D's contract → B → C → D's release**.

---

## 1. Layering

| Layer | Definition | Judgment criteria |
|---|---|---|
| **A Design System** | tokens, component layering, motion, accessibility | All pages composable from atomic layer |
| **B Reading Experience** | Markdown, encryption, TOC, search, fonts, gallery | Reader's complete path reading a long article |
| **C Site Modules** | Bangumi tracking, music, links, projects, timeline, comments | Data-driven personal content pages |
| **D Product Facilities** | Dual-repo, CLI, npm, docs site, skills | Stranger can install, configure, upgrade |
| **E Quality Gate** | Types, format, browser regression, Lighthouse | Changes machine-judgable pass/fail |

---

## 2. Feature matrix

| Layer | Feature | Shirone | Your current state | Gap | Owner | Priority |
|---|---|---|---|---|---|---|
| A Design System | M3E design tokens (color/typography/shape/motion) | Has | none | Missing | Design | P0 |
| A Design System | HCT dynamic color + light/dark + visitor preference | Has | none | Missing | Design/Frontend | P1 |
| A Design System | Atomic layering & dependency rules | Has | None (organized by feature) | Missing | Frontend | P0 |
| A Design System | Component manifest + CI validation | Has | none | Missing | Platform/QA | P1 |
| A Design System | Motion tokens + reduced-motion | Has | Partial | Missing | Design/Frontend | P1 |
| A Design System | Accessibility (axe + keyboard) | Has | Partial (axe-core) | Partial | QA | P1 |
| A Design System | Visual regression baseline | Has | none | Missing | QA | P2 |
| B Reading Experience | Markdown basics (MDX/math/Mermaid/code blocks/callout) | Has | Existing | Partial (few extended syntax) | Platform | P2 |
| B Reading Experience | TOC / Related / Share / Copyright / Breadcrumb | Has | Existing | — | Frontend | — |
| B Reading Experience | Post encryption (PBKDF2-SHA256 + AES-256-GCM) | Has | Existing (same algorithm) | — | Platform | — |
| B Reading Experience | Gallery / lightbox / masonry | Has | Partial (lightbox exists: Fancybox; gallery browsing pending upgrade) | Partial | Frontend | P1 |
| B Reading Experience | Series / column | Has | none | Missing | Platform | P2 |
| B Reading Experience | Status / moments | Has | Existing (talks) | — | — | — |
| B Reading Experience | Full-text search (Pagefind) | Has | Existing | — | — | — |
| B Reading Experience | RSS / sitemap | Has | Existing | — | — | — |
| B Reading Experience | Chinese font subsetting | Has | none | Missing | Platform | P2 |
| B Reading Experience | 15+ custom Markdown syntax (file tree / code tree / highlighter / steps) | Has | Partial | Missing | Platform | P3 |
| C site modules | Anime tracking (Bangumi / Bilibili / snapshot) | Has | Partial (bangumi single source) | Partial | Platform | P1 |
| C site modules | Music player (Meting / local) | Has | none | Missing | Platform/frontend | P1 |
| C site modules | Book/film/music aggregation `/culture/` (unified Bangumi/Douban/music entry) | Has | None (currently scattered pages) | Missing | Frontend/platform | P1 |
| C site modules | Friend links (built-in product page, injected via data adapter) | Has | Existing | Partial (not yet productized) | Frontend/platform | P1 |
| C site modules | Notes / Blinko (built-in product page) | Has | Existing (talks) | Partial (not yet productized) | Frontend | P1 |
| C site modules | Sponsor / acknowledgments (built-in product page, account/QR code injected per site) | Has | Existing | Partial (not yet productized) | Frontend/platform | P1 |
| C site modules | Projects (projects) | Has | none | Missing | Platform/frontend | P1 |
| C site modules | Skills (skills) | Has | none | Missing | Platform/frontend | P1 |
| C site modules | Devices (devices) | Has | none | Missing | Platform/frontend | P1 |
| C site modules | Games | Has | none | Missing | Platform/frontend | P1 |
| C site modules | Timeline | Has | none | Missing | Platform/frontend | P1 |
| C site modules | Comments multi-provider (Twikoo / Giscus / Waline) | Has | Partial (Waline only) | Partial | Platform | P2 |
| C site modules | Right-click menu system | Has | none | Missing | Frontend | P3 |
| C site modules | FAB / Floating Control | Has | none | Missing | Frontend | P3 |
| C site modules | Sidebar widget / single vs double column | Has | Partial (single column) | Partial | Frontend | P2 |
| C site modules | Announcements / popular / stats | Has | Existing | — | — | — |
| D product infrastructure | Dual content repos + materialization + config overrides | Has | Partial (manual cp across dual repos) | Missing | Platform | P1 |
| D product infrastructure | Content CLI (sync/eject/clean) | Has | none | Missing | Platform | P2 |
| D product infrastructure | npm package mode + init CLI | Has | none | Missing | Platform | P4 |
| D product infrastructure | Packaging contract (process.cwd / @source / peer deps) | Has | none | Missing | Platform | P1 |
| D product infrastructure | Standalone docs site | Has | none | Missing | PM/frontend | P2 |
| D product infrastructure | AI skills + manifest path validation | Has | none | Missing | PM/QA | P2 |
| D product infrastructure | Zero burden + on-demand loading | Has | Partial | Missing | Platform | P1 |
| D product infrastructure | 10 languages | Has | Partial (zh/en) | Partial | Frontend | P3 |
| E quality gate | astro check / type-check / format | Has | Partial (tsc/prettier, no astro check) | Partial | QA | P1 |
| E quality gate | Playwright browser regression + a11y | Has | Partial (playwright/axe) | Partial | QA | P2 |
| E quality gate | Lighthouse production build audit | Has | Partial (report, not a repo gate) | Partial | QA | P2 |
| E quality gate | CI sharding / path filtering | Has | Partial (gates) | Partial | Platform | P3 |

**Interpretation**:
- `已有` = implemented with evidence (pages/components/tests);
- `部分` = prototype exists, but still short of "zero burden when closed / configurable by strangers";
- `无` = not implemented.

---

## 3. Not recommended to copy as-is

1. **2D Skin**: You confirmed removal; M3E skeleton retained, skin from your own content tone.
2. **Full 10-Language Translation**: Architecture supports 10, launch zh/en; translation is ops cost, not engineering cost.
3. **64 Atom Count Target**: Advance by "100% atomized current page", number is result.
4. **npm publish**: Contract First, Release Last; no publish before second consumer, maintenance cost exceeds benefit.

(C-layer showcase page no longer lists "won't do" — confirmed all long-term maintenance, but constrained by §7 data contract.)

---

## 4. Implementation Order (aligned with M0–M4)

### M0 Project Initiation (1 week)
- Charter: positioning, users, non-goals, v1 criteria, license, package name
- Finalize this table: confirm ownership and priority per item
- §7 Data Contract: schema and maintenance for 7 data entities

### M1 Design System Skeleton (2–3 weeks)
- A1 M3E token, A3 atomic layering, A4 manifest (register existing 23 UI components first)
- D30 Packaging Contract (write rules first, no publish)
- E35 `astro check` into CI
- 12 core atoms + `/design/atoms`; **no page migration** (page mode in M2)

### M2 Component Library & Reading Experience (4–6 weeks)
- A2 HCT dynamic color, A5 motion token, A6 accessibility, A7 visual regression
- D27 dual-repo materialization + config overlay, D33 zero-burden rules
- B8 Markdown extensions, B12 series, B16 Chinese font subset
- **P-01–P-08 page patterns + O-01 overlay component** (see `18-stitch-coverage.md`; `/culture/` aggregation page P-08)
- E36 browser regression, E37 Lighthouse gate

### M3 site module and docs (3–4 weeks)
- C layer first batch: multi-source anime tracking, music, projects, skills, equipment, games, timeline (data contract first)
- D28 content CLI, D31 docs site, D32 AI skills
- B11 gallery experience, B17 custom syntax, C25 sidebar

### M4 productized release (3–4 weeks)
- D29 npm package mode + init CLI
- package mode smoke test, versioning and changelog, release pipeline
- C layer experience wrap-up (right-click menu, FAB)

---

## 5. License and attribution

- Shirone is **MIT**; when porting code directly, retain its copyright notice and credit source and changes in `NOTICE`.
- Borrowing mechanisms (layering, contracts, zero-burden rules) require no permission, but public docs should credit them.
- **Don't fork, rename, and claim as your own product**: visual identity, copy, and example content must be redone, otherwise it's both infringing and loses distinctiveness.

---

## 6. Acceptance criteria

For each feature implementation, answer at least four questions:

1. **When closed**: zero requests, zero DOM, zero bundle, zero layout shift?
2. **In package mode**: can it still build (no cwd dependency, CSS scannable, dependencies in dependencies)?
3. **Without JS**: still readable (SSR-first)?
4. **Any evidence** (tests, screenshots, metrics, gate output)?

If any of the four questions can't be answered, it's not done.

---

## 7. C layer data entity contract (prerequisite for long-term maintenance)

"Long-term maintenance" must be executable, otherwise it's just manual JSON edits every time. Each display page = **schema + data source + render page + maintenance cadence**:

| Entities | Data sources | Update method | Local snapshot | Maintenance cadence |
|---|---|---|---|---|
| projects | Manual entries | Content repo `data/projects.ts` (typed) | none | Add new projects as they occur; review every six months |
| skills | Manual entries | Content repo `data/skills.ts` | none | When skills change |
| devices | Manual entries | Content repo `data/devices.ts` | none | When changing devices |
| games | Manual / Import | Content repo `data/games.ts` (supports Steam import) | none | Quarterly |
| timeline | Manual entries | Content repo `data/timeline.ts` | none | Add major events as they occur |
| music | Meting / Local playlists | Player reads source directly; no database storage | Playlists cached on frontend | When playlists change |
| albums | Image directory | Generate thumbnails during build | `public/assets/albums/thumbnails/**` | When adding images |

Hard-coded rules (following Shirone):

1. **YAML/TS typed**: entities in content repo are typed data files; schema validation failure blocks gate entry.
2. **External sources must have a snapshot**: for anime tracking (Bilibili/Bangumi) and music, if relying on third-party APIs, retain last-known-good snapshot on fetch failure; page not blank, build not red (Shirone `snapshot.keepLastValid` approach).
3. **Data freshness gate**: give each entity a "last updated" field; warn in CI if over N days (not fail). Prevent "long-term maintenance" from becoming "never touched after launch".
4. **Assign to people**: one owner per entity (platform owns schema and connectors, frontend owns pages, PM owns maintenance cadence). Broken data files fixed by one person, no finger-pointing.
