/**
 * 主导航解析（M6-1 / 页头内联导航）
 *
 * 同一份 `navLinks` 现在有两个出口：
 * - 页头内联导航（≥1280）只放 8 条高频入口，避免 17 条链接撑爆 1140 外框；
 * - 下拉菜单保留全部 17 条，小屏和低频页面仍可达。
 *
 * 这里集中 build 期的 href / 文案 / 高亮口径，Nav.astro 与 Header.astro
 * 不再各自抄一份。运行期换页后的高亮重算仍在 Nav.astro 的 script 里，
 * 判据与 `isNavActive` 保持一致。
 */
import { navLinks, type NavLink } from "~/config";
import { t, hasLocaleRoute, type Locale } from "~/utils/i18n";

export interface ResolvedNavItem {
    href: string;
    label: string;
    active: boolean;
}

// href → i18n key 映射（href 以中文路径为准，en 页面统一加 /en 前缀）
export const navKeyMap: Record<string, string> = {
    "/": "nav.home",
    "/blog/1/": "nav.blog",
    "/talks/": "nav.talks",
    "/albums/": "nav.albums",
    "/bangumi/": "nav.bangumi",
    "/friends/": "nav.friends",
    "/archives/": "nav.archives",
    "/tags/": "nav.tags",
    "/services/": "nav.services",
    "/radio/": "nav.radio",
    "/projects/": "nav.projects",
    "/skills/": "nav.skills",
    "/devices/": "nav.devices",
    "/games/": "nav.games",
    "/timeline/": "nav.timeline",
    "/music/": "nav.music",
    "/culture/": "nav.culture",
};

/**
 * 页头内联导航的 8 条：与 Stitch 稿的「首页 博客 随笔 相册 番剧 豆瓣 友人 归档」
 * 同序；本仓没有独立的豆瓣入口，用「标签」占第 6 位。全部有 zh/en 词典键。
 */
export const primaryNavHrefs = [
    "/",
    "/blog/1/",
    "/talks/",
    "/albums/",
    "/bangumi/",
    "/tags/",
    "/friends/",
    "/archives/",
] as const;

/**
 * 按当前语言解析导航链接（M2-11a）。
 * - zh：原样；
 * - en：一律加 `/en` 前缀（既有手写路由，全站都有英文页）；
 * - 其余语言：只给 `[locale]` 模板真的建过的 5 个路由加前缀，其余（相册 /
 *   友人 / 番剧 …）该语言没有页面，**保持在中文路由** —— 宁可语言不一致，
 *   也不把人送进 404。
 */
export function navHref(href: string, loc: Locale): string {
    if (loc === "zh") return href;
    if (loc === "en") return href === "/" ? "/en/" : `/en${href}`;
    if (!hasLocaleRoute(href)) return href;
    return href === "/" ? `/${loc}/` : `/${loc}${href}`;
}

// 分页路由匹配：/blog/1/ → base=/blog/，匹配 /blog/2/、/blog/3/ 等
export function isNavActive(href: string, pathname: string): boolean {
    // 单段链接（"/"、"/en/"、"/ja/" …）必须精确匹配：否则 "/ja/" 会把
    // /ja/blog/1/ 也算成首页高亮（M2-11a）
    //
    // M6-1 修正：旧写法 `/^\/[^/]*\/$/.test("/")` 是 **false**（"只有 1 个斜杠"），
    // 于是 "/" 掉进下面的前缀分支 `currentPath.startsWith("/")` —— 全站每一页都把
    // 「首页」算成当前页。以前只表现为颜色多亮一项；M6-1 把导航做成胶囊后当前页是
    // 整颗填色 + aria-current="page"，同一屏会出现两颗"当前页"，读屏也会播报两次。
    const isSingleSegment = href === "/" || /^\/[^/]*\/$/.test(href);
    if (isSingleSegment && !href.startsWith("/blog/")) return pathname === href;
    const base = href.replace(/\/\d+\/$/, "/");
    return pathname.startsWith(base);
}

function resolve(link: NavLink, loc: Locale, pathname: string): ResolvedNavItem {
    const href = navHref(link.href, loc);
    return {
        href,
        label: navKeyMap[link.href] ? t(loc, navKeyMap[link.href]) : link.label,
        active: isNavActive(href, pathname),
    };
}

/** 全部导航项（下拉菜单） */
export function getNavItems(loc: Locale, pathname: string): ResolvedNavItem[] {
    return navLinks.map((link) => resolve(link, loc, pathname));
}

/** 页头内联导航项（只取 `primaryNavHrefs`，顺序固定） */
export function getPrimaryNavItems(loc: Locale, pathname: string): ResolvedNavItem[] {
    return primaryNavHrefs
        .map((href) => navLinks.find((link) => link.href === href))
        .filter((link): link is NavLink => Boolean(link))
        .map((link) => resolve(link, loc, pathname));
}
