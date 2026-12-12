/**
 * `?next=` 的值判定。SSR（unlock 页展示）与客户端（兑换后跳转）共用这一份，
 * 不再各写一套字符串判据。
 *
 * 为什么不是「以 / 开头、不以 // 开头、不含反斜杠」：URLSearchParams 会把
 * `%09` / `%0a` / `%0d` 解码成制表符与换行，三者都能通过那套字符串判据，
 * 而浏览器解析 URL 时会剥掉这些字符，`/%09/evil.example` 于是等价于
 * `//evil.example`，落到站外 origin。交给 URL 解析器判定，字符串形态就不再是入口。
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

    /* 同源 URL 的 pathname 仍可能是 `//host`（`http://self//evil`），直接赋给
       location.href 会被当成协议相对地址。只放行以单个 / 开头的路径。 */
    if (!target.pathname.startsWith("/") || target.pathname.startsWith("//")) return "";

    return target.pathname + target.search + target.hash;
}
