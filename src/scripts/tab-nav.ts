/**
 * 页内 tab 切换（豆瓣页：书籍/影视/音乐；番组页：动画/书籍/音乐/游戏/影视）。
 *
 * 为什么不写在组件里（D-0080）：
 * 组件里的 `<script type="module">` 会被 Astro 内联进 `<head>`，而 swup 的 head 插件
 * 只搬运 `link[rel=stylesheet] / script[src] / style` —— **内联 module 脚本在 SPA 换页时
 * 既不会被插入新 head、也不会被执行**。于是从别的页面点进 /douban/，tab 点了完全没反应
 * （直开或强刷却正常，这正是用户报告的「豆瓣页切不了」）。
 * 放进 BaseLayout 的常驻模块 + 事件委托，直开、换页、回退三条路径都成立。
 */

const BTN = "[data-tab]";

/** roving tabindex：进入 tablist 时只有当前选中的 tab 可 Tab 到。 */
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
    // 为 douban-tabs-keyboard 铺路：豆瓣页与番组页共用同一套 roving tabindex 约定。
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
        // 卡片图是懒加载的（data-src），切到该 tab 才真正取图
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

/** 首屏 / 换页后：把「当前 active 的按钮」与实际显示同步一次（番组页初始靠内联 display） */
function sync(): void {
    document.querySelectorAll<HTMLElement>(".tab-nav").forEach((nav) => {
        const root = nav.closest("main") ?? document.body;
        if (!nav.querySelector(".bangumi-section") && !root.querySelector(".bangumi-section"))
            return;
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
        const id = active?.getAttribute("data-tab");
        if (id) bangumiActivate(root, id);
        syncTabIndex(document);
    });
}

/** `#tab-<id>` / `?tab=<id>` 只作为初始选中提示；切 tab 不写回 URL。 */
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

// 委托：按钮随 <main> 被替换，绑在 document 上永远有效，且只绑一次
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
