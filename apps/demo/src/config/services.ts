// Service page configuration (M3-6 example overlay: service items are example content, contact info is example value)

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
        id: "example-a",
        title: "Example Service A",
        icon: "tabler:brand-blogger",
        description:
            "Describe your service here. Replace servicesZh / servicesEn with real content, or empty the arrays to show the empty state.",
        deliveryMode: "hands-on",
        deliveryLabel: "Remote",
        pricing: "fixed",
        priceLabel: "From ¥100",
    },
    {
        id: "example-b",
        title: "Example Service B",
        icon: "tabler:message-chatbot",
        description: "Second example service. Pricing modes: fixed or negotiable.",
        deliveryMode: "consult",
        deliveryLabel: "Remote Consult",
        pricing: "negotiable",
        priceLabel: "DM for pricing",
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
    wechat: "demo-wechat",
    telegram: "@dogeared_demo",
    telegramUrl: "https://t.me/dogeared_demo",
    email: "demo@example.com",
};

/**
 * English contact information
 */
export const contactEn: ContactInfo = {
    wechat: "demo-wechat",
    telegram: "@dogeared_demo",
    telegramUrl: "https://t.me/dogeared_demo",
    email: "demo@example.com",
};

export const servicesEn: ServiceItem[] = [
    {
        id: "example-a",
        title: "Example Service A",
        icon: "tabler:brand-blogger",
        description:
            "Describe your service here. Replace servicesEn / servicesZh with real content, or empty the arrays to show the empty state.",
        deliveryMode: "hands-on",
        deliveryLabel: "Remote",
        pricing: "fixed",
        priceLabel: "From ¥100",
    },
    {
        id: "example-b",
        title: "Example Service B",
        icon: "tabler:message-chatbot",
        description: "Second example service. Pricing modes: fixed or negotiable.",
        deliveryMode: "consult",
        deliveryLabel: "Remote Consult",
        pricing: "negotiable",
        priceLabel: "DM for pricing",
    },
];
