<!-- Read CONTRIBUTING.md before opening a PR. Keep one PR focused on one change. -->

## Change type

- [] Bug fix (non-breaking change)
- [] New feature (non-breaking change)
- [] Breaking change (modifies component props / content contract / token names, requiring synchronous updates to callers)
- [] Documentation (`README.md` / `AGENTS.md` / `rules/` / `docs/`)
- [] Other (please specify):

## Self-checklist

- [] I have read `CONTRIBUTING.md`; new features or design changes first opened an issue and received maintainer confirmation (typos and documentation fixes are exempt).
- [] `pnpm lint` passed (output pasted below under "How to verify").
- [] `pnpm type-check` passed.
- [] `pnpm test:unit` passed; the line for `Tests N passed (N)` is pasted.
- [] `pnpm gates:all` passed; if there are known red items (e.g., O1 in `verify-overlay`), they are explained separately as not introduced by this change.
- [] All files in `git diff --stat` are relevant to this purpose, with no formatting rewrites or unrelated files mixed in.
- [] Local articles under `src/content/article/` are committed with their related assets; no build artifacts such as `dist/`, `packages/tokens/tokens.css`, `public/icons.svg` were committed.
- [] No second copy of counts (component count, test case count, screenshot count) was hand-copied into documentation, assertions, or gates. All counts reference command output.
- [] UI changes: screenshots for both light and dark themes are attached, and it is stated whether the visual baseline was regenerated and which sets were re-rendered.
- [] Token changes: explain the ratchet count change for `pnpm gates:surfaces` (why the new usage cannot reuse existing semantic tokens).
- [] Breaking changes: a "Migration Method" is written below.

## Related issues

<!-- Example: Closes #123. For a bug fix without an issue, write "None". -->

## What changed

<!-- State the purpose in one sentence, then list the key changes. Do not enumerate the diff file by file. -->

## How to verify

<!-- Paste commands and the final summary line; do not just write "ran locally". Example:
pnpm test:unit  → Tests 163 passed (163)
pnpm gates:all  → RESULT PASS
-->

```text
(Paste command and last few lines of output)
```

## Screenshots (required for UI changes)

<!-- Include one light-theme and one dark-theme screenshot, with before / after side by side. Remove this section for logic-only changes. -->
