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
 * Comment provider identifier.
 *
 * Why a separate type instead of stuffing provider into `WalineConfig`: the three providers' config
 * shapes are completely different (Waline/Twikoo needs serverUrl, Giscus needs repo+category); stuffing them in would make
 * `provider=giscus` makes `serverUrl` an unsolvable required field. provider is **routing**,
 * Specific config stays in their own blocks.
 *
 * `giscus` see deferred items log H-12: it requires releasing `frame-src` from `'self'`, the only change this round that
 * truly weakens the isolation boundary, needs separate PO approval, hence still not implemented.
 */
export type CommentProvider = "none" | "waline" | "twikoo";

/**
 * Twikoo config.
 *
 * **CSP cost**: unlike Waline, Twikoo has two integration modes with vastly different costs —
 *  · Official CDN `<script src="https://cdn.jsdelivr.net/npm/twikoo/...">`: requires relaxing
 *  `script-src`, equivalent to allowing arbitrary third-party JS to run;
 *  · npm package + `import("twikoo")` (used in this project): script bundled by Vite into `'self'`,
 *  **no need to relax `script-src`**, only add a cloud function domain to `connect-src`.
 *
 * Therefore the H-12 decision "whether to allow third-party CDN scripts" **does not block Twikoo**, only blocks Giscus.
 *
 * Size: `twikoo.min.js` 359 KB / gzip **121 KB**. Must use dynamic `import()` lazy-load —
 * `scripts/gates/perf-budget.py` counts only **static** imports toward the above-the-fold budget (see that file
 * `_static_imports()` comment), lazy-loaded chunks do not count toward article's 40 KB budget.
 */
export interface TwikooConfig {
    enable: boolean;
    /** Cloud function address (Tencent Cloud Function / Vercel / Netlify deployed HTTPS endpoint) */
    envId: string;
    lang: string;
}

/**
 * Comment system routing configuration.
 *
 * Reason for separation from `WalineConfig` see comment `CommentProvider` above.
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
    ga: "G-NNFT48RCHH",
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
    enable: true,
    tip: "Donations cover open-source maintenance, servers, domains and cloud services.",
    wechatQRCode: "../assets/qr/wechat-pay.png",
    alipayQRCode: "../assets/qr/alipay.jpg",
    paypalQRCode: "../assets/qr/paypal.png",
    paypalUrl: "https://paypal.me/zcily",
};

/**
 * Comment system config
 *
 * `provider` is the sole routing basis. `waline.enable` retained but **derived from provider**:
 * Existing code (`MarkdownLayout` / `FriendsContent` / `TalksContent` / `DonateContent`
 * in four places) all read `waline.enable`; changing them to read provider would add a dereference at each site.
 * After derivation, contradictory configs like "provider=none but forgot to turn off waline.enable" cannot exist structurally.
 */
export const comments: CommentsConfig = {
    // Build-time override, following existing conventions of `PUBLIC_DONATE_STATE` / `PUBLIC_TALKS_STATE`:
    // Acceptance script must produce "provider=none artifact" to verify zero requests, otherwise only the "enabled" side can be tested.
    // Defaults to waline when unset; production behavior unchanged.
    provider: (import.meta.env.PUBLIC_COMMENTS_PROVIDER as CommentProvider) || "waline",
};

export const waline: WalineConfig = {
    enable: comments.provider === "waline",
    serverUrl: "https://waline.marxchou.com",
    lang: "zh-CN",
    pageSize: 16,
    reaction: [],
    search: false,
    whiteList: ["/donate/", "/friends/"],
};

/**
 * Twikoo config.
 *
 * `enable` and `waline.enable` share the same derivation discipline: derived from `comments.provider`,
 * no contradictory config like "provider=twikoo but forgot to turn off waline" can exist.
 *
 * `envId` empty = cloud function not deployed. Component does not render, `connect-src` does not receive empty string
 * (see `ContentSecurityPolicy.astro`'s `.filter(Boolean)`).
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
    enable: true,
    umamiBaseUrl: "https://umami.marxchou.com",
    umamiId: "73b29141-fccf-4d54-9c2f-f7d0d146f86b",
    shareSlug: "EIlCDPZqKiANCpuO",
};

/**
 * Popular articles configuration
 */
export const popular: PopularConfig = {
    enable: true,
    limit: 5,
};

export const notice: NoticeConfig = {
    enable: true,
    title: "AI-Assisted Writing Disclosure",
    content:
        "Some content on this blog is AI-assisted. Please decide for yourself whether to keep reading.",
    path: "",
    key: "notice-ai-writing",
    showOnce: true,
    confirm: true,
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
