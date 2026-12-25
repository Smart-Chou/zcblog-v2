// Feature flag configuration (M3-6 example overlay: all external services are turned off, the example site can be built with zero configuration)

/**
 * Website Feature Configuration
 */
export interface FeaturesConfig {
    lang: string; // Default website language en | zh-CN
    PageSize: number; // Number of articles on the article page
    codeFoldingStartLines: number; // Starting line number for code folding
    ga: string | false; // If you want to integrate with Google Analytics, just enter your GA-ID here
    redirect: boolean; // Whether to enable link redirection
    redirectIncludeClass: string[]; // Classes included in link redirection
    redirectExcludeClass: string[]; // Classes excluded from link redirection
}

/**
 * Page View Configuration
 */
export interface ViewConfig {
    backtotop: boolean; // Back to Top
    author: boolean; // Show Author
}

/**
 * Donation Configuration
 */
export interface DonateConfig {
    enable: boolean; // Whether to enable donation feature
    tip: string; // Donation prompt
    wechatQRCode: string; // WeChat QR code image URL, image URL should be placed in the public directory
    alipayQRCode: string; // Alipay QR code image URL, image URL should be placed in the public directory
    paypalQRCode: string; // PayPal QR code image URL, image URL should be placed in the public directory
    paypalUrl: string; // PayPal donation address
}

/**
 * Waline comment feature configuration
 */
export interface WalineConfig {
    enable: boolean; // Enable
    serverUrl: string; // Comment server address
    lang: string; // Comment language
    pageSize: number; // Comment page size
    reaction: string[]; // Enable emoji
    search: boolean; // Enable search
    whiteList: string[]; // Whitelist always enabled
}

/**
 * Comment provider identifier (same source as theme main repo).
 *
 * Implemented `none` / `waline` / `twikoo`; `giscus` needs relaxation `frame-src`, see theme repo
 * Deferred items registration H-12. Demo site must maintain the same contract as the theme, otherwise consumers will
 * Missing type (gate O7 blocks this).
 */
export type CommentProvider = "none" | "waline" | "twikoo";

/**
 * Comment system routing configuration.
 */
export interface CommentsConfig {
    provider: CommentProvider;
}

/**
 * Twikoo configuration (demo site does not enable, only maintains contract integrity - O7 gate requires demo site to export
 * All symbols actually imported by the theme).
 */
export interface TwikooConfig {
    enable: boolean;
    envId: string;
    lang: string;
}

/**
 * Search feature configuration
 */
export interface SearchConfig {
    enable: boolean; // pagefind enable
}

/**
 * Umami statistics configuration
 */
export interface UmamiConfig {
    enable: boolean; // Enable
    umamiBaseUrl: string; // Umami server address
    umamiId: string; // Umami website ID
    shareSlug: string; // Public Share link slug (footer count and statistics entry; leave empty to hide footer)
}

/**
 * Popular articles configuration (data fetched from scripts/fetch-popular.mjs by Umami, synced during build)
 */
export interface PopularConfig {
    enable: boolean; // Enable status (block automatically hides if data is missing or empty)
    limit: number; // Number of articles to display on the homepage
}

/**
 * Notice board configuration
 */
export interface NoticeConfig {
    enable: boolean;
    title: string;
    content: string;
    path?: string; // Only display on matching paths, empty means global display
    key?: string; // localStorage key name, used to prevent re-display after closing
    showOnce?: boolean; // true: localStorage persistent close, false: sessionStorage for current session only
    confirm?: boolean; // Require confirmation button
    confirmText?: string; // Confirmation button text
}

/**
 * Watermark configuration
 */
export interface WatermarkConfig {
    enable: boolean;
    content: string;
    fontSize: number;
    opacity: number;
    rotate: number;
    color: string;
    gapX: number;
    gapY: number;
}

/**
 * Article sharing configuration
 */
export interface ShareConfig {
    enable: boolean; // Enable article sharing
    sites: string[]; // Platforms and order to display: wechat/weibo/qzone/douban/x/telegram/bluesky/facebook/linkedin/reddit/copy/native
}

/**
 * Website Feature Configuration
 */
export const config: FeaturesConfig = {
    lang: "zh-CN",
    PageSize: 9,
    codeFoldingStartLines: 16,
    ga: false,
    redirect: true,
    redirectIncludeClass: ["post-content"],
    redirectExcludeClass: ["modal-mask", "friends-container", "author"],
};

/**
 * Blog view configuration
 */
export const pageView: ViewConfig = {
    backtotop: true,
    author: true,
};

/**
 * Article page view configuration
 */
export const postView: ViewConfig = {
    backtotop: true,
    author: true,
};

/**
 * Donation Configuration
 */
export const donate: DonateConfig = {
    enable: false,
    tip: "Thank you for your support!",
    wechatQRCode: "../assets/qr/wechat-pay.png",
    alipayQRCode: "../assets/qr/alipay.jpg",
    paypalQRCode: "../assets/qr/paypal.png",
    paypalUrl: "",
};

/**
 * Comment system configuration (example overlay)
 *
 * Demo site default `provider: "none"` - consistent with existing "all external services disabled"
 * (`donate.enable: false`, `ga: false`). Change consumer to `"waline"` and fill in `serverUrl`.
 */
export const comments: CommentsConfig = {
    // Demo site does not accept env overrides: it must be a "zero-config build" sample,
    // and `import.meta.env` does not have vite/client type in apps/demo's tsconfig.
    provider: "none",
};

export const waline: WalineConfig = {
    enable: comments.provider === "waline",
    serverUrl: "",
    lang: "zh-CN",
    pageSize: 16,
    reaction: [],
    search: false,
    whiteList: ["/donate/", "/friends/"],
};

/**
 * Twikoo (demo site permanently disabled: demo must be zero-config buildable, cannot require deployer to set up cloud functions first).
 */
export const twikoo: TwikooConfig = {
    enable: false,
    envId: "",
    lang: "zh-CN",
};

/**
 * Search feature configuration
 */
export const search: SearchConfig = {
    enable: true,
};

/**
 * Statistics configuration
 */
export const umami: UmamiConfig = {
    enable: false,
    umamiBaseUrl: "",
    umamiId: "",
    shareSlug: "",
};

/**
 * Popular articles configuration
 */
export const popular: PopularConfig = {
    enable: false,
    limit: 5,
};

export const notice: NoticeConfig = {
    enable: false,
    title: "Example Notice",
    content: "Demo notice board. Set notice.enable to true in feature.ts to show it.",
    path: "",
    key: "notice-demo",
    showOnce: true,
    confirm: false,
    confirmText: "Got it",
};

export const watermark: WatermarkConfig = {
    enable: false,
    content: "",
    fontSize: 16,
    opacity: 0.06,
    rotate: -20,
    color: "#000000",
    gapX: 200,
    gapY: 150,
};

/**
 * Article sharing configuration
 */
export const share: ShareConfig = {
    enable: true,
    sites: [
        "wechat",
        "weibo",
        "qzone",
        "douban",
        "x",
        "telegram",
        "facebook",
        "reddit",
        "copy",
        "native",
    ],
};
