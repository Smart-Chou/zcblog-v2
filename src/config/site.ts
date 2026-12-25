/**
 * Website basic information configuration
 */
export interface SiteConfig {
    title: string; // Website title
    subtitle: string; // Website subtitle
    description: string; // Website description
    keywords: string; // Website keywords
    favicon: string; // Website favicon URL
    logo: string; // Website logo
    coverImage: string; // Website cover image
    coverImageAlt: string; // Website cover image alt text
    url: string; // Website URL
    domains: string[]; // Site domain list, used for redirect allowlist and Umami client domain filtering
    startYear: string; // Website start year
    beian: string; // China ICP filing (Chinese site policy)
    beianURL: string; // ICP filing link
    shortName?: string; // PWA short name (optional, defaults to title)
    pwaDescription?: string; // PWA description (optional, defaults to description)
}

/**
 * Image hosting service configuration
 */
export interface ImageServiceConfig {
    baseUrl: string; // Image hosting base URL
    randomPath: string; // Random image path
    picPath: string; // Specific image path
    /** Optional: Cloudflare Image Transformations edge thumbnailing (requires the zone where the site domain is located to have this feature enabled) */
    transform?: {
        enable: boolean; // Enable status (original image is kept when disabled or zone not enabled)
        quality?: number; // Output quality (1-100, default 78)
    };
}

/**
 * Author information configuration
 */
export interface AuthorConfig {
    type: string; // Name used in profile
    url: string; // Author's personalized independent page, if any
    motto: string; // Motto used in personal profile
    avatar: string; // Avatar used in personal profile
}

/**
 * Meta Twitter configuration
 */
export interface TwitterConfig {
    type: string; // Twitter account
    link: string; // Twitter name
}

/**
 * Page configuration
 */
export interface PageConfig {
    title: string; // Page title
    description: string; // Page description
}

/**
 * Basic website information
 */
export const site: SiteConfig = {
    title: "Marx's Blog",
    subtitle: "No answers here, just fellow travelers.",
    description:
        "MarxChou's personal blog. A self-taught indie developer in Shenzhen, exploring SaaS for Western markets. Building products from scratch with AI-assisted programming, writing up tool research, pitfalls and fixes, idea validation and revenue data.",
    keywords:
        "Marx's Blog, MarxChou, indie developer, SaaS, tool research, pitfalls, programming, AI programming",
    favicon: "favicon.svg",
    logo: "logo.webp",
    coverImage: "cover.png",
    coverImageAlt: "Marx's Blog",
    url: "https://marxchou.com",
    domains: ["marxchou.com", "mcc.im", "zcblog-v2.pages.dev"],
    startYear: "2020",
    beian: "萌ICP备20249889号",
    beianURL: "https://icp.gov.moe/?keyword=20249889",
    shortName: "MarxBlog",
    pwaDescription: "Marx Chou's personal blog",
};

/**
 * Image hosting service
 */
export const imageService: ImageServiceConfig = {
    baseUrl: "https://pic-api.marxchou.com",
    randomPath: "/api/random",
    picPath: "/api/pic",
    transform: {
        enable: false,
        quality: 78,
    },
};

/**
 * Meta Twitter configuration
 */
export const twitter: TwitterConfig = {
    type: "@marxchou",
    link: "@marxchou",
};

/**
 * Author information
 */
export const author: AuthorConfig = {
    type: "MarxChou",
    url: "https://marxchou.com",
    motto: "No answers here, just fellow travelers.",
    avatar: "logo.webp",
};

/**
 * 404 page configuration
 */
export const notFoundPage: PageConfig = {
    title: "404 - Page Not Found",
    description: "The page you are looking for does not exist.",
};

/**
 * Tag page configuration
 */
export const tagsPage: PageConfig = {
    title: "Tags",
    description: "All Tags",
};

/**
 * Archive page configuration
 */
export const archivesPage: PageConfig = {
    title: "Archives",
    description: "All Archives",
};

/**
 * Redirect page configuration
 */
export const redirectPage: PageConfig = {
    title: "Redirect",
    description: "Redirect Website",
};
