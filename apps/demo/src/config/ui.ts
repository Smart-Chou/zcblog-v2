// UI related configuration (M3-6 Example overlay: navigation inherits theme default, social/friend links/essays/donation entries are replaced with example values)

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
    /**
     * Friend link data slot (injection point, P-05): Site places its friend link JSON in `src/data/<dataFile>`.
     * - Empty string = disable data → page goes to empty state (build still passes)
     * - Missing file = empty state; corrupted file content = error state (see src/data/adapters/friends.ts)
     * Only "slot pointers" are placed here, no friend link content itself.
     */
    dataFile?: string;
}

/**
 * Essay page configuration (P-06 injection point)
 */
export interface TalksPageConfig {
    /**
     * Essay data slot: The site places its Blinko / memos fetch artifact in `src/data/<dataFile>`.
     * - Empty string = disable data → page goes to empty state (build still passes)
     * - Missing file = empty state; corrupted file content = error state (see src/data/adapters/talks.ts)
     * Only "slot pointers" are placed here, not the essay content itself.
     */
    dataFile?: string;
    /** Essay source instance (the "Go to Blinko" entry on hero); leave empty to not render. */
    sourceUrl?: string;
    /** Source name (for entry text, defaults to Blinko). */
    sourceName?: string;
}

/**
 * Donation payment methods (one from P-07 injection point).
 *
 * Shape consistent with `src/data/adapters/donate.ts`'s `DonateAccountConfig`, but **intentionally not imported**
 * Adapter type: config is the upstream of the data layer, should not depend on the data adapter layer.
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
 * Donation page configuration (P-07 injection point)
 */
export interface DonatePageConfig {
    /**
     * Ledger slot: Location of the site's donation records JSON (defaults to donators.json).
     * Empty / missing = empty state; corrupted content = error state; both are page states, route is always 200.
     */
    dataFile?: string;
    /**
     * Payment method injection. **Empty array = render none** (page shows "not configured" prompt, no empty <img> generated);
     * Each item must be a complete method with "QR code file OR http(s) link", missing fields will be dropped by the adapter.
     */
    accounts?: DonateAccountItem[];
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
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog/1/" },
    // C-1 (M2-7a): Projects / Skills pages.
    { label: "Projects", href: "/projects/" },
    { label: "Skills", href: "/skills/" },
    // C-1 (M2-7b): Devices / Games pages.
    { label: "Devices", href: "/devices/" },
    { label: "Games", href: "/games/" },
    // C-2 (M2-8a): Timeline.
    { label: "Timeline", href: "/timeline/" },
    // C-2 (M2-8b): Music.
    { label: "Music", href: "/music/" },
    // M8-4: Live radio (SitePlayer + /radio/ landing page).
    { label: "Radio", href: "/radio/" },
    // C-2 (M2-9): Culture aggregation entry (Anime / Douban / Music).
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
        url: "//example.com/feed",
        title: "🥳 Feed",
        style: "color: var(--color-fg-link)",
        target: "_blank",
        svg: "tabler:brain",
    },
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
        url: "//demo.example.com",
        title: "🚀 Portfolio",
        style: "color: var(--color-text)",
        svg: "mingcute:world-2-fill",
    },
    {
        url: "//x.com/dogeared_demo",
        title: "🔗 @dogeared_demo",
        style: "color: var(--color-fg-link)",
        svg: "logos:twitter",
    },
    {
        url: "//t.me/dogeared_demo",
        title: "🔗 @dogeared_demo",
        style: "color: var(--color-fg-link)",
        svg: "logos:telegram",
    },
    {
        url: "//github.com/dogeared-demo",
        title: "🔗 @dogeared-demo",
        style: "color: var(--color-text)",
        svg: "mingcute:github-line",
    },
];

/**
 * Friend links page configuration
 */
export const friendsPage: FriendsPageConfig = {
    title: "Friends",
    note: "Friend links are open: leave your blog details in the comments.",
    friendLinkApplyUrl: "",
    // Data slot pointer: Location of the site's friend links JSON (src/data/friends.json). Content not in config.
    dataFile: "friends.json",
};

/**
 * Essay page configuration (P-06): Only slot pointers and source entries, essay content is in site data files
 */
export const talksPage: TalksPageConfig = {
    dataFile: "talks.json",
    sourceUrl: "",
    sourceName: "Blinko",
};

/**
 * Donation page configuration (P-07): Ledger slot + payment method injection
 *
 * Payment method display name intentionally left blank: page looks up i18n by id (donate.wechatPay / donate.alipay),
 * Only those passing all languages (PayPal) have a hardcoded label. QR codes only use filenames, parsed by the page (astro:assets).
 *
 * Demo site only uses QR codes, no real donation links attached.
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
        url: "//github.com/Smart-Chou/zcblog",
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
