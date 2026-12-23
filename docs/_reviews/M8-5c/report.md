# M8-5c · Friend link application modal (steps / copy / issue template)

## Conclusion

Done. `/friends/`'s "Apply via GitHub" link upgraded to a native `<dialog>` modal:
Three-step instructions, copy each of the four fields + one-click copy all, visible fallback text on copy failure, Esc close and focus return.
Frontend holds no token, makes no GitHub API calls, does not commit on behalf, does not auto-merge; CTA only opens
`.github/ISSUE_TEMPLATE/friend-link.yml`。

## Implementation

- `src/components/UI/FriendApply.astro` (new): native `<dialog id="friend-apply" hidden>`;
  `aria-labelledby` points to the title; Chinese/English bilingual copy; field values come from `site` / `author`, not hard-coded.
- `src/scripts/overlay-sheets.ts`: upgrade `a.friends-gh` to `aria-haspopup="dialog"`;
  Without JS, still a direct link; no functional degradation. When open: `showModal()`; when closed: `close()` + `hidden`,
  Focus returns to the trigger link; on `navigator.clipboard` failure, select the text and show the message
  "Copy failed —... press ⌘/Ctrl + C" / Chinese equivalent copy; do not fail silently.
- `src/styles/pages/friends.css`: centered card on desktop, bottom-anchored sheet at ≤640, `[hidden]` explicit
  `display:none`, readable in dark mode.
- Incidental fix: `a.friends-gh` in dark mode `--color-fg-muted` only 3.49:1 → change
  `--color-fg-default` (body text contrast).

## Acceptance

- `pages-friends-m85c.spec.ts`：**12 passed / 0 failed**
  (open/close/Esc/focus restore; copy success/failure; 1440 centered + 390 sheet;
  0 horizontal overflow 375/768/1440 × closed/open; EN page uses the same overlay; 0 requests, links only point to template files;
  axe overlay and page light/dark: all serious=0).
- Evidence: `docs/_reviews/M8-5c/e2e.log`, `build.log`, `screens/` (5 screenshots).
- `type-check` exit 0。

## Boundaries

No new third-party requests, no changes to the fetch workflow, no new dependencies.
The request assertion in `pages-friends-m85c.spec.ts` compared network records before and after the "open overlay" step,
New request count = 0.

## Notes

M8-5a/5b changes land in the shared worktree in the same batch as 5c; commit all three cards together to avoid 5c being committed alone with
dependencies on uncommitted adapter / grid. `/friends/` page visual baselines must be refreshed together at the end of the M8 batch.
