/**
 * Unified overlay base (M2-5 · O-01)
 *
 * All six share the same semantics and lifecycle, **closed state = 0 nodes / 0 requests / 0 initialization**:
 *  Search spotlight (Pagefind dialog, declarative hook via watchSearch)
 *  Share sheet (PostShare overlay, declarative hook, see ~/scripts/share)
 *  Lightbox (Fancybox container, declarative hook via watchLightbox)
 *  Navigation guard (/redirect/ page-level rectangle, see redirect.astro)
 *  Shortcut cheatsheet / gesture cheatsheet (panel in overlay-sheets.ts, lazy second import)
 *
 * Conventions:
 *  · Open state must have `[data-overlay="<name>"]`, closed state must not — sole e2e criterion.
 *  · Focus: record trigger element → restore on close; Tab traps inside scrim (native dialog delegated to browser).
 *  · Scroll: non-passive scrim locks html scroll (base.css scrollbar-gutter prevents jitter).
 *  · Close broadcasts `ovl:close`, host (e.g. share) syncs its own class / aria accordingly.
 * Hand-written focus trap (no third-party focus-trap lib): see trap(), line 13.
 */

type Opts = {
    /** Element to restore focus after close (defaults to activeElement before open) */
    returnTo?: HTMLElement | null;
    /** Element to focus after open (defaults to first focusable element) */
    focus?: HTMLElement | null;
    /** Lifecycle owned by third party (dialog / Fancybox): only manage markers and aria, do not touch focus / scroll / Esc */
    passive?: boolean;
    /** Fallback aria-label when accessible name missing (common with third-party dialog) */
    label?: string;
};

const FOCUSABLE =
    'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

let active: HTMLElement | null = null;
let restore: HTMLElement | null = null;

function focusables(root: HTMLElement): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0,
    );
}

export function open(el: HTMLElement, name: string, opts: Opts = {}): void {
    if (active === el) return;
    if (active) close(active);
    restore = opts.returnTo ?? (document.activeElement as HTMLElement | null);
    active = el;
    el.dataset.overlay = name;
    if (!el.hasAttribute("role")) el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    if (opts.label && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby"))
        el.setAttribute("aria-label", opts.label);
    if (opts.passive) return;
    // Non-passive scrim brings its own scrim (for in-page sheet); native dialog / Fancybox have their own backdrop
    if (!el.querySelector(".ovl__scrim")) {
        const scrim = document.createElement("div");
        scrim.className = "ovl__scrim";
        scrim.dataset.ovlClose = "";
        el.prepend(scrim);
        el.dataset.ovlScrim = "1";
    }
    document.documentElement.style.overflow = "hidden";
    (opts.focus ?? focusables(el)[0] ?? el).focus({ preventScroll: true });
}

export function close(el: HTMLElement): void {
    if (!el.hasAttribute("data-overlay")) return;
    if (el.dataset.ovlScrim) {
        el.querySelector(".ovl__scrim")?.remove();
        delete el.dataset.ovlScrim;
    }
    if (active === el) {
        active = null;
        document.documentElement.style.overflow = "";
        restore?.focus({ preventScroll: true });
        restore = null;
    }
    el.removeAttribute("data-overlay");
    el.removeAttribute("aria-modal");
    el.dispatchEvent(new CustomEvent("ovl:close"));
}

/** Cheatsheet panel lives in overlay-sheets (copy stays out of critical path) */
export function openSheet(name: "shortcuts" | "gestures", opener: HTMLElement): void {
    void import("./overlay-sheets").then((mod) => mod.render(name, opener));
}

/* ─────────────────────── Keyboard: Esc / Tab /? ─────────────────────── */

function trap(event: KeyboardEvent, root: HTMLElement): void {
    const list = focusables(root);
    if (list.length === 0) return;
    const current = document.activeElement as HTMLElement | null;
    const inside = !!current && root.contains(current);
    if (event.shiftKey && (!inside || current === list[0])) {
        event.preventDefault();
        list[list.length - 1].focus();
    } else if (!event.shiftKey && (!inside || current === list[list.length - 1])) {
        event.preventDefault();
        list[0].focus();
    }
}

function onKeydown(event: KeyboardEvent): void {
    if (active) {
        if (event.key === "Tab") {
            if (!(active instanceof HTMLDialogElement)) trap(event, active);
            return;
        }
        if (event.key === "Escape" && !(active instanceof HTMLDialogElement)) {
            event.preventDefault();
            close(active);
        }
        return;
    }
    // Global `?` → shortcut cheatsheet (no capture inside inputs or with modifiers)
    if (event.key !== "?" || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input,textarea,select,[contenteditable=true]")) return;
    const opener = document.getElementById("nav-menu-btn");
    if (!opener) return;
    event.preventDefault();
    openSheet("shortcuts", opener);
}

/* ─────────────────────── Declarative Hooks ─────────────────────── */

/** Pagefind: trigger button's aria-expanded is the authoritative open/close signal (module lazy-loaded, so MutationObserver) */
export function watchSearch(): void {
    const host = document.querySelector<HTMLElement>("pagefind-modal-trigger");
    if (!host || host.dataset.ovlWatch) return;
    host.dataset.ovlWatch = "1";
    const sync = () => {
        const button = host.querySelector("button");
        // dialog mounted inside <pagefind-modal> (not inside trigger), created on first open only
        const dialog = document.querySelector<HTMLDialogElement>("pagefind-modal dialog");
        if (!dialog) return;
        if (button?.getAttribute("aria-expanded") === "true")
            open(dialog, "search", {
                passive: true,
                returnTo: button,
                focus: dialog.querySelector<HTMLElement>(".pf-input"),
            });
        else close(dialog);
    };
    new MutationObserver(sync).observe(host, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["aria-expanded"],
    });
    // This module is the only one switched to lazy load: if load finishes while overlay already open, patch once here
    sync();
}

/** Fancybox: v5 mounts a <dialog class="fancybox__dialog"> on body, observe mount/unmount to mark */
export function watchLightbox(): void {
    const pick = (node: Node): HTMLElement | null =>
        node instanceof HTMLElement
            ? node.matches("dialog.fancybox__dialog")
                ? node
                : node.querySelector<HTMLElement>("dialog.fancybox__dialog")
            : null;
    const label = document.documentElement.lang.startsWith("en") ? "Image viewer" : "图片灯箱";
    const mark = (dialog: HTMLElement) => {
        open(dialog, "lightbox", { passive: true, label });
        // Fancybox puts aria-label on container div (no role → aria-prohibited-attr),
        // dialog already has a name, so strip this invalid annotation.
        dialog.querySelector(".fancybox__container")?.removeAttribute("aria-label");
    };
    new MutationObserver((records) => {
        for (const record of records) {
            for (const node of Array.from(record.addedNodes)) {
                const dialog = pick(node);
                if (dialog) mark(dialog);
            }
            for (const node of Array.from(record.removedNodes)) {
                const dialog = pick(node);
                if (dialog) close(dialog);
            }
        }
    }).observe(document.body, { childList: true });
    // Same: module lazy-loaded, if lightbox already open then patch mark
    const opened = document.querySelector<HTMLElement>("dialog.fancybox__dialog");
    if (opened) mark(opened);
}

const guarded = window as unknown as { __ovlBound?: boolean; __ovlLoaded?: boolean };
if (!guarded.__ovlBound) {
    guarded.__ovlBound = true;
    guarded.__ovlLoaded = true;
    document.addEventListener("keydown", onKeydown, true);
    document.addEventListener(
        "click",
        (event) => {
            const target = event.target as HTMLElement | null;
            if (!target) return;
            if (target.closest("[data-ovl-close]") && active) {
                event.preventDefault();
                close(active);
                return;
            }
            const opener = target.closest<HTMLElement>("[data-ovl-open]");
            if (opener) {
                event.preventDefault();
                openSheet(opener.dataset.ovlOpen as "shortcuts" | "gestures", opener);
            }
        },
        true,
    );
    watchLightbox();
}
