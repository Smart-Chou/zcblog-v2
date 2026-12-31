// Site basic info configuration (template placeholder values — replace all with your own info)

export interface SiteConfig {
    title: string;
    subtitle: string;
    description: string;
    keywords: string;
    favicon: string;
    logo: string;
    coverImage: string;
    coverImageAlt: string;
    url: string; // Site URL (replace with real domain after deployment)
    domains: string[]; // Website domain list, for redirect whitelist and statistics
    startYear: string;
    beian: string; // China policy / Moe ICP (leave empty to hide)
    beianURL: string;
    shortName?: string; // PWA short name (optional, defaults to title)
    pwaDescription?: string; // PWA description (optional, defaults to description)
}

export interface ImageServiceConfig {
    baseUrl: string; // Image host base URL (empty = covers use local placeholder /cover.png)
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

export const twitter: TwitterConfig = {
    type: "@yourname",
    link: "@yourname",
};

export const author: AuthorConfig = {
    type: "Your Name",
    url: "https://your-domain.com",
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
