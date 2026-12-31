// UI configuration (template placeholder values — replace social links with your own)

export interface NavLink {
    label: string;
    href: string;
}

export interface CategoryItem {
    url: string;
    title: string;
    style?: string;
    target: string;
    svg: string;
}

export interface SocialLinkItem {
    url: string;
    title: string;
    style: string;
    svg: string;
}

export interface FriendsPageConfig {
    title: string;
    note: string;
    friendLinkApplyUrl?: string; // Friend link application entry (e.g., GitHub Issue form link; leave empty to hide button)
    dataFile?: string; // Friends links data slot: JSON filename under src/data/
}

export interface TalksPageConfig {
    dataFile?: string; // Notes data slot: JSON filename under src/data/
    sourceUrl?: string; // Notes source entry link; empty = not rendered
    sourceName?: string; // Source name (default Blinko)
}

export interface DonateAccountItem {
    id?: string; // Stable key (i18n fallback/deduplication)
    label?: string; // Display name; defaults to page looking up i18n by id
    icon?: string; // Iconify icon name
    kind?: "qr" | "link"; // Defaults to inferring from "has QR code = qr, has link = link"
    qr?: string; // QR code filename (under src/assets/qr/)
    href?: string; // Jump target (absolute http(s))
    account?: string; // Account text (e.g., email)
    note?: string;
}

export interface DonatePageConfig {
    dataFile?: string; // Ledger slot: src/data/ JSON filename
    accounts?: DonateAccountItem[]; // Payment methods; an empty array = render none of them
}

export interface FooterItem {
    title: string;
    text: string;
    color: string; // Background color style
    logo: string; // Iconify-json icons
    logoColor: string;
    labelColor: string;
    url: string;
}

export const navLinks: NavLink[] = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog/1/" },
    { label: "Projects", href: "/projects/" },
    { label: "Skills", href: "/skills/" },
    { label: "Devices", href: "/devices/" },
    { label: "Games", href: "/games/" },
    { label: "Timeline", href: "/timeline/" },
    { label: "Music", href: "/music/" },
    { label: "Radio", href: "/radio/" },
    { label: "Culture", href: "/culture/" },
    { label: "Talks", href: "/talks/" },
    { label: "Albums", href: "/albums/" },
    { label: "Bangumi", href: "/bangumi/" },
    { label: "Friends", href: "/friends/" },
    { label: "Archives", href: "/archives/" },
    { label: "Tags", href: "/tags/" },
    { label: "Services", href: "/services/" },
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

export const friendsPage: FriendsPageConfig = {
    title: "Friends",
    note: "Friend links are open: leave your blog details in the comments.",
    // Optional: Friend link application entry in GitHub Issue form (paired with .github/ISSUE_TEMPLATE/friend-link.yml)
    friendLinkApplyUrl: "",
    dataFile: "friends.json",
};

export const talksPage: TalksPageConfig = {
    dataFile: "talks.json",
    sourceUrl: "",
    sourceName: "Blinko",
};

export const donatePage: DonatePageConfig = {
    dataFile: "donators.json",
    accounts: [
        { id: "wechat", icon: "mingcute:wechat-pay-line", qr: "wechat-pay.png" },
        { id: "alipay", icon: "mingcute:alipay-line", qr: "alipay.jpg" },
    ],
};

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

export interface SidebarItem {
    label: string;
    link?: string;
    slug?: string;
    badge?: string | { text: string; variant?: "note" | "tip" | "danger" | "success" };
    collapsed?: boolean;
    items?: SidebarItem[];
}

export const sidebarConfig: SidebarItem[] = [
    {
        label: "Navigation",
        items: [
            { label: "Home", link: "/" },
            { label: "Blog", slug: "blog/1" },
            { label: "Archives", slug: "archives" },
            { label: "Tags", slug: "tags" },
        ],
    },
    {
        label: "Projects",
        items: [
            { label: "Talks", slug: "talks" },
            { label: "Albums", slug: "albums" },
            { label: "Bangumi", slug: "bangumi" },
        ],
    },
    {
        label: "More",
        items: [
            { label: "Friends", slug: "friends" },
            { label: "Services", slug: "services" },
            { label: "Douban", slug: "douban" },
            { label: "Donate", slug: "donate" },
        ],
    },
];
