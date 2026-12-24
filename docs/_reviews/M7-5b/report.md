# M7-5b · encrypted text unlock modal visual / a11y wrap-up

- Card: `t_ab6f9fea` (blog2 board)
- Conclusion: **done**; `encrypted-unlock.spec.ts` **10 passed / 0 failed**; type-check PASS, `gates:all` **8/8 PASS**, Perf **over=0**.

## Implementation

- `src/remark-plugin/rehype-encrypted.ts`
  - Encrypted block rendering changed to "gate card + native `<dialog>` + decryption landing + inline script".
  - Semantics: `role=dialog`, `aria-modal=true`, `aria-labelledby` / `aria-describedby`;
    Close button uses visually hidden text "Close" to avoid axe `label-content-name-mismatch`.
  - State: error state `role=alert` + `aria-invalid` + focus stays in input; on success close dialog,
    gate card disappears, focus lands on decrypted content (`tabindex=-1`).
  - Tab cycles within dialog; Esc / close button / click overlay three ways to close, focus returns to trigger button.
  - No new AES, no key format change; still reuse build-time `encryptContent` and existing blob format.
- `src/styles/pages/encrypted.css`
  - Desktop centered panel; ≤640 bottom full-width sheet; open state scroll lock; 0 animation under reduced-motion.
- `e2e/encrypted-unlock.spec.ts`
  - Use "production same-origin marker + CSS + inline script" fixture mounted into real article page, covering gate state (0 requests),
    open/close, focus trap, error state, success state, desktop/390 visual, axe light/dark, no leakage,
    plugin e2e.

## Acceptance

```text
encrypted-unlock.spec.ts   10 passed / 0 failed (21.6s)
type-check                 exit 0
gates:all                  8/8 PASS
perf-budget scan 751 pages, over=0
                           article JS p95 39.6 / CSS p95 41.9
```

## Evidence

- Screenshots: `docs/_reviews/M7-5b/screens/{unlock-desktop-light,unlock-desktop-dark,unlock-error-dark,unlock-mobile-390}.png`
- Note: worker run 194 timed out (1814s) then operator took over WIP (`c63bfe3`) and completed acceptance.

## Boundaries

Site content currently has no real encrypted blocks; this card uses fixture to verify production same-origin output, no demo ciphertext introduced.
