/**
 * M7-2a: interaction layer for sliding comment drawer.
 *
 * Dynamically imported only on first click of 'Expand comments' at ≤640; desktop inline comments never download this code.
 * Shell, breakpoint, and Waline lazy-load remain owned by WalineComment.astro; this only handles open/close,
 * overlay/Esc, scroll lock/restore, focus restore/trap. Keeps comment component's initial JS from growing due to drawer.
 */

const MOBILE_QUERY = "(max-width: 640px)";
const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface CommentDrawer {
    toggle: () => void;
    reset: () => void;
}

interface DrawerOptions {
    onShow: () => void;
    onHide: () => void;
}

export function initCommentDrawer(options: DrawerOptions): CommentDrawer | null {
    const drawer = document.getElementById("waline-drawer");
    if (!drawer) return null;

    let savedScrollY = 0;

    function setClosed() {
        drawer!.dataset.state = "closed";
        drawer!.removeAttribute("role");
        drawer!.removeAttribute("aria-modal");
        drawer!.removeAttribute("aria-labelledby");
        document.documentElement.classList.remove("comment-drawer-open");
    }

    function close(opts: { restoreFocus?: boolean; restoreScroll?: boolean } = {}) {
        const wasOpen = drawer!.dataset.state === "open";
        setClosed();
        options.onHide();
        if (!wasOpen) return;
        if (opts.restoreScroll !== false) window.scrollTo(0, savedScrollY);
        if (opts.restoreFocus !== false) {
            document.getElementById("waline-toggle")?.focus({ preventScroll: true });
        }
    }

    function open() {
        if (drawer!.dataset.state === "open") return;
        savedScrollY = window.scrollY;
        drawer!.dataset.state = "open";
        drawer!.setAttribute("role", "dialog");
        drawer!.setAttribute("aria-modal", "true");
        drawer!.setAttribute("aria-labelledby", "waline-drawer-title");
        document.documentElement.classList.add("comment-drawer-open");
        options.onShow();
        drawer!
            .querySelector<HTMLButtonElement>(".comment-drawer__close")
            ?.focus({ preventScroll: true });
    }

    drawer.querySelectorAll<HTMLElement>("[data-drawer-dismiss]").forEach((el) => {
        el.addEventListener("click", () => close());
    });

    // Focus trap: Tab / Shift+Tab cycle inside the drawer.
    drawer.addEventListener("keydown", (event) => {
        if (event.key !== "Tab" || drawer.dataset.state !== "open") return;
        const focusables = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (el) => el.offsetWidth > 0 || el.offsetHeight > 0,
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || drawer.dataset.state !== "open") return;
        event.preventDefault();
        close();
    });

    // Viewport crosses breakpoint: desktop must not retain fixed overlay.
    window.matchMedia(MOBILE_QUERY).addEventListener("change", (event) => {
        if (!event.matches && drawer.dataset.state === "open") {
            close({ restoreFocus: false });
        }
    });

    return {
        toggle() {
            if (drawer.dataset.state === "open") close();
            else open();
        },
        reset() {
            setClosed();
        },
    };
}
