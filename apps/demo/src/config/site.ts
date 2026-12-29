// Website basic information configuration (M3-6 example overlay: isomorphic to theme `src/config/site.ts`, only values are changed)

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
    domains: string[]; // Website domain list, for redirect whitelist and statistics
    startYear: string;
    beian: string; // China policy / ICP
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
    title: "Dogeared Demo",
    subtitle: "Demo site: theme + overlay assembly.",
    description:
        "Demo site for the Dogeared theme, assembled from the theme and the apps/demo overlay by scripts/create-site.mjs, to verify the theme is configurable and upgradable.",
    keywords: "Dogeared, demo, Astro, blog, theme",
    favicon: "favicon.svg",
    logo: "logo.webp",
    coverImage: "cover.png",
    coverImageAlt: "Dogeared Demo Cover",
    url: "https://demo.example.com",
    domains: ["demo.example.com"],
    startYear: "2026",
    beian: "",
    beianURL: "",
    shortName: "Dogeared Demo",
    pwaDescription: "Demo site assembled from the Dogeared Astro theme",
};

export const imageService: ImageServiceConfig = {
    baseUrl: "",
    randomPath: "/api/random",
    picPath: "/api/pic",
    transform: {
        enable: false,
        quality: 78,
    },
};

export const twitter: TwitterConfig = {
    type: "@dogeared_demo",
    link: "@dogeared_demo",
};

export const author: AuthorConfig = {
    type: "Demo Author",
    url: "https://demo.example.com",
    motto: "Write it down, fold the corner.",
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
