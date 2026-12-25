/**
 * Pricing model
 */
export type PricingMode = "fixed" | "negotiable";

/**
 * Delivery method
 */
export type DeliveryMode = "consult" | "hands-on";

/**
 * Service item configuration
 */
export interface ServiceItem {
    id: string;
    title: string;
    icon: string; // Iconify icon name
    description: string;
    deliveryMode: DeliveryMode;
    deliveryLabel: string;
    pricing: PricingMode;
    priceLabel: string; // Display price when fixed (e.g., "¥500+"), display when negotiable (e.g., "Contact for quote")
}

/**
 * Chinese service data
 */
export const servicesZh: ServiceItem[] = [
    {
        id: "blog-setup",
        title: "Blog build",
        icon: "tabler:brand-blogger",
        description:
            "A personal blog built from scratch on Astro, Hugo or Hexo, with theming, comments, SEO and RSS included. You bring the writing; no code knowledge required.",
        deliveryMode: "hands-on",
        deliveryLabel: "Done for you",
        pricing: "fixed",
        priceLabel: "from ¥500",
    },
    {
        id: "service-deploy",
        title: "Service deployment",
        icon: "tabler:server",
        description:
            "Self-hosted services deployed end to end — Affine, Bitwarden, Frigate, RustDesk, Syncthing, Meilisearch and more, with Docker, reverse proxy, TLS certificates and automated backups.",
        deliveryMode: "hands-on",
        deliveryLabel: "Done for you",
        pricing: "fixed",
        priceLabel: "from ¥300",
    },
    {
        id: "tech-consult",
        title: "Technical consulting",
        icon: "tabler:message-chatbot",
        description:
            "One-to-one consulting on indie development, VPS operations, automated deployment and tool selection: clear the options, skip the usual traps, leave with a plan you can execute.",
        deliveryMode: "consult",
        deliveryLabel: "Remote session",
        pricing: "negotiable",
        priceLabel: "on request",
    },
];

/**
 * English service data
 */
/**
 * Contact information configuration
 */
export interface ContactInfo {
    wechat: string;
    telegram: string;
    telegramUrl: string;
    email: string;
}

/**
 * Chinese contact information
 */
export const contactZh: ContactInfo = {
    wechat: "MarxChou",
    telegram: "@MarxChou",
    telegramUrl: "https://t.me/MarxChou",
    email: "hi@marxchou.com",
};

/**
 * English contact information
 */
export const contactEn: ContactInfo = {
    wechat: "MarxChou",
    telegram: "@MarxChou",
    telegramUrl: "https://t.me/MarxChou",
    email: "hi@marxchou.com",
};

export const servicesEn: ServiceItem[] = [
    {
        id: "blog-setup",
        title: "Blog Setup",
        icon: "tabler:brand-blogger",
        description:
            "Get your personal blog up and running from scratch. Using Astro, Hugo, Hexo, or other popular frameworks. Includes theme customization, comments, SEO, RSS — you just provide the content.",
        deliveryMode: "hands-on",
        deliveryLabel: "Done-for-you",
        pricing: "fixed",
        priceLabel: "From ¥500",
    },
    {
        id: "service-deploy",
        title: "Service Deployment",
        icon: "tabler:server",
        description:
            "Deploy self-hosted services: Affine, Bitwarden, Frigate, RustDesk, Syncthing, Meilisearch, and more. Includes Docker config, reverse proxy, SSL certs, and automated backups.",
        deliveryMode: "hands-on",
        deliveryLabel: "Done-for-you",
        pricing: "fixed",
        priceLabel: "From ¥300",
    },
    {
        id: "tech-consult",
        title: "Tech Consulting",
        icon: "tabler:message-chatbot",
        description:
            "One-on-one consulting on indie development, VPS management, automation, tool selection, and more. Get clear direction and actionable solutions tailored to your situation.",
        deliveryMode: "consult",
        deliveryLabel: "Remote Consult",
        pricing: "negotiable",
        priceLabel: "DM for pricing",
    },
];
