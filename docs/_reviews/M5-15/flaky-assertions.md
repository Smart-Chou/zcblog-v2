# H-11 companion · Fix two timing-fragile assertions

**Date**: 2026-11-20
**Scope**: `e2e/encrypted-unlock.spec.ts:147`, `e2e/annotations-hud.spec.ts:298`
**Principle**: **Fix the race, not the criteria**. Both tolerances remain original values (`toHaveLength(0)` / `<= 2`).

---

## 1. `encrypted-unlock.spec.ts` — "0 requests" count race

### Symptom

"Gate state: only entry button, dialog closed, 0 requests" occasionally fails. This assertion compares **two pages**:
Baseline page (no fixture) vs. fixture page; the fixture page must not add any requests.

### Issue with original implementation

```ts
target.on("request", onReq);
if (withFixture) await mount(target);
else { await target.goto(ARTICLE); /* … */ }
armed = true;
await target.waitForTimeout(1200);   // ← Fixed window
```

Both sides use "navigation complete → immediately armed → fixed 1200ms wait", but **navigation completion times differ**.
If lazy-loaded chunks (swup prefetch, fancybox, umami analytics) fall within the baseline window but outside the fixture window,
they are flagged as "requests added by fixture".

### Fix method

**Align the starting lines**: wait for network idle on each side, then start timing from the same state.

```ts
// Normalize start point: wait for network idle on both sides before counting "new" requests
await target.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => undefined);
target.on("request", onReq);
armed = true;
await target.waitForTimeout(800);
armed = false;          // ← Incidental: stop recording immediately after window ends to prevent requests during subsequent assertions from mixing in
target.off("request", onReq);
```

`networkidle` timeout is not treated as an error (analytics may have sporadic long polls); it is only for aligning start lines.
**Criteria unchanged**: New requests within the measurement window must still be 0.

---

## 2. `annotations-hud.spec.ts` — scroll restore offset is a constant 21px

This one was harder than the last; took two wrong turns, so I'm writing it down.

### Symptom

The "390 drawer... scroll lock and restore" test flakes red, with a **fixed 21px difference**:

```
Error: after closing drawer, should return to original scroll position 1013
Expected: <= 2
Received:    21
```

A constant 21px doesn't look like a random race. Ran 6 rounds in a row: **R1–R3 all green, R4–R6 red every time**,
Always 21.

### Wrong turn one: assumed it was "reading too early"

The original code did `scrollTo(...)`, then `waitForTimeout(120)` read `scrollY` right away.
I switched to "wait two frames, then read"; still intermittent. **So it wasn't reading too early.**

### Wrong turn two: assumed the product's restore had a bug

`src/scripts/scroll-lock.ts` is only 19 lines, and the logic looks fine:

```ts
export function unlockScroll() {
    /* Clears the lock styles from body/html */
    window.scrollTo(0, scrollY);   // scrollY is a module-level variable recorded when lockScroll() ran
}
```

So I wrote a probe to reproduce the full flow, logging `scrollY`, `scrollHeight`, and `body.top` at each stage of open/close.
**Conclusion: `netDelta: 0` — the product's restore is accurate.** The probe opened and closed 5 times in a row; each time it landed exactly back at the pre-lock position.

### Real cause: the assertion took the wrong baseline

The probe exposed the key frame:

```json
{ "targetY": 1013, "beforeClick": 1034, "afterClose": 1034, "netDelta": 0 }
```

After `scrollTo(0, 1013)` ran, the page **moved itself to 1034 again** (a 21px difference).
The cause is `block.scrollIntoView({block:"center"})` in `addHighlight()`
and image/font loading keeps pushing the layout — scrollY is a **moving target**.

So:

- The assertion recorded `scrolled = 1013` (the **phantom value** from before the click)
- The `lockScroll()` position the product recorded = **1034** (the true value)
- After unlock, back to 1034 → compared with 1013 → constant 21px difference

**The product wasn't wrong — the assertion used a stale value as its baseline.**

### Fix: take the baseline from the position the product actually recorded

`lockScroll()` wrote the actual position into `document.body.style.top = "-1034px"`.
That is the value the product promises to restore. Updated assertion:

```ts
// After opening the drawer, take the baseline from the position recorded in lockScroll
const locked = await page.evaluate(() => ({
    html: document.documentElement.style.overflow,
    body: document.body.style.position,
    top: document.body.style.top,
}));
expect(locked.top, "Scroll lock should record position on open").toMatch(/^-\d+px$/);
const lockedY = Math.abs(Number.parseInt(locked.top.replace(/[^\d-]/g, ""), 10));
expect(lockedY, `Abnormal position recorded by scroll lock:${locked.top}`).toBeGreaterThan(0);

// After closing, wait for it to return to lockedY
await expect.poll(
    async () => {
        const now = await page.evaluate(() => Math.round(window.scrollY));
        return Math.abs(now - lockedY);
    },
    { message: `Drawer should return to pre-lock position on close ${lockedY}`, timeout: 3000 },
).toBeLessThanOrEqual(2);
```

**The criterion is actually stronger**:

- Previously, it only verified "returned to some guessed position"
- Now it additionally verifies "`lockScroll()` actually recorded the position" (`top` must match `-Npx` and N > 0) —
  This catches real bugs where "locking fails/position not recorded," which the previous method missed.

---

## 3. Methodology Lessons

1. **"Constant difference" is not a race condition; it is a measurement error.** Race conditions manifest as inconsistent or intermittent values;
   a consistent difference (21px) every time indicates a stable incorrect assumption.
2. **Probes should target "what the product recorded," not "what I assumed it recorded."**
   `body.style.top` saved the day this time — a single line of `evaluate` ended the debate.
3. **Prove the product is correct before fixing assertions.** I used probes to toggle 5 times with `netDelta: 0`,
   only then could I conclude the issue was on the assertion side. Modifying assertions without verification is equivalent to masking real bugs.
