# 00 · Project Charter

**Status**: G0 Pending Review · Draft v0.1
**Project Codename**: blog2.0
**Target**: marxchou.com (current site)

---

## 1. One-sentence Business Goal

> Rebuild marxchou.com from 'an Astro theme' into a **long-term maintainable personal content and project portal**, while treating this rebuild itself as a complete software project practice.

The two goals are peers, not primary/secondary: **the deliverable is the site, the byproduct is the method**. Conflicts are resolved by the priority of §5.

---

## 2. Current Baseline (Facts)

| Item | Current |
|---|---|
| Framework | Astro + MDX (G0 baseline includes Tailwind v4; M1 removed, see D-0100) |
| Content | 86 real articles (89.md files on disk, including 2 zero-byte empty files + 1 asset description), separate repo `zcblog-articles`, flat with no directories; default values mask content debt, see `content-inventory.md` for details. |
| Code | `zcblog` (main repo, currently on `feature/paid-reading` branch) + theme template |
| Routing | `/article/<slug>`、`/blog/<page>`、`/tags/<tag>`、`/archives`、`/albums`、`/services`、`/talks`、`/douban`、`/bangumi`、`/friends`、`/donate`、`/unlock` |
| Bilingual | Mechanism complete (`<slug>-en.md` + `lang: en` → `/en/article/<slug>/`, with unit tests); **no English content yet** |
| Search | Pagefind (build-time indexing) |
| Comments | Waline (deployed on Vercel, existing data) |
| Subscription | RSS + Atom + feed.json |
| Images | Relative paths in articles + cover assets; also a R2 CDN process |
| Deployment | Vercel（`vercel.json`） |
| Paid | `feature/paid-reading` branch + `workers/paid-gateway`, pre-release unmerged |
| Build | `pnpm build` contains 7 external fetch scripts (talks/douban/friends/bangumi/popular/stats/icons) |

**Baseline conclusion**: This is not a greenfield project. In enterprise terms, brownfield rewrite — 60% of process cost is in migration, not new build.

---

## 3. Success metrics (to be confirmed)

Draft, to be finalized at G0 review. **Every item must be testable**.

| # | dimension | Metrics | Goal |
|---|---|---|---|
| M1 | Content safety | All 86 posts accessible; old URL 301 coverage | 100% / 100% |
| M2 | Experience | LCP p75 mobile; CLS; single-page JS size (except search page) | < 2.0s / < 0.05 / < 100KB |
| M3 | Maintainable | Add one content = 1 commit + 1 build, zero code changes | Established |
| M4 | Maintainable | Effort to add one content type | < half day |
| M5 | Maintainable | Build time | **Measured 62.97s (86 posts / 411 pages)**, target ≤ 2 min; 300 posts projected ≤ 6 min |
| M6 | Learning | All seven gates produce artifacts on disk, and at least one `REQUEST_CHANGES` | Met |
| M7 | Availability | Site downtime during migration cutover window | 0 minutes |

---

## 4. Scope

**Do**: Site framework · Content model · Routing & URL · Theme & Design Tokens · Search · Comments · Bilingual · Paid · Deploy · Migration & Cutover

**Don't (V1 explicitly excluded)**:
- Mobile App
- Multi-author / Submission system / Community
- Webmention / ActivityPub / Newsletter
- E-commerce, Membership system
- Custom CMS backend (continue using git + editor)

> This "don't do" list is for future reference. Check here before adding anything.

---

## 5. Constraints & Priorities

**Constraints:**
- Solo + AI, no external team
- Live site must stay online; zero content loss
- Time budget: **8 weeks** (starting 2026-10-29, ~1 week per gate + 1 week buffer)
- Tech stack: **one evaluation run allowed and archived**, expected outcome is keep Astro; if evaluation overturns, must follow ADR and account migration cost
- Learning focus: **architecture & irreversible decisions (G2/G3 all done) + engineering delivery (G4 all done)** primary; ops & release keep only rollback drills & recovery drills; product & requirements only enough to support scope decisions, no full PRD

**Conflict resolution order** (high to low):
1. No content loss, no broken legacy links
2. Learning goals met (gates passed, artifacts produced)
3. On-time delivery
4. Feature count
5. Visual polish

> With this ordering, questions like "spend two more days tweaking fonts" need no debate.

---

## 6. Stakeholders (real, not just yourself)

| Stakeholder | Concerns | Veto power? |
|---|---|---|
| Self (author + ops) | Easy to write, easy to maintain | Yes |
| Readers (including RSS subscribers) | Pages open, content reads well, subscriptions unbroken | Weak veto (churn) |
| Search engines | URL stability, structured data, load speed | **Strong veto** (wrong 301s = traffic zeroed and hard to recover) |
| Paying readers | Content stays valid, purchases not lost | Yes |
| Commenters | Historical comments don't disappear | Yes |

**Search engines and RSS subscribers are the only stakeholders in this refactor who won't throw errors but will quietly punish you.**

---

## 7. Initial risk register (see risks.md)

| Risks | Impact | Initial probability |
|---|---|---|
| Scope creep; seven gates never finish | Learning goals unmet | High |
| Traffic loss from migration (301/URL/image paths) | Irreversible | Medium |
| Maintenance fatigue while running old and new in parallel | Project abandoned | High |
| Learning goals and delivery goals drag each other down | Pleasing neither side | Medium |
| Paid content conflicts with static build | Feature infeasible | Medium (known tech debt) |

---

## 8. G0 acceptance criteria

- [x] One-sentence goal confirmed
- [x] M1–M7 metrics finalized (numbers no longer TBD)
- [x] Not-do list confirmed
- [x] Time budget confirmed (8 weeks)
- [x] Tech stack boundary confirmed (evaluable, expected keep Astro)
- [x] Conflict resolution order confirmed
- [x] Initial risk register established

**Conclusion**: `PASS` (2026-10-29). Constraint: M5 (build duration) lacks baseline data, to be supplemented by G4 first full build.
