// UI configuration (template placeholder values — replace social links with your own)

/**
 * Main navigation links
 */
export interface NavLink {
    label: string;
    href: string;
}

/**
 * Navigation bar configuration items
 */
export interface CategoryItem {
    url: string; // Link
    title: string; // Title
    style?: string; // Color style
    target: string; // Goal
    svg: string; // icon
}

/**
 * Social links configuration items
 */
export interface SocialLinkItem {
    url: string; // Link
    title: string; // Title
    style: string; // Color style
    svg: string; // icon
}

/**
 * Friend links page configuration
 */
export interface FriendsPageConfig {
    title: string; // Title
    note: string; // Description
    friendLinkApplyUrl?: string; // Friend link application entry (e.g., GitHub Issue form link; leave empty to hide button)
    dataFile?: string; // Friends links data slot: JSON filename under src/data/
}

/**
 * Notes page configuration
 */
export interface TalksPageConfig {
    dataFile?: string; // Notes data slot: JSON filename under src/data/
    sourceUrl?: string; // Notes source entry link; empty = not rendered
    sourceName?: string; // Source name (default Blinko)
}

/**
 * Donation payment methods
 */
export interface DonateAccountItem {
    id?: string; // Stable key (i18n fallback/deduplication)
    label?: string; // Display name; defaults to page looking up i18n by id
    icon?: string; // Iconify icon name
    kind?: "qr" | "link"; // Defaults to inferring from "has QR code = qr, has link = link"
    qr?: string; // QR code filename (under src/assets/qr/)
    href?: string; // Jump target (absolute http(s))
    account?: string; // Account text (e.g., email)
    note?: string; // A brief description
}

/**
 * Donation page configuration
 */
export interface DonatePageConfig {
    dataFile?: string; // Ledger slot: src/data/ JSON filename
    accounts?: DonateAccountItem[]; // Payment methods; an empty array = render none of them
}

/**
 * Footer configuration item
 */
export interface FooterItem {
    title: string; // Title
    text: string; // Description
    color: string; // Background color style
    logo: string; // Iconify-json icons
    logoColor: string; // Icon color style
    labelColor: string; // Tag background color
    url: string; // Link
}

/**
 * Main navigation links
 */
export const navLinks: NavLink[] = [
    { label: "首页", href: "/" },
    { label: "博客", href: "/blog/1/" },
    { label: "项目", href: "/projects/" },
    { label: "技能", href: "/skills/" },
    { label: "设备", href: "/devices/" },
    { label: "游戏", href: "/games/" },
    { label: "时间线", href: "/timeline/" },
    { label: "音乐", href: "/music/" },
    { label: "电台", href: "/radio/" },
    { label: "文化", href: "/culture/" },
    { label: "随笔", href: "/talks/" },
    { label: "相册", href: "/albums/" },
    { label: "番剧", href: "/bangumi/" },
    { label: "友人", href: "/friends/" },
    { label: "归档", href: "/archives/" },
    { label: "标签", href: "/tags/" },
    { label: "服务", href: "/services/" },
];

/**
 * Navbar configuration
 */
export const categories: CategoryItem[] = [
    {
        url: "/albums/",
        title: "📷 Albums",
        style: "color: var(--color-fg-link)",
        target: "_self",
        svg: "tabler:photo",
    },
    {
        url: "/friends/",
        title: "🧑🏿‍🚒 Friends",
        style: "color: var(--color-fg-link)",
        target: "_self",
        svg: "tabler:message-chatbot-filled",
    },
    {
        url: "/archives/",
        title: "📂 Archives",
        style: "color: var(--color-text)",
        target: "_self",
        svg: "tabler:archive-filled",
    },
    {
        url: "/tags/",
        title: "🏷️ tags",
        style: undefined,
        target: "_self",
        svg: "tabler:tags",
    },
];

/**
 * Social links configuration
 */
export const socialLinks: SocialLinkItem[] = [
    {
        url: "//github.com/yourname",
        title: "🔗 @yourname",
        style: "color: var(--color-text)",
        svg: "mingcute:github-line",
    },
    {
        url: "//x.com/yourname",
        title: "🔗 @yourname",
        style: "color: var(--color-fg-link)",
        svg: "logos:twitter",
    },
    {
        url: "//t.me/yourname",
        title: "🔗 @yourname",
        style: "color: var(--color-fg-link)",
        svg: "logos:telegram",
    },
];

/**
 * Friend links page configuration
 */
export const friendsPage: FriendsPageConfig = {
    title: "Friends",
    note: "欢迎申请友链，在评论区留下你的博客信息即可。",
    // Optional: Friend link application entry in GitHub Issue form (paired with .github/ISSUE_TEMPLATE/friend-link.yml)
    friendLinkApplyUrl: "",
    dataFile: "friends.json",
};

/**
 * Notes page configuration
 */
export const talksPage: TalksPageConfig = {
    dataFile: "talks.json",
    sourceUrl: "",
    sourceName: "Blinko",
};

/**
 * Donation page configuration
 */
export const donatePage: DonatePageConfig = {
    dataFile: "donators.json",
    accounts: [
        { id: "wechat", icon: "mingcute:wechat-pay-line", qr: "wechat-pay.png" },
        { id: "alipay", icon: "mingcute:alipay-line", qr: "alipay.jpg" },
    ],
};

/**
 * Footer configuration
 */
export const footerList: FooterItem[] = [
    {
        title: "Astro",
        text: "Generator",
        color: "var(--color-bg-surface)",
        logo: "astro",
        logoColor: "var(--color-fg-muted)",
        labelColor: "var(--color-bg-muted)",
        url: "//astro.build",
    },
    {
        title: "Dogeared",
        text: "Theme",
        color: "var(--color-bg-surface)",
        logo: "astro",
        logoColor: "var(--color-fg-muted)",
        labelColor: "var(--color-bg-muted)",
        url: "//github.com/yourname/dogeared",
    },
];

/**
 * Sidebar navigation configuration item
 */
export interface SidebarItem {
    label: string;
    link?: string;
    slug?: string;
    badge?: string | { text: string; variant?: "note" | "tip" | "danger" | "success" };
    collapsed?: boolean;
    items?: SidebarItem[];
}

/**
 * Sidebar navigation configuration
 */
export const sidebarConfig: SidebarItem[] = [
    {
        label: "导航",
        items: [
            { label: "首页", link: "/" },
            { label: "博客", slug: "blog/1" },
            { label: "归档", slug: "archives" },
            { label: "标签", slug: "tags" },
        ],
    },
    {
        label: "项目",
        items: [
            { label: "随笔", slug: "talks" },
            { label: "相册", slug: "albums" },
            { label: "番剧", slug: "bangumi" },
        ],
    },
    {
        label: "更多",
        items: [
            { label: "友人", slug: "friends" },
            { label: "服务", slug: "services" },
            { label: "豆瓣", slug: "douban" },
            { label: "捐赠", slug: "donate" },
        ],
    },
];
