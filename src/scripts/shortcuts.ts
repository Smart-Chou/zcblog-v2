/**
 * M7-5a: interaction layer for the keyboard shortcut quick-reference dialog.
 *
 * It is `import()` only on the first press of `?` / `Ctrl-Cmd + /` (see ShortcutHelp.astro's persistent listener),
 * In the closed state, it downloads neither this chunk nor the overlay base.
 *
 * M2-5, close broadcast `[data-overlay="shortcuts"]`, focus restore all handled by base; dialog native provides
 * `aria-modal`, close broadcast `ovl:close`, and focus restoration are all handled by the base; dialog natively provides
 * Esc / Tab cycling / `::backdrop`; this module only handles open/close, scroll lock, and initial focus.
 */

import { open as openOverlay, close as closeOverlay } from "./overlay";

const DIALOG_ID = "shortcut-help";
const FALLBACK_OPENER_ID = "nav-menu-btn";

/** Same focusable selector table as overlay.ts / comment-drawer.ts */
const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let wired = false;
let savedOverflow: string | null = null;

function getDialog(): HTMLDialogElement | null {
    const el = document.getElementById(DIALOG_ID);
    return el instanceof HTMLDialogElement ? el : null;
}

/** Focus return target: the active element before opening; on initial page load the active element is body, falling back to the nav menu button (consistent with legacy quick-access entry) */
function resolveOpener(): HTMLElement | null {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && active.id !== DIALOG_ID)
        return active;
    return document.getElementById(FALLBACK_OPENER_ID);
}

function wire(dialog: HTMLDialogElement): void {
    if (wired) return;
    wired = true;

    dialog.querySelectorAll<HTMLElement>("[data-shortcut-close]").forEach((button) => {
        button.addEventListener("click", () => dialog.close());
    });

    // Focus trap: when the dialog has only a close button as a focusable element, Chromium's Tab escapes to the top-level panel
    //(overlays.spec's "Tab loop" criterion requires staying inside the overlay), so we close the loop ourselves.
    dialog.addEventListener("keydown", (event) => {
        if (event.key !== "Tab") return;
        const list = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (el) => el.getClientRects().length > 0,
        );
        if (list.length === 0) {
            event.preventDefault();
            dialog.focus({ preventScroll: true });
            return;
        }
        const first = list[0];
        const last = list[list.length - 1];
        const current = document.activeElement;
        const outside = !current || !dialog.contains(current);
        if (event.shiftKey && (outside || current === first)) {
            event.preventDefault();
            last.focus({ preventScroll: true });
        } else if (!event.shiftKey && (outside || current === last)) {
            event.preventDefault();
            first.focus({ preventScroll: true });
        }
    });

    // Overlay click: clicks on::backdrop redirect to the dialog itself (the panel is its child, so it doesn't count)
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
    });

    // Native Esc (cancel → close) and the three explicit closes above all converge here: remove marker + return focus + release scroll lock
    dialog.addEventListener("close", () => {
        closeOverlay(dialog);
        if (savedOverflow !== null) {
            document.documentElement.style.overflow = savedOverflow;
            savedOverflow = null;
        }
    });
}

function focusFirst(dialog: HTMLDialogElement): void {
    const target = dialog.querySelector<HTMLElement>("[data-shortcut-close]") ?? dialog;
    target.focus({ preventScroll: true });
}

export function openShortcutHelp(event?: KeyboardEvent): void {
    const target = event?.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    event?.preventDefault();

    const dialog = getDialog();
    if (!dialog || dialog.open) return;
    wire(dialog);

    const opener = resolveOpener();
    savedOverflow = document.documentElement.style.overflow;
    dialog.showModal();
    // passive: the base only sets the marker / records the return element; overlay, scroll, and focus are handled by the dialog and this module
    openOverlay(dialog, "shortcuts", { passive: true, returnTo: opener });
    document.documentElement.style.overflow = "hidden";
    focusFirst(dialog);
}

export function closeShortcutHelp(): void {
    const dialog = getDialog();
    if (dialog?.open) dialog.close();
}
