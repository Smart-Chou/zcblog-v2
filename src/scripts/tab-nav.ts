/**
 * In-page tab switching (Douban page: Books/Movies/Music; Bangumi page: Anime/Books/Music/Games/Movies).
 *
 * Why not put it in the component (D-0080):
 * Astro will inline `<script type="module">` from the component into `<head>`, while swup's head plugin
 * Only carry `link[rel=stylesheet] / script[src] / style` — **inline module scripts on SPA navigation
 * It will neither insert a new head nor execute**. So clicking the tab after navigating to /douban/ from another page does nothing
 * (Direct open or hard refresh works fine — this is the reported "Douban page tabs don't switch" issue.)
 * Put it in BaseLayout as a resident module with event delegation; direct open, navigation, and back navigation all work.
 */

const BTN = "[data-tab]";

/** Roving tabindex: only the currently selected tab is reachable by Tab when entering the tablist. */
function syncTabIndex(root: ParentNode): void {
    root.querySelectorAll<HTMLElement>(".tab-nav .tab-btn[data-tab]").forEach((btn) => {
        btn.tabIndex = btn.getAttribute("aria-selected") === "true" ? 0 : -1;
    });
}

function doubanActivate(root: ParentNode, id: string): void {
    root.querySelectorAll<HTMLElement>(".tab-btn[data-tab]").forEach((btn) => {
        const on = btn.getAttribute("data-tab") === id;
        btn.classList.toggle("active", on);
        btn.setAttribute("aria-selected", String(on));
    });
    root.querySelectorAll<HTMLElement>(".tab-section[data-section]").forEach((sec) => {
        sec.classList.toggle("hidden", sec.getAttribute("data-section") !== id);
    });
    // Paving the way for douban-tabs-keyboard: Douban page and program page share the same roving tabindex convention.
    syncTabIndex(root);
}

function bangumiActivate(root: ParentNode, id: string): void {
    root.querySelectorAll<HTMLElement>(".tab-btn[data-tab]").forEach((btn) => {
        const on = btn.getAttribute("data-tab") === id;
        btn.classList.toggle("active", on);
        btn.setAttribute("aria-selected", String(on));
    });
    root.querySelectorAll<HTMLElement>(".bangumi-section").forEach((sec) => {
        const on = sec.getAttribute("data-section") === id;
        sec.style.display = on ? "block" : "none";
        if (!on) return;
        // Card images are lazy-loaded (data-src); they are only fetched when the tab is switched to
        sec.querySelectorAll<HTMLImageElement>("img[data-src]").forEach((img) => {
            const src = img.getAttribute("data-src");
            if (src) {
                img.src = src;
                img.removeAttribute("data-src");
            }
        });
    });
    const paginate = (window as unknown as { initPagination?: () => void }).initPagination;
    if (typeof paginate === "function") paginate();
    syncTabIndex(root);
}

function activate(btn: HTMLElement): void {
    const id = btn.getAttribute("data-tab");
    if (!id) return;
    const root = btn.closest("main") ?? document.body;

    if (root.querySelector(".bangumi-section")) bangumiActivate(root, id);
    else if (root.querySelector(".tab-section[data-section]")) doubanActivate(root, id);
}

/** On first load / after page change: sync display based on the URL hint or the current active tab; the Douban and Bangumi pages share the same dispatch logic. */
function sync(): void {
    document.querySelectorAll<HTMLElement>(".tab-nav").forEach((nav) => {
        const requestedId = initialTabId();
        const requested = requestedId
            ? Array.from(nav.querySelectorAll<HTMLElement>(".tab-btn[data-tab]")).find(
                  (btn) => btn.getAttribute("data-tab") === requestedId,
              )
            : undefined;
        const active =
            requested ??
            nav.querySelector<HTMLElement>(".tab-btn[data-tab].active") ??
            nav.querySelector<HTMLElement>(".tab-btn[data-tab]");
        // activate() distinguishes.bangumi-section /.tab-section itself; returns early if neither exists.
        if (active) activate(active);
        syncTabIndex(document);
    });
}

/** `#tab-<id>` / `?tab=<id>` serve only as initial selection hints; tab switches do not write back to the URL. */
function initialTabId(): string | null {
    const hash = location.hash.replace(/^#/, "");
    const fromHash = hash.startsWith("tab-") ? hash.slice(4) : "";
    const fromQuery = new URLSearchParams(location.search).get("tab") ?? "";
    return fromHash || fromQuery || null;
}

const KEYS = new Set(["ArrowLeft", "ArrowRight", "Home", "End"]);

document.addEventListener("keydown", (event) => {
    if (!KEYS.has(event.key)) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const btn = (event.target as HTMLElement | null)?.closest<HTMLElement>(".tab-btn[data-tab]");
    if (!btn) return;
    const nav = btn.closest(".tab-nav");
    if (!nav) return;
    const tabs = Array.from(nav.querySelectorAll<HTMLElement>(".tab-btn[data-tab]"));
    if (tabs.length < 2) return;
    event.preventDefault();

    const index = tabs.indexOf(btn);
    const next =
        event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : event.key === "ArrowRight"
                ? (index + 1) % tabs.length
                : (index - 1 + tabs.length) % tabs.length;

    const target = tabs[next];
    activate(target);
    target.focus({ preventScroll: false });
});

// Delegation: buttons are replaced with <main>, binding on document stays valid forever and runs only once.
document.addEventListener("click", (event) => {
    const target = event.target as HTMLElement | null;
    const btn = target?.closest?.<HTMLElement>(BTN);
    if (!btn) return;
    activate(btn);
});

document.addEventListener("astro:page-load", sync);
if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", sync, { once: true });
else sync();
