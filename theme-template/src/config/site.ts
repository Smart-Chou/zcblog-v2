// Site basic info configuration (template placeholder values — replace all with your own info)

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
    url: string; // Site URL (replace with real domain after deployment)
    domains: string[]; // Website domain list, for redirect whitelist and statistics
    startYear: string; // Website start year
    beian: string; // China policy / Moe ICP (leave empty to hide)
    beianURL: string; // ICP filing link
    shortName?: string; // PWA short name (optional, defaults to title)
    pwaDescription?: string; // PWA description (optional, defaults to description)
}

/**
 * Image hosting service configuration
 */
export interface ImageServiceConfig {
    baseUrl: string; // Image host base URL (empty = covers use local placeholder /cover.png)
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
    title: "Dogeared",
    subtitle: "Write it down, fold the corner.",
    description: "Demo site for Dogeared — notes on tools, tutorials, and ideas.",
    keywords: "Dogeared, Astro, blog, theme",
    favicon: "favicon.svg",
    logo: "logo.webp",
    coverImage: "cover.png",
    coverImageAlt: "Dogeared Cover",
    url: "https://your-domain.com",
    domains: ["your-domain.com"],
    startYear: "2024",
    beian: "",
    beianURL: "",
    shortName: "Dogeared",
    pwaDescription: "A warm editorial blog theme built with Astro.",
};

/**
 * Image hosting service
 */
export const imageService: ImageServiceConfig = {
    baseUrl: "", // Example: "https://img.example.com"; empty = covers/gallery use local placeholders
    randomPath: "/api/random",
    picPath: "/api/pic",
    // Optional: image host thumbnails (Cloudflare Image Transformations; when enabled, applies /cdn-cgi/image/ per display width)
    transform: {
        enable: false,
        quality: 78,
    },
};

/**
 * Meta Twitter configuration
 */
export const twitter: TwitterConfig = {
    type: "@yourname",
    link: "@yourname",
};

/**
 * Author information
 */
export const author: AuthorConfig = {
    type: "Your Name",
    url: "https://your-domain.com",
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
