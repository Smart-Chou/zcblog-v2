// Feature flags (template defaults: all external services off, zero-config out of the box)

/**
 * Website Feature Configuration
 */
export interface FeaturesConfig {
    lang: string; // Default website language en | zh-CN
    PageSize: number; // Number of articles on the article page
    codeFoldingStartLines: number; // Starting line number for code folding
    ga: string | false; // Google Analytics integration: provide a GA-ID to enable; false = disabled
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
    paypalUrl: string; // PayPal donation URL (leave empty to hide the PayPal card)
}

/**
 * Waline comment feature configuration
 */
export interface WalineConfig {
    enable: boolean; // Enable
    serverUrl: string; // Comment server URL (required when enabled, e.g. https://waline.your-domain.com）)
    lang: string; // Comment language
    pageSize: number; // Comment page size
    reaction: string[]; // Enable emoji
    search: boolean; // Enable search
    whiteList: string[]; // Whitelist always enabled
}

/**
 * Comment provider identifier
 */
export type CommentProvider = "none" | "waline" | "twikoo";

/**
 * Twikoo configuration
 */
export interface TwikooConfig {
    enable: boolean;
    envId: string;
    lang: string;
}

/**
 * Comment system routing configuration
 */
export interface CommentsConfig {
    provider: CommentProvider;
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
 * Comment system config
 */
export const comments: CommentsConfig = {
    provider: "none",
};

/**
 * Comment system config
 */
export const waline: WalineConfig = {
    enable: comments.provider === "waline",
    serverUrl: "", // Example: "https://waline.your-domain.com"
    lang: "zh-CN",
    pageSize: 16,
    reaction: [],
    search: false,
    whiteList: ["/donate/", "/friends/"],
};

/**
 * Twikoo configuration
 */
export const twikoo: TwikooConfig = {
    enable: comments.provider === "twikoo",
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
 * Popular posts configuration (optional: after configuring UMAMI_* env vars, the fetch script generates data,
 * and setting enable to true shows the "Recent Popular" section on the homepage)
 */
export const popular: PopularConfig = {
    enable: false,
    limit: 5,
};

/**
 * Notice board configuration
 */
export const notice: NoticeConfig = {
    enable: false,
    title: "AI-Assisted Writing Disclosure",
    content:
        "Some content on this blog is AI-assisted. Please decide for yourself whether to continue reading.",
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
