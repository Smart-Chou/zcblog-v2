/**
 * Footer Umami counter: real-time catch-up on visit (progressive enhancement, corresponds to Footer.astro)
 * - Static number rendered at build time (src/data/site-stats.json); this script only catches up on top of it
 * - Data pipeline is all public info: /api/share/{slug} → token, then carry
 *  x-umami-share-token / x-umami-share-context to call stats endpoint
 * - Fail silently (retain build-time number); write once per session (session cache reuse)
 * - View Transitions compatible: repaint with cached value on each astro:page-load; first load includes network refresh
 */

function formatNumber(num: number): string {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}m`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return String(num);
}

let inflight = false;

/**
 * Defer fetching count until browser idle (G4 / S3)
 * Previously requests fired on module load; these two requests took 8.2s in PSI critical path — a footer number shouldn't block first paint.
 * Static value rendered at build time; user never sees empty number.
 */
function schedule(fn: () => void): void {
    const w = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof w.requestIdleCallback === "function") {
        w.requestIdleCallback(fn, { timeout: 6000 });
    } else {
        setTimeout(fn, 3000);
    }
}

async function refresh(): Promise<void> {
    const el = document.querySelector<HTMLElement>("[data-umami-counter]");
    if (!el) return;

    const base = el.dataset.umamiBase?.replace(/\/+$/, "");
    const slug = el.dataset.umamiShare;
    const website = el.dataset.umamiWebsite;
    if (!base || !slug || !website) return;

    // Session cache: reuse on success within session, avoid duplicate requests on each navigation
    const cacheKey = `zcblog:umami-views:${slug}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
        el.textContent = cached;
        return;
    }
    if (inflight) return;
    inflight = true;

    try {
        const shareRes = await fetch(`${base}/api/share/${slug}`);
        if (!shareRes.ok) return;
        const share = (await shareRes.json()) as { token?: string; shareId?: string };
        if (!share.token || !share.shareId) return;

        const statsRes = await fetch(
            `${base}/api/websites/${website}/stats?startAt=0&endAt=${Date.now()}`,
            {
                headers: {
                    "x-umami-share-token": share.token,
                    "x-umami-share-context": share.shareId,
                },
            },
        );
        if (!statsRes.ok) return;
        const stats = (await statsRes.json()) as { pageviews?: number };
        if (typeof stats.pageviews !== "number" || stats.pageviews <= 0) return;

        sessionStorage.setItem(cacheKey, formatNumber(stats.pageviews));
        const el2 = document.querySelector<HTMLElement>("[data-umami-counter]");
        if (el2) el2.textContent = formatNumber(stats.pageviews);
    } catch {
        /* Silent: retain build-time number */
    } finally {
        inflight = false;
    }
}

// Module-level bind once (script may be re-evaluated under View Transitions)
const umamiGlobal = window as unknown as { __zcblogUmamiCounterBound?: boolean };
if (!umamiGlobal.__zcblogUmamiCounterBound) {
    umamiGlobal.__zcblogUmamiCounterBound = true;
    document.addEventListener("astro:page-load", () => schedule(() => void refresh()));
}
if (document.readyState !== "loading") {
    schedule(() => void refresh());
} else {
    document.addEventListener("DOMContentLoaded", () => schedule(() => void refresh()));
}
