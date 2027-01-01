/** In-page tab switching (Douban/Bangumi), kept in BaseLayout as a resident delegated module: Astro inlines a component's
 *  `<script type="module">` and swup's head plugin only transfers stylesheet/external script, so it would never run after SPA navigation. */

const BTN = "[data-tab]";

/** Roving tabindex: only the currently selected tab is reachable by Tab when entering the tablist. */
function syncTabIndex(root: ParentNode): void {
    root.querySelectorAll<HTMLElement>(".tab-nav .tab-btn[data-tab]").forEach((btn) => {
        btn.tabIndex = btn.getAttribute("aria-selected") === "true" ? 0 : -1;
    });
}

function safeImageSrc(raw: string | null): string {
    if (!raw) return "";
    try {
        const url = new URL(raw, location.href);
        if (url.protocol !== "http:" && url.protocol !== "https:") return "";
        return url.href;
    } catch {
        return "";
    }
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
            const src = safeImageSrc(img.getAttribute("data-src"));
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
