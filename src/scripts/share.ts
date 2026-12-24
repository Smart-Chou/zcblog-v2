/**
 * Share client enhancement (maps to PostShare.astro).
 * - WeChat QR overlay toggle (outside click / Esc to close)
 * - Copy link (Clipboard API, fallback execCommand)
 * - System share (navigator.share; button only on touch devices)
 * - In-app WeChat browser: change WeChat entry to "tap top-right" hint; hide system share
 * - Umami tracking (share event)
 * View Transitions compat: document-level event delegation + single module registration.
 * M2-5: WeChat overlay plugged into overlay base ([data-overlay="share"] / focus return / Tab trap / scrim).
 *  Base lazy import(): never clicked share = no overlay module download = zero init.
 */

type OverlayModule = typeof import("./overlay");
let overlayModule: OverlayModule | null = null;
const loadOverlay = () => import("./overlay").then((mod) => (overlayModule = mod));

/**
 * QR code switched to on-demand render (HTML weight reduction).
 *
 * Previously uqr inlined QR into every article HTML at build — 10.4KB per post (410×410 path data),
 * 6% of article page HTML, yet overlay invisible until "WeChat" clicked. Now on-demand `import("uqr")`:
 * Closed state: 0 requests, 0 bytes HTML; click triggers ~2KB gz lazy chunk.
 * No third-party QR service (e2e has assertion).
 */
type UqrModule = typeof import("uqr");
let uqrModule: UqrModule | null = null;

async function renderQr(pop: HTMLElement, root: HTMLElement) {
    const box = pop.querySelector<HTMLElement>("[data-share-qr]");
    if (!box || box.dataset.qrReady === "1") return;
    const url = root.dataset.shareUrl || location.href;
    try {
        uqrModule ??= await import("uqr");
        box.innerHTML = uqrModule.renderSVG(url, { ecc: "M", border: 4 });
        box.dataset.qrReady = "1";
    } catch {
        /* QR is enhancement: if chunk fails to load, overlay still works (copy link / system share / close). */
    }
}

const isWeChatBrowser = /MicroMessenger/i.test(navigator.userAgent);

/**
 * M7-3c: Poster preview lazy-loaded.
 *
 * `<img data-share-poster="<slug>">` has **no src** in HTML (otherwise closed state would fetch
 * ~1MB 1200×1600 PNG). Src written on overlay open; on failure (article lacks poster artifact)
 * mark pop posterState=missing; CSS hides preview, card falls back to single column — no broken image.
 */
function setPoster(pop: HTMLElement) {
    const img = pop.querySelector<HTMLImageElement>("[data-share-poster]");
    if (!img || img.dataset.posterState === "loading" || img.dataset.posterState === "ready")
        return;
    const slug = img.dataset.sharePoster || "";
    if (!slug) return;
    img.dataset.posterState = "loading";
    const base = import.meta.env.BASE_URL || "/";
    img.addEventListener(
        "load",
        () => {
            img.dataset.posterState = "ready";
            pop.dataset.posterState = "ready";
        },
        { once: true },
    );
    img.addEventListener(
        "error",
        () => {
            img.dataset.posterState = "missing";
            pop.dataset.posterState = "missing";
            img.removeAttribute("src");
        },
        { once: true },
    );
    img.src = `${base}poster/${encodeURIComponent(slug)}.png`;
}

type UmamiTracker = { track: (name: string, data?: Record<string, unknown>) => void };

/**
 * Report share event (Umami).
 * Note: if umami runs in Web Worker (previous Partytown integration),
 * No window.umami on the main thread. Use tracker first; if missing, POST directly to /api/send with the same payload as the official tracker.
 * Domain guard matches tracker's data-domains behavior (dev/localhost silently skipped).
 */
function track(platform: string) {
    const umami = (window as unknown as { umami?: UmamiTracker }).umami;
    if (umami?.track) {
        umami.track("share", { platform });
        return;
    }
    const el = document.querySelector<HTMLScriptElement>("script[data-website-id]");
    const website = el?.dataset.websiteId;
    if (!el || !website) return;
    const domains = (el.dataset.domains ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    if (domains.length > 0 && !domains.includes(location.hostname)) return;
    const payload = {
        website,
        screen: `${screen.width}x${screen.height}`,
        language: navigator.language,
        title: document.title,
        hostname: location.hostname,
        url: location.href,
        referrer: document.referrer.startsWith(location.origin) ? "" : document.referrer,
        name: "share",
        data: { platform },
    };
    void fetch(`${new URL(el.src).origin}/api/send`, {
        keepalive: true,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "event", payload }),
        credentials: "omit",
    }).catch(() => {});
}

function closeWrap(wrap: Element) {
    wrap.classList.remove("open");
    wrap.querySelector("[data-share-action='wechat']")?.setAttribute("aria-expanded", "false");
    const pop = wrap.querySelector<HTMLElement>(".share-pop");
    pop?.setAttribute("aria-hidden", "true");
    if (!pop) return;
    if (overlayModule) overlayModule.close(pop);
    else {
        // Base not yet loaded (overlay opened then immediately closed): just clear flag, ensure zero [data-overlay] in closed state.
        pop.removeAttribute("data-overlay");
        pop.removeAttribute("aria-modal");
    }
}

function closeAllPops() {
    document.querySelectorAll(".share-wechat-wrap.open").forEach(closeWrap);
}

async function copyText(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        /* Take fallback path. */
    }
    try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const ok = document.execCommand("copy");
        textarea.remove();
        return ok;
    } catch {
        return false;
    }
}

function copyFeedback(button: Element) {
    button.classList.add("copied");
    window.setTimeout(() => button.classList.remove("copied"), 1400);
}

/** "Copy short link" status line: reset to empty on every overlay open, avoids stale fallback copy from previous session. */
function resetShortlinkNote(root: HTMLElement) {
    const note = root.querySelector<HTMLElement>("[data-share-note]");
    if (!note) return;
    note.textContent = "";
    note.removeAttribute("data-tone");
}

/**
 * M7-3c: "Copy short link".
 *
 * This site has no short-link service (this card explicitly uses no third-party services), so **do not fabricate short links**: what gets copied is
 * canonical URL, and the status line explicitly says "No short-link service; full article link copied".
 * When clipboard access is denied, there is visible feedback too (prompting manual copy) — no silent failure.
 */
function handleShortlink(actionEl: Element, root: HTMLElement) {
    const url = root.dataset.shareUrl || location.href;
    const note = root.querySelector<HTMLElement>("[data-share-note]");
    void copyText(url).then((ok) => {
        if (ok) {
            copyFeedback(actionEl);
            track("shortlink");
        }
        if (!note) return;
        note.dataset.tone = ok ? "degraded" : "error";
        note.textContent = ok
            ? (root.dataset.shareShortlinkDegraded ?? "")
            : (root.dataset.shareShortlinkError ?? "");
    });
}

function handleAction(actionEl: Element, root: HTMLElement) {
    const action = actionEl.getAttribute("data-share-action");
    if (action === "wechat") {
        const wrap = actionEl.closest(".share-wechat-wrap");
        if (!wrap) return;
        document.querySelectorAll(".share-wechat-wrap.open").forEach((other) => {
            if (other !== wrap) closeWrap(other);
        });
        const open = wrap.classList.toggle("open");
        actionEl.setAttribute("aria-expanded", String(open));
        const pop = wrap.querySelector<HTMLElement>(".share-pop");
        pop?.setAttribute("aria-hidden", String(!open));
        if (open && pop) {
            track("wechat");
            void renderQr(pop, root);
            setPoster(pop);
            resetShortlinkNote(root);
            void loadOverlay().then((mod) => {
                // Click anywhere outside overlay → dismiss.
                if (wrap.classList.contains("open"))
                    mod.open(pop, "share", {
                        returnTo: actionEl as HTMLElement,
                        focus: pop.querySelector<HTMLElement>("[data-share-close]"),
                    });
            });
        } else {
            closeWrap(wrap);
        }
        return;
    }
    if (action === "copy") {
        void copyText(root.dataset.shareUrl || location.href).then((ok) => {
            if (ok) {
                copyFeedback(actionEl);
                track("copy");
            }
        });
        return;
    }
    if (action === "shortlink") {
        handleShortlink(actionEl, root);
        return;
    }
    if (action === "native") {
        const url = root.dataset.shareUrl || location.href;
        const title = root.dataset.shareTitle || document.title;
        if (typeof navigator.share === "function") {
            navigator.share({ title, url }).catch(() => {});
        }
        track("native");
    }
}

function onDocumentClick(event: Event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const root = target.closest<HTMLElement>("[data-post-share]");
    const actionEl = root && target.closest("[data-share-action]");
    if (root && actionEl) {
        handleAction(actionEl, root);
        if (actionEl.getAttribute("data-share-action") === "wechat") return;
    }

    const platformEl = root && target.closest("[data-share-platform]");
    if (platformEl) {
        track(platformEl.getAttribute("data-share-platform") || "unknown");
    }

    // Click anywhere outside the overlay → dismiss
    document.querySelectorAll(".share-wechat-wrap.open").forEach((wrap) => {
        if (!wrap.contains(target)) closeWrap(wrap);
    });
}

function onDocumentKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") closeAllPops();
}

/** Per-page initialization: system share button/WeChat entry visibility, WeChat in-app UA special case */
function initShareUi() {
    const canNativeShare = typeof navigator.share === "function";
    const coarsePointer = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;

    document.querySelectorAll<HTMLElement>("[data-post-share]").forEach((root) => {
        const wechatWrap = root.querySelector<HTMLElement>(".share-wechat-wrap");
        const nativeBtn = root.querySelector<HTMLElement>(".share-icon--native");

        // M2-5: Shortcut cheatsheet dialog interaction layer.
        root.querySelectorAll<HTMLElement>(".share-pop").forEach((pop) => {
            if (pop.dataset.ovlSync) return;
            pop.dataset.ovlSync = "1";
            pop.addEventListener("ovl:close", () => {
                pop.closest(".share-wechat-wrap")?.classList.remove("open");
                wechatWrap
                    ?.querySelector("[data-share-action='wechat']")
                    ?.setAttribute("aria-expanded", "false");
                pop.setAttribute("aria-hidden", "true");
            });
        });

        if (isWeChatBrowser) {
            // In WeChat: keep the WeChat entry point (triggers the "tap the top-right corner" prompt), hide system sharing
            wechatWrap?.setAttribute("data-in-wechat", "1");
            wechatWrap?.classList.remove("share-hidden");
            nativeBtn?.classList.remove("share-visible");
            return;
        }
        if (coarsePointer) {
            // Touch devices (phones/tablets): the same phone can't scan its own screen.
            // When a poster exists, the entry is renamed to "Share Poster" (the overlay now mainly contains poster + download + platforms),
            // QR code is hidden via CSS for [data-share-mode="poster"]; without a poster, the old behavior remains (hidden).
            if (root.dataset.shareSlug) {
                wechatWrap?.classList.remove("share-hidden");
                root.dataset.shareMode = "poster";
                const btn = wechatWrap?.querySelector<HTMLElement>("[data-share-action='wechat']");
                const label = root.dataset.sharePosterLabel;
                if (btn && label) {
                    btn.setAttribute("aria-label", label);
                    btn.title = label;
                }
            } else {
                wechatWrap?.classList.add("share-hidden");
            }
            nativeBtn?.classList.toggle("share-visible", canNativeShare);
        } else {
            wechatWrap?.classList.remove("share-hidden");
            delete root.dataset.shareMode;
            nativeBtn?.classList.remove("share-visible");
        }
    });
}

// Attach a window-level guard against duplicate bindings: the script may be inlined and re-executed after navigation
const shareGlobal = window as unknown as { __zcblogShareBound?: boolean };
if (!shareGlobal.__zcblogShareBound) {
    shareGlobal.__zcblogShareBound = true;
    document.addEventListener("astro:page-load", initShareUi);
    document.addEventListener("click", onDocumentClick);
    document.addEventListener("keydown", onDocumentKeydown);
}
if (document.readyState !== "loading") {
    initShareUi();
} else {
    document.addEventListener("DOMContentLoaded", initShareUi);
}
