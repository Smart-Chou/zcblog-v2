// UI相关配置（模板占位值——社交链接请替换为你自己的）

/**
 * 主导航链接
 */
export interface NavLink {
    label: string;
    href: string;
}

/**
 * 导航栏配置项
 */
export interface CategoryItem {
    url: string; // 链接
    title: string; // 标题
    style?: string; // 颜色样式
    target: string; // 目标
    svg: string; // icon
}

/**
 * 社交链接配置项
 */
export interface SocialLinkItem {
    url: string; // 链接
    title: string; // 标题
    style: string; // 颜色样式
    svg: string; // icon
}

/**
 * 友链页面配置
 */
export interface FriendsPageConfig {
    title: string; // 标题
    note: string; // 描述
    friendLinkApplyUrl?: string; // 友链申请入口（如 GitHub Issue 表单链接；留空则不显示按钮）
    dataFile?: string; // 友链数据槽位：src/data/ 下的 JSON 文件名
}

/**
 * 随笔页面配置
 */
export interface TalksPageConfig {
    dataFile?: string; // 随笔数据槽位：src/data/ 下的 JSON 文件名
    sourceUrl?: string; // 随笔来源入口链接；留空不渲染
    sourceName?: string; // 来源名（缺省 Blinko）
}

/**
 * 赞赏收款方式
 */
export interface DonateAccountItem {
    id?: string; // 稳定键（i18n 回退/去重）
    label?: string; // 展示名；缺省时页面按 id 查 i18n
    icon?: string; // iconify 图标名
    kind?: "qr" | "link"; // 缺省按「有二维码=qr，有链接=link」推断
    qr?: string; // 二维码文件名（src/assets/qr/ 下）
    href?: string; // 跳转目标（绝对 http(s)）
    account?: string; // 账号文本（如邮箱）
    note?: string; // 一句说明
}

/**
 * 赞赏页面配置
 */
export interface DonatePageConfig {
    dataFile?: string; // 账本槽位：src/data/ 下的 JSON 文件名
    accounts?: DonateAccountItem[]; // 收款方式；空数组 = 一种都不渲染
}

/**
 * 页脚配置项
 */
export interface FooterItem {
    title: string; // 标题
    text: string; // 描述
    color: string; // 背景颜色样式
    logo: string; // iconify-json icons 图标
    logoColor: string; // 图标颜色样式
    labelColor: string; // 标签背景颜色
    url: string; // 链接
}

/**
 * 主导航链接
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
 * 导航栏配置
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
 * 社交链接配置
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
 * 友链页面配置
 */
export const friendsPage: FriendsPageConfig = {
    title: "Friends",
    note: "欢迎申请友链，在评论区留下你的博客信息即可。",
    // 可选：GitHub Issue 表单形式的友链申请入口（配套 .github/ISSUE_TEMPLATE/friend-link.yml）
    friendLinkApplyUrl: "",
    dataFile: "friends.json",
};

/**
 * 随笔页面配置
 */
export const talksPage: TalksPageConfig = {
    dataFile: "talks.json",
    sourceUrl: "",
    sourceName: "Blinko",
};

/**
 * 赞赏页面配置
 */
export const donatePage: DonatePageConfig = {
    dataFile: "donators.json",
    accounts: [
        { id: "wechat", icon: "mingcute:wechat-pay-line", qr: "wechat-pay.png" },
        { id: "alipay", icon: "mingcute:alipay-line", qr: "alipay.jpg" },
    ],
};

/**
 * 页脚配置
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
 * 侧边栏导航配置项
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
 * 侧边栏导航配置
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
