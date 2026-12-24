/**
 * Value determination for `?next=`. SSR (unlock page display) and client (post-redemption redirect) share this one,
 * no longer each writing a separate set of string criteria.
 *
 * Why not 'starts with /, does not start with //, contains no backslash': URLSearchParams decodes
 * `%09` / `%0a` / `%0d` into tabs and newlines, all three pass that string check;
 * `/%09/evil.example`, lands on external origin. Delegate to URL parser, string shape no longer gate.
 * `//evil.example` lands on an off-site origin. Let the URL parser decide; string shape is no longer the entry point.
 */
export function safeNextPath(raw: string | null | undefined, origin: string): string {
    if (!raw) return "";

    let base: URL;
    let target: URL;
    try {
        base = new URL(origin);
        target = new URL(raw, base);
    } catch {
        return "";
    }

    if (target.protocol !== "http:" && target.protocol !== "https:") return "";
    if (target.origin !== base.origin) return "";

    /* A same-origin URL's pathname can still be `//host` (`http://self//evil`), assigned directly to
       // `location.href` is treated as a protocol-relative URL. Only paths starting with a single `/` are allowed. */
    if (!target.pathname.startsWith("/") || target.pathname.startsWith("//")) return "";

    return target.pathname + target.search + target.hash;
}
