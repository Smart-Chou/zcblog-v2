export interface SiteConfig {
    title: string;
    subtitle: string;
    description: string;
    keywords: string;
    favicon: string;
    logo: string;
    coverImage: string;
    coverImageAlt: string;
    url: string;
    domains: string[]; // Site domain list, used for redirect allowlist and Umami client domain filtering
    startYear: string;
    beian: string; // China ICP filing (Chinese site policy)
    beianURL: string;
    shortName?: string; // PWA short name (optional, defaults to title)
    pwaDescription?: string; // PWA description (optional, defaults to description)
}

export interface ImageServiceConfig {
    baseUrl: string;
    randomPath: string;
    picPath: string;
    /** Optional: Cloudflare Image Transformations edge thumbnailing (requires the zone where the site domain is located to have this feature enabled) */
    transform?: {
        enable: boolean; // Enable status (original image is kept when disabled or zone not enabled)
        quality?: number; // Output quality (1-100, default 78)
    };
}

export interface AuthorConfig {
    type: string; // Name used in profile
    url: string; // Author's personalized independent page, if any
    motto: string;
    avatar: string;
}

export interface TwitterConfig {
    type: string; // Twitter account
    link: string; // Twitter name
}

export interface PageConfig {
    title: string;
    description: string;
}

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

export const imageService: ImageServiceConfig = {
    baseUrl: "https://pic-api.marxchou.com",
    randomPath: "/api/random",
    picPath: "/api/pic",
    transform: {
        enable: false,
        quality: 78,
    },
};

export const twitter: TwitterConfig = {
    type: "@marxchou",
    link: "@marxchou",
};

export const author: AuthorConfig = {
    type: "MarxChou",
    url: "https://marxchou.com",
    motto: "No answers here, just fellow travelers.",
    avatar: "logo.webp",
};

export const notFoundPage: PageConfig = {
    title: "404 - Page Not Found",
    description: "The page you are looking for does not exist.",
};

export const tagsPage: PageConfig = {
    title: "Tags",
    description: "All Tags",
};

export const archivesPage: PageConfig = {
    title: "Archives",
    description: "All Archives",
};

export const redirectPage: PageConfig = {
    title: "Redirect",
    description: "Redirect Website",
};
