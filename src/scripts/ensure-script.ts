/**
 * Load script from CDN on demand, auto-dedupe.
 * @param src script URL
 * @param integrity SRI hash (optional, strongly recommended to prevent CDN hijacking)
 */
export function ensureScript(src: string, integrity?: string): Promise<void> {
    return new Promise((resolve) => {
        if (document.querySelector(`script[src="${src}"]`)) {
            resolve();
            return;
        }
        const s = document.createElement("script");
        // crossorigin must be set before src
        if (integrity) {
            s.crossOrigin = "anonymous";
            s.integrity = integrity;
        }
        s.src = src;
        s.onload = () => resolve();
        document.head.appendChild(s);
    });
}

/**
 * Load stylesheet from CDN on demand, auto-dedupe.
 * @param href stylesheet URL
 * @param id optional ID for deduplication
 * @param integrity SRI hash (optional, strongly recommended)
 */
export function ensureLink(href: string, id?: string, integrity?: string): void {
    const selector = id ? `link[href="${href}"], link[id="${id}"]` : `link[href="${href}"]`;
    if (document.querySelector(selector)) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    if (integrity) {
        l.crossOrigin = "anonymous";
        l.integrity = integrity;
    }
    l.href = href;
    if (id) l.id = id;
    document.head.appendChild(l);
}
