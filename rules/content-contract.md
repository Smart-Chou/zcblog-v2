# Content contract (content-contract)

> This covers: which frontmatter keys are allowed, each key's type and default, how v1 legacy keys are normalized, and the blind spots of the three content gates in A2/A2b/A3.
> **Must-read when**: changing `src/content.config.ts`, changing `scripts/normalize-frontmatter.mjs`, adding fields to local articles, or build reports `InvalidContentEntryDataError`.
> Division with `rules/ci-gates.md` §3.12: they define how gates run; this defines what the contract looks like and why.
> Source of truth: `src/content.config.ts` (contract schema, called v7) + `scripts/normalize-frontmatter.mjs` (v1 → v2 converter).

---

## 1. Contract has 18 keys; `.strict()` means the 19th key fails the build.

| Key | Type / values | default | Notes |
|---|---|---|---|
| `title` | `string` `.min(1)` | Required | Only non-empty guaranteed; 60-char limit is a **soft rule**, enforced by lint, not build. <!-- D-0035 --> |
| `description` | `string` `.min(1).max(200)` | Required | 60–160 is soft rule; `max(200)` is hard limit. |
| `pubDate` | `z.coerce.date()` | Required | String dates are coerced. |
| `tags` | `string[]`, each non-empty, **max 6** | `[]` | Max 6 is an existing template constraint. |
| `summary` | `string` `.max(300)` | none | Lead, rendered at start of body and in list cards. |
| `upDate` | `z.coerce.date()` | none | Visual fixture **must** include it, otherwise baseline encoded on build day. |
| `series` | ASCII lowercase kebab, ≤48 | none | Value is a **URL slug**; display name is derived from the slug. <!-- D-0145 --> |
| `seriesOrder` | `int 0..999` | none | Default = placed after numbered articles; duplicate numbers do not explode, fallback `pubDate`. |
| `category` | ASCII lowercase kebab, ≤24 | none | Optional, hidden by default; zero-category posts do not generate `/categories/` routes. <!-- D-0162 --> |
| `lang` | `"zh" \| "en"` | `"zh"` | Use `<slug>-en.md` for English; **disable** `.en.md` (content layer swallowing periods). |
| `image` | `{ url?, alt }`, `url` can be an empty string | none | Empty strings are converted from `preprocess` to `undefined` (all 58 `url: ""` must be valid); relative paths are **valid**. <!-- D-0029 --> |
| `features` | `("mermaid"\|"mathjax"\|"katex"\|"plantuml"\|"chart"\|"markmap"\|"reveal")[]` | `[]` | Only write if an additional renderer is required; empty array = all off. |
| `draft` | `boolean` | `false` | Drafts are not counted in post counts or artifact expectations. |
| `sticky` | `int ≥0` | `0` | Legacy v1 field; included in schema for `blog-paths` sorting, but not deleted during normalization. |
| `waline` | `boolean` | `true` | Per-post comment toggle. |
| `toc` | `boolean` | `true` | **Do not delete**: templates use `frontmatter.toc && <Toc/>` truthiness for judgment. <!-- D-0020 --> |
| `donate` | `boolean` | `true` | Same as above. |
| `author` | `boolean` | `true` | Same as above. |

`.strict()` is only applied to the **outermost** `z.object`: adding keys beyond the 18 in the table above → `InvalidContentEntryDataError: Unrecognized keys` → direct build failure. `image` Inner layers are regular `z.object`, where extra keys are silently stripped by zod (no crash) — therefore A2b only checks top-level keys; blocking inner keys would be a false positive. <!-- content.config.ts · final section of check-content-contract.py -->

The `pages` collection uses a separate loose schema (`title` + nullable `description`, no `.strict()`); do not apply the post contract to pages.

## 2. Normalization only processes 7 legacy keys; `sticky` and `category` are exceptions.

The `FEATURE_KEYS` of `scripts/normalize-frontmatter.mjs` = `mermaid` / `mathjax` / `katex` / `plantuml` / `chart` / `markmap` / `reveal`. Rules:

- `xxx: true` → merged into `features: [...]` (deduplicated, output in fixed schema order to ensure readable diffs);
- All seven boolean keys are **deleted** (default mode) because `.strict()` does not recognize them;
- `sticky` is **retained** (schema contains fields with the same name, used by `blog-paths` for sorting);
- `category`: valid v2 slugs are preserved; Chinese values from old sites (e.g., a non-ASCII category slug) are **discarded** in v2 builds and not automatically mapped — mapping would create an extra `/tags/<category>/` page out of nowhere;
- `--add-only`: only supplements `features` and deletes no legacy keys, used during migration when "old site is still running and both coexist."

**Idempotency is a hard requirement**: running it twice must result in `rewrote 0 articles`; this is how it is verified during test. <!-- D-0174 addendum: measured 4 rewrites across 90 articles → 0 on the second pass -->

## 3. `normalize:content` runs at the very beginning of build and must hard fail

```
pnpm build = normalize:content → (fetch:all || true) → (fetch:verify || true) → astro build → minify HTML
pnpm build:ci = normalize:content → astro build → minify HTML
```

- **normalize must not add `|| true`**: it enforces the content format contract; silent failure would delay schema errors until `astro build`. Only two `fetch:*` are explicitly tolerated via parentheses.
- Order cannot be changed: running A2b after normalize would miss cases like "local articles contain v1 legacy keys" (legacy keys have already been deleted). Therefore, **A2b is ordered before normalize in deploy.yml**. <!-- D-0179 · deploy.yml -->
- `src/content/article/` is tracked in this repo and is the deployment source: normalize → build. Production deploy builds directly from local articles.

## 4. Three content gate checks, each with different blind spots

| Gate | Scripts | What question it answers | Blind spots |
|---|---|---|---|
| A2 | `check-legacy-keys.py` | Whether content contains **known** legacy keys (14 `LEGACY`) | Inherently blind to "never-before-seen new fields" — manual checklists always expire |
| A2b | `check-content-contract.py` | Whether content contains keys **unknown** to the schema | Only validates **key existence**, not value types or ranges (that is zod's job) |
| A3 | `check-relative-assets.py` | Whether there are relative-path image references | Only checks path shape, not whether the file actually resolves (needs `--verify`) |

A2b criteria worth remembering: allowed keys = `content.config.ts` article schema's declared 18 **∪** 7 consumed by normalize = **25**; both sets are **parsed from source files**, not copied into the gate. Exit codes three tiers: `0` all recognized / `1` unknown keys present (deploy should halt) / `2` gate self-failure (including **empty content directory** — "content not synced" cannot count as green).

A3 must check all three forms: Markdown `![](...)`, HTML `<img src>`, frontmatter `image.url`. Criterion is "not `http(s)://`, not starting with `/`, not `#` / `data:`"; `--expect 0` pins the current local count (0 relative references); new relative references must first consider whether they should be absolute paths. <!-- D-0029 · D-0022 -->

## 5. Why you cannot hand-edit v1 keys (this pit cost 4 days)

`.strict()` + articles carrying v1 keys = production build failed 4 consecutive days, site content frozen, yet CI all green — because CI builds with fixed fixtures, never touches real articles. <!-- D-0166 -->

Three reasons, any one alone forbids hand-editing:

1. **Hand-edit not durable**: source of truth is `src/content/article/`; manual v1→v2 conversion is not recorded and will drift from the normalization contract.
2. **Hand-edit masks contract divergence**: turning `mermaid: true` into `features: ["mermaid"]` by hand only lets this build pass; the source still teaches the next person to write v1 keys.
3. **Delete ≠ equivalent**: among the seven boolean keys, a minority of `true` carry meaning; dropping them equals "articles that should render mermaid silently stop rendering".

**Likewise two things not to do**: change `.strict()` to `.passthrough()` (future genuinely mistyped fields would also silently pass); roll back article fields (v2's `/series/` depends on it). <!-- D-0166 "Not doing" -->

## 6. Contract evolution history (read before changing the contract)

- **v3**: Restored `toc`/`donate`/`author` and enabled `.strict()` — deleting optional fields by "usage 0" would shut down the entire site for consumers judged by `&&`. <!-- D-0020 -->
- **v4**: `features[]` landed; v1 seven boolean keys now converted by normalize. <!-- D-0045 -->
- **v5**: Added optional `series` / `seriesOrder`, contract compatibility only; no `/series/` routes built this cycle. <!-- D-0145 -->
- **v6**: Add optional `category`, no backfill required for existing content.<!-- D-0162 -->
- **v7**: `features` enum adds `reveal` (D-0211 real fix), additive compatibility, no backfill required; normalize concurrently consumes the 7th boolean key `reveal`.

**Additive first**: New fields are always optional + have defaults + no backfill required; before removing a field, first `grep` consumers, distinguish between "`&&` truthy check" and "`!== false`" two patterns — the former removes it and the whole site turns off.<!-- D-0020 · pitfalls §2.4 -->

## 7. Checklist for adding fields

1. Add in `src/content.config.ts` additively (optional + default + explicit regex/range).
2. If local articles already write this key — add contract first, then feature (stop the bleeding first, then discuss routing).
3. Run `check-content-contract.py` once, confirm `--show-keys` key count goes from 24 to 25 and content reports `0` unknown keys.
4. If rendering switch involved, check if template is `&&` or `!== false`, don't let default turn off the page.
5. Visual fixtures (`e2e/fixtures/pages-visual/content/article/*.md`) unaffected by new contract unless new field changes rendering — if changed, regenerate baselines on both platforms.
6. Write into `decision-log.md`: Contract changes must have a D-number, otherwise the next person reads "plan" as "fact".
