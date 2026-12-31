// Feature flags (template defaults: all external services off, zero-config out of the box)

export interface FeaturesConfig {
    lang: string; // Default website language en | zh-CN
    PageSize: number;
    codeFoldingStartLines: number;
    ga: string | false;
    redirect: boolean;
    redirectIncludeClass: string[];
    redirectExcludeClass: string[];
}

export interface ViewConfig {
    backtotop: boolean;
    author: boolean;
}

export interface DonateConfig {
    enable: boolean;
    tip: string;
    wechatQRCode: string; // WeChat QR code image URL, image URL should be placed in the public directory
    alipayQRCode: string; // Alipay QR code image URL, image URL should be placed in the public directory
    paypalQRCode: string; // PayPal QR code image URL, image URL should be placed in the public directory
    paypalUrl: string; // PayPal donation URL (leave empty to hide the PayPal card)
}

export interface WalineConfig {
    enable: boolean;
    serverUrl: string; // Comment server URL (required when enabled, e.g. https://waline.your-domain.com)
    lang: string;
    pageSize: number;
    reaction: string[];
    search: boolean;
    whiteList: string[];
}

export type CommentProvider = "none" | "waline" | "twikoo";

export interface TwikooConfig {
    enable: boolean;
    envId: string;
    lang: string;
}

export interface CommentsConfig {
    provider: CommentProvider;
}

export interface SearchConfig {
    enable: boolean; // pagefind enable
}

export interface UmamiConfig {
    enable: boolean;
    umamiBaseUrl: string;
    umamiId: string;
    shareSlug: string; // Public Share link slug (footer count and statistics entry; leave empty to hide footer)
}

/**
 * Popular articles configuration (data fetched from scripts/fetch-popular.mjs by Umami, synced during build)
 */
export interface PopularConfig {
    enable: boolean; // Enable status (block automatically hides if data is missing or empty)
    limit: number;
}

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

export interface ShareConfig {
    enable: boolean;
    sites: string[]; // Platforms and order to display: wechat/weibo/qzone/douban/x/telegram/bluesky/facebook/linkedin/reddit/copy/native
}

export const config: FeaturesConfig = {
    lang: "zh-CN",
    PageSize: 9,
    codeFoldingStartLines: 16,
    ga: false,
    redirect: true,
    redirectIncludeClass: ["post-content"],
    redirectExcludeClass: ["modal-mask", "friends-container", "author"],
};

export const pageView: ViewConfig = {
    backtotop: true,
    author: true,
};

export const postView: ViewConfig = {
    backtotop: true,
    author: true,
};

export const donate: DonateConfig = {
    enable: false,
    tip: "Thank you for your support!",
    wechatQRCode: "../assets/qr/wechat-pay.png",
    alipayQRCode: "../assets/qr/alipay.jpg",
    paypalQRCode: "../assets/qr/paypal.png",
    paypalUrl: "",
};

export const comments: CommentsConfig = {
    provider: "none",
};

export const waline: WalineConfig = {
    enable: comments.provider === "waline",
    serverUrl: "", // Example: "https://waline.your-domain.com"
    lang: "zh-CN",
    pageSize: 16,
    reaction: [],
    search: false,
    whiteList: ["/donate/", "/friends/"],
};

export const twikoo: TwikooConfig = {
    enable: comments.provider === "twikoo",
    envId: "",
    lang: "zh-CN",
};

export const search: SearchConfig = {
    enable: true,
};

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
