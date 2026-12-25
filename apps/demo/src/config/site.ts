// Website basic information configuration (M3-6 example overlay: isomorphic to theme `src/config/site.ts`, only values are changed)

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
    domains: string[]; // Website domain list, for redirect whitelist and statistics
    startYear: string; // Website start year
    beian: string; // China policy / ICP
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

/**
 * Image hosting service
 */
export const imageService: ImageServiceConfig = {
    baseUrl: "",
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
    type: "@dogeared_demo",
    link: "@dogeared_demo",
};

/**
 * Author information
 */
export const author: AuthorConfig = {
    type: "Demo Author",
    url: "https://demo.example.com",
    motto: "Write it down, fold the corner.",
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
